import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  Loader2,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import React, { useState } from 'react';
import type { HealthStatusResponse } from '../shared/types';

interface SettingsPageProps {
  health: HealthStatusResponse | null;
  healthLoading: boolean;
  settingUpBank: boolean;
  selectedModel: string;
  actionMessage: { type: 'success' | 'error'; text: string } | null;
  onRefreshHealth: () => void;
  onSetupBank: () => void;
  onSelectModel: (model: string) => void;
}

type SettingsGroup = 'hindsight' | 'platform';

const DEFAULT_AXFORGE_MODELS = [
  { id: 'qwen3.8-27b', label: 'Qwen3.8 27B' },
  { id: 'qwen3.8-flash-next', label: 'Qwen3.8 Flash Next' },
  { id: 'deepseek-v4.1-flash', label: 'DeepSeek-V4.1-Flash' },
  { id: 'qwen4-35b-a3b', label: 'Qwen4 35B' },
  { id: 'inkling-2-mini', label: 'Inkling 2 Mini' },
  { id: 'gemma-4-26b-a4b', label: 'Gemma 4 26B' },
  { id: 'nemotron-3.5-lightning', label: 'Nemotron 3.5 Lightning' },
  { id: 'phi-4', label: 'Phi-4' },
  { id: 'glm-5.3-flash', label: 'GLM-5.3-Flash' },
  { id: 'mimo-v2.6-flash', label: 'MiMo-V2.6-Flash' },
];

export const SettingsPage: React.FC<SettingsPageProps> = ({
  health,
  healthLoading,
  settingUpBank,
  selectedModel,
  actionMessage,
  onRefreshHealth,
  onSetupBank,
  onSelectModel,
}) => {
  const [openGroups, setOpenGroups] = useState<Record<SettingsGroup, boolean>>({
    hindsight: true,
    platform: true,
  });

  const toggleGroup = (key: SettingsGroup) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const hs = health?.hindsight;
  const llm = health?.llm;
  const models =
    llm?.availableAxForgeModels && llm.availableAxForgeModels.length > 0
      ? llm.availableAxForgeModels
      : DEFAULT_AXFORGE_MODELS;
  const activeAxForgeModel = selectedModel || llm?.axforge.model || 'qwen3.8-27b';

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {actionMessage && (
        <div
          className={`rounded-3xl border p-4 text-xs flex items-center gap-2.5 ${
            actionMessage.type === 'success'
              ? 'border-zinc-700 bg-[#0B0B0D] text-emerald-300'
              : 'border-zinc-700 bg-[#0B0B0D] text-rose-300'
          }`}
        >
          {actionMessage.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>{actionMessage.text}</span>
        </div>
      )}

      {/* Dropdown 1: Hindsight */}
      <section className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] overflow-hidden">
        <button
          type="button"
          onClick={() => toggleGroup('hindsight')}
          className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-zinc-900/40"
        >
          <div className="flex items-center gap-3">
            <Database className="h-4 w-4 text-white shrink-0" />
            <div>
              <div className="text-sm font-semibold text-white">Hindsight</div>
              <div className="text-xs text-zinc-500">
                {hs?.bankId || 'knoiq-support'} ·{' '}
                {hs?.connected ? 'Connected' : 'Disconnected'}
              </div>
            </div>
          </div>
          {openGroups.hindsight ? (
            <ChevronUp className="h-4 w-4 text-zinc-400 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-zinc-400 shrink-0" />
          )}
        </button>

        {openGroups.hindsight && (
          <div className="border-t border-zinc-800/80 px-6 py-5 space-y-5">
            <dl className="divide-y divide-zinc-800/70 text-xs">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-zinc-400">Status</dt>
                <dd className="text-white">
                  {hs?.connected ? 'Connected' : 'Disconnected'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-zinc-400">Bank ID</dt>
                <dd className="text-white">{hs?.bankId || 'knoiq-support'}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-zinc-400">Endpoint</dt>
                <dd className="text-zinc-300">
                  {hs?.baseUrl || 'https://api.hindsight.ai'}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onRefreshHealth}
                disabled={healthLoading}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-500 hover:text-white"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${healthLoading ? 'animate-spin' : ''}`}
                />
                <span>Verify</span>
              </button>

              <button
                type="button"
                onClick={onSetupBank}
                disabled={settingUpBank || !hs?.connected}
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 disabled:opacity-40"
              >
                {settingUpBank && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{hs?.bankExists ? 'Verify Bank' : 'Initialize Bank'}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Dropdown 2: API Platform */}
      <section className="rounded-3xl border border-zinc-800/90 bg-[#0B0B0D] overflow-hidden">
        <button
          type="button"
          onClick={() => toggleGroup('platform')}
          className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-zinc-900/40"
        >
          <div className="flex items-center gap-3">
            <Cpu className="h-4 w-4 text-white shrink-0" />
            <div>
              <div className="text-sm font-semibold text-white">API Platform</div>
              <div className="text-xs text-zinc-500">
                AxForge.ai ({activeAxForgeModel}) · Groq fallback
              </div>
            </div>
          </div>
          {openGroups.platform ? (
            <ChevronUp className="h-4 w-4 text-zinc-400 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-zinc-400 shrink-0" />
          )}
        </button>

        {openGroups.platform && (
          <div className="border-t border-zinc-800/80 px-6 py-5 space-y-5">
            <dl className="divide-y divide-zinc-800/70 text-xs">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-zinc-400">Primary</dt>
                <dd className="text-white">
                  AxForge.ai · {llm?.axforge.configured ? 'Configured' : 'Not Configured'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-zinc-400">Endpoint</dt>
                <dd className="text-zinc-300">
                  {llm?.axforge.baseUrl || 'https://api.axforge.ai/v1'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-zinc-400">Fallback</dt>
                <dd className="text-white">
                  Groq ({llm?.groq.model || 'openai/gpt-oss-20b'}) ·{' '}
                  {llm?.groq.configured ? 'Configured' : 'Not Configured'}
                </dd>
              </div>
            </dl>

            <div className="space-y-2">
              <label
                htmlFor="axforge-model-select"
                className="block text-xs text-zinc-400"
              >
                AxForge Model
              </label>
              <select
                id="axforge-model-select"
                value={activeAxForgeModel}
                onChange={(e) => onSelectModel(e.target.value)}
                className="w-full rounded-full border border-zinc-800 bg-black px-4 py-2.5 text-xs text-white focus:border-zinc-500 focus:outline-none"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} ({m.id})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onRefreshHealth}
                disabled={healthLoading}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-500 hover:text-white"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${healthLoading ? 'animate-spin' : ''}`}
                />
                <span>Refresh</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
