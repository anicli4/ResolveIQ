import type { ChatMessage, MemoryActivityEvent } from '../shared/types';

const CHAT_STORAGE_KEY = 'resolveiq_chat_messages_v1';
const ACTIVITY_STORAGE_KEY = 'resolveiq_memory_activity_v1';

export function loadChatMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveChatMessages(messages: ChatMessage[]): void {
  try {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-60)));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearChatMessages(): void {
  try {
    localStorage.removeItem(CHAT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function loadMemoryActivity(): MemoryActivityEvent[] {
  try {
    const raw = localStorage.getItem(ACTIVITY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMemoryActivity(events: MemoryActivityEvent[]): void {
  try {
    localStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(events.slice(0, 40)));
  } catch {
    // Ignore
  }
}

const MODEL_STORAGE_KEY = 'resolveiq_selected_model_v1';

export function loadSelectedModel(): string {
  try {
    return localStorage.getItem(MODEL_STORAGE_KEY)?.trim() || '';
  } catch {
    return '';
  }
}

export function saveSelectedModel(model: string): void {
  try {
    if (model.trim()) {
      localStorage.setItem(MODEL_STORAGE_KEY, model.trim());
    } else {
      localStorage.removeItem(MODEL_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}
