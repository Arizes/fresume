import React, { useState } from 'react';
import {
  ChevronDown,
  Copy,
  Download,
  FileJson,
  FileText,
  FolderOpen,
  LayoutTemplate,
  Mail,
  Palette,
  Plus,
  Redo2,
  SlidersHorizontal,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { DocumentType, ResumeDocument } from '../types/resume';

export type ActiveTopPanel = 'layout' | 'fonts' | 'themes' | 'preferences' | null;

interface TopToolbarProps {
  doc: ResumeDocument;
  documents: ResumeDocument[];
  activePanel: ActiveTopPanel;
  onTogglePanel: (panel: ActiveTopPanel) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSelectDoc: (id: string) => void;
  onCreateDoc: (type: DocumentType) => void;
  onDuplicateDoc: (id: string) => void;
  onDeleteDoc: (id: string) => void;
  onDownloadPdf: () => void;
  onExportJson: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  doc,
  documents,
  activePanel,
  onTogglePanel,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSelectDoc,
  onCreateDoc,
  onDuplicateDoc,
  onDeleteDoc,
  onDownloadPdf,
  onExportJson,
}) => {
  const [docsOpen, setDocsOpen] = useState(false);

  const navBtn = (panel: Exclude<ActiveTopPanel, null>, label: string, icon: React.ReactNode) => {
    const active = activePanel === panel;
    return (
      <button
        type="button"
        title={label}
        onClick={() => onTogglePanel(active ? null : panel)}
        className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors md:px-3 cursor-pointer ${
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
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-2 px-3 md:gap-3 md:px-4">
        {/* Left: Brand & My Documents */}
        <div className="flex min-w-0 items-center gap-2 md:gap-3">
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 to-slate-800 font-bold text-white shadow-sm">
              F
            </div>
            <div className="hidden leading-none sm:block">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-bold tracking-tight text-slate-900">Fresume</span>
                <span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200 xl:inline">
                  All Pro Free
                </span>
              </div>
              <div className="hidden text-[10px] text-slate-400 lg:block">Open-Source Builder</div>
            </div>
          </div>

          <div className="hidden h-5 w-px bg-slate-200 sm:block" />

          {/* Unlimited Documents Switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setDocsOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 md:px-2.5 cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5 shrink-0 text-teal-600" />
              <span className="max-w-[84px] truncate md:max-w-[130px]">{doc.title}</span>
              <span className="rounded bg-slate-200/80 px-1 text-[10px] text-slate-600">
                {documents.length}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {docsOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setDocsOpen(false)} />
                <div className="absolute left-0 top-10 z-40 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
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
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
                            <button
                              type="button"
                              title="Duplicate"
                              onClick={() => onDuplicateDoc(item.id)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                            {documents.length > 1 && (
                              <button
                                type="button"
                                title="Delete"
                                onClick={() => onDeleteDoc(item.id)}
                                className="rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-600 cursor-pointer"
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
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z)"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Y)"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <div className="mx-1.5 h-5 w-px bg-slate-200" />

          {navBtn('layout', 'Layout', <LayoutTemplate className="h-4 w-4" />)}
          {navBtn('fonts', 'Fonts', <Type className="h-4 w-4" />)}
          {navBtn('themes', 'Themes', <Palette className="h-4 w-4" />)}
          {navBtn('preferences', 'Preferences', <SlidersHorizontal className="h-4 w-4" />)}
        </div>

        {/* Right: Export & Download PDF */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onExportJson}
            title="Export JSON backup"
            className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 lg:flex cursor-pointer"
          >
            <FileJson className="h-3.5 w-3.5 text-slate-500" />
            JSON
          </button>
          <button
            type="button"
            onClick={onDownloadPdf}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 cursor-pointer"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>
    </header>
  );
};
