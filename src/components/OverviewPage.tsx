import {
  ArrowRight,
  Database,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import React from 'react';
import type {
  ChatMessage,
  HealthStatusResponse,
  MemoryActivityEvent,
} from '../shared/types';

export type NavSection =
  | 'chat'
  | 'overview'
  | 'memories'
  | 'insights'
  | 'settings';

interface OverviewPageProps {
  health: HealthStatusResponse | null;
  healthLoading: boolean;
  messages: ChatMessage[];
  activity: MemoryActivityEvent[];
  onNavigate: (section: NavSection) => void;
  onRefreshHealth: () => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  health,
  healthLoading,
  messages,
  activity,
  onNavigate,
  onRefreshHealth,
}) => {
  const userTurns = messages.filter((m) => m.role === 'user').length;
  const retainedFromChat = messages.filter((m) => Boolean(m.retained_document_id)).length;
  const hs = health?.hindsight;

  const recentAssistantMessages = messages
    .filter((m) => m.role === 'assistant')
    .slice(-5)
    .reverse();

  return (
    <div className="space-y-6">
      {/* Project Name Only Hero */}
      <section className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            ResolveIQ
          </h1>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 whitespace-nowrap shrink-0"
            >
              <span>Chat</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('memories')}
              className="inline-flex items-center gap-2 rounded-full border border-zinc-700 bg-zinc-900 px-5 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white whitespace-nowrap shrink-0"
            >
              <Database className="h-3.5 w-3.5 text-zinc-400" />
              <span>Memories</span>
            </button>
          </div>
        </div>
      </section>

      {/* Metrics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-5">
          <div className="text-xs text-zinc-400">Prompts</div>
          <div className="mt-2 text-2xl font-semibold text-white tabular-nums">
            {userTurns}
          </div>
        </div>

        <div className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-5">
          <div className="text-xs text-zinc-400">Saved Outcomes</div>
          <div className="mt-2 text-2xl font-semibold text-white tabular-nums">
            {retainedFromChat}
          </div>
        </div>

        <div className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-5">
          <div className="text-xs text-zinc-400">Stored Memories</div>
          <div className="mt-2 text-2xl font-semibold text-white tabular-nums">
            {hs?.totalMemories ?? '—'}
          </div>
        </div>

        <div className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400">Memory Status</span>
            <button
              type="button"
              onClick={onRefreshHealth}
              disabled={healthLoading}
              title="Refresh"
              className="rounded-full p-1 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <div className="mt-2 text-sm font-semibold text-white">
            {healthLoading && !health
              ? 'Checking...'
              : hs?.connected && hs?.bankExists
                ? 'Connected'
                : hs?.connected
                  ? 'No Bank'
                  : 'Disconnected'}
          </div>
        </div>
      </section>

      {/* Main Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-white">Recent Chats</h2>
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="rounded-full border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white whitespace-nowrap shrink-0"
            >
              Open
            </button>
          </div>

          {recentAssistantMessages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-black/50 p-8 text-center">
              <MessageSquare className="mx-auto h-6 w-6 text-zinc-500" />
              <p className="mt-3 text-xs text-zinc-400">No conversations yet</p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/70">
              {recentAssistantMessages.map((msg) => (
                <div
                  key={msg.id}
                  onClick={() => onNavigate('chat')}
                  className="cursor-pointer py-3.5 first:pt-0 last:pb-0 hover:opacity-90"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                    <span>
                      {`${msg.recalled_memories?.length ?? 0} memories`}
                    </span>
                    <span className="tabular-nums">
                      {new Date(msg.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-zinc-200 leading-relaxed">
                    {msg.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-6">
          <h2 className="text-sm font-semibold text-white">Activity</h2>

          {activity.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-zinc-800 bg-black/50 p-6 text-center">
              <p className="text-xs text-zinc-500">No activity yet</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-zinc-800/70">
              {activity.slice(0, 7).map((ev) => (
                <li key={ev.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-white">{ev.operation}</span>
                    <span className="text-zinc-500 tabular-nums">
                      {new Date(ev.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">{ev.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
