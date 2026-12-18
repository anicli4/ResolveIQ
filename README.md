# ResolveIQ — Experience-Based Customer Support Intelligence

> **"Most support systems remember tickets. ResolveIQ remembers what teams learned from resolving them."**

## Project Overview

ResolveIQ is an evidence-based customer support resolution intelligence agent built with **Gemini** (via the `@google/genai` Interactions API) and **Hindsight Cloud** (via `@vectorize-io/hindsight-client`).

Instead of treating every incoming support ticket as an isolated prompt or relying on raw chat transcripts, ResolveIQ maintains an **outcome-aware organizational memory bank** (`resolveiq-support`). It recalls what happened in past cases, which actions succeeded, which troubleshooting steps failed and why, and whether outcomes were verified by a human representative.

## Problem Statement

Customer support teams repeatedly encounter recurring technical and billing issues (such as delayed payment gateway webhooks, duplicate authorization charges, expired SSO tokens, and carrier API rate limits). Previous troubleshooting attempts and verified resolutions remain scattered across closed tickets, causing repetitive investigations, inconsistent recommendations, and repeated mistakes.

## Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide icons (`src/`). Lightweight demo session history and memory activity logs are persisted in browser `localStorage` and clearly distinguished from Hindsight's persistent memory.
- **Backend**: Node.js + Express (`server.ts`, `server/hindsightService.ts`, `server/geminiService.ts`) serving Vite in development and static assets in production. All API keys remain strictly server-side.
- **Reasoning Layer (`server/geminiService.ts`)**: Single orchestrated Gemini agent using `ai.interactions.create` with structured JSON schemas for ticket classification, search query formulation, evidence comparison, safe recommendation generation, and customer response drafting. Customer ticket inputs are isolated inside `<untrusted_ticket_data>` boundaries to prevent prompt injection.
- **Memory Layer (`server/hindsightService.ts`)**: Hindsight Cloud SDK (`@vectorize-io/hindsight-client`) providing bank verification/initialization (`createBank`, `getBankConfig`), experience retention (`retain`), semantic/hybrid retrieval (`recall`), and cross-case pattern synthesis (`reflect`).

## Hindsight Integration

ResolveIQ connects to Hindsight Cloud using the official TypeScript SDK:

1. **Bank Initialization (`POST /api/setup/bank`)**: Verifies whether `resolveiq-support` exists via `getBankConfig`. If absent, initializes it via `createBank` with disposition (`skepticism: 4`, `literalism: 5`, `empathy: 4`) and support-focused `retainMission` / `reflectMission`. Never overwrites an existing bank.
2. **Idempotent Demo Seeding (`POST /api/demo/seed`)**: Seeds 10 synthetic NexaCart support cases (`T001`–`T010`, including verified successes, verified failures like repeating payment in `T002`, and unresolved tickets) using deterministic `documentId`s (`resolveiq-demo-T001`..`T010`).
3. **Recall (`POST /api/tickets/analyze`, `POST /api/memories/recall`)**: Queries `hindsight.recall()` and feeds exact recalled memories into Gemini. Explicitly reports `"No relevant historical memories found"` if empty.
4. **Retain (`POST /api/tickets/outcome`)**: Stores human-verified outcomes (`Resolved`, `Unresolved`, `Escalated`) via `hindsight.retain()` with metadata and tags, guarding against duplicate submissions (`409 Conflict`). Proposed recommendations are never retained automatically as successful resolutions.
5. **Reflect (`POST /api/memories/reflect`)**: Calls `hindsight.reflect()` to surface recurring issues, verified successes, failed actions, product/version trends, and customer frustration drivers, separating verified findings from AI interpretations.

## Environment Variables

Configure these server-side environment variables (see `.env.example`):

- `GEMINI_API_KEY`: Server-side Gemini API key (automatically injected in Google AI Studio Secrets).
- `GEMINI_MODEL`: Optional Gemini model override (defaults to `gemini-4-hydrogen`).
- `HINDSIGHT_API_KEY`: Required Hindsight Cloud API key.
- `HINDSIGHT_BASE_URL`: Hindsight endpoint (defaults to `https://api.hindsight.ai`).
- `HINDSIGHT_BANK_ID`: Memory bank ID (defaults to `resolveiq-support`).

## Setup Instructions

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `GEMINI_API_KEY` and `HINDSIGHT_API_KEY` in server environment / AI Studio Secrets.
3. Start the full-stack server on port 3000:
   ```bash
   npm run dev
   ```
4. Open **Settings** in the app to verify connectivity, initialize the `resolveiq-support` bank, and seed the 10 synthetic NexaCart demonstration cases.

## Demo Workflow (60–90 Seconds)

1. **Overview**: Review baseline synthetic cases `T001` (gateway reconciliation succeeded), `T002` (repeating payment failed and caused double charge), and `T003` (delayed confirmation resolved via reconciliation).
2. **New Investigation**: Load **Sample Ticket (C014)** (*"bank shows payment successful, app displays payment pending"*) and click **Analyze Ticket**.
3. **Verify Grounded Output**: Inspect Hindsight's recalled evidence (`T001`, `T002`, `T003`), see why ResolveIQ warns against repeating payment, and review the safe reconciliation recommendation.
4. **Memory ON vs. Memory OFF**: Click **Compare Memory ON vs OFF** to view stateless Gemini side by side against Hindsight-grounded Gemini (labeled as a controlled demonstration).
5. **Human Verification & Retain**: Record the actual action performed and confirm resolution in Section F to retain the experience in Hindsight.
6. **Test Subsequent Recall**: Click **Load Follow-Up Ticket (C019)** and run **Analyze Ticket** to observe the newly retained experience retrieved from Hindsight.

## Known Limitations

- Designed as a focused single-organization MVP using fictional NexaCart synthetic cases and browser `localStorage` for local session history.
- Requires valid server-side `HINDSIGHT_API_KEY` and `GEMINI_API_KEY` credentials; when Hindsight credentials are absent, the UI explicitly displays a disconnected state rather than fabricating memory results.
- Memory ON vs. Memory OFF is a controlled side-by-side demonstration, not a statistically validated benchmark.
