import React, { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { SECTION_CATALOG } from '../data/presets';
import { createEmptyEntry, createId } from '../data/defaultDocument';
import { CustomSectionType, ResumeDocument, SectionType } from '../types/resume';

interface SectionPickerProps {
  doc: ResumeDocument;
  onChangeDoc: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
  /** 'full' shows a description under each section (sidebar); 'compact' shows chips (Layout panel). */
  variant?: 'full' | 'compact';
  onNotify?: (msg: string) => void;
}

/** Adds a section to the document (or removes it when it is already on the page). */
export function toggleSection(
  prev: ResumeDocument,
  sectionType: SectionType,
  defaultCol: 'left' | 'right'
): ResumeDocument {
  const inLeft = prev.layout.leftSections.includes(sectionType);
  const inRight = prev.layout.rightSections.includes(sectionType);

  if (inLeft || inRight) {
    return {
      ...prev,
      updatedAt: new Date().toISOString(),
      layout: {
        ...prev.layout,
        leftSections: prev.layout.leftSections.filter((s) => s !== sectionType),
        rightSections: prev.layout.rightSections.filter((s) => s !== sectionType),
      },
    };
  }

  const targetKey = defaultCol === 'left' || prev.layout.singleColumn ? 'leftSections' : 'rightSections';
  const existingEntries = prev.sections[sectionType];
  return {
    ...prev,
    updatedAt: new Date().toISOString(),
    layout: {
      ...prev.layout,
      [targetKey]: [...prev.layout[targetKey], sectionType],
    },
    sections: {
      ...prev.sections,
      [sectionType]:
        existingEntries && existingEntries.length > 0 ? existingEntries : [createEmptyEntry(sectionType)],
    },
  };
}

export const SectionPicker: React.FC<SectionPickerProps> = ({ doc, onChangeDoc, variant = 'full', onNotify }) => {
  const [newSectionName, setNewSectionName] = useState('');
  const [newSectionKind, setNewSectionKind] = useState<'timeline' | 'simple' | 'skills'>('timeline');

  const active = new Set([...doc.layout.leftSections, ...doc.layout.rightSections]);

  const toggle = (type: SectionType, col: 'left' | 'right', label: string) => {
    const wasOn = active.has(type);
    onChangeDoc((prev) => toggleSection(prev, type, col));
    onNotify?.(wasOn ? `Removed "${label}"` : `Added "${label}" to your resume`);
  };

  const addCustom = () => {
    const label = newSectionName.trim();
    if (!label) return;
    const customId = `custom-${createId()}` as CustomSectionType;
    onChangeDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      customSections: [...(prev.customSections || []), { id: customId, label, kind: newSectionKind }],
      sectionTitles: { ...prev.sectionTitles, [customId]: label },
      layout: { ...prev.layout, leftSections: [...prev.layout.leftSections, customId] },
      sections: { ...prev.sections, [customId]: [createEmptyEntry(customId, newSectionKind)] },
    }));
    onNotify?.(`Added "${label}" to your resume`);
    setNewSectionName('');
  };

  const groups: Array<{ title: string; items: typeof SECTION_CATALOG }> = [
    { title: variant === 'full' ? 'Most used' : 'Core sections (7)', items: SECTION_CATALOG.filter((s) => s.core) },
    { title: variant === 'full' ? 'More sections' : 'Specialized sections (14 — free)', items: SECTION_CATALOG.filter((s) => !s.core) },
  ];

  return (
    <div className="space-y-4">
      {variant === 'full' && (
        <p className="text-[11px] leading-relaxed text-slate-500">
          Click a section to add it to your resume — it appears with an empty entry you can fill in. Click again to remove it.
          Your content is kept if you add it back.
        </p>
      )}

      {groups.map((g) => (
        <div key={g.title}>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{g.title}</div>
          {variant === 'full' ? (
            <div className="grid grid-cols-1 gap-1.5">
              {g.items.map((sec) => {
                const on = active.has(sec.type);
                return (
                  <button
                    key={sec.type}
                    type="button"
                    onClick={() => toggle(sec.type, sec.defaultColumn, sec.label)}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                      on ? 'border-teal-600 bg-teal-50' : 'border-slate-200 bg-white hover:border-teal-400 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        on ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {on ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-xs font-semibold ${on ? 'text-teal-900' : 'text-slate-800'}`}>{sec.label}</span>
                      {sec.hint && <span className="block text-[10.5px] leading-snug text-slate-500">{sec.hint}</span>}
                    </span>
                    <span className={`shrink-0 text-[10px] font-semibold ${on ? 'text-teal-700' : 'text-slate-400'}`}>
                      {on ? 'Added' : 'Add'}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {g.items.map((sec) => {
                const on = active.has(sec.type);
                return (
                  <button
                    key={sec.type}
                    type="button"
                    title={sec.hint}
                    onClick={() => toggle(sec.type, sec.defaultColumn, sec.label)}
                    className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-medium cursor-pointer ${
                      on ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {on ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                    {sec.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ))}

      {/* Unlimited custom sections */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Create your own section</div>
        {variant === 'full' && (
          <p className="mb-2 text-[10.5px] text-slate-500">For anything not listed — Licenses, Security Clearance, Speaking, Patents…</p>
        )}
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={newSectionName}
            onChange={(e) => setNewSectionName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addCustom();
            }}
            placeholder="Section name"
            className="min-w-[150px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
          />
          <select
            value={newSectionKind}
            onChange={(e) => setNewSectionKind(e.target.value as 'timeline' | 'simple' | 'skills')}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
          >
            <option value="timeline">Entries with dates + bullets</option>
            <option value="simple">Simple list</option>
            <option value="skills">Tags</option>
          </select>
          <button
            type="button"
            disabled={!newSectionName.trim()}
            onClick={addCustom}
            className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>

        {(doc.customSections || []).length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {(doc.customSections || []).map((cs) => {
              const on = active.has(cs.id);
              const label = doc.sectionTitles[cs.id] || cs.label;
              return (
                <button
                  key={cs.id}
                  type="button"
                  onClick={() => toggle(cs.id, 'left', label)}
                  className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                    on ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {on ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
