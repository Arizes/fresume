import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Eye,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { createId } from '../../data/defaultDocument';
import { TEMPLATES } from '../../data/presets';
import {
  ChatMessage,
  InterviewPhase,
  ResumeOp,
  UndoSnapshot,
} from '../../types/assistant';
import { AiProviderConfig, AiProviderKind, ResumeDocument } from '../../types/resume';
import { loadAiConfig, saveAiConfig } from '../../utils/aiEngine';
import { runAssistantTurn } from '../../utils/assistant/engine';
import { applyOps, splitAutoAndStagedOps } from '../../utils/assistant/protocol';
import { TemplatePreviewCard } from '../TemplatePreviewCard';

interface AssistantPanelProps {
  open: boolean;
  onClose: () => void;
  doc: ResumeDocument;
  onChangeDoc: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
  onHighlightEntry?: (entryId: string) => void;
  onTrackEvent?: (name: string, meta?: Record<string, string | number>) => void;
  onNotify: (msg: string) => void;
}

const PHASE_STEPS: Array<{ id: InterviewPhase; label: string }> = [
  { id: 'basics', label: 'Basics' },
  { id: 'target', label: 'Target' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'skills', label: 'Skills' },
  { id: 'summary', label: 'Summary' },
  { id: 'template', label: 'Template' },
];

const MODEL_DEFAULTS: Record<AiProviderKind, string> = {
  local: 'offline-smart',
  anthropic: 'claude-sonnet-5-5',
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.5-flash',
  ollama: 'llama3.2',
};

function createWelcomeMessage(): ChatMessage {
  return {
    id: createId(),
    role: 'assistant',
    timestamp: new Date().toISOString(),
    phase: 'welcome',
    source: 'local',
    providerLabel: 'AI Resume Assistant',
    content:
      "Hi! I'm your **Fresumey AI Assistant**. Tell me about your background — experience, skills, education, or career goals — and I'll ask smart follow-up questions and build or revise your resume live on the canvas.",
    chips: [
      'Start from scratch',
      "Improve what's here",
      'Recommend a template',
      'Tailor to a job',
    ],
  };
}

function loadChatHistory(docId: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(`fresume_assistant_v1:${docId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [createWelcomeMessage()];
}

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <div key={lineIdx} className={lineIdx > 0 ? 'mt-1' : undefined}>
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={pIdx} className="font-semibold text-slate-900">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
            return (
              <em key={pIdx} className="italic text-slate-700">
                {part.slice(1, -1)}
              </em>
            );
          }
          return <React.Fragment key={pIdx}>{part}</React.Fragment>;
        })}
      </div>
    );
  });
}

export const AssistantPanel: React.FC<AssistantPanelProps> = ({
  open,
  onClose,
  doc,
  onChangeDoc,
  onHighlightEntry,
  onTrackEvent,
  onNotify,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatHistory(doc.id));
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState<InterviewPhase>('welcome');
  const [aiConfig, setAiConfig] = useState<AiProviderConfig>(loadAiConfig);
  const [showSettings, setShowSettings] = useState(false);
  const [expandedDiffs, setExpandedDiffs] = useState<Record<string, boolean>>({});
  const [undoSnapshots, setUndoSnapshots] = useState<UndoSnapshot[]>([]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Reload chat history when switching active document
  useEffect(() => {
    const loaded = loadChatHistory(doc.id);
    setMessages(loaded);
    const lastPhase = [...loaded].reverse().find((m) => m.phase)?.phase || 'welcome';
    setPhase(lastPhase);
    setUndoSnapshots([]);
  }, [doc.id]);

  // Persist chat history per doc
  useEffect(() => {
    try {
      localStorage.setItem(`fresume_assistant_v1:${doc.id}`, JSON.stringify(messages.slice(-40)));
    } catch {
      // ignore
    }
  }, [doc.id, messages]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  // Focus composer when opened
  useEffect(() => {
    if (open) {
      window.setTimeout(() => textareaRef.current?.focus(), 60);
    }
  }, [open]);

  const activePhaseIndex = useMemo(() => {
    const idx = PHASE_STEPS.findIndex((s) => s.id === phase);
    if (phase === 'refine') return PHASE_STEPS.length - 1;
    return idx;
  }, [phase]);

  const latestChips = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant' && messages[i].chips?.length) {
        return messages[i].chips || [];
      }
    }
    return [];
  }, [messages]);

  const updateAiConfig = (patch: Partial<AiProviderConfig>) => {
    setAiConfig((prev) => {
      const next = { ...prev, ...patch };
      saveAiConfig(next);
      return next;
    });
  };

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: createId(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (rawText === undefined) setInput('');
    setLoading(true);

    onTrackEvent?.('ai_assistant_message', { provider: aiConfig.provider });

    try {
      const turn = await runAssistantTurn(doc, nextHistory, text, phase, aiConfig);
      const { autoOps, stagedOps } = splitAutoAndStagedOps(turn.ops, turn.confidence);

      let appliedDiffs: ChatMessage['appliedDiffs'] = [];
      let turnUndoId: string | undefined;

      if (autoOps.length > 0) {
        const snapshotBefore = structuredClone(doc);
        const { doc: updatedDoc, diffs, touchedEntryIds } = applyOps(doc, autoOps);
        if (diffs.length > 0) {
          turnUndoId = createId();
          setUndoSnapshots((prev) => [
            ...prev.slice(-19),
            { turnId: turnUndoId!, before: snapshotBefore },
          ]);
          onChangeDoc(() => updatedDoc);
          appliedDiffs = diffs;
          onTrackEvent?.('ai_assistant_applied', { changes: diffs.length });
          if (touchedEntryIds[0] && onHighlightEntry) {
            window.setTimeout(() => onHighlightEntry(touchedEntryIds[0]), 120);
          }
        }
      }

      const assistantMsg: ChatMessage = {
        id: createId(),
        role: 'assistant',
        content: turn.reply,
        timestamp: new Date().toISOString(),
        phase: turn.phase,
        source: turn.source,
        providerLabel: turn.providerLabel,
        fallbackNote: turn.fallbackNote,
        followUps: turn.followUps,
        chips: turn.chips,
        appliedDiffs,
        stagedOps: stagedOps.length > 0 ? stagedOps : undefined,
        templateRecommendations: turn.templateRecommendations,
        turnUndoId,
      };

      setPhase(turn.phase);
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: createId(),
          role: 'assistant',
          content: `Something went wrong while processing that request (${err instanceof Error ? err.message : 'unknown error'}). Try again or switch to the Local Offline provider in AI Settings.`,
          timestamp: new Date().toISOString(),
          source: 'local',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleUndoTurn = (msgId: string, turnUndoId: string) => {
    const snap = undoSnapshots.find((s) => s.turnId === turnUndoId);
    if (!snap) {
      onNotify('Undo snapshot no longer available (use top toolbar Undo)');
      return;
    }
    onChangeDoc(() => snap.before);
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, undone: true } : m))
    );
    onNotify('Reverted AI assistant changes');
  };

  const handleApplyStaged = (msgId: string, ops: ResumeOp[]) => {
    const snapshotBefore = structuredClone(doc);
    const { doc: updatedDoc, diffs, touchedEntryIds } = applyOps(doc, ops);
    if (diffs.length > 0) {
      const turnUndoId = createId();
      setUndoSnapshots((prev) => [
        ...prev.slice(-19),
        { turnId: turnUndoId, before: snapshotBefore },
      ]);
      onChangeDoc(() => updatedDoc);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                stagedApplied: true,
                appliedDiffs: [...(m.appliedDiffs || []), ...diffs],
                turnUndoId: m.turnUndoId || turnUndoId,
              }
            : m
        )
      );
      if (touchedEntryIds[0] && onHighlightEntry) {
        window.setTimeout(() => onHighlightEntry(touchedEntryIds[0]), 120);
      }
      onTrackEvent?.('ai_assistant_staged_applied', { changes: diffs.length });
      onNotify(`Applied ${diffs.length} change${diffs.length === 1 ? '' : 's'} to resume`);
    }
  };

  const handleDismissStaged = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, stagedDismissed: true } : m))
    );
  };

  const handleApplyRecommendedTemplate = (templateId: ResumeDocument['templateId']) => {
    const tpl = TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const { doc: updatedDoc } = applyOps(doc, [
      { op: 'setTemplate', templateId: tpl.id, reason: tpl.description },
    ]);
    onChangeDoc(() => updatedDoc);
    onNotify(`Applied "${tpl.name}" template`);
  };

  const handleResetChat = () => {
    const fresh = [createWelcomeMessage()];
    setMessages(fresh);
    setPhase('welcome');
    setUndoSnapshots([]);
    onNotify('Started fresh AI assistant conversation');
  };

  const engineBadge =
    aiConfig.provider === 'local'
      ? 'Offline · $0'
      : `${aiConfig.provider.charAt(0).toUpperCase() + aiConfig.provider.slice(1)}`;

  if (!open) return null;

  return (
    <aside
      aria-label="AI Resume Assistant"
      className="no-print fixed bottom-0 right-0 top-14 z-40 flex w-full max-w-[390px] flex-col border-l border-slate-200 bg-white shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/90 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-xs">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <h2 className="text-xs font-bold text-slate-900">AI Resume Assistant</h2>
              <button
                type="button"
                onClick={() => setShowSettings((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 ring-1 ring-teal-200 hover:bg-teal-100 cursor-pointer"
                title="Configure AI Provider (Offline, Claude, OpenAI, Gemini, Ollama)"
              >
                <Cpu className="h-2.5 w-2.5" />
                {engineBadge}
              </button>
            </div>
            <p className="text-[10px] text-slate-500">Live resume builder &amp; chat revisions</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            title="AI Provider Settings"
            className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
              showSettings
                ? 'bg-teal-100 text-teal-800'
                : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-800'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetChat}
            title="Reset conversation"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close AI Assistant"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Collapsible BYOK Provider Settings */}
      {showSettings && (
        <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-700">AI Engine (Shared with Toolkit)</span>
            <span className="text-[10px] text-slate-400">Stored locally in browser</span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {(['local', 'anthropic', 'openai', 'gemini', 'ollama'] as AiProviderKind[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() =>
                  updateAiConfig({ provider: p, model: MODEL_DEFAULTS[p] })
                }
                className={`rounded-md px-1.5 py-1 text-[10px] font-semibold capitalize cursor-pointer ${
                  aiConfig.provider === p
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {p === 'local' ? 'Offline' : p}
              </button>
            ))}
          </div>
          {aiConfig.provider !== 'local' && (
            <div className="mt-2 space-y-1.5">
              {aiConfig.provider !== 'ollama' ? (
                <input
                  type="password"
                  value={aiConfig.apiKey}
                  onChange={(e) => updateAiConfig({ apiKey: e.target.value })}
                  placeholder={`Paste ${aiConfig.provider.toUpperCase()} API key (stays in your browser)`}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] focus:border-teal-500 focus:outline-none"
                />
              ) : (
                <input
                  type="text"
                  value={aiConfig.baseUrl || 'http://localhost:11434'}
                  onChange={(e) => updateAiConfig({ baseUrl: e.target.value })}
                  placeholder="http://localhost:11434"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] focus:border-teal-500 focus:outline-none"
                />
              )}
              <input
                type="text"
                value={aiConfig.model}
                onChange={(e) => updateAiConfig({ model: e.target.value })}
                placeholder="Model name"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] focus:border-teal-500 focus:outline-none"
              />
            </div>
          )}
          <p className="mt-1.5 text-[10px] text-slate-500">
            {aiConfig.provider === 'local'
              ? 'Offline mode works immediately with $0 API cost. Connect Claude, OpenAI, Gemini, or local Ollama anytime for deeper generative writing.'
              : 'If the remote provider fails or has no key, Fresume automatically falls back to the offline assistant.'}
          </p>
        </div>
      )}

      {/* Interview Progress Strip */}
      <div className="border-b border-slate-100 bg-white px-3.5 py-2">
        <div className="flex items-center justify-between gap-1">
          {PHASE_STEPS.map((step, i) => {
            const done = activePhaseIndex > i;
            const current = activePhaseIndex === i;
            return (
              <div key={step.id} className="flex flex-1 flex-col items-center gap-1">
                <div
                  className={`h-1.5 w-full rounded-full transition-colors ${
                    done
                      ? 'bg-teal-500'
                      : current
                        ? 'bg-teal-600'
                        : 'bg-slate-200'
                  }`}
                />
                <span
                  className={`text-[9px] font-medium ${
                    current ? 'font-bold text-teal-700' : done ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chat Messages */}
      <div ref={scrollRef} className="panel-scroll flex-1 space-y-3 overflow-y-auto px-3.5 py-3">
        {messages.map((m) => {
          const isUser = m.role === 'user';
          const diffExpanded = Boolean(expandedDiffs[m.id]);

          return (
            <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[92%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                  isUser
                    ? 'rounded-br-sm bg-slate-900 text-white'
                    : 'rounded-bl-sm border border-slate-200/80 bg-slate-50 text-slate-700'
                }`}
              >
                {isUser ? m.content : renderFormattedText(m.content)}
              </div>

              {/* Fallback Note */}
              {!isUser && m.fallbackNote && (
                <div className="mt-1 max-w-[92%] rounded-lg bg-amber-50 px-2.5 py-1 text-[10px] text-amber-800 ring-1 ring-amber-200">
                  {m.fallbackNote}
                </div>
              )}

              {/* Applied ChangeCard */}
              {!isUser && m.appliedDiffs && m.appliedDiffs.length > 0 && (
                <div className="mt-1.5 w-full max-w-[95%] rounded-xl border border-emerald-200 bg-emerald-50/60 p-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedDiffs((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
                      }
                      className="flex items-center gap-1.5 font-semibold text-emerald-800 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>
                        {m.undone
                          ? 'Changes undone'
                          : `${m.appliedDiffs.length} live update${m.appliedDiffs.length === 1 ? '' : 's'} applied`}
                      </span>
                      {diffExpanded ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </button>
                    {m.turnUndoId && !m.undone && (
                      <button
                        type="button"
                        onClick={() => handleUndoTurn(m.id, m.turnUndoId!)}
                        className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 cursor-pointer"
                      >
                        <Undo2 className="h-2.5 w-2.5" /> Undo
                      </button>
                    )}
                  </div>

                  {diffExpanded && (
                    <div className="mt-2 space-y-1.5 border-t border-emerald-200/70 pt-2">
                      {m.appliedDiffs.map((d) => (
                        <div
                          key={d.id}
                          className="rounded-lg bg-white/90 px-2 py-1.5 text-[10.5px] ring-1 ring-emerald-100"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-semibold text-slate-800">{d.label}</span>
                            {d.entryId && onHighlightEntry && (
                              <button
                                type="button"
                                onClick={() => onHighlightEntry(d.entryId!)}
                                className="inline-flex items-center gap-0.5 text-[10px] font-medium text-teal-700 hover:underline cursor-pointer"
                              >
                                <Eye className="h-2.5 w-2.5" /> Show
                              </button>
                            )}
                          </div>
                          {d.before && (
                            <div className="mt-0.5 truncate text-rose-600 line-through">
                              {d.before}
                            </div>
                          )}
                          {d.after && (
                            <div className="mt-0.5 truncate text-emerald-700">{d.after}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Staged Proposal Card (Template Swap / Removals / Low Confidence) */}
              {!isUser && m.stagedOps && m.stagedOps.length > 0 && !m.stagedApplied && !m.stagedDismissed && (
                <div className="mt-1.5 w-full max-w-[95%] rounded-xl border border-teal-200 bg-teal-50/70 p-2.5 text-[11px]">
                  <div className="font-semibold text-teal-900">Proposed Change (Confirm)</div>
                  <ul className="mt-1 space-y-1 text-slate-700">
                    {m.stagedOps.map((op, idx) => (
                      <li key={idx} className="flex items-center gap-1.5">
                        {op.op === 'removeEntry' ? (
                          <Trash2 className="h-3 w-3 text-rose-500" />
                        ) : (
                          <Sparkles className="h-3 w-3 text-teal-600" />
                        )}
                        <span>
                          {op.op === 'setTemplate'
                            ? `Switch template to "${TEMPLATES.find((t) => t.id === op.templateId)?.name || op.templateId}" — ${op.reason}`
                            : op.op === 'removeEntry'
                              ? `Remove entry from ${op.section}`
                              : `Apply ${op.op}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleApplyStaged(m.id, m.stagedOps!)}
                      className="rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-700 cursor-pointer"
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDismissStaged(m.id)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {/* Template Recommendations Carousel/Cards */}
              {!isUser && m.templateRecommendations && m.templateRecommendations.length > 0 && (
                <div className="mt-2 grid w-full grid-cols-1 gap-2">
                  {m.templateRecommendations.map((rec) => {
                    const tpl = TEMPLATES.find((t) => t.id === rec.templateId);
                    if (!tpl) return null;
                    const isCurrent = doc.templateId === tpl.id;
                    return (
                      <div
                        key={tpl.id}
                        className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2 shadow-2xs transition hover:border-teal-400"
                      >
                        <div className="w-20 shrink-0 overflow-hidden rounded-md border border-slate-100">
                          <TemplatePreviewCard
                            template={tpl}
                            baseDoc={doc}
                            active={isCurrent}
                            keepCurrentStyle={false}
                            onSelect={() => handleApplyRecommendedTemplate(tpl.id)}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-slate-900">{tpl.name}</span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-600">
                              {tpl.category}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10.5px] leading-snug text-slate-600">
                            {rec.reason}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleApplyRecommendedTemplate(tpl.id)}
                            className={`mt-1.5 rounded-md px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                              isCurrent
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                : 'bg-teal-600 text-white hover:bg-teal-700'
                            }`}
                          >
                            {isCurrent ? 'Active Template' : 'Preview & Apply'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" />
            <span>Thinking &amp; updating your resume...</span>
          </div>
        )}
      </div>

      {/* Quick Reply Chips */}
      {latestChips.length > 0 && !loading && (
        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 bg-slate-50/70 px-3.5 py-2">
          {latestChips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => void handleSend(chip)}
              className="rounded-full border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-medium text-teal-800 shadow-2xs transition hover:border-teal-400 hover:bg-teal-50 cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <div className="border-t border-slate-200 bg-white p-3">
        <div className="flex items-end gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 focus-within:border-teal-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-500/15">
          <textarea
            ref={textareaRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Describe your role, skills, education, or ask for revisions..."
            className="max-h-28 min-h-[38px] flex-1 resize-none bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            disabled={!input.trim() || loading}
            onClick={() => void handleSend()}
            aria-label="Send message"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white shadow-xs transition hover:bg-teal-700 disabled:opacity-40 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
          <span>Enter to send · Shift+Enter for newline</span>
          <span className="inline-flex items-center gap-1">
            <MessageSquareText className="h-3 w-3" /> Live canvas sync
          </span>
        </div>
      </div>
    </aside>
  );
};
