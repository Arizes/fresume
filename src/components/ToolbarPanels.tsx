import React, { useState } from 'react';
import { Check, Plus, RotateCcw, X } from 'lucide-react';
import {
  BACKGROUNDS,
  COLOR_THEMES,
  FONTS,
  PREDEFINED_LAYOUTS,
  SECTION_CATALOG,
} from '../data/presets';
import { createEmptyEntry, createId } from '../data/defaultDocument';
import {
  CustomSectionType,
  DateFormat,
  ExperienceLevel,
  PictureStyle,
  ResumeDocument,
  SectionType,
} from '../types/resume';
import { ActiveTopPanel } from './TopToolbar';

interface ToolbarPanelsProps {
  activePanel: ActiveTopPanel;
  onClose: () => void;
  doc: ResumeDocument;
  onChangeDoc: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
}

export const ToolbarPanels: React.FC<ToolbarPanelsProps> = ({
  activePanel,
  onClose,
  doc,
  onChangeDoc,
}) => {
  const [layoutSubTab, setLayoutSubTab] = useState<'general' | 'header' | 'body' | 'footer'>('general');
  const [bodyMode, setBodyMode] = useState<'predefined' | 'custom'>('custom');
  const [fontFilter, setFontFilter] = useState<'All' | 'Sans-Serif' | 'Serif'>('All');
  const [themeSubTab, setThemeSubTab] = useState<'colors' | 'backgrounds'>('colors');
  const [newSectionName, setNewSectionName] = useState('');
  const [newSectionKind, setNewSectionKind] = useState<'timeline' | 'simple' | 'skills'>('timeline');

  if (!activePanel) return null;

  const updateLayout = (patch: Partial<ResumeDocument['layout']>) =>
    onChangeDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      layout: { ...prev.layout, ...patch },
    }));

  const updateTypo = (patch: Partial<ResumeDocument['typography']>) =>
    onChangeDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      typography: { ...prev.typography, ...patch },
    }));

  const updatePrefs = (patch: Partial<ResumeDocument['preferences']>) =>
    onChangeDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      preferences: { ...prev.preferences, ...patch },
    }));

  const toggleSectionInLayout = (sectionType: SectionType, defaultCol: 'left' | 'right') => {
    onChangeDoc((prev) => {
      const inLeft = prev.layout.leftSections.includes(sectionType);
      const inRight = prev.layout.rightSections.includes(sectionType);

      if (inLeft || inRight) {
        return {
          ...prev,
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
        layout: {
          ...prev.layout,
          [targetKey]: [...prev.layout[targetKey], sectionType],
        },
        sections: {
          ...prev.sections,
          [sectionType]:
            existingEntries && existingEntries.length > 0
              ? existingEntries
              : [createEmptyEntry(sectionType)],
        },
      };
    });
  };

  const handleAddCustomSection = () => {
    const label = newSectionName.trim();
    if (!label) return;
    const customId = `custom-${createId()}` as CustomSectionType;
    onChangeDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      customSections: [
        ...(prev.customSections || []),
        { id: customId, label, kind: newSectionKind },
      ],
      sectionTitles: {
        ...prev.sectionTitles,
        [customId]: label,
      },
      layout: {
        ...prev.layout,
        leftSections: [...prev.layout.leftSections, customId],
      },
      sections: {
        ...prev.sections,
        [customId]: [createEmptyEntry(customId, newSectionKind)],
      },
    }));
    setNewSectionName('');
  };

  const activeSectionsSet = new Set([
    ...doc.layout.leftSections,
    ...doc.layout.rightSections,
  ]);

  const presetTheme = COLOR_THEMES.find((t) => t.id === doc.themeId) || COLOR_THEMES[0];
  const currentTheme = doc.customTheme
    ? { ...presetTheme, main: doc.customTheme.main, accent: doc.customTheme.accent }
    : presetTheme;

  return (
    <div className="no-print fixed left-1/2 top-16 z-40 w-[min(94vw,660px)] -translate-x-1/2 rounded-2xl border border-slate-200 bg-white shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold capitalize text-slate-900">{activePanel}</h3>
          <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700">
            All Options Unlocked
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="panel-scroll max-h-[70vh] overflow-y-auto p-5">
        {/* ======================== LAYOUT PANEL ======================== */}
        {activePanel === 'layout' && (
          <div>
            <div className="mb-4 flex gap-1 rounded-xl bg-slate-100 p-1 text-xs font-medium">
              {(['general', 'header', 'body', 'footer'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setLayoutSubTab(tab)}
                  className={`flex-1 rounded-lg py-1.5 capitalize transition-colors cursor-pointer ${
                    layoutSubTab === tab
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {layoutSubTab === 'general' && (
              <div className="space-y-4 text-xs">
                <div>
                  <div className="mb-1 flex justify-between font-medium text-slate-700">
                    <span>Content Spacing</span>
                    <span className="text-teal-700">{doc.layout.contentSpacing}px</span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={28}
                    value={doc.layout.contentSpacing}
                    onChange={(e) => updateLayout({ contentSpacing: Number(e.target.value) })}
                    className="w-full accent-teal-600"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between font-medium text-slate-700">
                    <span>Document Margins</span>
                    <span className="text-teal-700">{doc.layout.margins}px</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={64}
                    value={doc.layout.margins}
                    onChange={(e) => updateLayout({ margins: Number(e.target.value) })}
                    className="w-full accent-teal-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="mb-1.5 font-medium text-slate-700">Paper Size</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['letter', 'a4'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => updateLayout({ paperSize: sz })}
                          className={`rounded-lg border py-2 font-medium uppercase cursor-pointer ${
                            doc.layout.paperSize === sz
                              ? 'border-teal-600 bg-teal-50 text-teal-800'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {sz === 'letter' ? 'US Letter' : 'A4'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 cursor-pointer">
                    <span className="font-medium text-slate-700">Show List Labels</span>
                    <input
                      type="checkbox"
                      checked={doc.layout.showListLabels}
                      onChange={(e) => updateLayout({ showListLabels: e.target.checked })}
                      className="h-4 w-4 accent-teal-600"
                    />
                  </label>
                </div>
              </div>
            )}

            {layoutSubTab === 'header' && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'showPhoto', label: 'Profile Picture' },
                    { key: 'showTitle', label: 'Show Title' },
                    { key: 'showSummary', label: 'Show Summary' },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 cursor-pointer"
                    >
                      <span className="font-medium text-slate-700">{item.label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(doc.layout[item.key as keyof typeof doc.layout])}
                        onChange={(e) => updateLayout({ [item.key]: e.target.checked })}
                        className="h-4 w-4 accent-teal-600"
                      />
                    </label>
                  ))}
                </div>

                {doc.layout.showPhoto && (
                  <>
                    <div>
                      <div className="mb-1.5 font-medium text-slate-700">
                        Picture Frame Style (All 5 Unlocked)
                      </div>
                      <div className="grid grid-cols-5 gap-2">
                        {(['circle', 'rounded', 'square', 'cut-corner', 'hexagon'] as PictureStyle[]).map(
                          (ps) => (
                            <button
                              key={ps}
                              type="button"
                              onClick={() => updateLayout({ pictureStyle: ps })}
                              className={`flex flex-col items-center gap-1.5 rounded-lg border p-2 capitalize cursor-pointer ${
                                doc.layout.pictureStyle === ps
                                  ? 'border-teal-600 bg-teal-50 font-semibold text-teal-800'
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              <div className={`h-8 w-8 bg-slate-700 photo-${ps}`} />
                              <span className="text-[10px]">{ps.replace('-', ' ')}</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between font-medium text-slate-700">
                        <span>Photo Size</span>
                        <span className="text-teal-700">{doc.layout.photoSize}px</span>
                      </div>
                      <input
                        type="range"
                        min={64}
                        max={120}
                        value={doc.layout.photoSize}
                        onChange={(e) => updateLayout({ photoSize: Number(e.target.value) })}
                        className="w-full accent-teal-600"
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {layoutSubTab === 'body' && (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setBodyMode('predefined')}
                      className={`rounded-lg px-3 py-1 font-medium cursor-pointer ${
                        bodyMode === 'predefined'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      Predefined ({PREDEFINED_LAYOUTS.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBodyMode('custom')}
                      className={`rounded-lg px-3 py-1 font-medium cursor-pointer ${
                        bodyMode === 'custom'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      Custom Sections (21+)
                    </button>
                  </div>
                  <label className="flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={doc.layout.singleColumn}
                      onChange={(e) => updateLayout({ singleColumn: e.target.checked })}
                      className="h-4 w-4 accent-teal-600"
                    />
                    Single Column
                  </label>
                </div>

                {bodyMode === 'predefined' ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    {PREDEFINED_LAYOUTS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          updateLayout({
                            singleColumn: preset.singleColumn,
                            columnBalance: preset.columnBalance,
                            leftSections: preset.leftSections,
                            rightSections: preset.rightSections,
                          })
                        }
                        className="rounded-xl border border-slate-200 p-3 text-left hover:border-teal-500 hover:bg-teal-50/40 cursor-pointer"
                      >
                        <div className="font-semibold text-slate-900">{preset.name}</div>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                          {preset.description}
                        </p>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Core Sections (7)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {SECTION_CATALOG.filter((s) => s.core).map((sec) => {
                          const active = activeSectionsSet.has(sec.type);
                          return (
                            <button
                              key={sec.type}
                              type="button"
                              onClick={() => toggleSectionInLayout(sec.type, sec.defaultColumn)}
                              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-medium cursor-pointer ${
                                active
                                  ? 'border-teal-600 bg-teal-50 text-teal-800'
                                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {active && <Check className="h-3 w-3" />}
                              {sec.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Specialized Sections (14 — Free)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {SECTION_CATALOG.filter((s) => !s.core).map((sec) => {
                          const active = activeSectionsSet.has(sec.type);
                          return (
                            <button
                              key={sec.type}
                              type="button"
                              onClick={() => toggleSectionInLayout(sec.type, sec.defaultColumn)}
                              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-medium cursor-pointer ${
                                active
                                  ? 'border-teal-600 bg-teal-50 text-teal-800'
                                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {active && <Check className="h-3 w-3" />}
                              {sec.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Unlimited Custom Freeform Sections */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Create Custom Section (Unlimited)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={newSectionName}
                          onChange={(e) => setNewSectionName(e.target.value)}
                          placeholder="e.g. Patents, Security Clearance, Speaking..."
                          className="min-w-[180px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
                        />
                        <select
                          value={newSectionKind}
                          onChange={(e) =>
                            setNewSectionKind(e.target.value as 'timeline' | 'simple' | 'skills')
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                        >
                          <option value="timeline">Timeline + Bullets</option>
                          <option value="simple">Simple Cards</option>
                          <option value="skills">Skill Tags</option>
                        </select>
                        <button
                          type="button"
                          disabled={!newSectionName.trim()}
                          onClick={handleAddCustomSection}
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add
                        </button>
                      </div>

                      {(doc.customSections || []).length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {(doc.customSections || []).map((cs) => {
                            const active = activeSectionsSet.has(cs.id);
                            return (
                              <button
                                key={cs.id}
                                type="button"
                                onClick={() => toggleSectionInLayout(cs.id, 'left')}
                                className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                                  active
                                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                                    : 'border-slate-200 bg-white text-slate-600'
                                }`}
                              >
                                {active && <Check className="h-3 w-3" />}
                                {doc.sectionTitles[cs.id] || cs.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {layoutSubTab === 'footer' && (
              <div className="space-y-3 text-xs">
                <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 cursor-pointer">
                  <span className="font-medium text-slate-700">Show Creation / Updated Date</span>
                  <input
                    type="checkbox"
                    checked={doc.layout.showCreationDate}
                    onChange={(e) => updateLayout({ showCreationDate: e.target.checked })}
                    className="h-4 w-4 accent-teal-600"
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 cursor-pointer">
                  <span className="font-medium text-slate-700">Show Page Number</span>
                  <input
                    type="checkbox"
                    checked={doc.layout.showPageNumber}
                    onChange={(e) => updateLayout({ showPageNumber: e.target.checked })}
                    className="h-4 w-4 accent-teal-600"
                  />
                </label>
                {doc.layout.showPageNumber && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateLayout({ pageNumberFormat: 'slash' })}
                      className={`rounded-lg border py-2 font-medium cursor-pointer ${
                        doc.layout.pageNumberFormat === 'slash'
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      1/1
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLayout({ pageNumberFormat: 'of' })}
                      className={`rounded-lg border py-2 font-medium cursor-pointer ${
                        doc.layout.pageNumberFormat === 'of'
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      Page 1 of 1
                    </button>
                  </div>
                )}
                <div className="rounded-lg bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800">
                  Zero watermarks — Fresumey never adds branding footers to your PDFs.
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================== FONTS PANEL ======================== */}
        {activePanel === 'fonts' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <div className="mb-1 flex justify-between font-medium text-slate-700">
                  <span>Text Size</span>
                  <span className="text-teal-700">{doc.typography.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={11}
                  max={17}
                  step={0.5}
                  value={doc.typography.fontSize}
                  onChange={(e) => updateTypo({ fontSize: Number(e.target.value) })}
                  className="w-full accent-teal-600"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between font-medium text-slate-700">
                  <span>Line Height</span>
                  <span className="text-teal-700">{(doc.typography.lineHeight ?? 1.46).toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={1.2}
                  max={1.8}
                  step={0.04}
                  value={doc.typography.lineHeight ?? 1.46}
                  onChange={(e) => updateTypo({ lineHeight: Number(e.target.value) })}
                  className="w-full accent-teal-600"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between font-medium text-slate-700">
                  <span>Word Spacing</span>
                  <span className="text-teal-700">{doc.typography.wordSpacing}px</span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={4}
                  step={0.5}
                  value={doc.typography.wordSpacing}
                  onChange={(e) => updateTypo({ wordSpacing: Number(e.target.value) })}
                  className="w-full accent-teal-600"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between font-medium text-slate-700">
                  <span>Letter Spacing</span>
                  <span className="text-teal-700">{doc.typography.letterSpacing}px</span>
                </div>
                <input
                  type="range"
                  min={-0.4}
                  max={1.6}
                  step={0.1}
                  value={doc.typography.letterSpacing}
                  onChange={(e) => updateTypo({ letterSpacing: Number(e.target.value) })}
                  className="w-full accent-teal-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="font-semibold text-slate-700">Font Style (All 18 Unlocked)</span>
              <div className="flex gap-1">
                {(['All', 'Sans-Serif', 'Serif'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFontFilter(cat)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                      fontFilter === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {FONTS.filter((f) => fontFilter === 'All' || f.category === fontFilter).map((font) => {
                const active = doc.fontId === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() => onChangeDoc((prev) => ({ ...prev, fontId: font.id }))}
                    className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-teal-600 bg-teal-50/70 ring-1 ring-teal-600'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className="text-base font-bold text-slate-900"
                      style={{ fontFamily: font.family }}
                    >
                      Your Name
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{font.name}</span>
                      <span className="text-[9px] uppercase text-slate-400">
                        {font.category === 'Sans-Serif' ? 'Sans' : 'Serif'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ======================== THEMES PANEL ======================== */}
        {activePanel === 'themes' && (
          <div className="space-y-4 text-xs">
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1 font-medium">
              <button
                type="button"
                onClick={() => setThemeSubTab('colors')}
                className={`flex-1 rounded-lg py-1.5 cursor-pointer ${
                  themeSubTab === 'colors' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                Colors (74 Palettes)
              </button>
              <button
                type="button"
                onClick={() => setThemeSubTab('backgrounds')}
                className={`flex-1 rounded-lg py-1.5 cursor-pointer ${
                  themeSubTab === 'backgrounds'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                Backgrounds (20 Patterns)
              </button>
            </div>

            {themeSubTab === 'colors' ? (
              <div className="space-y-3">
                {/* Custom Hex Brand Color Picker */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="color"
                        value={currentTheme.main}
                        onChange={(e) =>
                          onChangeDoc((prev) => ({
                            ...prev,
                            updatedAt: new Date().toISOString(),
                            customTheme: {
                              main: e.target.value,
                              accent: prev.customTheme?.accent || currentTheme.accent,
                            },
                          }))
                        }
                        className="h-6 w-6 cursor-pointer rounded border border-slate-300 bg-transparent"
                      />
                      <span>Primary</span>
                    </label>
                    <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="color"
                        value={currentTheme.accent}
                        onChange={(e) =>
                          onChangeDoc((prev) => ({
                            ...prev,
                            updatedAt: new Date().toISOString(),
                            customTheme: {
                              main: prev.customTheme?.main || currentTheme.main,
                              accent: e.target.value,
                            },
                          }))
                        }
                        className="h-6 w-6 cursor-pointer rounded border border-slate-300 bg-transparent"
                      />
                      <span>Accent</span>
                    </label>
                  </div>
                  {doc.customTheme && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDoc((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          customTheme: undefined,
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" /> Reset Custom
                    </button>
                  )}
                </div>

                {['Classic', 'Blue', 'Green', 'Purple', 'Warm', 'Earth'].map((group) => (
                  <div key={group}>
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {group}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {COLOR_THEMES.filter((t) => t.group === group).map((theme) => {
                        const active = !doc.customTheme && doc.themeId === theme.id;
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            title={theme.name}
                            onClick={() =>
                              onChangeDoc((prev) => ({
                                ...prev,
                                themeId: theme.id,
                                customTheme: undefined,
                              }))
                            }
                            className={`relative h-8 w-8 overflow-hidden rounded-full border-2 transition-transform hover:scale-110 cursor-pointer ${
                              active
                                ? 'border-slate-900 ring-2 ring-teal-500 ring-offset-1'
                                : 'border-white shadow-sm'
                            }`}
                            style={{
                              background: `linear-gradient(135deg, ${theme.main} 52%, ${theme.accent} 52%)`,
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 cursor-pointer">
                  <span className="font-medium text-slate-700">Apply Theme Color Tint to Background</span>
                  <input
                    type="checkbox"
                    checked={doc.applyColorToBackground}
                    onChange={(e) =>
                      onChangeDoc((prev) => ({
                        ...prev,
                        applyColorToBackground: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-teal-600"
                  />
                </label>

                <div className="grid grid-cols-4 gap-2">
                  {BACKGROUNDS.map((bg) => {
                    const active = doc.backgroundId === bg.id;
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() =>
                          onChangeDoc((prev) => ({ ...prev, backgroundId: bg.id }))
                        }
                        className={`overflow-hidden rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'border-teal-600 ring-1 ring-teal-600'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div
                          className="h-12 w-full bg-white"
                          style={{
                            backgroundImage: bg.cssPattern(currentTheme.main),
                            backgroundSize: bg.backgroundSize || 'auto',
                          }}
                        />
                        <div className="border-t border-slate-100 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700">
                          {bg.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================== PREFERENCES PANEL ======================== */}
        {activePanel === 'preferences' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="font-medium text-slate-700">Date Format</span>
                <select
                  value={doc.preferences.dateFormat}
                  onChange={(e) => updatePrefs({ dateFormat: e.target.value as DateFormat })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2"
                >
                  <option value="m-d-y">MM / YYYY (US)</option>
                  <option value="d-m-y">DD / MM / YYYY (EU)</option>
                  <option value="y-m-d">YYYY / MM (ISO)</option>
                </select>
              </label>

              <label className="block">
                <span className="font-medium text-slate-700">Date Separator</span>
                <select
                  value={doc.preferences.dateSeparator}
                  onChange={(e) =>
                    updatePrefs({ dateSeparator: e.target.value as '/' | '-' | '.' })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2"
                >
                  <option value="/">Slash (/)</option>
                  <option value="-">Dash (-)</option>
                  <option value=".">Dot (.)</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 cursor-pointer">
                <span className="font-medium text-slate-700">Use Month Name (Jan, Feb)</span>
                <input
                  type="checkbox"
                  checked={doc.preferences.useMonthName}
                  onChange={(e) => updatePrefs({ useMonthName: e.target.checked })}
                  className="h-4 w-4 accent-teal-600"
                />
              </label>

              <label className="block">
                <span className="font-medium text-slate-700">Translate "Present"</span>
                <input
                  type="text"
                  value={doc.preferences.presentLabel}
                  onChange={(e) => updatePrefs({ presentLabel: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="font-medium text-slate-700">Experience Level</span>
                <select
                  value={doc.preferences.experienceLevel}
                  onChange={(e) =>
                    updatePrefs({ experienceLevel: e.target.value as ExperienceLevel })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 capitalize"
                >
                  {(['student', 'graduate', 'intermediate', 'senior', 'freelancer'] as const).map(
                    (lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="block">
                <span className="font-medium text-slate-700">Application Country</span>
                <input
                  type="text"
                  value={doc.preferences.country}
                  onChange={(e) => updatePrefs({ country: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
