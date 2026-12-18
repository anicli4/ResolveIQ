import {
  ArrowUp,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Loader2,
  Trash2,
  XCircle,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { ChatMessage, HumanOutcomeStatus } from '../shared/types';
import { FormattedMessage } from './FormattedMessage';

interface ChatPageProps {
  messages: ChatMessage[];
  sending: boolean;
  error: string | null;
  onSendMessage: (text: string) => Promise<void>;
  onRetainMessage: (params: {
    messageId: string;
    issueSummary: string;
    actionPerformed: string;
    outcomeStatus: HumanOutcomeStatus;
    verified: boolean;
    notes: string;
  }) => Promise<void>;
  onClearChat: () => void;
}

export const ChatPage: React.FC<ChatPageProps> = ({
  messages,
  sending,
  error,
  onSendMessage,
  onRetainMessage,
  onClearChat,
}) => {
  const [input, setInput] = useState('');
  const [expandedMemories, setExpandedMemories] = useState<Record<string, boolean>>({});
  const [retainTargetId, setRetainTargetId] = useState<string | null>(null);
  const [retainStatus, setRetainStatus] = useState<HumanOutcomeStatus>('resolved');
  const [retainAction, setRetainAction] = useState('');
  const [retainNotes, setRetainNotes] = useState('');
  const [retainVerified, setRetainVerified] = useState(true);
  const [retainingId, setRetainingId] = useState<string | null>(null);
  const [retainError, setRetainError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !sending) {
        const trimmed = input.trim();
        setInput('');
        void onSendMessage(trimmed);
      }
    }
  };

  const openRetainPanel = (msg: ChatMessage, idx: number) => {
    const prevUser = [...messages.slice(0, idx)]
      .reverse()
      .find((m) => m.role === 'user');
    setRetainTargetId(msg.id);
    setRetainStatus('resolved');
    setRetainAction('');
    setRetainNotes(prevUser ? prevUser.content : '');
    setRetainVerified(true);
    setRetainError(null);
  };

  const handleRetainSubmit = async (e: React.FormEvent, msg: ChatMessage, idx: number) => {
    e.preventDefault();
    const prevUser = [...messages.slice(0, idx)]
      .reverse()
      .find((m) => m.role === 'user');

    if (retainAction.trim().length < 5) {
      setRetainError('Enter the action performed (minimum 5 characters).');
      return;
    }

    setRetainingId(msg.id);
    setRetainError(null);
    try {
      await onRetainMessage({
        messageId: msg.id,
        issueSummary: prevUser?.content || msg.content.slice(0, 300),
        actionPerformed: retainAction.trim(),
        outcomeStatus: retainStatus,
        verified: retainStatus === 'resolved' ? retainVerified : false,
        notes: retainNotes.trim() || msg.content.slice(0, 400),
      });
      setRetainTargetId(null);
    } catch (err) {
      setRetainError(err instanceof Error ? err.message : 'Failed to save.');
    } finally {
      setRetainingId(null);
    }
  };

  return (
    <div className="flex h-[calc(100vh-8.5rem)] flex-col rounded-3xl border border-zinc-800/90 bg-[#08080A] overflow-hidden">
      {messages.length > 0 && (
        <div className="flex items-center justify-end border-b border-zinc-800/90 px-5 py-3">
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-black px-3 py-1.5 text-xs text-zinc-400 transition-colors hover:border-zinc-600 hover:text-white whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        {messages.length === 0 && !error && !sending ? (
          <div className="flex h-full items-center justify-center">
            <h2 className="text-xl font-medium tracking-tight text-white">
              Ask anything
            </h2>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5">
            {messages.map((msg, idx) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-3xl border border-zinc-800 bg-zinc-900 px-5 py-3.5 text-xs text-white whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </div>
                  </div>
                );
              }

              const memCount = msg.recalled_memories?.length ?? 0;
              const isExpanded = Boolean(expandedMemories[msg.id]);
              const isRetainingOpen = retainTargetId === msg.id;

              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="w-full max-w-[96%] rounded-3xl border border-zinc-800/90 bg-[#101013] p-5 space-y-4">
                    <FormattedMessage content={msg.content} />

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-3 text-xs">
                      <span className="text-zinc-500">
                        {memCount} memories
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedMemories((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-black px-3 py-1 text-xs text-zinc-300 hover:border-zinc-600 hover:text-white"
                        >
                          <Database className="h-3 w-3" />
                          <span>Memories ({memCount})</span>
                          {isExpanded ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>

                        {msg.retained_document_id ? (
                          <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Saved</span>
                          </span>
                        ) : (
                          <>
                            {msg.retain_warning && (
                              <span className="text-xs text-amber-400" title={msg.retain_warning}>
                                Not saved
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                isRetainingOpen
                                  ? setRetainTargetId(null)
                                  : openRetainPanel(msg, idx)
                              }
                              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-black px-3 py-1 text-xs text-zinc-300 hover:border-zinc-600 hover:text-white"
                            >
                              <BookmarkCheck className="h-3 w-3" />
                              <span>Save</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="rounded-2xl border border-zinc-800 bg-black p-3.5 space-y-2.5">
                        {memCount === 0 ? (
                          <p className="text-xs text-zinc-500">No memories found.</p>
                        ) : (
                          msg.recalled_memories!.map((mem) => (
                            <div
                              key={mem.id}
                              className="border-b border-zinc-800/80 pb-2.5 last:border-0 last:pb-0 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                                <span className="font-medium text-white">
                                  {mem.ticket_id || mem.document_id || mem.id.slice(0, 8)} ·{' '}
                                  {mem.outcome_classification || mem.type}
                                </span>
                                {mem.score !== null && (
                                  <span className="tabular-nums text-zinc-500">
                                    {mem.score.toFixed(2)}
                                  </span>
                                )}
                              </div>
                              <p className="whitespace-pre-line text-xs text-zinc-300 leading-relaxed">
                                {mem.text}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {isRetainingOpen && (
                      <form
                        onSubmit={(e) => handleRetainSubmit(e, msg, idx)}
                        className="rounded-2xl border border-zinc-700 bg-black p-4 space-y-3"
                      >
                        <div className="inline-flex rounded-full border border-zinc-800 bg-[#0B0B0D] p-0.5">
                          {(['resolved', 'unresolved', 'escalated'] as HumanOutcomeStatus[]).map(
                            (st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => {
                                  setRetainStatus(st);
                                  if (st !== 'resolved') setRetainVerified(false);
                                }}
                                className={`rounded-full px-3 py-1 text-xs capitalize ${
                                  retainStatus === st
                                    ? 'bg-white text-black font-medium'
                                    : 'text-zinc-400 hover:text-white'
                                }`}
                              >
                                {st}
                              </button>
                            )
                          )}
                        </div>

                        <input
                          type="text"
                          required
                          value={retainAction}
                          onChange={(e) => setRetainAction(e.target.value)}
                          placeholder="Action performed..."
                          className="w-full rounded-2xl border border-zinc-800 bg-[#0B0B0D] px-3.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
                        />

                        <textarea
                          rows={2}
                          value={retainNotes}
                          onChange={(e) => setRetainNotes(e.target.value)}
                          placeholder="Notes..."
                          className="w-full rounded-2xl border border-zinc-800 bg-[#0B0B0D] px-3.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={retainStatus !== 'resolved'}
                              checked={retainStatus === 'resolved' && retainVerified}
                              onChange={(e) => setRetainVerified(e.target.checked)}
                              className="h-3.5 w-3.5 rounded border-zinc-600 bg-black text-white"
                            />
                            <span>Verified</span>
                          </label>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setRetainTargetId(null)}
                              className="rounded-full border border-zinc-800 px-3.5 py-1.5 text-xs text-zinc-400 hover:text-white"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={retainingId === msg.id}
                              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-50"
                            >
                              {retainingId === msg.id && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              <span>Save</span>
                            </button>
                          </div>
                        </div>

                        {retainError && (
                          <p className="text-xs text-rose-400">{retainError}</p>
                        )}
                      </form>
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-[#101013] px-4 py-2 text-xs text-zinc-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                  <span>Thinking...</span>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-2xl border border-zinc-800 bg-[#101013] p-4 text-xs text-zinc-300 flex items-start gap-2.5">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                <span>{error}</span>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-zinc-800/90 bg-black/70 p-4"
      >
        <div className="mx-auto flex max-w-3xl items-end gap-3 rounded-full border border-zinc-800 bg-[#0D0D0F] p-2 pl-5 focus-within:border-zinc-600">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything..."
            className="max-h-36 min-h-[36px] flex-1 resize-none bg-transparent py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-black transition-colors hover:bg-zinc-200 disabled:opacity-40"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowUp className="h-4 w-4" />
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
