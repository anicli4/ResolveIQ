import type {
  HealthStatusResponse,
  HumanOutcomeStatus,
  RecalledMemoryItem,
  ReflectInsightResponse,
} from '../shared/types';

export class ApiError extends Error {
  status: number;
  code?: string;
  hindsightDisconnected?: boolean;

  constructor(
    message: string,
    status: number,
    code?: string,
    hindsightDisconnected?: boolean
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.hindsightDisconnected = hindsightDisconnected;
  }
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      signal: options?.signal ?? AbortSignal.timeout(65000),
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new ApiError('Request timed out waiting for server response.', 504, 'TIMEOUT');
    }
    throw new ApiError(
      'Unable to reach the ResolveIQ backend server. Check that the server is running.',
      503,
      'NETWORK_ERROR'
    );
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response
  }

  if (!res.ok) {
    const msg =
      typeof data.error === 'string' && data.error
        ? data.error
        : `Request failed with HTTP ${res.status}`;
    throw new ApiError(
      msg,
      res.status,
      typeof data.code === 'string' ? data.code : undefined,
      Boolean(data.hindsightDisconnected)
    );
  }

  return data as T;
}

export function fetchHealth(): Promise<HealthStatusResponse> {
  return requestJson<HealthStatusResponse>('/api/health');
}

export function setupMemoryBank(): Promise<{
  status: 'existing' | 'created';
  bankId: string;
  name: string;
  disposition: { skepticism: number; literalism: number; empathy: number };
}> {
  return requestJson('/api/setup/bank', { method: 'POST' });
}

export function seedDemoMemories(): Promise<{
  success: boolean;
  synthetic_demo: boolean;
  bankId: string;
  newlySeeded: string[];
  alreadyPresent: string[];
  totalDemoCases: number;
}> {
  return requestJson('/api/demo/seed', { method: 'POST' });
}

export function sendChatMessage(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  model?: string;
}): Promise<{
  reply: string;
  model: string;
  provider?: 'axforge' | 'groq';
  memory_enabled: boolean;
  bank_id: string;
  recalled_memories: RecalledMemoryItem[];
  retained_document_id: string | null;
  retain_warning?: string | null;
}> {
  return requestJson('/api/chat', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function retainChatOutcome(params: {
  case_id?: string;
  issue_summary: string;
  action_performed: string;
  outcome_status: HumanOutcomeStatus;
  verified: boolean;
  notes: string;
}): Promise<{
  success: boolean;
  case_id: string;
  bank_id: string;
  document_id: string;
  items_count: number;
}> {
  return requestJson('/api/chat/retain', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function recallMemories(query: string): Promise<{
  bank_id: string;
  query: string;
  count: number;
  results: RecalledMemoryItem[];
}> {
  return requestJson('/api/memories/recall', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
}

export function listBankMemories(): Promise<{
  bankId: string;
  total: number;
  items: RecalledMemoryItem[];
}> {
  return requestJson('/api/memories/list');
}

export function reflectInsights(query?: string): Promise<ReflectInsightResponse> {
  return requestJson('/api/memories/reflect', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
}
