import {
  BrainCircuit,
  Database,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ChatPage } from './components/ChatPage';
import { InsightsPage } from './components/InsightsPage';
import { MemoryExplorerPage } from './components/MemoryExplorerPage';
import { type NavSection, OverviewPage } from './components/OverviewPage';
import { SettingsPage } from './components/SettingsPage';
import {
  fetchHealth,
  retainChatOutcome,
  sendChatMessage,
  setupMemoryBank,
} from './lib/api';
import {
  clearChatMessages,
  loadChatMessages,
  loadMemoryActivity,
  loadSelectedModel,
  saveChatMessages,
  saveMemoryActivity,
  saveSelectedModel,
} from './lib/storage';
import type {
  ChatMessage,
  HealthStatusResponse,
  HumanOutcomeStatus,
  MemoryActivityEvent,
} from './shared/types';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'memories', label: 'Memory Explorer', icon: Database },
  { id: 'insights', label: 'Learning & Insights', icon: BrainCircuit },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [section, setSection] = useState<NavSection>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [health, setHealth] = useState<HealthStatusResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);

  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatMessages());
  const [activity, setActivity] = useState<MemoryActivityEvent[]>(() =>
    loadMemoryActivity()
  );

  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>(() => loadSelectedModel());

  const [settingUpBank, setSettingUpBank] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const appendActivity = useCallback(
    (
      operation: MemoryActivityEvent['operation'],
      summary: string,
      status: MemoryActivityEvent['status'] = 'success',
      details?: string
    ) => {
      setActivity((prev) => {
        const next: MemoryActivityEvent[] = [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            timestamp: new Date().toISOString(),
            operation,
            summary,
            status,
            details,
          },
          ...prev,
        ].slice(0, 40);
        saveMemoryActivity(next);
        return next;
      });
    },
    []
  );

  const refreshHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const res = await fetchHealth();
      setHealth(res);
    } catch {
      // Preserve previous state
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const handleSetupBank = async () => {
    setSettingUpBank(true);
    setSettingsMsg(null);
    try {
      const res = await setupMemoryBank();
      const text =
        res.status === 'created'
          ? `Initialized bank "${res.bankId}".`
          : `Verified bank "${res.bankId}".`;
      setSettingsMsg({ type: 'success', text });
      appendActivity('setup_bank', text, 'success');
      await refreshHealth();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bank setup failed.';
      setSettingsMsg({ type: 'error', text: msg });
      appendActivity('setup_bank', 'Bank setup failed', 'error', msg);
    } finally {
      setSettingUpBank(false);
    }
  };

  const handleSelectModel = (model: string) => {
    setSelectedModel(model);
    saveSelectedModel(model);
  };

  const handleSendMessage = async (text: string) => {
    setSending(true);
    setChatError(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    };

    const historyForApi = messages.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => {
      const next = [...prev, userMsg];
      saveChatMessages(next);
      return next;
    });

    try {
      const res = await sendChatMessage({
        message: text,
        history: historyForApi,
        model: selectedModel || undefined,
      });

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        created_at: new Date().toISOString(),
        memory_enabled: true,
        recalled_memories: res.recalled_memories,
        model: res.model,
        provider: res.provider,
        retained_document_id: res.retained_document_id,
        retain_warning: res.retain_warning ?? null,
      };

      setMessages((prev) => {
        const next = [...prev, assistantMsg];
        saveChatMessages(next);
        return next;
      });

      appendActivity(
        'chat',
        res.retained_document_id
          ? `Recalled ${res.recalled_memories.length} memories · Saved`
          : `Recalled ${res.recalled_memories.length} memories · Save failed`,
        res.retained_document_id ? 'success' : 'warning',
        res.retain_warning ?? undefined
      );
      void refreshHealth();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Request failed.';
      setChatError(msg);
      appendActivity('chat', 'Chat failed', 'error', msg);
    } finally {
      setSending(false);
    }
  };

  const handleRetainFromChat = async (params: {
    messageId: string;
    issueSummary: string;
    actionPerformed: string;
    outcomeStatus: HumanOutcomeStatus;
    verified: boolean;
    notes: string;
  }) => {
    const res = await retainChatOutcome({
      issue_summary: params.issueSummary,
      action_performed: params.actionPerformed,
      outcome_status: params.outcomeStatus,
      verified: params.verified,
      notes: params.notes,
    });

    setMessages((prev) => {
      const next = prev.map((m) =>
        m.id === params.messageId
          ? { ...m, retained_document_id: res.document_id }
          : m
      );
      saveChatMessages(next);
      return next;
    });

    appendActivity('retain', `Saved ${params.outcomeStatus} outcome`, 'success');
    await refreshHealth();
  };

  const handleClearChat = () => {
    clearChatMessages();
    setMessages([]);
    setChatError(null);
    setSettingsMsg({
      type: 'success',
      text: 'Cleared chat history.',
    });
  };

  const handleNavigate = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === section)?.label || 'Chat';
  const hindsightConnected = Boolean(health?.hindsight.connected);
  const bankExists = Boolean(health?.hindsight.bankExists);

  return (
    <div className="flex min-h-screen bg-black text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-zinc-800/90 bg-[#050506] lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-zinc-800/90 px-6">
          <ShieldCheck className="h-5 w-5 text-white shrink-0" />
          <span className="text-sm font-semibold tracking-tight text-white whitespace-nowrap">
            ResolveIQ
          </span>
        </div>

        <nav className="flex-1 space-y-1.5 p-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/80"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col border-r border-zinc-800 bg-[#050506]">
            <div className="flex h-16 items-center justify-between border-b border-zinc-800 px-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-white" />
                <span className="text-sm font-semibold text-white">ResolveIQ</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-full p-1 text-zinc-400 hover:bg-zinc-900 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1.5 p-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white text-black'
                        : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-8 border-b border-zinc-800/90 bg-black/90 px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-white lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs truncate">
              <span className="text-zinc-500">ResolveIQ</span>
              <span className="text-zinc-700">/</span>
              <span className="font-semibold text-white truncate">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('chat')}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 whitespace-nowrap shrink-0"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Chat</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {section === 'chat' && (
            <ChatPage
              messages={messages}
              sending={sending}
              error={chatError}
              onSendMessage={handleSendMessage}
              onRetainMessage={handleRetainFromChat}
              onClearChat={handleClearChat}
            />
          )}

          {section === 'overview' && (
            <OverviewPage
              health={health}
              healthLoading={healthLoading}
              messages={messages}
              activity={activity}
              onNavigate={handleNavigate}
              onRefreshHealth={refreshHealth}
            />
          )}

          {section === 'memories' && (
            <MemoryExplorerPage
              hindsightConnected={hindsightConnected}
              bankExists={bankExists}
              onLogActivity={(summary, details) =>
                appendActivity('recall', summary, 'success', details)
              }
            />
          )}

          {section === 'insights' && (
            <InsightsPage
              onLogActivity={(summary, details) =>
                appendActivity('reflect', summary, 'success', details)
              }
            />
          )}

          {section === 'settings' && (
            <SettingsPage
              health={health}
              healthLoading={healthLoading}
              settingUpBank={settingUpBank}
              selectedModel={selectedModel}
              actionMessage={settingsMsg}
              onRefreshHealth={refreshHealth}
              onSetupBank={handleSetupBank}
              onSelectModel={handleSelectModel}
            />
          )}
        </main>
      </div>
    </div>
  );
}
