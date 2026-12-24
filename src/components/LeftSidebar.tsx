import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Eye,
  FileUp,
  LayoutGrid,
  ListPlus,
  Mail,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { SECTION_MAP, TEMPLATES } from '../data/presets';
import { ROLE_EXAMPLES, RoleExamplePreset } from '../data/roleExamples';
import { createDefaultDocument, createId } from '../data/defaultDocument';
import { ResumeDocument, SavedSnippet, SectionType, TemplateDefinition } from '../types/resume';
import { applyTemplate } from '../utils/applyTemplate';
import { isBlankEntry } from '../utils/assistant/protocol';
import { analyzeResumeAts, generateBulletSuggestions } from '../utils/atsAnalyzer';
import { CoverLetterTone, generateTailoredCoverLetter } from '../utils/careerToolkit';
import { buildPlainTextResume } from '../utils/exporters';
import { SpellingCheck } from './SpellingCheck';
import { extractResumeTextFromFile } from '../utils/fileImporter';
import { analyzeJobMatch } from '../utils/jobMatcher';
import { parseRawResumeText } from '../utils/textImporter';
import { CareerToolkitPanel } from './CareerToolkitPanel';
import { JobMatcherPanel } from './JobMatcherPanel';
import { SectionPicker } from './SectionPicker';
import { TemplatePreviewCard } from './TemplatePreviewCard';

export type SidebarTool =
  | 'ats'
  | 'job-match'
  | 'templates'
  | 'sections'
  | 'import'
  | 'optimizer'
  | 'saved'
  | 'cover-letter'
  | null;

interface LeftSidebarProps {
  activeTool: SidebarTool;
  /** Opens the template tool on its examples or templates; left out, it stays where it was. */
  showExamples?: boolean;
  onSelectTool: (tool: SidebarTool) => void;
  doc: ResumeDocument;
  onChangeDoc: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
  savedSnippets: SavedSnippet[];
  onDeleteSnippet: (id: string) => void;
  onImportJsonDoc: (imported: ResumeDocument) => void;
  onCreateFromExample: (example: RoleExamplePreset) => void;
  onSwitchToCoverLetter: (customCoverLetter?: ResumeDocument['coverLetter'], title?: string) => void;
  onNotify: (msg: string) => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeTool,
  showExamples,
  onSelectTool,
  doc,
  onChangeDoc,
  savedSnippets,
  onDeleteSnippet,
  onImportJsonDoc,
  onCreateFromExample,
  onSwitchToCoverLetter,
  onNotify,
}) => {
  const [rawPasteText, setRawPasteText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importingFile, setImportingFile] = useState(false);
  const [isDragOverImport, setIsDragOverImport] = useState(false);

  const [templateTab, setTemplateTab] = useState<'templates' | 'examples'>('templates');
  useEffect(() => {
    if (activeTool === 'templates' && showExamples !== undefined) setTemplateTab(showExamples ? 'examples' : 'templates');
  }, [activeTool, showExamples]);
  const [templateCat, setTemplateCat] = useState<string>('All');
  const [keepCurrentStyle, setKeepCurrentStyle] = useState(false);
  const [showAtsPlainText, setShowAtsPlainText] = useState(false);

  // One-click tailored cover letter generator state
  const [clCompany, setClCompany] = useState(doc.targetCompany || doc.coverLetter.companyName || '');
  const [clRole, setClRole] = useState(doc.targetJobTitle || doc.header.title || '');
  const [clRecipient, setClRecipient] = useState(doc.coverLetter.recipientName || 'Hiring Manager');
  const [clTone, setClTone] = useState<CoverLetterTone>('professional');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const atsReport = useMemo(() => analyzeResumeAts(doc), [doc]);
  // Previews of a nearly empty resume all look the same, so those show sample text instead.
  const hasEnoughToPreview =
    Object.values(doc.sections).flatMap((entries) => entries || []).filter((entry) => !isBlankEntry(entry)).length >= 3;
  const templatePreviewDoc = useMemo<ResumeDocument>(() => {
    if (hasEnoughToPreview) return doc;
    const sample = createDefaultDocument('resume');
    return {
      ...doc,
      header: { ...sample.header, fullName: doc.header.fullName || sample.header.fullName, title: doc.header.title || sample.header.title },
      sections: sample.sections,
      layout: { ...sample.layout },
    };
  }, [doc, hasEnoughToPreview]);
  const bulletSuggestions = useMemo(() => generateBulletSuggestions(doc), [doc]);
  const jobMatchScore = useMemo(() => {
    if (!doc.targetJobDescription || doc.targetJobDescription.trim().length < 25) return null;
    return analyzeJobMatch(doc, doc.targetJobDescription).overallScore;
  }, [doc]);

  const plainTextPreview = useMemo(
    () => (showAtsPlainText ? buildPlainTextResume(doc) : ''),
    [doc, showAtsPlainText]
  );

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
    {
      id: 'job-match',
      label: 'Resume Job Matcher',
      shortLabel: 'Match',
      icon: <Target className="h-4 w-4" />,
      badge: jobMatchScore !== null ? `${jobMatchScore}` : undefined,
    },
    {
      id: 'templates',
      label: 'Templates & Examples',
      shortLabel: 'Templates',
      icon: <LayoutGrid className="h-4 w-4" />,
    },
    {
      id: 'sections',
      label: 'Add or Remove Sections',
      shortLabel: 'Sections',
      icon: <ListPlus className="h-4 w-4" />,
    },
    {
      id: 'optimizer',
      label: 'AI Writing Toolkit',
      shortLabel: 'Toolkit',
      icon: <Sparkles className="h-4 w-4" />,
      badge: bulletSuggestions.length > 0 ? `${bulletSuggestions.length}` : undefined,
    },
    {
      id: 'import',
      label: 'Import Resume',
      shortLabel: 'Import',
      icon: <FileUp className="h-4 w-4" />,
    },
    {
      id: 'saved',
      label: 'Saved Content',
      shortLabel: 'Saved',
      icon: <Bookmark className="h-4 w-4" />,
      badge: savedSnippets.length > 0 ? `${savedSnippets.length}` : undefined,
    },
    {
      id: 'cover-letter',
      label: 'Cover Letter Studio',
      shortLabel: 'Letter',
      icon: <Mail className="h-4 w-4" />,
    },
  ];

  const handleApplyTemplate = (tpl: TemplateDefinition) => {
    onChangeDoc((prev) => applyTemplate(prev, tpl, keepCurrentStyle));
    onNotify(`Applied "${tpl.name}" template`);
  };

  const processImportedFile = async (file: File) => {
    setImportError(null);
    const ext = file.name.toLowerCase().split('.').pop() || '';
    if (ext === 'json' || file.type === 'application/json') {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (parsed && parsed.header && parsed.layout) {
          onImportJsonDoc({ ...parsed, id: createId(), updatedAt: new Date().toISOString() });
          onNotify('Imported JSON resume');
          onSelectTool(null);
        } else {
          setImportError('Invalid Fresumey JSON file structure.');
        }
      } catch {
        setImportError('Could not parse JSON file.');
      }
      return;
    }

    setImportingFile(true);
    try {
      const extractedText = await extractResumeTextFromFile(file);
      const updated = parseRawResumeText(extractedText, doc);
      onImportJsonDoc({ ...updated, id: createId(), type: 'resume' });
      onNotify(`Imported "${file.name}" as a new resume`);
      onSelectTool(null);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to extract resume text from file.');
    } finally {
      setImportingFile(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processImportedFile(file);
    e.target.value = '';
  };

  const handleParseText = () => {
    if (!rawPasteText.trim()) return;
    const updated = parseRawResumeText(rawPasteText, doc);
    onImportJsonDoc({ ...updated, id: createId(), type: 'resume' });
    setRawPasteText('');
    onNotify('Created a new resume from your text');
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
      const colKey =
        SECTION_MAP[sec]?.defaultColumn === 'right' && !prev.layout.singleColumn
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
          [sec]: [
            ...(prev.sections[sec] || []),
            { ...structuredClone(snippet.entry), id: createId() },
          ],
        },
      };
    });
    onNotify(`Inserted saved "${snippet.entry.title}" entry`);
  };

  const handleGenerateTailoredCoverLetter = (createSeparate: boolean) => {
    const jdMatch =
      doc.targetJobDescription && doc.targetJobDescription.trim().length > 25
        ? analyzeJobMatch(doc, doc.targetJobDescription)
        : null;
    const generated = generateTailoredCoverLetter({
      doc,
      companyName: clCompany,
      targetRole: clRole,
      recipientName: clRecipient,
      tone: clTone,
      matchedSkills: jdMatch?.matchedSkills,
      missingSkillsToAddress: jdMatch?.missingSkills,
    });

    if (createSeparate) {
      const title = `${clRole || doc.header.title || 'Role'} — ${clCompany || 'Cover Letter'}`;
      onSwitchToCoverLetter(generated, title);
    } else {
      onChangeDoc((prev) => ({
        ...prev,
        type: 'cover-letter',
        updatedAt: new Date().toISOString(),
        coverLetter: generated,
      }));
      onNotify('Generated tailored cover letter on canvas');
    }
  };

  const drawerWidthClass =
    activeTool === 'templates' ? 'w-[min(90vw,496px)]' : 'w-[min(88vw,408px)]';

  return (
    <>
      {/* Left Floating Rail */}
      <aside className="no-print phone:hidden fixed left-3 top-20 z-30 flex flex-col gap-1 rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-lg backdrop-blur-md">
        {tools.map((tool) => {
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onSelectTool(isActive ? null : tool.id)}
              className={`group relative flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-semibold transition-all cursor-pointer ${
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
                    isActive ? 'bg-white/25 text-white' : 'bg-teal-100 text-teal-800'
                  }`}
                >
                  {tool.badge}
                </span>
              )}
            </button>
          );
        })}
      </aside>

      {/* Slide-out Drawer; on phones a sheet along the bottom. The template sheet leaves the page in view. */}
      {activeTool && activeTool !== 'templates' && (
        <div aria-hidden="true" onClick={() => onSelectTool(null)} className="no-print fixed inset-0 z-40 hidden bg-slate-900/40 phone:block" />
      )}
      {activeTool && (
        <div
          className={`phone-panel no-print fixed left-24 top-20 z-30 flex max-h-[calc(100vh-6rem)] flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl phone:inset-x-0 phone:bottom-0 phone:top-auto phone:z-40 phone:w-full phone:rounded-b-none ${
            activeTool === 'templates' ? 'phone:h-[56dvh]' : 'phone:max-h-[88dvh]'
          } ${drawerWidthClass}`}
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 phone:py-1 phone:pr-1">
            <h3 className="text-sm font-bold phone:text-base text-slate-900">
              {tools.find((t) => t.id === activeTool)?.label}
            </h3>
            <button
              type="button"
              onClick={() => onSelectTool(null)}
              aria-label="Close"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="panel-scroll flex-1 overflow-y-auto overscroll-contain p-4 text-xs phone:pb-[max(1rem,env(safe-area-inset-bottom))]">
            {/* 1. UPGRADED 5-AREA ATS CHECKER + PLAIN-TEXT PARSER VIEW */}
            {activeTool === 'ats' && (
              <div className="space-y-4">
                <div className="flex items-center gap-4 rounded-xl bg-slate-900 p-4 text-white">
                  <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-4 border-teal-400 bg-slate-800">
                    <span className="text-xl font-bold">{atsReport.score}</span>
                    <span className="text-[9px] uppercase tracking-wider text-teal-300">/ 100</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold">{atsReport.tier}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-300">
                      {atsReport.wordCount} words · {atsReport.quantifiedBullets}/
                      {atsReport.totalBullets} quantified bullets
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAtsPlainText((v) => !v)}
                      className="mt-2 inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[10px] font-semibold text-teal-200 hover:bg-white/20 cursor-pointer"
                    >
                      <Eye className="h-3 w-3" />
                      {showAtsPlainText ? 'Back to Score Breakdown' : 'ATS Plain-Text Parser View'}
                    </button>
                  </div>
                </div>

                {showAtsPlainText ? (
                  <div className="space-y-2">
                    <div className="rounded-lg bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800">
                      {doc.layout.singleColumn
                        ? 'Your resume as plain text, in the order software reads it. Check that nothing is missing.'
                        : 'Your resume as plain text. With two columns, some systems mix the sidebar into your work history instead of reading it in this order.'}
                    </div>
                    <pre className="panel-scroll max-h-96 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[10.5px] leading-relaxed text-slate-700">
                      {plainTextPreview}
                    </pre>
                  </div>
                ) : (
                  <>
                    {/* 5-Area Breakdown */}
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        5-Area ATS Breakdown
                      </div>
                      {atsReport.areas.map((area) => (
                        <div key={area.id} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-800">{area.label}</span>
                            <span className="font-bold text-teal-700">{area.score}/100</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full ${
                                area.score >= 80
                                  ? 'bg-emerald-500'
                                  : area.score >= 55
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              }`}
                              style={{ width: `${area.score}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-500">
                            <span>{area.note}</span>
                            {area.id === 'job-match' && (
                              <button
                                type="button"
                                onClick={() => onSelectTool('job-match')}
                                className="font-semibold text-teal-700 hover:underline cursor-pointer"
                              >
                                Match JD →
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* One-click Format Auto-Correction */}
                    {!doc.layout.singleColumn && (
                      <button
                        type="button"
                        onClick={() => {
                          onChangeDoc((prev) => ({
                            ...prev,
                            updatedAt: new Date().toISOString(),
                            layout: { ...prev.layout, singleColumn: true },
                          }));
                          onNotify('Switched to ATS Single-Column layout');
                        }}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 py-2 text-[11px] font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
                      >
                        <Wand2 className="h-3.5 w-3.5" /> Auto-Fix: Switch to Strict Single-Column ATS
                      </button>
                    )}

                    <SpellingCheck key={doc.id} doc={doc} onChangeDoc={onChangeDoc} onNotify={onNotify} />

                    {/* Detailed Checks */}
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
                  </>
                )}
              </div>
            )}

            {/* 2. RESUME JOB MATCHER */}
            {activeTool === 'job-match' && (
              <JobMatcherPanel
                doc={doc}
                onChangeDoc={onChangeDoc}
                onOpenCoverLetterGenerator={() => onSelectTool('cover-letter')}
                onNotify={onNotify}
              />
            )}

            {/* SECTIONS: add Projects, Achievements, Certificates, custom sections… */}
            {activeTool === 'sections' && (
              <SectionPicker doc={doc} onChangeDoc={onChangeDoc} variant="full" onNotify={onNotify} />
            )}

            {/* 3. TEMPLATES + ROLE EXAMPLES */}
            {activeTool === 'templates' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setTemplateTab('templates')}
                    className={`rounded-lg py-1.5 cursor-pointer ${
                      templateTab === 'templates'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Templates ({TEMPLATES.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTemplateTab('examples')}
                    className={`rounded-lg py-1.5 cursor-pointer ${
                      templateTab === 'examples'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Role Examples ({ROLE_EXAMPLES.length})
                  </button>
                </div>

                {templateTab === 'templates' ? (
                  <>
                    <p className="text-[11px] text-slate-600">
                      Every template is one column of plain text with no photo, so hiring software (ATS) can read it.
                      {!hasEnoughToPreview && ' The previews use sample text until you add your own.'}
                    </p>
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

                    <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-700 cursor-pointer">
                      <span>Keep my current colors &amp; font when switching</span>
                      <input
                        type="checkbox"
                        checked={keepCurrentStyle}
                        onChange={(e) => setKeepCurrentStyle(e.target.checked)}
                        className="h-3.5 w-3.5 accent-teal-600"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      {TEMPLATES.filter((t) => templateCat === 'All' || t.category === templateCat).map(
                        (tpl) => (
                          <TemplatePreviewCard
                            key={tpl.id}
                            template={tpl}
                            baseDoc={templatePreviewDoc}
                            active={doc.templateId === tpl.id}
                            keepCurrentStyle={keepCurrentStyle}
                            onSelect={handleApplyTemplate}
                          />
                        )
                      )}
                    </div>
                  </>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-[11px] text-slate-500">
                      Start a new recruiter-tested resume pre-filled for your target role and industry. Your current document stays untouched.
                    </p>
                    {ROLE_EXAMPLES.map((ex) => (
                      <div
                        key={ex.id}
                        className="rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-teal-400"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">{ex.role}</span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {ex.category}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                          {ex.tagline}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            onCreateFromExample(ex);
                            onSelectTool(null);
                          }}
                          className="mt-2.5 flex w-full items-center justify-center gap-1 rounded-lg bg-slate-900 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Create From {ex.role} Example
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 4. MULTI-FORMAT IMPORT (JSON, DOCX, PDF, TXT, MD) */}
            {activeTool === 'import' && (
              <div className="space-y-4">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOverImport(true);
                  }}
                  onDragLeave={() => setIsDragOverImport(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOverImport(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void processImportedFile(file);
                  }}
                  className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                    isDragOverImport
                      ? 'border-teal-500 bg-teal-50'
                      : 'border-slate-300 bg-slate-50'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,.docx,.pdf,.txt,.md,application/json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                    className="hidden"
                    onChange={handleFileInputChange}
                  />
                  <Upload className="mx-auto mb-2 h-6 w-6 text-teal-600" />
                  <div className="font-bold text-slate-800">
                    {importingFile ? 'Parsing file locally...' : 'Drop or Upload Your Resume'}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Supports <strong>DOCX, PDF, TXT, MD, and Fresumey JSON</strong> — 100% private in-browser extraction.
                  </p>
                  <button
                    type="button"
                    disabled={importingFile}
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-3 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    Choose Resume File
                  </button>
                  {importError && (
                    <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-left text-[11px] text-rose-700">
                      {importError}
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 font-semibold text-slate-800">
                    Or Paste Plain-Text Resume
                  </div>
                  <p className="mb-2 text-[11px] text-slate-500">
                    Paste your existing resume text (with headings like Experience, Education, Skills) and Fresumey will parse it locally into your canvas.
                  </p>
                  <textarea
                    rows={7}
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
                    Parse &amp; Fill Canvas
                  </button>
                </div>
              </div>
            )}

            {/* 5. AI WRITING TOOLKIT (Linter + Categorized Bullets + Summary/Objective + Bio) */}
            {activeTool === 'optimizer' && (
              <CareerToolkitPanel
                doc={doc}
                bulletSuggestions={bulletSuggestions}
                onApplyBulletSuggestion={handleApplySuggestion}
                onChangeDoc={onChangeDoc}
                onNotify={onNotify}
              />
            )}

            {/* 6. SAVED CONTENT */}
            {activeTool === 'saved' && (
              <div className="space-y-3">
                <p className="text-[11px] text-slate-500">
                  Save a job, project or achievement with its bookmark icon, and you can add it to any resume from here.
                </p>
                {savedSnippets.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-slate-400">
                    No saved entries yet.
                  </div>
                ) : (
                  savedSnippets.map((snip) => (
                    <div
                      key={snip.id}
                      className="space-y-1.5 rounded-xl border border-slate-200 p-3"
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

            {/* 7. COVER LETTER STUDIO + ONE-CLICK TAILORED GENERATOR */}
            {activeTool === 'cover-letter' && (
              <div className="space-y-3.5">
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
                    <div className="mt-0.5 text-[10px] text-slate-500">Matched header &amp; body</div>
                  </button>
                </div>

                {/* One-Click Tailored Cover Letter Generator */}
                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center gap-1.5 font-bold text-slate-900">
                    <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                    One-Click Tailored Cover Letter Generator
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Pulls your real quantified highlights, skills, and any Job Matcher keywords to draft a tailored letter with matching visual design.
                  </p>

                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-700">Target Company</span>
                    <input
                      value={clCompany}
                      onChange={(e) => setClCompany(e.target.value)}
                      placeholder="Acme Technologies"
                      className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-700">Target Role</span>
                    <input
                      value={clRole}
                      onChange={(e) => setClRole(e.target.value)}
                      placeholder="Senior Full-Stack Engineer"
                      className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-700">Recipient Name</span>
                    <input
                      value={clRecipient}
                      onChange={(e) => setClRecipient(e.target.value)}
                      placeholder="Hiring Manager"
                      className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
                    />
                  </label>

                  <div>
                    <span className="text-[11px] font-semibold text-slate-700">Letter Tone</span>
                    <div className="mt-1 grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ['professional', 'Professional'],
                          ['enthusiastic', 'Enthusiastic'],
                          ['executive', 'Executive'],
                          ['career-pivot', 'Career Pivot'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setClTone(id)}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                            clTone === id
                              ? 'border-teal-600 bg-teal-50 text-teal-800'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleGenerateTailoredCoverLetter(false)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-600 py-2 font-semibold text-white hover:bg-teal-700 cursor-pointer"
                    >
                      <Wand2 className="h-3.5 w-3.5" /> Generate &amp; Preview Here
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGenerateTailoredCoverLetter(true)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 font-semibold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Create as Separate Matched Document
                    </button>
                  </div>
                </div>

                {/* Stylized Cover Letter Digital Signature */}
                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-bold text-slate-800">Digital Signature Block</span>
                    <input
                      type="checkbox"
                      checked={Boolean(doc.coverLetter.showSignature)}
                      onChange={(e) =>
                        onChangeDoc((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          coverLetter: {
                            ...prev.coverLetter,
                            showSignature: e.target.checked,
                            signatureText: prev.coverLetter.signatureText || prev.header.fullName,
                            signatureStyle: prev.coverLetter.signatureStyle || 'script',
                          },
                        }))
                      }
                      className="h-4 w-4 accent-teal-600"
                    />
                  </label>
                  {doc.coverLetter.showSignature && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ['script', 'Script'],
                          ['italic-serif', 'Editorial'],
                          ['clean', 'Minimal'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() =>
                            onChangeDoc((prev) => ({
                              ...prev,
                              coverLetter: { ...prev.coverLetter, signatureStyle: id },
                            }))
                          }
                          className={`rounded-lg border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                            (doc.coverLetter.signatureStyle || 'script') === id
                              ? 'border-teal-600 bg-teal-50 text-teal-800'
                              : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
