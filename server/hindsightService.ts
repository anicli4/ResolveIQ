import { HindsightClient, HindsightError } from '@vectorize-io/hindsight-client';
import type {
  HealthStatusResponse,
  HindsightErrorCode,
  HistoricalCase,
  HumanOutcomeStatus,
  RecalledMemoryItem,
  SupportTicketInput,
} from '../src/shared/types';
import { SYNTHETIC_HISTORICAL_CASES } from '../src/shared/demoDataset';

const DEFAULT_BASE_URL = 'https://api.hindsight.ai';
const DEFAULT_BANK_ID = 'knoiq-support';
const DEMO_DOC_PREFIX = 'resolveiq-demo-';

export const BANK_DISPLAY_NAME = 'ResolveIQ Support Intelligence';
export const BANK_BACKGROUND =
  'This memory bank retains and recalls historical customer support issues, troubleshooting attempts, verified resolutions, failed solutions, product context and recurring organizational support patterns.';

export interface ClassifiedHindsightError {
  statusCode: number;
  code: HindsightErrorCode;
  message: string;
}

export function getHindsightConfig() {
  const apiKey = process.env.HINDSIGHT_API_KEY?.trim() || '';
  const baseUrl = process.env.HINDSIGHT_BASE_URL?.trim() || DEFAULT_BASE_URL;
  const bankId = process.env.HINDSIGHT_BANK_ID?.trim() || DEFAULT_BANK_ID;
  return {
    apiKey,
    baseUrl,
    bankId,
    configured: apiKey.length > 0,
  };
}

function createHindsightClient(): {
  client: HindsightClient;
  bankId: string;
  baseUrl: string;
} {
  const { apiKey, baseUrl, bankId, configured } = getHindsightConfig();
  if (!configured) {
    throw new HindsightConfigError(
      'HINDSIGHT_API_KEY is not configured on the server.',
      400,
      'MISSING_API_KEY'
    );
  }
  const client = new HindsightClient({
    baseUrl,
    apiKey,
    maxAttempts: 2,
  });
  return { client, bankId, baseUrl };
}

export class HindsightConfigError extends Error {
  statusCode: number;
  code: HindsightErrorCode;
  constructor(message: string, statusCode: number, code: HindsightErrorCode) {
    super(message);
    this.name = 'HindsightConfigError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function sanitizeMessage(msg: string): string {
  const apiKey = process.env.HINDSIGHT_API_KEY?.trim();
  let clean = msg;
  if (apiKey && apiKey.length > 6) {
    clean = clean.split(apiKey).join('[REDACTED]');
  }
  clean = clean.replace(/Bearer\s+[A-Za-z0-9\-_.]+/gi, 'Bearer [REDACTED]');
  return clean;
}

export function classifyHindsightError(err: unknown): ClassifiedHindsightError {
  if (err instanceof HindsightConfigError) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
    };
  }

  if (err instanceof DOMException && err.name === 'TimeoutError') {
    return {
      statusCode: 504,
      code: 'TIMEOUT',
      message: 'Hindsight API request timed out. Please retry in a moment.',
    };
  }

  if (err instanceof HindsightError) {
    const rawMsg = sanitizeMessage(err.message || '');
    const lower = rawMsg.toLowerCase();
    const sc = err.statusCode;

    if (sc === 401 || sc === 403 || lower.includes('unauthorized') || lower.includes('invalid api key')) {
      return {
        statusCode: 401,
        code: 'INVALID_API_KEY',
        message: 'Hindsight API key is invalid or unauthorized. Verify HINDSIGHT_API_KEY in server secrets.',
      };
    }

    if (
      sc === 402 ||
      lower.includes('credit') ||
      lower.includes('quota') ||
      lower.includes('insufficient') ||
      lower.includes('billing')
    ) {
      return {
        statusCode: 402,
        code: 'INSUFFICIENT_CREDITS',
        message: 'Hindsight account has insufficient credits or exceeded quota.',
      };
    }

    if (sc === 404) {
      return {
        statusCode: 404,
        code: 'BANK_NOT_FOUND',
        message: 'Configured Hindsight memory bank does not exist yet. Initialize the bank in Settings.',
      };
    }

    if (sc === 400 || sc === 422) {
      return {
        statusCode: 400,
        code: 'INVALID_REQUEST',
        message: `Hindsight rejected the request (check HINDSIGHT_BANK_ID or payload): ${rawMsg}`,
      };
    }

    if (sc === 429 || sc === 503) {
      return {
        statusCode: sc,
        code: 'RATE_LIMITED',
        message: 'Hindsight API is currently rate-limited or busy. Please retry shortly.',
      };
    }

    return {
      statusCode: sc && sc >= 400 ? sc : 502,
      code: 'UNKNOWN_ERROR',
      message: `Hindsight API error: ${rawMsg}`,
    };
  }

  const rawMsg = err instanceof Error ? sanitizeMessage(err.message) : 'Unexpected Hindsight failure';
  const lower = rawMsg.toLowerCase();

  if (lower.includes('timeout') || lower.includes('aborted')) {
    return {
      statusCode: 504,
      code: 'TIMEOUT',
      message: 'Connection to Hindsight timed out.',
    };
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('network')
  ) {
    return {
      statusCode: 503,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach Hindsight Cloud endpoint. Verify HINDSIGHT_BASE_URL and network access.',
    };
  }

  return {
    statusCode: 500,
    code: 'UNKNOWN_ERROR',
    message: rawMsg,
  };
}

export async function checkHindsightHealth(): Promise<HealthStatusResponse['hindsight']> {
  const { configured, baseUrl, bankId } = getHindsightConfig();
  const seededDemoTotal = SYNTHETIC_HISTORICAL_CASES.length;

  if (!configured) {
    return {
      configured: false,
      connected: false,
      baseUrl,
      bankId,
      bankExists: false,
      apiVersion: null,
      totalMemories: null,
      seededDemoCount: null,
      seededDemoTotal,
      errorCode: 'MISSING_API_KEY',
      errorMessage: 'HINDSIGHT_API_KEY is missing. Add it in server secrets to connect Hindsight Cloud.',
    };
  }

  try {
    const { client } = createHindsightClient();
    const version = await client.getVersion({ signal: AbortSignal.timeout(10000) });

    let bankExists = false;
    let totalMemories: number | null = null;
    let seededDemoCount: number | null = null;

    try {
      await client.getBankConfig(bankId, { signal: AbortSignal.timeout(10000) });
      bankExists = true;
    } catch (bankErr) {
      const classified = classifyHindsightError(bankErr);
      if (classified.code !== 'BANK_NOT_FOUND') {
        throw bankErr;
      }
      bankExists = false;
    }

    if (bankExists) {
      try {
        const memList = await client.listMemories(bankId, {
          limit: 1,
          signal: AbortSignal.timeout(10000),
        });
        totalMemories = memList.total;
      } catch {
        totalMemories = null;
      }

      try {
        const docs = await client.listDocuments(bankId, {
          limit: 100,
          signal: AbortSignal.timeout(10000),
        });
        const docIds = new Set(docs.items.map((d) => d.id));
        seededDemoCount = SYNTHETIC_HISTORICAL_CASES.filter((c) =>
          docIds.has(`${DEMO_DOC_PREFIX}${c.ticket_id}`)
        ).length;
      } catch {
        seededDemoCount = null;
      }
    }

    return {
      configured: true,
      connected: true,
      baseUrl,
      bankId,
      bankExists,
      apiVersion: version.api_version ?? null,
      totalMemories,
      seededDemoCount,
      seededDemoTotal,
      errorCode: null,
      errorMessage: null,
    };
  } catch (err) {
    const classified = classifyHindsightError(err);
    return {
      configured: true,
      connected: false,
      baseUrl,
      bankId,
      bankExists: false,
      apiVersion: null,
      totalMemories: null,
      seededDemoCount: null,
      seededDemoTotal,
      errorCode: classified.code,
      errorMessage: classified.message,
    };
  }
}

const ensuredBankKeys = new Set<string>();

async function ensureBankExists(forceRefresh = false): Promise<void> {
  const { baseUrl, bankId } = getHindsightConfig();
  const cacheKey = `${baseUrl}::${bankId}`;
  if (!forceRefresh && ensuredBankKeys.has(cacheKey)) {
    return;
  }
  await initializeOrVerifyBank();
  ensuredBankKeys.add(cacheKey);
}

export async function initializeOrVerifyBank(): Promise<{
  status: 'existing' | 'created';
  bankId: string;
  name: string;
  disposition: { skepticism: number; literalism: number; empathy: number };
}> {
  const { client, bankId, baseUrl } = createHindsightClient();
  const cacheKey = `${baseUrl}::${bankId}`;

  // Check whether the configured bank already exists first; never overwrite an existing bank.
  try {
    const existingConfig = await client.getBankConfig(bankId, {
      signal: AbortSignal.timeout(12000),
    });
    ensuredBankKeys.add(cacheKey);
    const cfg = existingConfig.config || {};
    return {
      status: 'existing',
      bankId,
      name: BANK_DISPLAY_NAME,
      disposition: {
        skepticism: Number(cfg.disposition_skepticism ?? 4),
        literalism: Number(cfg.disposition_literalism ?? 5),
        empathy: Number(cfg.disposition_empathy ?? 4),
      },
    };
  } catch (err) {
    const classified = classifyHindsightError(err);
    if (classified.code !== 'BANK_NOT_FOUND') {
      throw err;
    }
  }

  await client.createBank(bankId, {
    name: BANK_DISPLAY_NAME,
    background: BANK_BACKGROUND,
    reflectMission: BANK_BACKGROUND,
    retainMission:
      'Retain structured customer support incident experiences including ticket ID, product and version, problem description, attempted actions, whether actions succeeded or failed and why, and whether the outcome was verified by a human.',
    dispositionSkepticism: 4,
    dispositionLiteralism: 5,
    dispositionEmpathy: 4,
    enableObservations: true,
    signal: AbortSignal.timeout(15000),
  });
  ensuredBankKeys.add(cacheKey);

  return {
    status: 'created',
    bankId,
    name: BANK_DISPLAY_NAME,
    disposition: { skepticism: 4, literalism: 5, empathy: 4 },
  };
}

function formatSyntheticCaseMemory(c: HistoricalCase): string {
  const outcomeHeading =
    c.resolution_status === 'resolved' && c.resolution_verified
      ? 'VERIFIED SUCCESSFUL RESOLUTION'
      : c.resolution_status === 'failed'
        ? 'UNSUCCESSFUL / FAILED ACTION (DO NOT REPEAT)'
        : 'UNRESOLVED CASE (OUTCOME NOT VERIFIED)';

  return [
    `Ticket ${c.ticket_id} [Synthetic Demo Data - NexaCart]`,
    `Product: ${c.product} v${c.product_version} | Category: ${c.issue_category} | Customer Ref: ${c.customer_ref}`,
    `Problem: ${c.issue_description}`,
    `Actions Attempted: ${c.attempted_actions}`,
    `Outcome Classification: ${outcomeHeading} (status=${c.resolution_status}, verified=${c.resolution_verified ? 'Yes' : 'No'})`,
    `Resolution Notes: ${c.resolution_notes}`,
    `Customer Feedback: ${c.customer_feedback}`,
  ].join('\n');
}

export async function seedSyntheticMemories(): Promise<{
  bankId: string;
  newlySeeded: string[];
  alreadyPresent: string[];
  totalDemoCases: number;
}> {
  const { client, bankId } = createHindsightClient();

  // Ensure bank exists without overwriting if already present
  await initializeOrVerifyBank();

  const existingDocs = await client.listDocuments(bankId, {
    limit: 100,
    signal: AbortSignal.timeout(15000),
  });
  const existingIds = new Set(existingDocs.items.map((d) => d.id));

  const newlySeeded: string[] = [];
  const alreadyPresent: string[] = [];

  for (const item of SYNTHETIC_HISTORICAL_CASES) {
    const docId = `${DEMO_DOC_PREFIX}${item.ticket_id}`;
    if (existingIds.has(docId)) {
      alreadyPresent.push(item.ticket_id);
      continue;
    }

    await client.retain(bankId, formatSyntheticCaseMemory(item), {
      documentId: docId,
      context: `NexaCart synthetic support case ${item.ticket_id} (${item.issue_category} - ${item.product} ${item.product_version})`,
      metadata: {
        ticket_id: item.ticket_id,
        customer_ref: item.customer_ref,
        product: item.product,
        product_version: item.product_version,
        issue_category: item.issue_category,
        outcome_status: item.resolution_status,
        resolution_verified: String(item.resolution_verified),
        synthetic_demo: 'true',
      },
      tags: [
        'source:synthetic_demo',
        `category:${item.issue_category.toLowerCase().replace(/\s+/g, '_')}`,
        `outcome:${item.resolution_status}`,
        `verified:${item.resolution_verified ? 'yes' : 'no'}`,
      ],
      updateMode: 'replace',
      signal: AbortSignal.timeout(25000),
    });

    newlySeeded.push(item.ticket_id);
  }

  return {
    bankId,
    newlySeeded,
    alreadyPresent,
    totalDemoCases: SYNTHETIC_HISTORICAL_CASES.length,
  };
}

function normalizeRecallResult(item: {
  id: string;
  text: string;
  type?: string | null;
  context?: string | null;
  document_id?: string | null;
  metadata?: Record<string, string> | null;
  tags?: Array<string> | null;
  occurred_start?: string | null;
  mentioned_at?: string | null;
  scores?: { final?: number | null; semantic?: number | null } | null;
}): RecalledMemoryItem {
  const metadata = item.metadata ?? {};
  const ticketMatch = item.text.match(/\bTicket\s+(T\d+|REQ-[A-Z0-9-]+)\b/i);
  const ticketId = metadata.ticket_id || (ticketMatch ? ticketMatch[1] : null);

  let outcomeClassification: string | null = metadata.outcome_status || null;
  if (!outcomeClassification) {
    const lower = item.text.toLowerCase();
    if (lower.includes('unsuccessful') || lower.includes('failed')) {
      outcomeClassification = 'failed';
    } else if (lower.includes('unresolved')) {
      outcomeClassification = 'unresolved';
    } else if (lower.includes('resolved') || lower.includes('successful') || lower.includes('outcome verified')) {
      outcomeClassification = 'resolved';
    }
  }

  let verified: boolean | null = null;
  if (metadata.resolution_verified === 'true') verified = true;
  else if (metadata.resolution_verified === 'false') verified = false;
  else if (item.text.toLowerCase().includes('outcome verified')) verified = true;

  const syntheticDemo =
    metadata.synthetic_demo === 'true' ||
    Boolean(item.document_id?.startsWith(DEMO_DOC_PREFIX)) ||
    Boolean(item.tags?.includes('source:synthetic_demo'));

  return {
    id: item.id,
    text: item.text,
    type: item.type || 'experience',
    context: item.context ?? null,
    document_id: item.document_id ?? null,
    ticket_id: ticketId,
    outcome_classification: outcomeClassification,
    verified,
    synthetic_demo: syntheticDemo,
    metadata,
    tags: item.tags ?? [],
    occurred_start: item.occurred_start ?? null,
    mentioned_at: item.mentioned_at ?? null,
    score:
      typeof item.scores?.final === 'number'
        ? item.scores.final
        : typeof item.scores?.semantic === 'number'
          ? item.scores.semantic
          : null,
  };
}

export async function recallSupportMemories(query: string): Promise<{
  bankId: string;
  results: RecalledMemoryItem[];
}> {
  await ensureBankExists();
  const { client, bankId } = createHindsightClient();

  const runRecall = () =>
    client.recall(bankId, query, {
      budget: 'mid',
      maxTokens: 4096,
      includeEntities: true,
      signal: AbortSignal.timeout(20000),
    });

  let response;
  try {
    response = await runRecall();
  } catch (err) {
    if (classifyHindsightError(err).code === 'BANK_NOT_FOUND') {
      await ensureBankExists(true);
      response = await runRecall();
    } else {
      throw err;
    }
  }

  const results = (response.results || []).map((r) => normalizeRecallResult(r));
  return { bankId, results };
}

export async function listStoredMemories(limit = 30): Promise<{
  bankId: string;
  total: number;
  items: RecalledMemoryItem[];
}> {
  await ensureBankExists();
  const { client, bankId } = createHindsightClient();
  const res = await client.listMemories(bankId, {
    limit,
    signal: AbortSignal.timeout(15000),
  });

  const items: RecalledMemoryItem[] = (res.items || []).map((m) => {
    const stringMeta: Record<string, string> = {};
    if (m.metadata && typeof m.metadata === 'object') {
      for (const [k, v] of Object.entries(m.metadata)) {
        if (v !== undefined && v !== null) {
          stringMeta[k] = String(v);
        }
      }
    }
    return normalizeRecallResult({
      id: m.id,
      text: m.text || '',
      type: m.fact_type ?? 'experience',
      context: m.context ?? null,
      document_id: m.document_id ?? null,
      metadata: stringMeta,
      tags: m.tags ?? [],
      occurred_start: m.occurred_start ?? null,
      mentioned_at: m.mentioned_at ?? null,
    });
  });

  return { bankId, total: res.total ?? items.length, items };
}

export async function retainVerifiedOutcome(params: {
  ticketId: string;
  ticket: SupportTicketInput;
  resolutionStatus: HumanOutcomeStatus;
  actualActionPerformed: string;
  resolutionNotes: string;
  resolutionVerified: boolean;
  customerFeedback: string;
}): Promise<{
  bankId: string;
  documentId: string;
  itemsCount: number;
}> {
  const { client, bankId } = createHindsightClient();
  const documentId = `resolveiq-ticket-${params.ticketId}`;

  // Duplicate submission guard
  const existingDoc = await client.getDocument(bankId, documentId, {
    signal: AbortSignal.timeout(10000),
  });
  if (existingDoc) {
    throw new HindsightConfigError(
      `An outcome for ticket ${params.ticketId} has already been retained in Hindsight (${documentId}).`,
      409,
      'INVALID_REQUEST'
    );
  }

  const isVerifiedSuccess =
    params.resolutionStatus === 'resolved' && params.resolutionVerified === true;

  const outcomeLabel = isVerifiedSuccess
    ? 'VERIFIED SUCCESSFUL RESOLUTION'
    : params.resolutionStatus === 'escalated'
      ? 'ESCALATED / PENDING ENGINEERING OR SPECIALIST REVIEW'
      : 'UNRESOLVED / UNVERIFIED OUTCOME';

  const memoryText = [
    `Ticket ${params.ticketId}: Support investigation for ${params.ticket.product} v${params.ticket.product_version} (${params.ticket.issue_category}, Priority: ${params.ticket.priority}).`,
    `Customer Ref: ${params.ticket.customer_id} via ${params.ticket.channel}.`,
    `Reported Problem: ${params.ticket.issue_description}`,
    `Prior Attempted Actions: ${params.ticket.previous_actions || 'None reported'}`,
    `Actual Action Performed by Support Representative: ${params.actualActionPerformed}`,
    `Outcome Classification: ${outcomeLabel} (status=${params.resolutionStatus}, verified=${params.resolutionVerified ? 'Yes' : 'No'}).`,
    `Resolution Notes: ${params.resolutionNotes}`,
    params.customerFeedback ? `Customer Feedback: ${params.customerFeedback}` : '',
    isVerifiedSuccess ? 'Outcome verified.' : 'Outcome not marked as verified success.',
  ]
    .filter(Boolean)
    .join('\n');

  const res = await client.retain(bankId, memoryText, {
    documentId,
    timestamp: new Date(),
    context: `Human-verified support outcome for ticket ${params.ticketId} (${params.ticket.issue_category} on ${params.ticket.product} ${params.ticket.product_version})`,
    metadata: {
      ticket_id: params.ticketId,
      customer_ref: params.ticket.customer_id,
      product: params.ticket.product,
      product_version: params.ticket.product_version,
      issue_category: params.ticket.issue_category,
      outcome_status: params.resolutionStatus,
      resolution_verified: String(params.resolutionVerified),
      synthetic_demo: 'false',
    },
    tags: [
      'source:live_session',
      `category:${params.ticket.issue_category.toLowerCase().replace(/\s+/g, '_')}`,
      `outcome:${params.resolutionStatus}`,
      `verified:${params.resolutionVerified ? 'yes' : 'no'}`,
    ],
    updateMode: 'replace',
    signal: AbortSignal.timeout(25000),
  });

  return {
    bankId,
    documentId,
    itemsCount: res.items_count,
  };
}

export async function reflectSupportPatterns(query: string): Promise<{
  bankId: string;
  text: string;
  basedOnMemories: Array<{ id: string; text: string; type?: string; context?: string | null }>;
}> {
  await ensureBankExists();
  const { client, bankId } = createHindsightClient();
  const res = await client.reflect(bankId, query, {
    budget: 'mid',
    context:
      'Analyze NexaCart customer support history. Separate verified outcomes from unverified or failed attempts. Highlight recurring product/version patterns and customer frustration drivers.',
    includeFacts: true,
    signal: AbortSignal.timeout(30000),
  });

  const basedOnMemories = (res.based_on?.memories || []).map((m, idx) => ({
    id: m.id || `memory-${idx + 1}`,
    text: m.text,
    type: m.type ?? undefined,
    context: m.context ?? null,
  }));

  return {
    bankId,
    text: res.text,
    basedOnMemories,
  };
}

export async function retainChatExperience(params: {
  caseId: string;
  issueSummary: string;
  actionPerformed: string;
  outcomeStatus: HumanOutcomeStatus;
  verified: boolean;
  notes: string;
}): Promise<{ bankId: string; documentId: string; itemsCount: number }> {
  await ensureBankExists();
  const { client, bankId } = createHindsightClient();
  const documentId = `resolveiq-chat-${params.caseId}`;

  const existingDoc = await client.getDocument(bankId, documentId, {
    signal: AbortSignal.timeout(10000),
  });
  if (existingDoc) {
    throw new HindsightConfigError(
      `Experience ${params.caseId} has already been retained in Hindsight (${documentId}).`,
      409,
      'INVALID_REQUEST'
    );
  }

  const isVerifiedSuccess = params.outcomeStatus === 'resolved' && params.verified;
  const outcomeLabel = isVerifiedSuccess
    ? 'VERIFIED SUCCESSFUL RESOLUTION'
    : params.outcomeStatus === 'escalated'
      ? 'ESCALATED / PENDING REVIEW'
      : 'UNRESOLVED / UNVERIFIED OUTCOME';

  const content = [
    `Case ${params.caseId}: ${params.issueSummary}`,
    `Action Performed: ${params.actionPerformed}`,
    `Outcome Classification: ${outcomeLabel} (status=${params.outcomeStatus}, verified=${params.verified ? 'Yes' : 'No'}).`,
    `Notes: ${params.notes}`,
    isVerifiedSuccess ? 'Outcome verified.' : 'Outcome not marked as verified success.',
  ].join('\n');

  const res = await client.retain(bankId, content, {
    documentId,
    timestamp: new Date(),
    context: `Chat-confirmed support experience ${params.caseId}`,
    metadata: {
      ticket_id: params.caseId,
      outcome_status: params.outcomeStatus,
      resolution_verified: String(params.verified),
      source: 'chat_session',
    },
    tags: [
      'source:chat_session',
      `outcome:${params.outcomeStatus}`,
      `verified:${params.verified ? 'yes' : 'no'}`,
    ],
    updateMode: 'replace',
    signal: AbortSignal.timeout(25000),
  });

  return {
    bankId,
    documentId,
    itemsCount: res.items_count,
  };
}

export async function retainChatTurn(params: {
  turnId: string;
  userMessage: string;
  assistantReply: string;
  model: string;
}): Promise<{ bankId: string; documentId: string; itemsCount: number }> {
  await ensureBankExists();
  const { client, bankId } = createHindsightClient();
  const documentId = `resolveiq-turn-${params.turnId}`;

  const content = [
    `Chat Turn ${params.turnId}:`,
    `User Query: ${params.userMessage.slice(0, 2000)}`,
    `Assistant Response: ${params.assistantReply.slice(0, 3000)}`,
  ].join('\n');

  const res = await client.retain(bankId, content, {
    documentId,
    timestamp: new Date(),
    context: 'Chat conversation turn',
    async: true,
    metadata: {
      source: 'chat_auto',
      model: params.model,
      turn_id: params.turnId,
    },
    tags: ['source:chat_auto'],
    updateMode: 'replace',
    signal: AbortSignal.timeout(15000),
  });

  return {
    bankId,
    documentId,
    itemsCount: res.items_count,
  };
}


