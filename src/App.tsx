import React, { useCallback, useEffect, useState } from 'react';
import { Columns2, Contact, Minus, Plus, RotateCcw } from 'lucide-react';
import { createDefaultDocument, createId } from './data/defaultDocument';
import {
  DocumentType,
  ResumeDocument,
  SavedSnippet,
  SectionEntry,
  SectionType,
  TemplateDefinition,
} from './types/resume';
import { TopToolbar, ActiveTopPanel } from './components/TopToolbar';
import { ToolbarPanels } from './components/ToolbarPanels';
import { LeftSidebar, SidebarTool } from './components/LeftSidebar';
import { ResumeCanvas } from './components/ResumeCanvas';
import { FloatingRichToolbar } from './components/FloatingRichToolbar';
import { ContactsModal } from './components/ContactsModal';
import { AuthModal, LocalUser } from './components/AuthModal';
import { HomePage } from './components/HomePage';

const STORAGE_DOCS_KEY = 'fresume_documents_v1';
const STORAGE_ACTIVE_KEY = 'fresume_active_doc_v1';
const STORAGE_SNIPPETS_KEY = 'fresume_saved_snippets_v1';
const STORAGE_USER_KEY = 'fresume_current_user_v1';

type AppRoute = 'home' | 'editor';

function getRouteFromLocation(): AppRoute {
  if (typeof window === 'undefined') return 'home';
  return window.location.pathname.startsWith('/editor') ? 'editor' : 'home';
}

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

function loadInitialUser(): LocalUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_USER_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return null;
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(getRouteFromLocation);
  const [user, setUser] = useState<LocalUser | null>(loadInitialUser);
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
  const [contactsModalOpen, setContactsModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>(undefined);
  const [pendingPostAuthAction, setPendingPostAuthAction] = useState<(() => void) | null>(null);

  const [zoomMode, setZoomMode] = useState<'auto' | number>('auto');
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const [toast, setToast] = useState<string | null>(null);

  const activeDoc = documents.find((d) => d.id === activeDocId) || documents[0];

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    const targetPath = nextRoute === 'editor' ? '/editor' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(getRouteFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const docWidthPx = activeDoc.layout.paperSize === 'a4' ? 794 : 816;
  const availableWidth = Math.max(320, viewportWidth - 130);
  const autoScale = Math.min(1, Number((availableWidth / docWidthPx).toFixed(3)));
  const effectiveScale = zoomMode === 'auto' ? autoScale : zoomMode;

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

  useEffect(() => {
    try {
      if (user) localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
      else localStorage.removeItem(STORAGE_USER_KEY);
    } catch {
      // ignore
    }
  }, [user]);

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (route !== 'editor') return;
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
  }, [route, handleUndo, handleRedo]);

  const createDocumentNow = useCallback(
    (type: DocumentType) => {
      setDocuments((prev) => {
        const current = prev.find((d) => d.id === activeDocId) || prev[0];
        const base = createDefaultDocument(
          type,
          type === 'cover-letter'
            ? `${current.title} — Cover Letter`
            : `Untitled Resume ${prev.length + 1}`
        );
        if (type === 'cover-letter') {
          base.templateId = current.templateId;
          base.themeId = current.themeId;
          base.fontId = current.fontId;
          base.backgroundId = current.backgroundId;
          base.header = structuredClone(current.header);
        }
        setActiveDocId(base.id);
        return [base, ...prev];
      });
      setHistoryPast([]);
      setHistoryFuture([]);
      notify(`Created new ${type === 'cover-letter' ? 'Cover Letter' : 'Resume'}`);
    },
    [activeDocId, notify]
  );

  const duplicateDocumentNow = useCallback(
    (id: string) => {
      setDocuments((prev) => {
        const target = prev.find((d) => d.id === id);
        if (!target) return prev;
        const copy: ResumeDocument = {
          ...structuredClone(target),
          id: createId(),
          title: `${target.title} (Copy)`,
          updatedAt: new Date().toISOString(),
        };
        setActiveDocId(copy.id);
        return [copy, ...prev];
      });
      notify('Duplicated document');
    },
    [notify]
  );

  // Only require optional free account when saving/creating multiple resumes!
  const handleCreateDoc = (type: DocumentType) => {
    if (!user) {
      setAuthReason(
        'Your current resume is 100% free with zero sign-up needed. Create a free account to save and manage multiple resumes and cover letters.'
      );
      setPendingPostAuthAction(() => () => createDocumentNow(type));
      setAuthModalOpen(true);
      return;
    }
    createDocumentNow(type);
  };

  const handleDuplicateDoc = (id: string) => {
    if (!user) {
      setAuthReason(
        'Sign in or create a free account to duplicate and save multiple versions of your resume.'
      );
      setPendingPostAuthAction(() => () => duplicateDocumentNow(id));
      setAuthModalOpen(true);
      return;
    }
    duplicateDocumentNow(id);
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

  const handleStartFromHome = (tpl?: TemplateDefinition, themeId?: string) => {
    if (tpl) {
      updateActiveDoc((prev) => {
        const existingAll = [...prev.layout.leftSections, ...prev.layout.rightSections];
        let nextLeft = prev.layout.leftSections;
        let nextRight = prev.layout.rightSections;
        if (tpl.defaultLeftSections && tpl.defaultRightSections) {
          const defaultSet = new Set([...tpl.defaultLeftSections, ...tpl.defaultRightSections]);
          const extras = existingAll.filter((s) => !defaultSet.has(s));
          nextLeft = tpl.defaultLeftSections;
          nextRight = [...tpl.defaultRightSections, ...extras];
        }
        return {
          ...prev,
          type: 'resume',
          templateId: tpl.id,
          themeId: themeId || tpl.defaultThemeId,
          fontId: tpl.defaultFontId,
          updatedAt: new Date().toISOString(),
          layout: {
            ...prev.layout,
            singleColumn: tpl.defaultSingleColumn,
            columnBalance: 0,
            showPhoto: tpl.defaultShowPhoto,
            pictureStyle: tpl.defaultPictureStyle,
            leftSections: nextLeft,
            rightSections: nextRight,
          },
        };
      });
    }
    navigate('editor');
  };

  const authModalElement = (
    <AuthModal
      open={authModalOpen}
      reason={authReason}
      user={user}
      onClose={() => {
        setAuthModalOpen(false);
        setAuthReason(undefined);
        setPendingPostAuthAction(null);
      }}
      onAuthSuccess={(signedInUser) => {
        setUser(signedInUser);
        notify(`Welcome, ${signedInUser.name}! Multi-resume saving unlocked.`);
        if (pendingPostAuthAction) {
          const fn = pendingPostAuthAction;
          setPendingPostAuthAction(null);
          fn();
        }
      }}
      onSignOut={() => {
        setUser(null);
        notify('Signed out — continuing in free guest mode');
      }}
    />
  );

  if (route === 'home') {
    return (
      <>
        <HomePage
          sampleDoc={activeDoc}
          user={user}
          documentCount={documents.length}
          onStartEditor={handleStartFromHome}
          onOpenAuth={() => {
            setAuthReason(undefined);
            setPendingPostAuthAction(null);
            setAuthModalOpen(true);
          }}
        />
        {authModalElement}
        {toast && (
          <div className="no-print fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
            {toast}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-100 text-slate-900">
      <TopToolbar
        doc={activeDoc}
        documents={documents}
        user={user}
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
        onGoHome={() => navigate('home')}
        onOpenAuth={() => {
          setAuthReason(undefined);
          setPendingPostAuthAction(null);
          setAuthModalOpen(true);
        }}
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
          if (!user) {
            // In guest mode, replace active resume cleanly without requiring an account
            setDocuments((prev) => prev.map((d) => (d.id === activeDoc.id ? { ...imported, id: activeDoc.id } : d)));
          } else {
            setDocuments((prev) => [imported, ...prev]);
            setActiveDocId(imported.id);
          }
        }}
        onSwitchToCoverLetter={() => handleCreateDoc('cover-letter')}
        onNotify={notify}
      />

      <FloatingRichToolbar
        targetEl={focusedRichEl}
        onDismiss={() => setFocusedRichEl(null)}
      />

      <ContactsModal
        open={contactsModalOpen}
        onClose={() => setContactsModalOpen(false)}
        header={activeDoc.header}
        onUpdateHeader={(field, val) =>
          updateActiveDoc((prev) => ({
            ...prev,
            updatedAt: new Date().toISOString(),
            header: { ...prev.header, [field]: val },
          }))
        }
      />

      {authModalElement}

      {/* Workspace Canvas Area */}
      <main className="print-canvas-wrapper pb-20 pl-20 pr-4 pt-5 sm:pl-24">
        {/* Document Header Controls: Editable Title, Contacts/Socials, 23-step Column Ruler, Zoom */}
        <div
          className="no-print mx-auto mb-4 flex flex-wrap items-center justify-between gap-2.5"
          style={{ maxWidth: `${Math.round(docWidthPx * effectiveScale)}px` }}
        >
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
              className="w-48 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-bold text-slate-800 hover:border-slate-300 hover:bg-white focus:border-teal-500 focus:bg-white focus:outline-none sm:w-56"
            />
            <button
              type="button"
              onClick={() => setContactsModalOpen(true)}
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs hover:border-teal-400 hover:text-teal-700 cursor-pointer"
              title="Edit Email, Phone, LinkedIn, GitHub, X/Twitter, StackOverflow, Dribbble & Medium"
            >
              <Contact className="h-3.5 w-3.5 text-teal-600" />
              <span>Contacts</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 23-Step Discrete Column-Balance Ruler (-11 to +11) */}
            {activeDoc.type === 'resume' && !activeDoc.layout.singleColumn && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1 shadow-2xs">
                <Columns2 className="h-3.5 w-3.5 text-teal-600" />
                <div className="flex flex-col">
                  <input
                    type="range"
                    min={-11}
                    max={11}
                    step={1}
                    value={activeDoc.layout.columnBalance}
                    onChange={(e) =>
                      updateActiveDoc((prev) => ({
                        ...prev,
                        layout: { ...prev.layout, columnBalance: Number(e.target.value) },
                      }))
                    }
                    className="h-3 w-28 accent-teal-600"
                    title="23-step column balance ruler (-11 to +11)"
                  />
                  <div className="flex justify-between px-0.5 text-[8px] font-mono text-slate-400">
                    <span>-11</span>
                    <span className="font-bold text-teal-600">0</span>
                    <span>+11</span>
                  </div>
                </div>
                <span className="w-6 text-right font-mono text-[11px] font-semibold text-slate-700">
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
                    title="Reset column balance to 0"
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            {/* Zoom / Auto-Scale Control */}
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[11px] shadow-2xs">
              <button
                type="button"
                onClick={() =>
                  setZoomMode(Math.max(0.6, Number((effectiveScale - 0.1).toFixed(2))))
                }
                className="rounded p-0.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                title="Zoom out"
              >
                <Minus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setZoomMode('auto')}
                className="min-w-[42px] rounded px-1 text-center font-mono font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                title="Click to reset to Auto-Fit"
              >
                {Math.round(effectiveScale * 100)}%
              </button>
              <button
                type="button"
                onClick={() =>
                  setZoomMode(Math.min(1.2, Number((effectiveScale + 0.1).toFixed(2))))
                }
                className="rounded p-0.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                title="Zoom in"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Pure-DOM WYSIWYG Document with Responsive Scale Factor */}
        <div
          className="print-scale-reset mx-auto"
          style={{
            width: `${Math.round(docWidthPx * effectiveScale)}px`,
          }}
        >
          <div
            className="print-scale-reset"
            style={{
              width: `${docWidthPx}px`,
              transform: effectiveScale === 1 ? undefined : `scale(${effectiveScale})`,
              transformOrigin: 'top left',
            }}
          >
            <ResumeCanvas
              doc={activeDoc}
              onChangeDoc={updateActiveDoc}
              onFocusRichElement={(el) => setFocusedRichEl(el)}
              onSaveSnippet={handleSaveSnippet}
              onOpenContactsModal={() => setContactsModalOpen(true)}
            />
          </div>
        </div>

        {/* Local-first status note */}
        <div className="no-print mx-auto mt-6 max-w-[816px] text-center text-xs text-slate-400">
          {user
            ? `Signed in as ${user.name} · Unlimited saved documents · Zero watermarks · Open-source MIT License`
            : 'Guest mode (no sign-up needed) · Auto-saved locally · Zero watermarks · Sign in anytime to save multiple resumes'}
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
