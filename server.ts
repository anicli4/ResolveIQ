import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  type ChatTurnInput,
  generateMemoryGroundedChatReply,
  getAxForgeModels,
  getLlmConfig,
  structureReflectionWithLlm,
} from './server/llmService';
import {
  checkHindsightHealth,
  classifyHindsightError,
  getHindsightConfig,
  initializeOrVerifyBank,
  listStoredMemories,
  recallSupportMemories,
  reflectSupportPatterns,
  retainChatExperience,
  retainChatTurn,
  seedSyntheticMemories,
} from './server/hindsightService';
import { SYNTHETIC_HISTORICAL_CASES } from './src/shared/demoDataset';
import type { HumanOutcomeStatus, RecalledMemoryItem } from './src/shared/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const VALID_OUTCOMES: HumanOutcomeStatus[] = ['resolved', 'unresolved', 'escalated'];

function loadEnvFiles() {
  const dirs = Array.from(new Set([process.cwd(), __dirname]));
  for (const dir of dirs) {
    for (const filename of ['.env', '.env.local']) {
      const filePath = path.resolve(dir, filename);
      if (!fs.existsSync(filePath)) continue;
      try {
        const parsed = dotenv.parse(fs.readFileSync(filePath));
        for (const [key, value] of Object.entries(parsed)) {
          if (!process.env[key]?.trim() && value.trim()) {
            process.env[key] = value.trim();
          }
        }
      } catch {
        // Ignore malformed/unreadable env file
      }
    }
  }
}

loadEnvFiles();

function sanitizeString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use((_req, _res, next) => {
    loadEnvFiles();
    next();
  });

  // 1. Health check (never returns secrets)
  app.get('/api/health', async (_req, res) => {
    try {
      const [baseLlm, availableAxForgeModels, hindsight] = await Promise.all([
        Promise.resolve(getLlmConfig()),
        getAxForgeModels(),
        checkHindsightHealth(),
      ]);
      res.json({
        llm: {
          ...baseLlm,
          availableAxForgeModels,
        },
        hindsight,
      });
    } catch (err) {
      const classified = classifyHindsightError(err);
      res.status(500).json({
        error: classified.message,
        code: classified.code,
      });
    }
  });

  // 2. Demo cases reference
  app.get('/api/demo/cases', (_req, res) => {
    res.json({
      synthetic: true,
      company: 'NexaCart',
      cases: SYNTHETIC_HISTORICAL_CASES,
    });
  });

  // 3. Setup or verify Hindsight bank (never overwrites existing bank)
  app.post('/api/setup/bank', async (_req, res) => {
    try {
      const result = await initializeOrVerifyBank();
      res.json(result);
    } catch (err) {
      const classified = classifyHindsightError(err);
      res.status(classified.statusCode).json({
        error: classified.message,
        code: classified.code,
      });
    }
  });

  // 4. Idempotent synthetic demo seeding
  app.post('/api/demo/seed', async (_req, res) => {
    try {
      const result = await seedSyntheticMemories();
      res.json({
        success: true,
        synthetic_demo: true,
        ...result,
      });
    } catch (err) {
      const classified = classifyHindsightError(err);
      res.status(classified.statusCode).json({
        error: classified.message,
        code: classified.code,
      });
    }
  });

  // 5. Chat pipeline: input -> Hindsight API (recall) -> AxForge/Groq (LLM) -> Hindsight API (retain) -> output
  app.post('/api/chat', async (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const message = sanitizeString(body?.message, 4000);
    const rawModel = sanitizeString(body?.model, 100);
    const preferredModel = /^[a-zA-Z0-9._:/-]{2,80}$/.test(rawModel) ? rawModel : undefined;
    const rawHistory = Array.isArray(body?.history) ? body.history : [];

    if (!message) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }

    const llmCfg = getLlmConfig();
    if (!llmCfg.configured) {
      return res.status(400).json({
        error:
          'No LLM API key configured. Set AXFORGE_API_KEY (primary) or GROQ_API_KEY (fallback) in .env or server secrets.',
        code: 'MISSING_LLM_KEY',
      });
    }

    const hindsightCfg = getHindsightConfig();
    if (!hindsightCfg.configured) {
      return res.status(400).json({
        error: 'Hindsight is disconnected (HINDSIGHT_API_KEY missing). Configure HINDSIGHT_API_KEY in server secrets.',
        code: 'MISSING_API_KEY',
        hindsightDisconnected: true,
      });
    }

    const history: ChatTurnInput[] = rawHistory
      .filter(
        (item): item is { role: 'user' | 'assistant'; content: string } =>
          Boolean(
            item &&
              typeof item === 'object' &&
              (item.role === 'user' || item.role === 'assistant') &&
              typeof item.content === 'string'
          )
      )
      .slice(-10)
      .map((item) => ({
        role: item.role,
        content: item.content.slice(0, 3000),
      }));

    let recalledMemories: RecalledMemoryItem[] = [];
    try {
      const recallRes = await recallSupportMemories(message);
      recalledMemories = recallRes.results;
    } catch (memErr) {
      const classified = classifyHindsightError(memErr);
      return res.status(classified.statusCode).json({
        error: classified.message,
        code: classified.code,
        hindsightDisconnected: true,
      });
    }

    let llmRes: { reply: string; model: string; provider: 'axforge' | 'groq' };
    try {
      llmRes = await generateMemoryGroundedChatReply({
        userMessage: message,
        history,
        memories: recalledMemories,
        preferredModel,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'LLM request failed.';
      const status = msg.toLowerCase().includes('authentication')
        ? 401
        : msg.toLowerCase().includes('rate limit')
          ? 429
          : 502;
      return res.status(status).json({ error: msg });
    }

    try {
      const turnId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const retained = await retainChatTurn({
        turnId,
        userMessage: message,
        assistantReply: llmRes.reply,
        model: llmRes.model,
      });

      return res.json({
        reply: llmRes.reply,
        model: llmRes.model,
        provider: llmRes.provider,
        memory_enabled: true,
        bank_id: hindsightCfg.bankId,
        recalled_memories: recalledMemories,
        retained_document_id: retained.documentId,
        retain_warning: null,
      });
    } catch (memErr) {
      const classified = classifyHindsightError(memErr);
      console.error('Hindsight retainChatTurn warning:', classified.message);
      return res.json({
        reply: llmRes.reply,
        model: llmRes.model,
        provider: llmRes.provider,
        memory_enabled: true,
        bank_id: hindsightCfg.bankId,
        recalled_memories: recalledMemories,
        retained_document_id: null,
        retain_warning: classified.message,
      });
    }
  });

  // 6. Retain confirmed experience from chat into Hindsight
  app.post('/api/chat/retain', async (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Request body must be a JSON object.' });
    }

    const caseId =
      sanitizeString(body.case_id, 40) ||
      `CHAT-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    const issueSummary = sanitizeString(body.issue_summary, 2000);
    const actionPerformed = sanitizeString(body.action_performed, 2000);
    const notes = sanitizeString(body.notes, 2000);
    const outcomeStatus = sanitizeString(
      body.outcome_status,
      20
    ) as HumanOutcomeStatus;
    const verified = Boolean(body.verified);

    if (!issueSummary || issueSummary.length < 5) {
      return res.status(400).json({ error: 'Issue summary is required.' });
    }
    if (!actionPerformed || actionPerformed.length < 5) {
      return res.status(400).json({ error: 'Action performed is required.' });
    }
    if (!VALID_OUTCOMES.includes(outcomeStatus)) {
      return res.status(400).json({
        error: 'outcome_status must be resolved, unresolved, or escalated.',
      });
    }

    try {
      const retained = await retainChatExperience({
        caseId,
        issueSummary,
        actionPerformed,
        outcomeStatus,
        verified: outcomeStatus === 'resolved' ? verified : false,
        notes: notes || 'Confirmed in chat session.',
      });
      return res.json({
        success: true,
        case_id: caseId,
        bank_id: retained.bankId,
        document_id: retained.documentId,
        items_count: retained.itemsCount,
      });
    } catch (err) {
      const classified = classifyHindsightError(err);
      return res.status(classified.statusCode).json({
        error: classified.message,
        code: classified.code,
      });
    }
  });

  // 7. Search Hindsight memories via natural-language recall
  app.post('/api/memories/recall', async (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const query = sanitizeString(body?.query, 1000);
    if (!query) {
      return res.status(400).json({ error: 'A query is required.' });
    }

    try {
      const { bankId, results } = await recallSupportMemories(query);
      return res.json({
        bank_id: bankId,
        query,
        count: results.length,
        results,
      });
    } catch (err) {
      const classified = classifyHindsightError(err);
      return res.status(classified.statusCode).json({
        error: classified.message,
        code: classified.code,
      });
    }
  });

  // 8. Browse stored Hindsight memories
  app.get('/api/memories/list', async (_req, res) => {
    try {
      const data = await listStoredMemories(40);
      return res.json(data);
    } catch (err) {
      const classified = classifyHindsightError(err);
      return res.status(classified.statusCode).json({
        error: classified.message,
        code: classified.code,
      });
    }
  });

  // 9. Reflect higher-level patterns using Hindsight reflect() + LLM structuring
  app.post('/api/memories/reflect', async (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const query =
      sanitizeString(body?.query, 1500) ||
      'Identify recurring payment-related and platform support issues, previously verified successful resolutions, unsuccessful approaches to avoid, product/version trends, and customer frustration patterns.';

    try {
      const reflection = await reflectSupportPatterns(query);
      let verified_findings: string[] = [];
      let ai_interpretations: string[] = [];

      const llmCfg = getLlmConfig();
      if (llmCfg.configured && reflection.text) {
        try {
          const split = await structureReflectionWithLlm(
            reflection.text,
            reflection.basedOnMemories
          );
          verified_findings = split.verified_findings;
          ai_interpretations = split.ai_interpretations;
        } catch {
          ai_interpretations = [reflection.text];
        }
      } else {
        ai_interpretations = [reflection.text];
      }

      return res.json({
        prompt: query,
        raw_reflection: reflection.text,
        verified_findings,
        ai_interpretations,
        based_on_memories: reflection.basedOnMemories,
        disclaimer:
          'Verified findings are anchored to stored human-confirmed outcomes; AI interpretations summarize cross-ticket patterns synthesized by Hindsight reflect().',
      });
    } catch (err) {
      const classified = classifyHindsightError(err);
      return res.status(classified.statusCode).json({
        error: classified.message,
        code: classified.code,
      });
    }
  });

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      const msg = err instanceof Error ? err.message : 'Internal server error';
      res.status(500).json({ error: msg });
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ResolveIQ server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ResolveIQ server:', err);
  process.exit(1);
});
