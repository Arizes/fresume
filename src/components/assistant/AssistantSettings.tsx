import React from 'react';
import { AiProviderConfig, AiProviderKind } from '../../types/resume';

const PROVIDERS: Array<{ id: AiProviderKind; label: string; model: string }> = [
  { id: 'local', label: 'Fresumey AI', model: '' },
  { id: 'anthropic', label: 'Claude', model: 'claude-sonnet-5-6' },
  { id: 'openai', label: 'OpenAI', model: 'gpt-4o-mini' },
  { id: 'gemini', label: 'Gemini', model: 'gemini-2.5-flash' },
  { id: 'ollama', label: 'Ollama', model: 'llama3.2' },
];

export const providerLabel = (id: AiProviderKind) => PROVIDERS.find((p) => p.id === id)?.label ?? id;

const field =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/25 sm:text-sm';

/** Lets people use their own AI account. The choice is shared with the Toolkit panel. */
export const AssistantSettings: React.FC<{
  config: AiProviderConfig;
  onChange: (patch: Partial<AiProviderConfig>) => void;
}> = ({ config, onChange }) => (
  <div id="assistant-settings" className="max-h-[50%] shrink-0 overflow-y-auto border-b border-slate-200 bg-slate-50 px-4 py-4 @lg:px-6">
    <fieldset>
      <legend className="text-sm font-semibold text-slate-900">Which AI should write?</legend>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {PROVIDERS.map((p) => (
          <label
            key={p.id}
            className="flex min-h-10 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 has-checked:border-teal-700 has-checked:bg-teal-50 has-checked:text-teal-900 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600 cursor-pointer"
          >
            <input
              type="radio"
              name="assistant-provider"
              className="sr-only"
              checked={config.provider === p.id}
              // A key belongs to one provider, so it never carries over to the next.
              onChange={() => onChange({ provider: p.id, model: p.model, apiKey: '' })}
            />
            {p.label}
          </label>
        ))}
      </div>
    </fieldset>
    {config.provider === 'local' ? (
      <p className="mt-2 text-sm text-slate-600">Free, with nothing to set up. Pick another one only if you have your own account there.</p>
    ) : (
      <div className="mt-3 grid gap-3 @lg:grid-cols-2">
        {config.provider === 'ollama' ? (
          <label className="text-sm font-medium text-slate-700">
            Ollama address
            <input type="url" className={field} value={config.baseUrl || ''} onChange={(e) => onChange({ baseUrl: e.target.value })} />
          </label>
        ) : (
          <label className="text-sm font-medium text-slate-700">
            Your {providerLabel(config.provider)} API key
            <input
              type="password"
              autoComplete="off"
              className={field}
              value={config.apiKey}
              onChange={(e) => onChange({ apiKey: e.target.value })}
            />
          </label>
        )}
        <label className="text-sm font-medium text-slate-700">
          Model
          <input type="text" className={field} value={config.model} onChange={(e) => onChange({ model: e.target.value })} />
        </label>
        <p className="text-sm text-slate-600 @lg:col-span-2">
          {config.provider === 'ollama'
            ? 'Messages go to the Ollama app on your computer.'
            : `Your key is saved in this browser and sent only to ${providerLabel(config.provider)}. Without a key, Fresumey AI answers.`}
        </p>
      </div>
    )}
  </div>
);
