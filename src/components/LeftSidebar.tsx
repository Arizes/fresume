import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  FileUp,
  LayoutGrid,
  Mail,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { COLOR_THEMES, SECTION_MAP, TEMPLATES } from '../data/presets';
import { createId } from '../data/defaultDocument';
import { ResumeDocument, SavedSnippet, SectionType } from '../types/resume';
import { analyzeResumeAts, generateBulletSuggestions } from '../utils/atsAnalyzer';
import { parseRawResumeText } from '../utils/textImporter';

export type SidebarTool =
  | 'ats'
  | 'import'
  | 'templates'
  | 'saved'
  | 'optimizer'
  | 'cover-letter'
  | null;

interface LeftSidebarProps {
  activeTool: SidebarTool;
  onSelectTool: (tool: SidebarTool) => void;
  doc: ResumeDocument;
  onChangeDoc: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
  savedSnippets: SavedSnippet[];
  onDeleteSnippet: (id: string) => void;
  onImportJsonDoc: (imported: ResumeDocument) => void;
  onSwitchToCoverLetter: () => void;
  onNotify: (msg: string) => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeTool,
  onSelectTool,
  doc,
  onChangeDoc,
  savedSnippets,
  onDeleteSnippet,
  onImportJsonDoc,
  onSwitchToCoverLetter,
  onNotify,
}) => {
  const [rawPasteText, setRawPasteText] = useState('');
  const [templateCat, setTemplateCat] = useState<string>('All');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const atsReport = useMemo(() => analyzeResumeAts(doc), [doc]);
  const bulletSuggestions = useMemo(() => generateBulletSuggestions(doc), [doc]);

  const tools: Array<{
    id: Exclude<SidebarTool, null>;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
    {
      id: 'ats',
      label: 'ATS Checker',
      shortLabel: 'ATS',
      icon: <ShieldCheck className="h-4 w-4" />,
      badge: `${atsReport.score}`,
    },
    { id: 'templates', label: 'Templates', shortLabel: 'Templates', icon: <LayoutGrid className="h-4 w-4" /> },
    { id: 'import', label: 'Import Content', shortLabel: 'Import', icon: <FileUp className="h-4 w-4" /> },
    {
      id: 'optimizer',
      label: 'Content Optimizer',
      shortLabel: 'Optimize',
      icon: <Sparkles className="h-4 w-4" />,
      badge: bulletSuggestions.length > 0 ? `${bulletSuggestions.length}` : undefined,
    },
    {
      id: 'saved',
      label: 'Saved Content',
      shortLabel: 'Saved',
      icon: <Bookmark className="h-4 w-4" />,
      badge: savedSnippets.length > 0 ? `${savedSnippets.length}` : undefined,
    },
    { id: 'cover-letter', label: 'Cover Letter', shortLabel: 'Letter', icon: <Mail className="h-4 w-4" /> },
  ];

  const handleApplyTemplate = (templateId: ResumeDocument['templateId']) => {
    const tpl = TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    onChangeDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      templateId: tpl.id,
      themeId: tpl.defaultThemeId,
      fontId: tpl.defaultFontId,
      layout: {
        ...prev.layout,
        singleColumn: tpl.defaultSingleColumn,
      },
    }));
    onNotify(`Applied "${tpl.name}" template`);
  };

  const handleJsonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && parsed.header && parsed.layout) {
          onImportJsonDoc({ ...parsed, id: createId(), updatedAt: new Date().toISOString() });
          onNotify('Imported JSON resume');
          onSelectTool(null);
        } else {
          onNotify('Invalid Fresume JSON file');
        }
      } catch {
        onNotify('Could not parse JSON file');
      }
    };
    reader.readAsText(file);
  };

  const handleParseText = () => {
    if (!rawPasteText.trim()) return;
    const updated = parseRawResumeText(rawPasteText, doc);
    onChangeDoc(() => updated);
    setRawPasteText('');
    onNotify('Parsed resume text into editor');
    onSelectTool(null);
  };

  const handleApplySuggestion = (
    sectionType: SectionType,
    entryId: string,
    bulletIndex: number,
    suggested: string
  ) => {
    onChangeDoc((prev) => {
      const entries = prev.sections[sectionType] || [];
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        sections: {
          ...prev.sections,
          [sectionType]: entries.map((e) => {
            if (e.id !== entryId) return e;
            const bullets = [...(e.bullets || [])];
            bullets[bulletIndex] = suggested;
            return { ...e, bullets };
          }),
        },
      };
    });
    onNotify('Applied bullet rewrite');
  };

  const handleInsertSnippet = (snippet: SavedSnippet) => {
    onChangeDoc((prev) => {
      const sec = snippet.sectionType;
      const inLayout =
        prev.layout.leftSections.includes(sec) || prev.layout.rightSections.includes(sec);
      const colKey = SECTION_MAP[sec]?.defaultColumn === 'right' && !prev.layout.singleColumn
        ? 'rightSections'
        : 'leftSections';

      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        layout: inLayout
          ? prev.layout
          : { ...prev.layout, [colKey]: [...prev.layout[colKey], sec] },
        sections: {
          ...prev.sections,
          [sec]: [...(prev.sections[sec] || []), { ...structuredClone(snippet.entry), id: createId() }],
        },
      };
    });
    onNotify(`Inserted saved "${snippet.entry.title}" entry`);
  };

  return (
    <>
      {/* Left Floating Rail */}
      <aside className="no-print fixed left-3 top-20 z-30 flex flex-col gap-1.5 rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-lg backdrop-blur-md">
        {tools.map((tool) => {
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onSelectTool(isActive ? null : tool.id)}
              className={`group relative flex flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-[10px] font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
              title={tool.label}
            >
              {tool.icon}
              <span className="leading-none">{tool.shortLabel}</span>
              {tool.badge && (
                <span
                  className={`absolute right-1 top-1 rounded-full px-1 text-[9px] font-bold leading-tight ${
                    isActive
                      ? 'bg-white/25 text-white'
                      : 'bg-teal-100 text-teal-800'
                  }`}
                >
                  {tool.badge}
                </span>
              )}
            </button>
          );
        })}
      </aside>

      {/* Slide-out Drawer */}
      {activeTool && (
        <div className="no-print fixed left-24 top-20 z-30 flex max-h-[calc(100vh-6rem)] w-[min(88vw,390px)] flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h3 className="text-sm font-bold text-slate-900">
              {tools.find((t) => t.id === activeTool)?.label}
            </h3>
            <button
              type="button"
              onClick={() => onSelectTool(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="panel-scroll flex-1 overflow-y-auto p-4 text-xs">
            {/* 1. ATS CHECKER */}
            {activeTool === 'ats' && (
              <div className="space-y-4">
                <div className="flex items-center gap-4 rounded-xl bg-slate-900 p-4 text-white">
                  <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-4 border-teal-400 bg-slate-800">
                    <span className="text-xl font-bold">{atsReport.score}</span>
                    <span className="text-[9px] uppercase tracking-wider text-teal-300">/ 100</span>
                  </div>
                  <div>
                    <div className="text-sm font-bold">
                      {atsReport.score >= 85
                        ? 'ATS Ready'
                        : atsReport.score >= 65
                        ? 'Good — Room to Polish'
                        : 'Needs Attention'}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-300">
                      {atsReport.wordCount} words · {atsReport.quantifiedBullets}/{atsReport.totalBullets} quantified bullets
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {atsReport.checks.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                    >
                      {item.passed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <AlertTriangle
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            item.severity === 'error' ? 'text-rose-500' : 'text-amber-500'
                          }`}
                        />
                      )}
                      <div>
                        <div className="font-semibold text-slate-800">{item.label}</div>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 2. TEMPLATES (All 16 Free) */}
            {activeTool === 'templates' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1">
                  {['All', 'Modern', 'Classic', 'Technical', 'Executive', 'Creative'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTemplateCat(cat)}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                        templateCat === cat
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {TEMPLATES.filter((t) => templateCat === 'All' || t.category === templateCat).map(
                    (tpl) => {
                      const active = doc.templateId === tpl.id;
                      const previewTheme =
                        COLOR_THEMES.find((c) => c.id === tpl.defaultThemeId) || COLOR_THEMES[0];
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleApplyTemplate(tpl.id)}
                          className={`group overflow-hidden rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'border-teal-600 ring-2 ring-teal-500/30'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {/* Mini Template Wireframe Preview */}
                          <div className="h-24 bg-slate-50 p-2">
                            <div className="flex h-full flex-col overflow-hidden rounded border border-slate-200 bg-white shadow-xs">
                              <div
                                className="h-5 w-full px-1.5 py-1"
                                style={{
                                  backgroundColor:
                                    tpl.headerVariant === 'banner'
                                      ? previewTheme.main
                                      : tpl.headerVariant === 'boxed'
                                      ? previewTheme.muted
                                      : '#ffffff',
                                  borderBottom: `2px solid ${previewTheme.accent}`,
                                }}
                              >
                                <div
                                  className="h-1.5 w-12 rounded-full"
                                  style={{
                                    backgroundColor:
                                      tpl.headerVariant === 'banner' ? '#ffffff' : previewTheme.main,
                                  }}
                                />
                              </div>
                              <div
                                className={`grid flex-1 gap-1.5 p-1.5 ${
                                  tpl.defaultSingleColumn ? 'grid-cols-1' : 'grid-cols-3'
                                }`}
                              >
                                <div className="col-span-2 space-y-1">
                                  <div className="h-1 w-10 rounded bg-slate-300" />
                                  <div className="h-1 w-full rounded bg-slate-200" />
                                  <div className="h-1 w-4/5 rounded bg-slate-200" />
                                </div>
                                {!tpl.defaultSingleColumn && (
                                  <div className="space-y-1">
                                    <div
                                      className="h-1 w-6 rounded"
                                      style={{ backgroundColor: previewTheme.accent }}
                                    />
                                    <div className="h-1 w-full rounded bg-slate-200" />
                                    <div className="h-1 w-3/4 rounded bg-slate-200" />
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="p-2">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900">{tpl.name}</span>
                              {tpl.originallyPro && (
                                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700">
                                  Free
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-[10px] text-slate-500">
                              {tpl.description}
                            </p>
                          </div>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            )}

            {/* 3. IMPORT CONTENT */}
            {activeTool === 'import' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={handleJsonUpload}
                  />
                  <Upload className="mx-auto mb-2 h-6 w-6 text-teal-600" />
                  <div className="font-semibold text-slate-800">Import Fresume JSON Backup</div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Restore any previously exported Fresume document locally.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-3 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                  >
                    Choose JSON File
                  </button>
                </div>

                <div>
                  <div className="mb-1.5 font-semibold text-slate-800">
                    Or Paste Plain-Text Resume
                  </div>
                  <p className="mb-2 text-[11px] text-slate-500">
                    Paste your existing resume text (with headings like Experience, Education, Skills) and Fresume will parse it locally in your browser.
                  </p>
                  <textarea
                    rows={8}
                    value={rawPasteText}
                    onChange={(e) => setRawPasteText(e.target.value)}
                    placeholder={`Jane Doe\nProduct Designer\njane@example.com | (555) 123-4567\n\nEXPERIENCE\nSenior Designer | Acme Corp\n- Redesigned checkout flow increasing conversion by 18%\n\nSKILLS\nFigma, Design Systems, React, CSS`}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:border-teal-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!rawPasteText.trim()}
                    onClick={handleParseText}
                    className="mt-2 w-full rounded-lg bg-teal-600 py-2 font-semibold text-white hover:bg-teal-700 disabled:opacity-40 cursor-pointer"
                  >
                    Parse & Fill Canvas
                  </button>
                </div>
              </div>
            )}

            {/* 4. CONTENT OPTIMIZER */}
            {activeTool === 'optimizer' && (
              <div className="space-y-3">
                <div className="rounded-xl bg-teal-50 p-3 text-[11px] text-teal-900">
                  <strong>Local Bullet Optimizer:</strong> Automatically flags passive voice, weak verbs, and unquantified accomplishments — 100% private, zero API credits required.
                </div>

                {bulletSuggestions.length === 0 ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center text-emerald-800">
                    <CheckCircle2 className="mx-auto mb-1.5 h-6 w-6 text-emerald-600" />
                    <div className="font-semibold">All bullets look sharp!</div>
                    <p className="mt-0.5 text-[11px]">
                      Strong action verbs and measurable impact detected across your entries.
                    </p>
                  </div>
                ) : (
                  bulletSuggestions.map((sug, idx) => (
                    <div
                      key={`${sug.entryId}-${sug.bulletIndex}-${idx}`}
                      className="rounded-xl border border-slate-200 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-800">{sug.entryTitle}</span>
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                          Suggestion
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-700">{sug.issue}</p>
                      <div className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-500 line-through">
                        {sug.original}
                      </div>
                      <div className="rounded-lg bg-emerald-50 p-2 text-[11px] text-emerald-900">
                        {sug.suggested}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleApplySuggestion(
                            sug.sectionType,
                            sug.entryId,
                            sug.bulletIndex,
                            sug.suggested
                          )
                        }
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-600 py-1.5 font-semibold text-white hover:bg-teal-700 cursor-pointer"
                      >
                        <Wand2 className="h-3.5 w-3.5" /> Apply Improvement
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* 5. SAVED CONTENT */}
            {activeTool === 'saved' && (
              <div className="space-y-3">
                <p className="text-[11px] text-slate-500">
                  Hover any work experience, project, or achievement on the canvas and click the bookmark icon to save reusable entries here.
                </p>
                {savedSnippets.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-slate-400">
                    No saved entries yet.
                  </div>
                ) : (
                  savedSnippets.map((snip) => (
                    <div
                      key={snip.id}
                      className="rounded-xl border border-slate-200 p-3 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-600">
                            {SECTION_MAP[snip.sectionType]?.label || snip.sectionType}
                          </div>
                          <div className="font-semibold text-slate-900">{snip.entry.title}</div>
                          {snip.entry.subtitle && (
                            <div className="text-[11px] text-slate-500">{snip.entry.subtitle}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteSnippet(snip.id)}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleInsertSnippet(snip)}
                        className="flex w-full items-center justify-center gap-1 rounded-lg border border-teal-200 bg-teal-50 py-1.5 font-medium text-teal-800 hover:bg-teal-100 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" /> Insert into Document
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* 6. COVER LETTER BUILDER */}
            {activeTool === 'cover-letter' && (
              <div className="space-y-3">
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <div className="font-bold text-slate-900">Matching Cover Letter Mode</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                    Fresume automatically matches your cover letter’s header, typography, color theme, and background with your resume — completely free.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeDoc((prev) => ({
                        ...prev,
                        type: 'resume',
                        updatedAt: new Date().toISOString(),
                      }))
                    }
                    className={`rounded-xl border p-3 text-left cursor-pointer ${
                      doc.type === 'resume'
                        ? 'border-teal-600 bg-teal-50 font-semibold text-teal-900'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold">Resume View</div>
                    <div className="mt-0.5 text-[10px] text-slate-500">Multi-section CV canvas</div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeDoc((prev) => ({
                        ...prev,
                        type: 'cover-letter',
                        updatedAt: new Date().toISOString(),
                      }))
                    }
                    className={`rounded-xl border p-3 text-left cursor-pointer ${
                      doc.type === 'cover-letter'
                        ? 'border-teal-600 bg-teal-50 font-semibold text-teal-900'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold">Cover Letter</div>
                    <div className="mt-0.5 text-[10px] text-slate-500">Matched header & body</div>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onSwitchToCoverLetter}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Create Separate Matched Cover Letter
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
