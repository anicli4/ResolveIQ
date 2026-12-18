import {
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { listBankMemories, recallMemories } from '../lib/api';
import type { RecalledMemoryItem } from '../shared/types';

interface MemoryExplorerPageProps {
  hindsightConnected: boolean;
  bankExists: boolean;
  onLogActivity: (summary: string, details?: string) => void;
}

export const MemoryExplorerPage: React.FC<MemoryExplorerPageProps> = ({
  hindsightConnected,
  bankExists,
  onLogActivity,
}) => {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'recall' | 'browse'>('recall');
  const [searching, setSearching] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [recallResults, setRecallResults] = useState<RecalledMemoryItem[]>([]);
  const [storedItems, setStoredItems] = useState<RecalledMemoryItem[]>([]);
  const [storedTotal, setStoredTotal] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStoredList = async () => {
    if (!hindsightConnected || !bankExists) return;
    setLoadingList(true);
    setError(null);
    try {
      const data = await listBankMemories();
      setStoredItems(data.items);
      setStoredTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to list memories.');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (mode === 'browse' && hindsightConnected && bankExists && storedItems.length === 0) {
      void loadStoredList();
    }
  }, [mode, hindsightConnected, bankExists]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setMode('recall');
    setSearching(true);
    setError(null);
    try {
      const res = await recallMemories(query.trim());
      setRecallResults(res.results);
      setHasSearched(true);
      onLogActivity(`Recalled ${res.count} memories`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Recall failed.');
    } finally {
      setSearching(false);
    }
  };

  const renderMemoryList = (items: RecalledMemoryItem[], emptyTitle: string) => {
    if (items.length === 0) {
      return (
        <div className="rounded-3xl border border-dashed border-zinc-800 bg-[#0B0B0D] p-10 text-center">
          <Database className="mx-auto h-6 w-6 text-zinc-500" />
          <p className="mt-3 text-xs font-medium text-zinc-300">{emptyTitle}</p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {items.map((mem) => {
          const isSuccess =
            mem.outcome_classification === 'resolved' && mem.verified === true;
          const isFailed = mem.outcome_classification === 'failed';
          return (
            <article
              key={mem.id}
              className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-zinc-400">
                  <span className="font-semibold text-white">
                    {mem.ticket_id || mem.document_id || mem.id.slice(0, 10)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize text-zinc-300">{mem.type}</span>
                  {mem.outcome_classification && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          isSuccess
                            ? 'text-emerald-400'
                            : isFailed
                              ? 'text-rose-400'
                              : 'text-amber-400'
                        }`}
                      >
                        {isSuccess ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : isFailed ? (
                          <XCircle className="h-3.5 w-3.5" />
                        ) : null}
                        <span className="capitalize">
                          {mem.outcome_classification}
                          {mem.verified === true ? ' (Verified)' : ''}
                        </span>
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs text-zinc-500 tabular-nums">
                  {mem.score !== null && <span>{mem.score.toFixed(2)}</span>}
                  {mem.mentioned_at && (
                    <span>{new Date(mem.mentioned_at).toLocaleDateString()}</span>
                  )}
                </div>
              </div>

              <p className="whitespace-pre-line text-xs text-zinc-200 leading-relaxed">
                {mem.text}
              </p>
            </article>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-[#0B0B0D] p-1">
          <button
            type="button"
            onClick={() => setMode('recall')}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'recall'
                ? 'bg-white text-black'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Search
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('browse');
              void loadStoredList();
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'browse'
                ? 'bg-white text-black'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Browse
          </button>
        </div>

        {mode === 'browse' && (
          <button
            type="button"
            onClick={loadStoredList}
            disabled={loadingList || !hindsightConnected}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-[#0B0B0D] px-4 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-600 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        )}
      </div>

      {mode === 'recall' && (
        <form
          onSubmit={handleSearch}
          className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search memories..."
              className="flex-1 rounded-full border border-zinc-800 bg-black px-4 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={searching || !query.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              {searching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Search className="h-3.5 w-3.5" />
              )}
              <span>{searching ? 'Searching...' : 'Search'}</span>
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="rounded-3xl border border-zinc-800 bg-[#101013] p-4 text-xs text-zinc-300">
          {error}
        </div>
      )}

      {mode === 'recall' && (
        <>
          {searching ? (
            <div className="rounded-3xl border border-zinc-800 bg-[#0B0B0D] p-10 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-white" />
            </div>
          ) : hasSearched ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
                <span>Results</span>
                <span className="tabular-nums">{recallResults.length}</span>
              </div>
              {renderMemoryList(recallResults, 'No relevant historical memories found')}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-zinc-800 bg-[#0B0B0D] p-10 text-center">
              <Search className="mx-auto h-6 w-6 text-zinc-500" />
              <p className="mt-3 text-xs text-zinc-400">Enter a query to search memories</p>
            </div>
          )}
        </>
      )}

      {mode === 'browse' && (
        <>
          {loadingList ? (
            <div className="rounded-3xl border border-zinc-800 bg-[#0B0B0D] p-10 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-white" />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
                <span>Stored Memories</span>
                <span className="tabular-nums">
                  {storedItems.length} of {storedTotal ?? storedItems.length}
                </span>
              </div>
              {renderMemoryList(storedItems, 'No memories stored yet')}
            </div>
          )}
        </>
      )}
    </div>
  );
};
