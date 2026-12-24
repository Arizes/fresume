import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BarChart3,
  Columns2,
  Contact,
  ImageOff,
  Image as ImageIcon,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { applyTemplate } from './utils/applyTemplate';
import { createBlankDocument, createDefaultDocument, createEmptyEntry, createId, isPristineSample, STARTER_TEMPLATE } from './data/defaultDocument';
import { RoleExamplePreset } from './data/roleExamples';
import {
  DocumentType,
  JobApplication,
  ResumeDocument,
  SavedSnippet,
  SectionEntry,
  SectionType,
} from './types/resume';
import { TopToolbar, ActiveTopPanel } from './components/TopToolbar';
import { ToolbarPanels } from './components/ToolbarPanels';
import { LeftSidebar, SidebarTool } from './components/LeftSidebar';
import { ResumeCanvas } from './components/ResumeCanvas';
import { FloatingRichToolbar } from './components/FloatingRichToolbar';
import { ContactsModal } from './components/ContactsModal';
import { JobTrackerModal } from './components/JobTrackerModal';
import { AssistantChat } from './components/assistant/AssistantChat';
import { deleteChat } from './components/assistant/useAssistantChat';
import { AdminGate } from './admin/AdminGate';
import { AdminDashboard } from './admin/AdminDashboard';
import { initAnalytics, trackAnalyticsEvent } from './analytics/tracker';
import { AnalyticsEventName } from './analytics/types';
import { generateTailoredCoverLetter } from './utils/careerToolkit';
import { exportPlainText, exportWordDocument } from './utils/exporters';
import { analyzeJobMatch } from './utils/jobMatcher';
import { useAutoLogos } from './utils/useAutoLogos';
import { HomePage, StartOptions } from './components/HomePage';
import { TEMPLATES } from './data/presets';
import { DownloadSheet, PhoneNav } from './components/phone/PhoneNav';
import { analyzeResumeAts } from './utils/atsAnalyzer';
import { isBlankEntry } from './utils/assistant/protocol';
import { useCloseRequest, usePhone } from './utils/usePhone';

type AppRoute = 'home' | 'editor' | 'admin';

function getRouteFromLocation(): AppRoute {
  if (typeof window === 'undefined') return 'home';
  if (window.location.pathname.startsWith('/admin') || window.location.hash.startsWith('#/admin')) {
    return 'admin';
  }
  return window.location.pathname.startsWith('/editor') ? 'editor' : 'home';
}

const STORAGE_DOCS_KEY = 'fresume_documents_v1';
const STORAGE_ACTIVE_KEY = 'fresume_active_doc_v1';
const STORAGE_SNIPPETS_KEY = 'fresume_saved_snippets_v1';
const STORAGE_CHAT_HIDDEN_KEY = 'fresume_chat_hidden_v1';
const STORAGE_JOBS_KEY = 'fresume_job_applications_v1';

function loadInitialDocs(): ResumeDocument[] {
  try {
    const raw = localStorage.getItem(STORAGE_DOCS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Visitors who only ever saw the old built-in sample get a blank resume instead.
        if (parsed.length === 1 && isPristineSample(parsed[0])) return [createBlankDocument()];
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return [createBlankDocument()];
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

function loadInitialJobs(): JobApplication[] {
  try {
    const raw = localStorage.getItem(STORAGE_JOBS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

/** The page at a size that fits the screen. Its height is measured, because `transform` keeps the old one. */
const PhonePaper: React.FC<{ widthPx: number; scale: number; children: React.ReactNode }> = ({ widthPx, scale, children }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => entry.contentRect.height && setHeight(entry.contentRect.height));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="print-scale-reset mx-auto overflow-hidden rounded-sm shadow-lg ring-1 ring-slate-900/10 print:overflow-visible print:shadow-none print:ring-0" style={{ width: widthPx * scale, height: height && height * scale }}>
      <div ref={ref} className="print-scale-reset" style={{ width: widthPx, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        {children}
      </div>
    </div>
  );
};

export default function App() {
  const [route, setRoute] = useState<AppRoute>(getRouteFromLocation);
  const [documents, setDocuments] = useState<ResumeDocument[]>(loadInitialDocs);
  const [activeDocId, setActiveDocId] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_ACTIVE_KEY);
    const docs = loadInitialDocs();
    return saved && docs.some((d) => d.id === saved) ? saved : docs[0].id;
  });
  const [savedSnippets, setSavedSnippets] = useState<SavedSnippet[]>(loadInitialSnippets);
  const [jobs, setJobs] = useState<JobApplication[]>(loadInitialJobs);

  const [historyPast, setHistoryPast] = useState<ResumeDocument[]>([]);
  const [historyFuture, setHistoryFuture] = useState<ResumeDocument[]>([]);

  const [activeTopPanel, setActiveTopPanel] = useState<ActiveTopPanel>(null);
  const [activeSidebarTool, setActiveSidebarTool] = useState<SidebarTool>(null);
  const [focusedRichEl, setFocusedRichEl] = useState<HTMLElement | null>(null);
  const [contactsModalOpen, setContactsModalOpen] = useState(false);
  const [jobTrackerOpen, setJobTrackerOpen] = useState(false);
  /** The chat sits beside the resume from the start, until someone hides it. */
  const [chatDocked, setChatDocked] = useState(() => localStorage.getItem(STORAGE_CHAT_HIDDEN_KEY) !== '1');
  const [chatDialogOpen, setChatDialogOpen] = useState(false);
  const [chatFocusRequest, setChatFocusRequest] = useState(0);
  const [canvasFlash, setCanvasFlash] = useState(false);
  const [zoomMode, setZoomMode] = useState<'auto' | number>('auto');
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const phone = usePhone();
  /** On phones the fields and the finished page take turns, because the page is too small to type on. */
  const [phoneView, setPhoneView] = useState<'edit' | 'preview'>('edit');
  const [examplesFirst, setExamplesFirst] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  /** Stays longer than a toast, because the Undo button is out of reach in the top bar on phones. */
  const [draftApplied, setDraftApplied] = useState<ResumeDocument | null>(null);

  const activeDoc = documents.find((d) => d.id === activeDocId) || documents[0];

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    const path = next === 'editor' ? '/editor' : next === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== path || window.location.hash) {
      window.history.pushState({}, '', path);
    }
    if (next !== 'admin') {
      trackAnalyticsEvent('page_view');
    }
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(getRouteFromLocation());
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);

  useEffect(() => {
    if (route !== 'admin') {
      initAnalytics();
    }
  }, [route]);

  useEffect(() => {
    if (route === 'home') document.title = 'Fresumey — Free Resume Builder, No Paywall';
  }, [route]);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const docWidthPx = activeDoc.layout.paperSize === 'a4' ? 794 : 816;
  const canDockChat = viewportWidth >= 1280 && !phone;
  const chatWidth = Math.round(Math.min(460, Math.max(380, viewportWidth * 0.25)));
  const assistantOpen = canDockChat ? chatDocked : chatDialogOpen;
  const chatBeside = canDockChat && chatDocked;
  const availableWidth = phone
    ? Math.max(280, Math.min(viewportWidth, document.documentElement.clientWidth) - 24)
    : Math.max(320, viewportWidth - (chatBeside ? 160 + chatWidth : 130));
  const autoScale = Math.min(1, Number((availableWidth / docWidthPx).toFixed(3)));
  const effectiveScale = zoomMode === 'auto' ? autoScale : zoomMode;
  // Keep the page centred when there is room, and move it left only as far as the chat needs.
  const chatPadding = chatBeside
    ? Math.min(
        chatWidth + 40,
        Math.max(16, 96 + docWidthPx * effectiveScale + 2 * (chatWidth + 40) - (viewportWidth - 16))
      )
    : undefined;

  const openChat = () => {
    if (canDockChat) {
      setChatDocked(true);
      localStorage.removeItem(STORAGE_CHAT_HIDDEN_KEY);
    } else {
      setActiveTopPanel(null);
      setActiveSidebarTool(null);
      setChatDialogOpen(true);
    }
    setChatFocusRequest((n) => n + 1);
  };
  const openChatRef = useRef(openChat);
  useEffect(() => {
    openChatRef.current = openChat;
  });
  const closeChat = () => {
    if (canDockChat) {
      setChatDocked(false);
      localStorage.setItem(STORAGE_CHAT_HIDDEN_KEY, '1');
    } else {
      setChatDialogOpen(false);
    }
  };

  useCloseRequest(phone && route === 'editor' && Boolean(activeSidebarTool || activeTopPanel), () => {
    setActiveSidebarTool(null);
    setActiveTopPanel(null);
  });

  /** Opens a tool on a phone. Tools that change the look show the page behind them. */
  const openPhoneTool = (tool: SidebarTool, examples = false) => {
    setExamplesFirst(examples);
    setActiveTopPanel(null);
    setActiveSidebarTool(tool);
    if (tool === 'templates') showPhoneView('preview');
  };
  const showPhoneView = (view: 'edit' | 'preview') => {
    setPhoneView(view);
    setZoomMode('auto');
    window.scrollTo({ top: 0 });
  };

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
      localStorage.setItem(STORAGE_JOBS_KEY, JSON.stringify(jobs));
    } catch {
      // ignore
    }
  }, [jobs]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  useEffect(() => {
    if (!draftApplied) return;
    const timer = window.setTimeout(() => setDraftApplied(null), 10000);
    return () => window.clearTimeout(timer);
  }, [draftApplied]);

  const updateActiveDoc = useCallback(
    (updater: (prev: ResumeDocument) => ResumeDocument) => {
      setDocuments((prevDocs) => {
        const current = prevDocs.find((d) => d.id === activeDocId) || prevDocs[0];
        const next = updater(current);
        if (next === current) return prevDocs;
        if (next.templateId !== current.templateId) {
          trackAnalyticsEvent('template_changed', { templateId: next.templateId });
        }
        setHistoryPast((past) => [...past.slice(-39), current]);
        setHistoryFuture([]);
        return prevDocs.map((d) => (d.id === current.id ? next : d));
      });
    },
    [activeDocId]
  );

  /** Changes a resume without an undo step, for logos and links the person did not add themselves. */
  const updateQuietly = useCallback((docId: string, updater: (prev: ResumeDocument) => ResumeDocument) => {
    // React may run this twice; both runs must give the same object, or the Undo bar below loses track of it.
    const results = new Map<ResumeDocument, ResumeDocument>();
    setDocuments((prevDocs) => {
      const current = prevDocs.find((d) => d.id === docId);
      const next = current && (results.get(current) ?? updater(current));
      if (current && next) results.set(current, next);
      if (!next || next === current) return prevDocs;
      setDraftApplied((draft) => (draft === current ? next : draft));
      return prevDocs.map((d) => (d === current ? next : d));
    });
  }, []);
  const leaveLogosAlone = useAutoLogos(activeDoc, documents, updateQuietly);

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
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        navigate(route === 'admin' ? 'editor' : 'admin');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && route === 'editor') {
        e.preventDefault();
        openChatRef.current();
        return;
      }
      const isEditable =
        document.activeElement?.getAttribute('contenteditable') === 'true' ||
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA';
      if (isEditable || chatDialogOpen || route !== 'editor') return;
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
  }, [handleUndo, handleRedo, route, navigate, chatDialogOpen]);

  const handleCreateDoc = (
    type: DocumentType,
    customCoverLetter?: ResumeDocument['coverLetter'],
    customTitle?: string
  ) => {
    const docTitle =
      customTitle ||
      (type === 'cover-letter' ? `${activeDoc.title} — Cover Letter` : `Untitled Resume ${documents.length + 1}`);
    const base = type === 'resume' ? createBlankDocument(docTitle) : createDefaultDocument(type, docTitle);
    if (type === 'cover-letter') {
      base.templateId = activeDoc.templateId;
      base.themeId = activeDoc.themeId;
      base.fontId = activeDoc.fontId;
      base.backgroundId = activeDoc.backgroundId;
      base.header = structuredClone(activeDoc.header);
      if (customCoverLetter) {
        base.coverLetter = structuredClone(customCoverLetter);
      }
    }
    setDocuments((prev) => [base, ...prev]);
    setActiveDocId(base.id);
    setHistoryPast([]);
    setHistoryFuture([]);
    notify(`Created new ${type === 'cover-letter' ? 'Cover Letter' : 'Resume'}`);
  };

  const handleCreateFromExample = (example: RoleExamplePreset) => {
    const built = example.build();
    leaveLogosAlone([built]);
    setDocuments((prev) => [built, ...prev]);
    setActiveDocId(built.id);
    setHistoryPast([]);
    setHistoryFuture([]);
    notify(`Created "${example.role}" starter resume`);
  };

  const handleTailorResumeForJob = (job: JobApplication) => {
    const baseSource =
      documents.find((d) => d.id === job.documentId && d.type === 'resume') ||
      documents.find((d) => d.type === 'resume') ||
      activeDoc;

    const tailored: ResumeDocument = {
      ...structuredClone(baseSource),
      id: createId(),
      type: 'resume',
      title: `${job.role} — ${job.company}`,
      targetJobTitle: job.role,
      targetCompany: job.company,
      targetJobDescription: job.jobDescription,
      updatedAt: new Date().toISOString(),
    };

    setDocuments((prev) => [tailored, ...prev]);
    setActiveDocId(tailored.id);
    setJobs((prev) =>
      prev.map((j) =>
        j.id === job.id ? { ...j, documentId: tailored.id, updatedAt: new Date().toISOString() } : j
      )
    );
    setHistoryPast([]);
    setHistoryFuture([]);
    setActiveSidebarTool('job-match');
    notify(`Created tailored resume for ${job.company}`);
  };

  const handleGenerateCoverLetterForJob = (job: JobApplication) => {
    const sourceResume =
      documents.find((d) => d.id === job.documentId && d.type === 'resume') ||
      documents.find((d) => d.type === 'resume') ||
      activeDoc;

    const match =
      job.jobDescription.trim().length > 25
        ? analyzeJobMatch(sourceResume, job.jobDescription)
        : null;

    const coverLetter = generateTailoredCoverLetter({
      doc: sourceResume,
      companyName: job.company,
      targetRole: job.role,
      tone: 'professional',
      matchedSkills: match?.matchedSkills,
      missingSkillsToAddress: match?.missingSkills,
    });

    const clDoc: ResumeDocument = {
      ...structuredClone(sourceResume),
      id: createId(),
      type: 'cover-letter',
      title: `${job.role} — ${job.company} (Cover Letter)`,
      targetJobTitle: job.role,
      targetCompany: job.company,
      targetJobDescription: job.jobDescription,
      coverLetter,
      updatedAt: new Date().toISOString(),
    };

    setDocuments((prev) => [clDoc, ...prev]);
    setActiveDocId(clDoc.id);
    setJobs((prev) =>
      prev.map((j) =>
        j.id === job.id ? { ...j, coverLetterId: clDoc.id, updatedAt: new Date().toISOString() } : j
      )
    );
    setHistoryPast([]);
    setHistoryFuture([]);
    notify(`Generated matched cover letter for ${job.company}`);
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
    deleteChat(id);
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
    a.download = `${activeDoc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'fresumey'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    trackAnalyticsEvent('export_json', { format: 'json' });
    notify('Exported JSON backup');
  };

  const handleExportWord = () => {
    exportWordDocument(activeDoc);
    trackAnalyticsEvent('export_word', { format: 'docx' });
    notify('Exported Word document (.docx)');
  };

  const handleExportPlainText = () => {
    exportPlainText(activeDoc);
    trackAnalyticsEvent('export_text', { format: 'txt' });
    notify('Exported ATS plain text (.txt)');
  };

  const handleDownloadPdf = () => {
    setActiveTopPanel(null);
    setActiveSidebarTool(null);
    setFocusedRichEl(null);
    if (typeof window.print !== 'function') {
      notify('This browser can’t make PDFs. Open the page in Safari or Chrome.');
      return;
    }
    trackAnalyticsEvent('export_pdf', { format: 'pdf' });
    const prevTitle = document.title;
    document.title = activeDoc.title || 'Fresumey';
    window.setTimeout(() => {
      window.print();
      document.title = prevTitle;
    }, 60);
  };

  // Home page actions -------------------------------------------------------
  const startFromTemplate = (opts: StartOptions = {}) => {
    const { templateId, fullName, title } = opts;
    const tpl = TEMPLATES.find((t) => t.id === templateId) || (fullName || title ? TEMPLATES.find((t) => t.id === STARTER_TEMPLATE) : undefined);
    if (tpl) {
      const base = applyTemplate(createBlankDocument(fullName ? `${fullName} — Resume` : `${tpl.name} Resume`), tpl);
      base.updatedAt = base.createdAt;
      if (fullName) base.header.fullName = fullName;
      if (title) base.header.title = title;
      for (const section of [...base.layout.leftSections, ...base.layout.rightSections]) {
        if (!base.sections[section]?.length) base.sections[section] = [createEmptyEntry(section)];
      }
      setDocuments((prev) => [base, ...prev]);
      setActiveDocId(base.id);
      setHistoryPast([]);
      setHistoryFuture([]);
    }
    setActiveSidebarTool(null);
    setPhoneView('edit');
    navigate('editor');
  };

  const openImportFromHome = () => {
    setActiveTopPanel(null);
    setActiveSidebarTool('import');
    setPhoneView('edit');
    navigate('editor');
  };

  const flashCanvas = () => {
    setCanvasFlash(true);
    window.setTimeout(() => setCanvasFlash(false), 1200);
  };

  if (route === 'admin') {
    return (
      <AdminGate onBackToEditor={() => navigate('editor')}>
        <AdminDashboard onBackToEditor={() => navigate('editor')} />
      </AdminGate>
    );
  }

  if (route === 'home') {
    return (
      <HomePage
        hasWork={documents.length > 1 || documents.some((d) => d.updatedAt !== d.createdAt)}
        onStart={startFromTemplate}
        onContinue={() => navigate('editor')}
        onImport={openImportFromHome}
      />
    );
  }

  const isBlankResume =
    activeDoc.type === 'resume' && Object.values(activeDoc.sections).every((entries) => (entries || []).every(isBlankEntry));

  return (
    <div className="editor-root min-h-screen overflow-x-hidden bg-slate-100 text-slate-900 phone:overflow-x-clip">
      <TopToolbar
        onGoHome={() => navigate('home')}
        doc={activeDoc}
        documents={documents}
        jobCount={jobs.length}
        activePanel={activeTopPanel}
        onTogglePanel={(p) => {
          setActiveTopPanel(p);
          if (p) setActiveSidebarTool(null);
        }}
        onOpenJobTracker={() => {
          setActiveTopPanel(null);
          setActiveSidebarTool(null);
          setJobTrackerOpen(true);
        }}
        assistantOpen={assistantOpen}
        onOpenAssistant={openChat}
        canUndo={historyPast.length > 0}
        canRedo={historyFuture.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSelectDoc={(id) => {
          setActiveDocId(id);
          setHistoryPast([]);
          setHistoryFuture([]);
        }}
        onCreateDoc={(type) => handleCreateDoc(type)}
        onDuplicateDoc={handleDuplicateDoc}
        onDeleteDoc={handleDeleteDoc}
        onDownloadPdf={phone ? () => setDownloadOpen(true) : handleDownloadPdf}
        onExportWord={handleExportWord}
        onExportPlainText={handleExportPlainText}
        onExportJson={handleExportJson}
      />

      <ToolbarPanels
        activePanel={activeTopPanel}
        onClose={() => setActiveTopPanel(null)}
        onSelectPanel={setActiveTopPanel}
        doc={activeDoc}
        onChangeDoc={updateActiveDoc}
      />

      <LeftSidebar
        activeTool={activeSidebarTool}
        showExamples={phone ? examplesFirst : undefined}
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
          trackAnalyticsEvent('resume_imported', { format: 'json' });
        }}
        onCreateFromExample={handleCreateFromExample}
        onSwitchToCoverLetter={(customCl, customTitle) =>
          handleCreateDoc('cover-letter', customCl, customTitle)
        }
        onNotify={notify}
      />

      <FloatingRichToolbar
        targetEl={focusedRichEl}
        onDismiss={() => setFocusedRichEl(null)}
        phone={phone}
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

      <JobTrackerModal
        open={jobTrackerOpen}
        onClose={() => setJobTrackerOpen(false)}
        jobs={jobs}
        documents={documents}
        activeDocId={activeDoc.id}
        onSaveJobs={setJobs}
        onSelectDoc={(id) => {
          setActiveDocId(id);
          setHistoryPast([]);
          setHistoryFuture([]);
        }}
        onTailorResumeForJob={handleTailorResumeForJob}
        onGenerateCoverLetterForJob={handleGenerateCoverLetterForJob}
      />

      {phone && (
        <>
          <div className="no-print sticky top-0 z-20 flex items-center border-b border-slate-200 bg-white/95 px-3 py-1.5 backdrop-blur-md">
            <div role="group" aria-label="View" className="mx-auto flex w-full max-w-md rounded-xl bg-slate-100 p-1">
              {(['edit', 'preview'] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  aria-pressed={phoneView === view}
                  onClick={() => showPhoneView(view)}
                  className={`min-h-10 flex-1 rounded-lg text-sm font-semibold capitalize cursor-pointer ${
                    phoneView === view ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {view}
                </button>
              ))}
            </div>
          </div>
          <PhoneNav
            atsScore={analyzeResumeAts(activeDoc).score}
            onOpenTool={(tool) => openPhoneTool(tool)}
            onOpenDesign={() => {
              setActiveSidebarTool(null);
              setActiveTopPanel('themes');
              showPhoneView('preview');
            }}
            onOpenAssistant={openChat}
            moreOpen={moreOpen}
            onMoreChange={setMoreOpen}
            onOpenJobTracker={() => setJobTrackerOpen(true)}
          />
          <DownloadSheet
            open={downloadOpen}
            onClose={() => setDownloadOpen(false)}
            onPdf={handleDownloadPdf}
            onWord={handleExportWord}
            onPlainText={handleExportPlainText}
            onJson={handleExportJson}
          />
        </>
      )}

      {/* Workspace on phones: the fields, or the finished page */}
      {phone && (
        <main
          className={`print-canvas-wrapper mx-auto max-w-[840px] print:max-w-none px-3 pt-3 ${
            phoneView === 'preview' && (activeTopPanel || activeSidebarTool) ? 'pb-[60dvh]' : 'pb-28'
          }`}
        >
          {phoneView === 'edit' && (
            <div className="no-print">
              <div className="mb-3 flex items-center gap-2">
                <input
                  type="text"
                  value={activeDoc.title}
                  onChange={(e) =>
                    updateActiveDoc((prev) => ({ ...prev, title: e.target.value, updatedAt: new Date().toISOString() }))
                  }
                  aria-label="Document name"
                  enterKeyHint="done"
                  className="min-w-0 flex-1 rounded-[10px] bg-transparent px-2 font-semibold text-slate-800 focus:bg-white focus:outline-2 focus:outline-teal-600"
                />
                {activeDoc.type === 'resume' && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={activeDoc.layout.showPhoto}
                    onClick={() =>
                      updateActiveDoc((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        layout: { ...prev.layout, showPhoto: !prev.layout.showPhoto },
                      }))
                    }
                    className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-slate-600 active:bg-slate-200 cursor-pointer"
                  >
                    {activeDoc.layout.showPhoto ? <ImageIcon className="h-4 w-4 text-teal-700" /> : <ImageOff className="h-4 w-4" />}
                    {activeDoc.layout.showPhoto ? 'Photo: on' : 'Photo: off'}
                  </button>
                )}
              </div>

              {isBlankResume && (
                <div className="mb-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={openChat}
                    aria-haspopup="dialog"
                    className="col-span-2 flex min-h-14 items-center gap-3 rounded-2xl bg-teal-700 px-4 py-2 text-left text-[15px] font-semibold leading-snug text-white active:bg-teal-800 cursor-pointer"
                  >
                    <span className="flex-1">Tell the AI about your work and it writes your resume</span>
                    <ArrowUp className="h-5 w-5 shrink-0 rotate-90" aria-hidden="true" />
                  </button>
                  {([['import', 'Import a resume'], ['templates', 'Start from an example']] as const).map(([tool, label]) => (
                    <button
                      key={tool}
                      type="button"
                      onClick={() => openPhoneTool(tool, true)}
                      className="min-h-11 rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium text-slate-700 active:bg-slate-50 cursor-pointer"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              <ResumeCanvas
                key={activeDoc.id}
                touch
                doc={activeDoc}
                onChangeDoc={updateActiveDoc}
                onFocusRichElement={(el) => setFocusedRichEl(el)}
                onSaveSnippet={handleSaveSnippet}
                onOpenContactsModal={() => setContactsModalOpen(true)}
              />

              {activeDoc.type === 'resume' && (
                <button
                  type="button"
                  onClick={() => setActiveSidebarTool('sections')}
                  className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-teal-400 bg-white/70 text-[15px] font-semibold text-teal-800 active:bg-teal-50 cursor-pointer"
                >
                  <Plus className="h-5 w-5" aria-hidden="true" /> Add a section
                </button>
              )}
              <p className="mt-4 text-center text-[13px] text-slate-500">Saved in this browser as you type</p>
            </div>
          )}

          {/* Always here, because this is what prints. */}
          <div className={phoneView === 'edit' ? 'paper-offstage' : ''} aria-hidden={phoneView === 'edit'}>
            <div className="no-print mb-2 flex items-center justify-between text-[13px] text-slate-600">
              <span>This is your PDF. Tap Edit to change the text.</span>
              <button
                type="button"
                onClick={() => setZoomMode(zoomMode === 'auto' ? 1 : 'auto')}
                className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-teal-800 active:bg-slate-200 cursor-pointer"
              >
                {zoomMode === 'auto' ? 'Zoom in' : 'Fit page'}
              </button>
            </div>
            <div
              tabIndex={effectiveScale > autoScale ? 0 : undefined}
              role={effectiveScale > autoScale ? 'region' : undefined}
              aria-label={effectiveScale > autoScale ? 'Page, zoomed in' : undefined}
              className="print-canvas-wrapper relative -mx-3 overflow-x-auto px-3 pb-6"
            >
              {isBlankResume && (
                <p className="no-print absolute inset-x-10 top-24 z-10 text-center text-[15px] text-slate-600">
                  Your page fills up here as you add your details in Edit.
                </p>
              )}
              <PhonePaper widthPx={docWidthPx} scale={effectiveScale}>
                <ResumeCanvas doc={activeDoc} onChangeDoc={updateActiveDoc} readOnly paged />
              </PhonePaper>
            </div>
          </div>
        </main>
      )}

      {/* Workspace Canvas Area */}
      {!phone && <main
        className={`print-canvas-wrapper pl-20 pr-4 pt-5 sm:pl-24 ${canDockChat ? 'pb-20' : 'pb-28'}`}
        style={{ paddingRight: chatPadding }}
      >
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
            {activeDoc.type === 'resume' && (
              <button
                type="button"
                role="switch"
                aria-checked={activeDoc.layout.showPhoto}
                onClick={() =>
                  updateActiveDoc((prev) => ({
                    ...prev,
                    updatedAt: new Date().toISOString(),
                    layout: { ...prev.layout, showPhoto: !prev.layout.showPhoto },
                  }))
                }
                className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold shadow-2xs cursor-pointer ${
                  activeDoc.layout.showPhoto
                    ? 'border-slate-200 bg-white text-slate-600 hover:border-teal-400 hover:text-teal-700'
                    : 'border-dashed border-slate-300 bg-slate-50 text-slate-500 hover:border-teal-400 hover:text-teal-700'
                }`}
                title={activeDoc.layout.showPhoto ? 'Hide the profile photo' : 'Show a profile photo'}
              >
                {activeDoc.layout.showPhoto ? (
                  <ImageIcon className="h-3.5 w-3.5 text-teal-600" />
                ) : (
                  <ImageOff className="h-3.5 w-3.5" />
                )}
                <span>{activeDoc.layout.showPhoto ? 'Photo: on' : 'Photo: off'}</span>
              </button>
            )}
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
            className={`print-scale-reset rounded-sm transition-shadow duration-300 ${
              canvasFlash ? 'ring-4 ring-teal-400/70' : ''
            }`}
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

        {activeDoc.type === 'resume' && (
          <div className="no-print mx-auto mt-5 max-w-[816px]">
            <button
              type="button"
              onClick={() => setActiveSidebarTool('sections')}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-teal-300 bg-white/70 px-4 py-3 text-[13px] font-semibold text-teal-800 transition-colors hover:border-teal-500 hover:bg-teal-50 cursor-pointer"
            >
              <span className="text-base leading-none">+</span>
              Add a section
              <span className="font-normal text-teal-700/80">— Projects, Achievements, Certificates, Volunteer, your own…</span>
            </button>
          </div>
        )}

        <div className="no-print mx-auto mt-6 flex max-w-[816px] flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-xs text-slate-400">
          <span>
            Auto-saved locally in your browser · Zero watermarks · Unlimited pages, documents &amp; AI tools · Open-source MIT License
          </span>
          <button
            type="button"
            onClick={() => navigate('admin')}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
            title="Private Admin Analytics (Ctrl+Shift+A)"
          >
            <BarChart3 className="h-3 w-3" />
            Admin
          </button>
        </div>
      </main>}

      <AssistantChat
        key={activeDoc.id}
        open={assistantOpen}
        dockWidth={canDockChat ? chatWidth : null}
        focusRequest={chatFocusRequest}
        onClose={closeChat}
        doc={activeDoc}
        onReplaceDoc={(next) => {
          updateActiveDoc(() => next);
          flashCanvas();
          setPhoneView('preview');
          setDraftApplied(next);
        }}
        onCreateDoc={(created) => {
          setDocuments((prev) => [created, ...prev]);
          setActiveDocId(created.id);
          setHistoryPast([]);
          setHistoryFuture([]);
          flashCanvas();
          setPhoneView('preview');
          notify(`Created "${created.title}"`);
        }}
        onTrackEvent={(name, meta) => trackAnalyticsEvent(name as AnalyticsEventName, meta)}
      />

      {!canDockChat && !phone && !chatDialogOpen && (
        <button
          type="button"
          onClick={openChat}
          aria-haspopup="dialog"
          className="no-print fixed inset-x-3 bottom-3 z-20 mx-auto flex min-h-14 max-w-xl items-center gap-3 rounded-2xl border border-slate-300 bg-white py-1.5 pl-4 pr-1.5 text-left shadow-[0_8px_24px_-8px_rgba(38,66,89,0.4)] transition hover:border-teal-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 cursor-pointer"
        >
          <span className="min-w-0 flex-1 text-[15px] leading-snug text-slate-600">
            Tell the AI about your work and it writes your resume
          </span>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
            <ArrowUp className="h-5 w-5" aria-hidden="true" />
          </span>
        </button>
      )}

      {/* Gone after any further edit, so its Undo can only ever undo the draft. */}
      {draftApplied && draftApplied === activeDoc && !toast && !chatDialogOpen && (
        <div
          role="status"
          className="no-print fixed bottom-20 left-1/2 xl:bottom-5 phone:bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-50 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-xl bg-slate-900 py-1.5 pl-4 pr-1.5 text-sm font-medium text-white shadow-xl"
        >
          Your resume is updated.
          <button
            type="button"
            onClick={() => {
              handleUndo();
              setDraftApplied(null);
            }}
            className="min-h-10 rounded-lg px-3 font-semibold text-teal-300 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-teal-300 cursor-pointer"
          >
            Undo
          </button>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`no-print pointer-events-none fixed bottom-20 left-1/2 xl:bottom-5 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl phone:w-max phone:max-w-[90vw] phone:text-sm ${
            activeSidebarTool || activeTopPanel
              ? 'phone:bottom-auto phone:top-32'
              : 'phone:bottom-[calc(4.25rem+env(safe-area-inset-bottom))]'
          }`}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
