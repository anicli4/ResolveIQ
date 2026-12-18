export type IssueCategory =
  | 'Payment'
  | 'Order Sync'
  | 'Authentication'
  | 'Refund'
  | 'Delivery'
  | 'Other';

export type TicketPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export type CommunicationChannel =
  | 'Email'
  | 'Live Chat'
  | 'In-App Support'
  | 'Phone';

export type HistoricalResolutionStatus = 'resolved' | 'failed' | 'unresolved';

export type HumanOutcomeStatus = 'resolved' | 'unresolved' | 'escalated';

export interface HistoricalCase {
  ticket_id: string;
  customer_ref: string;
  product: string;
  product_version: string;
  issue_category: IssueCategory;
  issue_description: string;
  attempted_actions: string;
  resolution_status: HistoricalResolutionStatus;
  resolution_notes: string;
  resolution_verified: boolean;
  customer_feedback: string;
  synthetic_demo: true;
}

export interface SupportTicketInput {
  ticket_id?: string;
  customer_id: string;
  product: string;
  product_version: string;
  issue_category: IssueCategory;
  priority: TicketPriority;
  channel: CommunicationChannel;
  previous_actions: string;
  issue_description: string;
}

export interface RecalledMemoryItem {
  id: string;
  text: string;
  type: string;
  context: string | null;
  document_id: string | null;
  ticket_id: string | null;
  outcome_classification: string | null;
  verified: boolean | null;
  synthetic_demo: boolean;
  metadata: Record<string, string>;
  tags: string[];
  occurred_start: string | null;
  mentioned_at: string | null;
  score: number | null;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  memory_enabled?: boolean;
  recalled_memories?: RecalledMemoryItem[];
  model?: string;
  provider?: 'axforge' | 'groq';
  retained_document_id?: string | null;
  retain_warning?: string | null;
}

export type HindsightErrorCode =
  | 'MISSING_API_KEY'
  | 'INVALID_API_KEY'
  | 'INSUFFICIENT_CREDITS'
  | 'BANK_NOT_FOUND'
  | 'INVALID_REQUEST'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'UNKNOWN_ERROR';

export interface HealthStatusResponse {
  llm: {
    configured: boolean;
    primary: 'axforge' | 'groq';
    axforge: {
      configured: boolean;
      baseUrl: string;
      model: string;
    };
    groq: {
      configured: boolean;
      model: string;
    };
    availableAxForgeModels: Array<{ id: string; label: string }>;
  };
  hindsight: {
    configured: boolean;
    connected: boolean;
    baseUrl: string;
    bankId: string;
    bankExists: boolean;
    apiVersion: string | null;
    totalMemories: number | null;
    seededDemoCount: number | null;
    seededDemoTotal: number;
    errorCode: HindsightErrorCode | null;
    errorMessage: string | null;
  };
}

export interface MemoryActivityEvent {
  id: string;
  timestamp: string;
  operation: 'setup_bank' | 'seed' | 'recall' | 'retain' | 'reflect' | 'chat';
  summary: string;
  status: 'success' | 'warning' | 'error';
  details?: string;
}

export interface ReflectInsightResponse {
  prompt: string;
  raw_reflection: string;
  verified_findings: string[];
  ai_interpretations: string[];
  based_on_memories: Array<{
    id: string;
    text: string;
    type?: string;
    context?: string | null;
  }>;
  disclaimer: string;
}
