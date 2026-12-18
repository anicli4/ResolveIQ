import {
  BrainCircuit,
  CheckCircle2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import React, { useState } from 'react';
import { reflectInsights } from '../lib/api';
import type { ReflectInsightResponse } from '../shared/types';
import { FormattedMessage } from './FormattedMessage';

interface InsightsPageProps {
  onLogActivity: (summary: string, details?: string) => void;
}

export const InsightsPage: React.FC<InsightsPageProps> = ({ onLogActivity }) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReflectInsightResponse | null>(null);

  const handleReflect = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    try {
      const data = await reflectInsights(trimmed);
      setResult(data);
      onLogActivity('Generated insights');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate insights.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleReflect}
        className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask for patterns or insights..."
            className="flex-1 rounded-full border border-zinc-800 bg-black px-4 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <BrainCircuit className="h-3.5 w-3.5" />
            )}
            <span>{loading ? 'Reflecting...' : 'Reflect'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-3xl border border-zinc-800 bg-[#101013] p-4 text-xs text-zinc-300">
          {error}
        </div>
      )}

      {loading && (
        <div className="rounded-3xl border border-zinc-800 bg-[#0B0B0D] p-10 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-white" />
        </div>
      )}

      {!loading && result && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-6 space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-white">Verified Findings</h3>
              </div>
              {result.verified_findings.length > 0 ? (
                <ul className="space-y-2 text-xs text-zinc-200 leading-relaxed">
                  {result.verified_findings.map((finding, idx) => (
                    <li
                      key={idx}
                      className="border-b border-zinc-800/70 pb-2 last:border-0 last:pb-0"
                    >
                      <FormattedMessage content={finding} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-zinc-500">None.</p>
              )}
            </section>

            <section className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-zinc-300" />
                <h3 className="text-sm font-semibold text-white">Patterns</h3>
              </div>
              {result.ai_interpretations.length > 0 ? (
                <ul className="space-y-2 text-xs text-zinc-200 leading-relaxed">
                  {result.ai_interpretations.map((interp, idx) => (
                    <li
                      key={idx}
                      className="border-b border-zinc-800/70 pb-2 last:border-0 last:pb-0"
                    >
                      <FormattedMessage content={interp} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-zinc-500">None.</p>
              )}
            </section>
          </div>

          <section className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-6 space-y-3">
            <h3 className="text-sm font-semibold text-white">Summary</h3>
            <div className="rounded-2xl border border-zinc-800 bg-black p-4">
              <FormattedMessage content={result.raw_reflection} />
            </div>
          </section>

          {result.based_on_memories.length > 0 && (
            <section className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Sources</h3>
                <span className="text-xs text-zinc-500 tabular-nums">
                  {result.based_on_memories.length}
                </span>
              </div>
              <div className="divide-y divide-zinc-800 rounded-2xl border border-zinc-800 bg-black">
                {result.based_on_memories.map((m) => (
                  <div key={m.id} className="p-4 text-xs text-zinc-300 space-y-1">
                    <div className="text-zinc-500">
                      {m.id} {m.type ? `· ${m.type}` : ''}
                    </div>
                    <p className="whitespace-pre-line leading-relaxed">{m.text}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {!loading && !result && !error && (
        <div className="rounded-3xl border border-dashed border-zinc-800 bg-[#0B0B0D] p-10 text-center">
          <BrainCircuit className="mx-auto h-6 w-6 text-zinc-500" />
          <p className="mt-3 text-xs text-zinc-400">
            Enter a prompt to generate insights
          </p>
        </div>
      )}
    </div>
  );
};
