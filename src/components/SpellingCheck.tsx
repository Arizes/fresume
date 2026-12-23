import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, SpellCheck, X } from 'lucide-react';
import { ResumeDocument } from '../types/resume';
import { loadAiConfig } from '../utils/aiEngine';
import { usesOwnProvider } from '../utils/assistant/engine';
import { applySpellingFix, checkSpelling, collectTexts, isFixOpen, SpellingFix } from '../utils/proofread/proofread';

interface SpellingCheckProps {
  doc: ResumeDocument;
  onChangeDoc: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
  onNotify: (msg: string) => void;
}

/** Spelling and grammar check. Nothing changes until the person accepts a fix. */
export const SpellingCheck: React.FC<SpellingCheckProps> = ({ doc, onChangeDoc, onNotify }) => {
  const [fixes, setFixes] = useState<SpellingFix[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const hasText = collectTexts(doc).length > 0;
  const open = (fixes || []).filter((f) => isFixOpen(doc, f));

  const run = async () => {
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(null);
    setFixes(null);
    try {
      const found = await checkSpelling(doc, loadAiConfig(), controller.signal);
      if (!controller.signal.aborted) setFixes(found);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'The check failed. Try again.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const fixAll = () => {
    onChangeDoc((prev) => open.reduce(applySpellingFix, prev));
    onNotify(`Fixed ${open.length} ${open.length === 1 ? 'mistake' : 'mistakes'}`);
  };

  return (
    <section aria-label="Spelling and grammar" className="space-y-2.5 rounded-xl border border-slate-200 p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-slate-800">Spelling and grammar</h3>
        <button
          type="button"
          onClick={() => void run()}
          disabled={loading || !hasText}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <SpellCheck className="h-3.5 w-3.5" />}
          {loading ? 'Checking…' : fixes ? 'Check again' : 'Check'}
        </button>
      </div>

      <div aria-live="polite" className="space-y-2">
        {error && <p className="text-[11px] text-rose-700">{error}</p>}
        {fixes && open.length === 0 && (
          <p className="flex items-center gap-1.5 text-[11px] text-emerald-700">
            <Check className="h-3.5 w-3.5" /> {fixes.length ? 'All done.' : 'No mistakes found.'}
          </p>
        )}
        {open.map((fix) => (
          <div key={JSON.stringify(fix)} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]">
            <p className="min-w-0 flex-1 break-words leading-relaxed text-slate-500">
              {fix.before}
              <del className="text-rose-700">{fix.wrong}</del>{' '}
              <ins className="font-semibold text-emerald-800 no-underline">{fix.right}</ins>
              {fix.after}
            </p>
            <button
              type="button"
              onClick={() => onChangeDoc((prev) => applySpellingFix(prev, fix))}
              className="rounded-md px-2 py-1 font-semibold text-teal-700 hover:bg-teal-50 cursor-pointer"
            >
              Fix
            </button>
            <button
              type="button"
              aria-label={`Ignore ${fix.wrong}`}
              title="Ignore"
              onClick={() => setFixes((prev) => (prev || []).filter((f) => f !== fix))}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {open.length > 1 && (
          <button type="button" onClick={fixAll} className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer">
            Fix all {open.length}
          </button>
        )}
      </div>

      <p className="text-[10px] leading-relaxed text-slate-500">
        Sends your resume text to {usesOwnProvider(loadAiConfig()) ? 'your own AI provider' : 'Fresumey’s AI service'}, without
        your name or contact details. AI can miss things, so read it through once more yourself.
      </p>
    </section>
  );
};
