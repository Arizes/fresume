import React, { useCallback, useEffect, useState } from 'react';
import { Columns2, RotateCcw } from 'lucide-react';
import { createDefaultDocument, createId } from './data/defaultDocument';
import { DocumentType, ResumeDocument, SavedSnippet, SectionEntry, SectionType } from './types/resume';
import { TopToolbar, ActiveTopPanel } from './components/TopToolbar';
import { ToolbarPanels } from './components/ToolbarPanels';
import { LeftSidebar, SidebarTool } from './components/LeftSidebar';
import { ResumeCanvas } from './components/ResumeCanvas';
import { FloatingRichToolbar } from './components/FloatingRichToolbar';

const STORAGE_DOCS_KEY = 'fresume_documents_v1';
const STORAGE_ACTIVE_KEY = 'fresume_active_doc_v1';
const STORAGE_SNIPPETS_KEY = 'fresume_saved_snippets_v1';

function loadInitialDocs(): ResumeDocument[] {
  try {
    const raw = localStorage.getItem(STORAGE_DOCS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  return [createDefaultDocument('resume', 'Software Engineer Resume')];
}

function loadInitialSnippets(): SavedSnippet[] {
  try {
    const raw = localStorage.getItem(STORAGE_SNIPPETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export default function App() {
  const [documents, setDocuments] = useState<ResumeDocument[]>(loadInitialDocs);
  const [activeDocId, setActiveDocId] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_ACTIVE_KEY);
    const docs = loadInitialDocs();
    return saved && docs.some((d) => d.id === saved) ? saved : docs[0].id;
  });
  const [savedSnippets, setSavedSnippets] = useState<SavedSnippet[]>(loadInitialSnippets);

  const [historyPast, setHistoryPast] = useState<ResumeDocument[]>([]);
  const [historyFuture, setHistoryFuture] = useState<ResumeDocument[]>([]);

  const [activeTopPanel, setActiveTopPanel] = useState<ActiveTopPanel>(null);
  const [activeSidebarTool, setActiveSidebarTool] = useState<SidebarTool>(null);
  const [focusedRichEl, setFocusedRichEl] = useState<HTMLElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const activeDoc = documents.find((d) => d.id === activeDocId) || documents[0];

  // Persist to localStorage automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(documents));
      localStorage.setItem(STORAGE_ACTIVE_KEY, activeDoc.id);
    } catch {
      // ignore quota errors
    }
  }, [documents, activeDoc.id]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SNIPPETS_KEY, JSON.stringify(savedSnippets));
    } catch {
      // ignore
    }
  }, [savedSnippets]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  const updateActiveDoc = useCallback(
    (updater: (prev: ResumeDocument) => ResumeDocument) => {
      setDocuments((prevDocs) => {
        const current = prevDocs.find((d) => d.id === activeDocId) || prevDocs[0];
        const next = updater(current);
        if (next === current) return prevDocs;
        setHistoryPast((past) => [...past.slice(-39), current]);
        setHistoryFuture([]);
        return prevDocs.map((d) => (d.id === current.id ? next : d));
      });
    },
    [activeDocId]
  );

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setDocuments((prevDocs) => {
        const current = prevDocs.find((d) => d.id === activeDocId) || prevDocs[0];
        setHistoryFuture((f) => [current, ...f.slice(0, 39)]);
        return prevDocs.map((d) => (d.id === current.id ? previous : d));
      });
      return past.slice(0, -1);
    });
  }, [activeDocId]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setDocuments((prevDocs) => {
        const current = prevDocs.find((d) => d.id === activeDocId) || prevDocs[0];
        setHistoryPast((p) => [...p.slice(-39), current]);
        return prevDocs.map((d) => (d.id === current.id ? next : d));
      });
      return future.slice(1);
    });
  }, [activeDocId]);

  // Global keyboard shortcuts (Ctrl/Cmd+Z, Ctrl/Cmd+Y)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isEditable =
        document.activeElement?.getAttribute('contenteditable') === 'true' ||
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA';
      if (isEditable) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const handleCreateDoc = (type: DocumentType) => {
    const base = createDefaultDocument(
      type,
      type === 'cover-letter' ? `${activeDoc.title} — Cover Letter` : `Untitled Resume ${documents.length + 1}`
    );
    // Sync styling & header from active doc when creating a cover letter
    if (type === 'cover-letter') {
      base.templateId = activeDoc.templateId;
      base.themeId = activeDoc.themeId;
      base.fontId = activeDoc.fontId;
      base.backgroundId = activeDoc.backgroundId;
      base.header = structuredClone(activeDoc.header);
    }
    setDocuments((prev) => [base, ...prev]);
    setActiveDocId(base.id);
    setHistoryPast([]);
    setHistoryFuture([]);
    notify(`Created new ${type === 'cover-letter' ? 'Cover Letter' : 'Resume'}`);
  };

  const handleDuplicateDoc = (id: string) => {
    const target = documents.find((d) => d.id === id);
    if (!target) return;
    const copy: ResumeDocument = {
      ...structuredClone(target),
      id: createId(),
      title: `${target.title} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    setDocuments((prev) => [copy, ...prev]);
    setActiveDocId(copy.id);
    notify('Duplicated document');
  };

  const handleDeleteDoc = (id: string) => {
    if (documents.length <= 1) return;
    const remaining = documents.filter((d) => d.id !== id);
    setDocuments(remaining);
    if (activeDocId === id) {
      setActiveDocId(remaining[0].id);
    }
    notify('Deleted document');
  };

  const handleSaveSnippet = (sectionType: SectionType, entry: SectionEntry) => {
    const snippet: SavedSnippet = {
      id: createId(),
      sectionType,
      savedAt: new Date().toISOString(),
      entry: structuredClone(entry),
    };
    setSavedSnippets((prev) => [snippet, ...prev]);
    notify(`Saved "${entry.title}" to Saved Content`);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(activeDoc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeDoc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'fresume'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported JSON backup');
  };

  const handleDownloadPdf = () => {
    setActiveTopPanel(null);
    setActiveSidebarTool(null);
    setFocusedRichEl(null);
    const prevTitle = document.title;
    document.title = activeDoc.title || 'Fresume';
    window.setTimeout(() => {
      window.print();
      document.title = prevTitle;
    }, 60);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <TopToolbar
        doc={activeDoc}
        documents={documents}
        activePanel={activeTopPanel}
        onTogglePanel={(p) => {
          setActiveTopPanel(p);
          if (p) setActiveSidebarTool(null);
        }}
        canUndo={historyPast.length > 0}
        canRedo={historyFuture.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSelectDoc={(id) => {
          setActiveDocId(id);
          setHistoryPast([]);
          setHistoryFuture([]);
        }}
        onCreateDoc={handleCreateDoc}
        onDuplicateDoc={handleDuplicateDoc}
        onDeleteDoc={handleDeleteDoc}
        onDownloadPdf={handleDownloadPdf}
        onExportJson={handleExportJson}
      />

      <ToolbarPanels
        activePanel={activeTopPanel}
        onClose={() => setActiveTopPanel(null)}
        doc={activeDoc}
        onChangeDoc={updateActiveDoc}
      />

      <LeftSidebar
        activeTool={activeSidebarTool}
        onSelectTool={(t) => {
          setActiveSidebarTool(t);
          if (t) setActiveTopPanel(null);
        }}
        doc={activeDoc}
        onChangeDoc={updateActiveDoc}
        savedSnippets={savedSnippets}
        onDeleteSnippet={(id) => setSavedSnippets((prev) => prev.filter((s) => s.id !== id))}
        onImportJsonDoc={(imported) => {
          setDocuments((prev) => [imported, ...prev]);
          setActiveDocId(imported.id);
        }}
        onSwitchToCoverLetter={() => handleCreateDoc('cover-letter')}
        onNotify={notify}
      />

      <FloatingRichToolbar
        targetEl={focusedRichEl}
        onDismiss={() => setFocusedRichEl(null)}
      />

      {/* Workspace Canvas Area */}
      <main className="print-canvas-wrapper pb-20 pl-20 pr-4 pt-6 sm:pl-24">
        {/* Document Header Controls: Editable Title + Column-Balance Ruler Slider */}
        <div className="no-print mx-auto mb-4 flex max-w-[816px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={activeDoc.title}
              onChange={(e) =>
                updateActiveDoc((prev) => ({
                  ...prev,
                  title: e.target.value,
                  updatedAt: new Date().toISOString(),
                }))
              }
              aria-label="Document title"
              className="rounded-lg border border-transparent bg-transparent px-2 py-1 text-base font-bold text-slate-800 hover:border-slate-300 hover:bg-white focus:border-teal-500 focus:bg-white focus:outline-none"
            />
            <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {activeDoc.type === 'cover-letter' ? 'Cover Letter' : 'Resume'}
            </span>
          </div>

          {/* Live Column-Balance Ruler Slider (just like Editor v2) */}
          {activeDoc.type === 'resume' && !activeDoc.layout.singleColumn && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 shadow-xs">
              <Columns2 className="h-3.5 w-3.5 text-teal-600" />
              <span className="text-[11px] font-medium text-slate-500">Column Split</span>
              <input
                type="range"
                min={-15}
                max={15}
                step={1}
                value={activeDoc.layout.columnBalance}
                onChange={(e) =>
                  updateActiveDoc((prev) => ({
                    ...prev,
                    layout: { ...prev.layout, columnBalance: Number(e.target.value) },
                  }))
                }
                className="w-28 accent-teal-600"
                title="Adjust left/right column balance"
              />
              <span className="w-7 text-right font-mono text-[11px] font-semibold text-slate-700">
                {activeDoc.layout.columnBalance > 0
                  ? `+${activeDoc.layout.columnBalance}`
                  : activeDoc.layout.columnBalance}
              </span>
              {activeDoc.layout.columnBalance !== 0 && (
                <button
                  type="button"
                  onClick={() =>
                    updateActiveDoc((prev) => ({
                      ...prev,
                      layout: { ...prev.layout, columnBalance: 0 },
                    }))
                  }
                  title="Reset balance"
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Pure-DOM WYSIWYG Document */}
        <ResumeCanvas
          doc={activeDoc}
          onChangeDoc={updateActiveDoc}
          onFocusRichElement={(el) => setFocusedRichEl(el)}
          onSaveSnippet={handleSaveSnippet}
        />

        {/* Local-first status note */}
        <div className="no-print mx-auto mt-6 max-w-[816px] text-center text-xs text-slate-400">
          Auto-saved locally in your browser · Zero watermarks · Unlimited pages & documents · Open-source MIT License
        </div>
      </main>

      {/* Subtle Toast */}
      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
