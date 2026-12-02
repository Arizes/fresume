import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { ResumeDocument, TemplateDefinition } from '../types/resume';
import { ResumeCanvas } from './ResumeCanvas';

interface TemplatePreviewCardProps {
  template: TemplateDefinition;
  baseDoc: ResumeDocument;
  active: boolean;
  keepCurrentStyle: boolean;
  onSelect: (template: TemplateDefinition) => void;
}

const NOOP = () => {};

/**
 * Renders a genuine live miniature `<ResumeCanvas readOnly />` scaled dynamically
 * to fill its card width cleanly in both the sidebar drawer and home gallery.
 */
export const TemplatePreviewCard: React.FC<TemplatePreviewCardProps> = React.memo(
  ({ template, baseDoc, active, keepCurrentStyle, onSelect }) => {
    const frameRef = useRef<HTMLDivElement | null>(null);
    const [frameWidth, setFrameWidth] = useState(220);

    useEffect(() => {
      const el = frameRef.current;
      if (!el) return;
      const update = () => {
        if (el.clientWidth > 0) setFrameWidth(el.clientWidth);
      };
      update();
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    const previewDoc = useMemo<ResumeDocument>(() => {
      const leftSections = template.defaultLeftSections ?? baseDoc.layout.leftSections;
      const rightSections = template.defaultRightSections ?? baseDoc.layout.rightSections;

      return {
        ...baseDoc,
        type: 'resume',
        templateId: template.id,
        themeId: keepCurrentStyle ? baseDoc.themeId : template.defaultThemeId,
        fontId: keepCurrentStyle ? baseDoc.fontId : template.defaultFontId,
        backgroundId: keepCurrentStyle ? baseDoc.backgroundId : 'none',
        layout: {
          ...baseDoc.layout,
          paperSize: 'letter',
          singleColumn: template.defaultSingleColumn,
          columnBalance: 0,
          showPhoto: template.defaultShowPhoto,
          pictureStyle: template.defaultPictureStyle,
          margins: 36,
          contentSpacing: 13,
          leftSections,
          rightSections,
        },
      };
    }, [template, baseDoc, keepCurrentStyle]);

    const scale = frameWidth / 816;
    const frameHeight = Math.round(frameWidth * (1056 / 816));

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(template)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(template);
          }
        }}
        className={`group flex flex-col overflow-hidden rounded-xl border bg-white text-left transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-500 ${
          active
            ? 'border-teal-600 ring-2 ring-teal-500/35 shadow-md'
            : 'border-slate-200 hover:border-teal-400 hover:shadow-md'
        }`}
      >
        {/* Scaled Live Miniature Resume Preview */}
        <div
          ref={frameRef}
          className="relative w-full overflow-hidden bg-white"
          style={{ height: `${frameHeight}px` }}
        >
          <div
            style={{
              width: '816px',
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              pointerEvents: 'none',
            }}
          >
            <ResumeCanvas doc={previewDoc} onChangeDoc={NOOP} readOnly />
          </div>

          {active && (
            <div className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-teal-600 text-white shadow-md">
              <Check className="h-3.5 w-3.5" />
            </div>
          )}

          {template.defaultSingleColumn && (
            <span
              title="Single column: screening software (ATS) reads it top to bottom in the right order."
              className="absolute bottom-2 left-2 rounded-md bg-sky-700/95 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white shadow-xs"
            >
              ATS-SAFE
            </span>
          )}

          {template.originallyPro && (
            <span className="absolute left-2 top-2 rounded-md bg-emerald-600/95 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white shadow-xs">
              PRO • FREE
            </span>
          )}
        </div>

        {/* Footer Label & Description */}
        <div className="flex-1 border-t border-slate-100 p-2.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-bold text-slate-900 group-hover:text-teal-700">
              {template.name}
            </span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">
              {template.category}
            </span>
          </div>
          <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-slate-500">
            {template.description}
          </p>
        </div>
      </div>
    );
  }
);

TemplatePreviewCard.displayName = 'TemplatePreviewCard';
