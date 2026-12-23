import React, { useMemo } from 'react';
import { Eye } from 'lucide-react';
import { TEMPLATES } from '../../data/presets';
import { ResumeDocument, TemplateId } from '../../types/resume';
import { applyTemplate } from '../../utils/applyTemplate';
import { missingDetails } from '../../utils/assistant/draft';
import { recommendTemplatesForDoc } from '../../utils/assistant/protocol';
import { ScaledResume } from './ScaledResume';

export const primaryButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer';
export const secondaryButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-teal-500 hover:text-teal-800 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 cursor-pointer';

interface TemplatePickerProps {
  doc: ResumeDocument;
  /** The template open in the editor, always offered so the person can go back to it. */
  editorTemplate: TemplateId;
  onChange: (update: (doc: ResumeDocument) => ResumeDocument) => void;
}

export const TemplatePicker: React.FC<TemplatePickerProps> = ({ doc, editorTemplate, onChange }) => {
  const options = [
    ...new Set([editorTemplate, ...recommendTemplatesForDoc(doc).map((r) => r.templateId), doc.templateId]),
  ].flatMap((id) => TEMPLATES.find((t) => t.id === id) ?? []);

  return (
    <div role="group" aria-label="Template" className="flex flex-wrap gap-1.5">
      {options.map((tpl) => {
        const active = tpl.id === doc.templateId;
        return (
          <button
            key={tpl.id}
            type="button"
            aria-pressed={active}
            onClick={() => !active && onChange((prev) => applyTemplate(prev, tpl))}
            className={`min-h-9 rounded-lg border px-3 text-[13px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 cursor-pointer ${
              active
                ? 'border-teal-700 bg-teal-50 text-teal-900'
                : 'border-slate-200 bg-white text-slate-600 hover:border-teal-400 hover:text-teal-800'
            }`}
          >
            {tpl.name}
          </button>
        );
      })}
    </div>
  );
};

const MissingList: React.FC<{ missing: string[] }> = ({ missing }) => (
  <>
    <p className="mt-1 text-sm text-slate-600">Still missing, if you want to add it:</p>
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-700">
      {missing.slice(0, 6).map((item) => (
        <li key={item} className="flex items-baseline gap-2">
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 -translate-y-px rounded-full bg-teal-600" />
          {item}
        </li>
      ))}
      {missing.length > 6 && <li>and {missing.length - 6} more</li>}
    </ul>
  </>
);

interface LiveCardProps extends TemplatePickerProps {
  /** Shows the page, on screens where the chat covers it. */
  onView?: () => void;
}

/** Under the newest reply while the chat writes straight to the open resume. */
export const LiveCard: React.FC<LiveCardProps> = ({ doc, editorTemplate, onChange, onView }) => {
  const missing = useMemo(() => missingDetails(doc), [doc]);
  return (
    <section aria-label="Your resume" className="space-y-4 border-t border-slate-200 pt-4">
      {missing.length > 0 ? (
        <MissingList missing={missing} />
      ) : (
        <p className="text-sm text-slate-600">All the main sections are filled in. Read it through before you send it.</p>
      )}
      <div>
        <p className="mb-1.5 text-sm font-medium text-slate-700">Template</p>
        <TemplatePicker doc={doc} editorTemplate={editorTemplate} onChange={onChange} />
      </div>
      {onView && (
        <button type="button" onClick={onView} className={primaryButton}>
          <Eye className="h-4 w-4" aria-hidden="true" />
          See my resume
        </button>
      )}
    </section>
  );
};

interface DraftCardProps extends TemplatePickerProps {
  onView: () => void;
  onUse: () => void;
  busy: boolean;
}

/** The generated resume, shown under the newest reply. */
export const DraftCard: React.FC<DraftCardProps> = ({ doc, editorTemplate, onChange, onView, onUse, busy }) => {
  const missing = useMemo(() => missingDetails(doc), [doc]);

  return (
    <section
      aria-label="Your resume draft"
      className="grid grid-cols-[96px_1fr] gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_24px_-12px_rgba(51,85,110,0.25)] @lg:grid-cols-[212px_1fr] @lg:gap-5"
    >
      {/* The page has buttons of its own, so it is inert and the "View draft" button covers keyboards. */}
      <div
        onClick={onView}
        className="w-full self-start overflow-hidden rounded-md border border-slate-200 transition hover:border-teal-500 cursor-pointer"
      >
        <div inert aria-hidden="true">
          <ScaledResume doc={doc} cropToPage />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Your resume draft</h3>
          {missing.length > 0 ? (
            <MissingList missing={missing} />
          ) : (
            <p className="mt-1 text-sm text-slate-600">All the main sections are filled in. Read it through before you use it.</p>
          )}
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-slate-700">Template</p>
          <TemplatePicker doc={doc} editorTemplate={editorTemplate} onChange={onChange} />
        </div>

        <div className="mt-auto flex flex-wrap gap-2">
          <button type="button" onClick={onUse} disabled={busy} className={primaryButton}>
            Use this resume
          </button>
          <button type="button" onClick={onView} className={secondaryButton}>
            <Eye className="h-4 w-4" aria-hidden="true" />
            View draft
          </button>
        </div>
      </div>
    </section>
  );
};
