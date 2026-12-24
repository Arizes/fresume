import React, { useState } from 'react';
import {
  Briefcase,
  ChevronDown,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FileText,
  FolderOpen,
  LayoutTemplate,
  Mail,
  Palette,
  Plus,
  Redo2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { DocumentType, ResumeDocument } from '../types/resume';
import { BrandMark } from './BrandMark';

export type ActiveTopPanel = 'layout' | 'fonts' | 'themes' | 'preferences' | null;

interface TopToolbarProps {
  doc: ResumeDocument;
  documents: ResumeDocument[];
  jobCount: number;
  activePanel: ActiveTopPanel;
  onTogglePanel: (panel: ActiveTopPanel) => void;
  onOpenJobTracker: () => void;
  assistantOpen: boolean;
  onOpenAssistant: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSelectDoc: (id: string) => void;
  onCreateDoc: (type: DocumentType) => void;
  onDuplicateDoc: (id: string) => void;
  onDeleteDoc: (id: string) => void;
  onDownloadPdf: () => void;
  onExportWord: () => void;
  onExportPlainText: () => void;
  onExportJson: () => void;
  onGoHome: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  doc,
  documents,
  jobCount,
  activePanel,
  onTogglePanel,
  onOpenJobTracker,
  assistantOpen,
  onOpenAssistant,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSelectDoc,
  onCreateDoc,
  onDuplicateDoc,
  onDeleteDoc,
  onDownloadPdf,
  onExportWord,
  onExportPlainText,
  onExportJson,
  onGoHome,
}) => {
  const [docsOpen, setDocsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const navBtn = (panel: Exclude<ActiveTopPanel, null>, label: string, icon: React.ReactNode) => {
    const active = activePanel === panel;
    return (
      <button
        type="button"
        title={label}
        onClick={() => onTogglePanel(active ? null : panel)}
        className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors md:px-3 phone:hidden cursor-pointer ${
          active
            ? 'bg-teal-600 text-white shadow-sm'
            : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        {icon}
        <span className="hidden md:inline">{label}</span>
      </button>
    );
  };

  return (
    <header className="no-print sticky top-0 z-40 phone:static border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-1 px-3 sm:gap-2 md:gap-3 md:px-4 phone:pl-[max(0.75rem,env(safe-area-inset-left))] phone:pr-[max(0.75rem,env(safe-area-inset-right))]">
        {/* Left: Brand & My Documents */}
        <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-none md:gap-3">
          <button
            type="button"
            onClick={onGoHome}
            title="Back to the Fresumey home page"
            className="flex shrink-0 phone:min-h-11 cursor-pointer items-center gap-2 rounded-lg text-left"
          >
            <BrandMark size={32} className="shrink-0 drop-shadow-sm" />
            <div className="hidden leading-none sm:block">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-bold tracking-tight text-slate-900">Fresumey</span>
                <span className="hidden rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700 ring-1 ring-sky-200 xl:inline">
                  All Pro Free
                </span>
              </div>
              <div className="hidden text-[10px] text-slate-400 lg:block">Open-Source Builder</div>
            </div>
          </button>

          <div className="hidden h-5 w-px bg-slate-200 sm:block" />

          {/* Unlimited Documents Switcher */}
          <div className="relative min-w-0">
            <button
              type="button"
              onClick={() => setDocsOpen((v) => !v)}
              aria-expanded={docsOpen}
              className="flex max-w-full items-center phone:min-h-11 phone:text-sm gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 md:px-2.5 cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5 shrink-0 text-teal-600" />
              <span className="min-w-0 truncate sm:max-w-[160px] md:max-w-[130px]">{doc.title}</span>
              <span className="rounded bg-slate-200/80 px-1 text-[10px] text-slate-600 max-[359px]:hidden">
                {documents.length}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </button>

            {docsOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setDocsOpen(false)} />
                <div className="phone-panel absolute left-0 top-10 z-40 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-xl phone:fixed phone:inset-x-3 phone:top-14 phone:w-auto">
                  <div className="mb-1.5 flex items-center justify-between px-2 py-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      My Documents (Unlimited)
                    </span>
                  </div>
                  <div className="panel-scroll max-h-60 space-y-1 overflow-y-auto">
                    {documents.map((item) => {
                      const isCurrent = item.id === doc.id;
                      return (
                        <div
                          key={item.id}
                          className={`group flex items-center justify-between rounded-lg px-2 py-1.5 text-xs ${
                            isCurrent
                              ? 'bg-teal-50 font-semibold text-teal-900'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectDoc(item.id);
                              setDocsOpen(false);
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                          >
                            {item.type === 'cover-letter' ? (
                              <Mail className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                            ) : (
                              <FileText className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                            )}
                            <span className="truncate">{item.title}</span>
                          </button>
                          <div className="flex items-center gap-0.5 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 phone:opacity-100 pointer-coarse:opacity-100">
                            <button
                              type="button"
                              title="Duplicate"
                              onClick={() => onDuplicateDoc(item.id)}
                              aria-label={`Duplicate ${item.title}`}
                              className="rounded p-1 text-slate-400 phone:text-slate-600 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                            {documents.length > 1 && (
                              <button
                                type="button"
                                title="Delete"
                                onClick={() => onDeleteDoc(item.id)}
                                aria-label={`Delete ${item.title}`}
                                className="rounded p-1 text-slate-400 phone:text-slate-600 hover:bg-rose-100 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-slate-100 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        onCreateDoc('resume');
                        setDocsOpen(false);
                      }}
                      className="flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-2 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onCreateDoc('cover-letter');
                        setDocsOpen(false);
                      }}
                      className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Cover Letter
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Center: Undo/Redo + Main Editor-v2 Customization Menus */}
        <div className="flex items-center gap-1 phone:gap-0">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className="grid place-items-center rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 phone:h-11 phone:w-10 cursor-pointer"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            className="grid place-items-center rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 phone:h-11 phone:w-10 cursor-pointer"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <div className="mx-1.5 hidden h-5 w-px bg-slate-200 sm:block phone:hidden" />

          {navBtn('layout', 'Layout', <LayoutTemplate className="h-4 w-4" />)}
          {navBtn('fonts', 'Fonts', <Type className="h-4 w-4" />)}
          {navBtn('themes', 'Themes', <Palette className="h-4 w-4" />)}
          {navBtn('preferences', 'Preferences', <SlidersHorizontal className="h-4 w-4" />)}
        </div>

        {/* Right: Job Tracker + Multi-Format Export + Download PDF */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={onOpenAssistant}
            aria-haspopup="dialog"
            aria-label="AI Assistant"
            title="Describe your experience and get a resume (Ctrl+K)"
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors phone:hidden cursor-pointer ${
              assistantOpen
                ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                : 'border-teal-200 bg-teal-50/70 text-teal-800 hover:border-teal-400 hover:bg-teal-100/70'
            }`}
          >
            <Sparkles className={`h-3.5 w-3.5 ${assistantOpen ? 'text-white' : 'text-teal-600'}`} />
            <span>AI<span className="hidden xl:inline"> Assistant</span></span>
          </button>

          <button
            type="button"
            onClick={onOpenJobTracker}
            title="Job Application Tracker"
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs phone:hidden font-semibold text-slate-700 hover:border-teal-400 hover:text-teal-700 cursor-pointer"
          >
            <Briefcase className="h-3.5 w-3.5 text-teal-600" />
            <span className="hidden lg:inline">Job Tracker</span>
            {jobCount > 0 && (
              <span className="rounded-full bg-teal-100 px-1.5 text-[10px] font-bold text-teal-800">
                {jobCount}
              </span>
            )}
          </button>

          {/* Export Dropdown (Word .docx, ATS Plain Text .txt, JSON) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              title="Export Word (.docx), Plain Text (.txt), or JSON"
              className="hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:flex phone:hidden cursor-pointer"
            >
              <span>Export</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {exportOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setExportOpen(false)} />
                <div className="absolute right-0 top-10 z-40 w-52 rounded-xl border border-slate-200 bg-white p-1.5 text-xs shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      onDownloadPdf();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-700 hover:bg-teal-50 hover:text-teal-800 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-teal-600" />
                    <span>PDF (Real Text Layer)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      onExportWord();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-700 hover:bg-teal-50 hover:text-teal-800 cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5 text-sky-600" />
                    <span>Word Document (.docx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      onExportPlainText();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-700 hover:bg-teal-50 hover:text-teal-800 cursor-pointer"
                  >
                    <FileCode2 className="h-3.5 w-3.5 text-slate-500" />
                    <span>ATS Plain Text (.txt)</span>
                  </button>
                  <div className="my-1 h-px bg-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      onExportJson();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileJson className="h-3.5 w-3.5 text-slate-500" />
                    <span>JSON Backup (.json)</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onDownloadPdf}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 phone:min-h-11 phone:bg-teal-700 cursor-pointer"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span className="phone:hidden">Download PDF</span>
            <span className="hidden phone:inline">Download</span>
          </button>
        </div>
      </div>
    </header>
  );
};
