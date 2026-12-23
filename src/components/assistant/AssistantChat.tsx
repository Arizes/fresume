import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, Check, RotateCcw, Settings, Square, X } from 'lucide-react';
import { ResumeDocument } from '../../types/resume';
import { loadAiConfig, saveAiConfig } from '../../utils/aiEngine';
import { blankDraftFrom, draftAsNewDocument, isBlankResume } from '../../utils/assistant/draft';
import { ASSISTANT_LIMITS } from '../../utils/assistant/prompt';
import { AssistantSettings, providerLabel } from './AssistantSettings';
import { DraftCard, LiveCard, primaryButton, secondaryButton, TemplatePicker } from './DraftView';
import { ScaledResume } from './ScaledResume';
import { saveChat, useAssistantChat } from './useAssistantChat';

interface AssistantChatProps {
  open: boolean;
  /** Width of the panel beside the resume, or null to open as a dialog on smaller screens. */
  dockWidth: number | null;
  /** Goes up each time someone asks for the chat, to move the cursor into it. */
  focusRequest: number;
  onClose: () => void;
  doc: ResumeDocument;
  /** Replaces the open resume. Goes through the editor's undo history. */
  onReplaceDoc: (next: ResumeDocument) => void;
  onCreateDoc: (created: ResumeDocument) => void;
  onTrackEvent: (name: string, meta?: Record<string, string | number>) => void;
}

const STARTERS = [
  {
    label: 'I have work experience',
    hint: 'Start with your latest job',
    text: 'I work as a [job title] at [employer]. I started in [year]. Day to day I ',
  },
  {
    label: 'This is my first resume',
    hint: 'School, projects and volunteering count',
    text: 'I am looking for my first job as a [job title]. I studied [subject] at [school]. Outside of that I ',
  },
  {
    label: 'I have an old resume or profile',
    hint: 'Paste the text and I will sort it',
    text: 'Here is the text from my old resume. Please turn it into a new draft:\n\n',
  },
];

const iconButton =
  'inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 cursor-pointer';

/** Shows **bold** and keeps line breaks. Everything else stays plain text. */
function formatReply(text: string): React.ReactNode {
  return text
    .split(/(\*\*[^*\n]+\*\*)/g)
    .map((part, i) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part
    );
}

export const AssistantChat: React.FC<AssistantChatProps> = ({
  open,
  dockWidth,
  focusRequest,
  onClose,
  doc,
  onReplaceDoc,
  onCreateDoc,
  onTrackEvent,
}) => {
  const [aiConfig, setAiConfig] = useState(loadAiConfig);
  const chat = useAssistantChat(doc, aiConfig, onReplaceDoc, onTrackEvent);
  const { messages, draft, live, streaming, error } = chat;
  const [firstTemplate] = useState(doc.templateId);
  const target = live ? 'resume' : 'draft';
  const [input, setInput] = useState('');
  const [view, setView] = useState<'chat' | 'draft'>('chat');
  const [confirming, setConfirming] = useState<'apply' | 'reset' | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const docked = dockWidth !== null;
  // The docked panel rests small. Hovering grows it, and using it keeps it grown until a click or focus elsewhere.
  const [hovered, setHovered] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const expanded = hovered || engaged;
  const panelRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const confirmRef = useRef<HTMLHeadingElement | null>(null);
  const followRef = useRef(true);
  const lastTopRef = useRef(0);

  const busy = streaming !== null;
  const blank = isBlankResume(doc);
  const lastMessage = messages[messages.length - 1];
  const chips = !busy && !error && lastMessage?.role === 'assistant' ? lastMessage.chips ?? [] : [];
  const tooLong = input.length > ASSISTANT_LIMITS.messageChars;
  const ownProvider = aiConfig.provider !== 'local' && (aiConfig.provider === 'ollama' || Boolean(aiConfig.apiKey.trim()));
  const draftHasContent = Boolean(draft && !isBlankResume(draft.doc));

  // A layout effect, so the chat is visible before the ones below measure it.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setAiConfig(loadAiConfig()); // The Toolkit panel can change it while the chat is closed.
      dialog.showModal();
      followRef.current = true;
      inputRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, docked]);

  // The docked panel is there on page load, so it only takes focus when asked to.
  const seenRequest = useRef(focusRequest);
  useEffect(() => {
    if (focusRequest === seenRequest.current) return;
    seenRequest.current = focusRequest;
    if (open) inputRef.current?.focus();
  }, [focusRequest, open]);

  useEffect(() => {
    if (!engaged) return;
    const onOutside = (e: Event) => {
      if (e.target instanceof Node && !panelRef.current?.contains(e.target)) setEngaged(false);
    };
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('focusin', onOutside);
    return () => {
      document.removeEventListener('pointerdown', onOutside, true);
      document.removeEventListener('focusin', onOutside);
    };
  }, [engaged]);

  useEffect(() => {
    if (open && docked) return;
    setHovered(false);
    setEngaged(false);
  }, [open, docked]);

  // Follow the conversation as it grows, unless the person has scrolled up to read.
  const empty = messages.length === 0 && !busy;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!open || view !== 'chat' || empty || !el?.firstElementChild) return;
    const follow = () => {
      if (followRef.current) el.scrollTop = el.scrollHeight;
    };
    follow();
    const observer = new ResizeObserver(follow);
    observer.observe(el);
    observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [open, view, empty, docked]);

  // Grow the message box with its text.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [input, open, view, docked]);

  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);

  /** The buttons that had focus disappear, so focus goes back to the message box. */
  const closeConfirm = () => {
    setConfirming(null);
    requestAnimationFrame(() => (inputRef.current ?? dialogRef.current)?.focus());
  };

  const submit = (text = input) => {
    if (!text.trim() || busy || text.length > ASSISTANT_LIMITS.messageChars) return;
    followRef.current = true;
    chat.send(text);
    if (text === input) setInput('');
    inputRef.current?.focus();
  };

  const retry = () => {
    followRef.current = true;
    chat.retry();
    inputRef.current?.focus();
  };

  const useStarter = (text: string) => {
    setInput(text);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      const gap = text.indexOf('[');
      if (gap >= 0) el.setSelectionRange(gap, text.indexOf(']') + 1);
      else el.setSelectionRange(text.length, text.length);
    });
  };

  const finish = (how: string) => {
    onTrackEvent('ai_assistant_applied', { how });
    setConfirming(null);
    setView('chat');
    if (!docked) onClose();
  };

  const replaceCurrent = () => {
    if (!draft) return;
    chat.markApplied('Your draft is now in the editor. Tell me what else to add or change.');
    onReplaceDoc({ ...draft.doc, id: doc.id, title: doc.title, createdAt: doc.createdAt, updatedAt: new Date().toISOString() });
    finish('replace');
  };

  const createNew = () => {
    if (!draft) return;
    const created = draftAsNewDocument(draft.doc);
    // The conversation moves with the resume it produced.
    saveChat(created.id, {
      messages: messages.concat({
        id: `${created.id}-note`,
        role: 'assistant',
        content: 'I made this into a new resume. Tell me what else to add or change.',
        timestamp: created.createdAt,
      }),
      draft: null,
    });
    chat.reset();
    onCreateDoc(created);
    finish('new');
  };

  const startNewResume = () => {
    onCreateDoc(draftAsNewDocument(blankDraftFrom(doc)));
  };

  const requestUse = () => {
    if (doc.type !== 'resume') createNew();
    else if (blank) replaceCurrent();
    else setConfirming('apply');
  };

  const body = (
    <div className="@container flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-2 border-b border-slate-200 py-2.5 pl-4 pr-2 @lg:pl-6 @lg:pr-3">
        <h2 id="assistant-title" className="min-w-0 truncate text-base font-semibold">
          AI Assistant
        </h2>
        {draftHasContent && (
          <div role="group" aria-label="Show" className="flex rounded-lg bg-slate-100 p-0.5 @lg:ml-4">
            {(['chat', 'draft'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`min-h-9 rounded-md px-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer ${
                  view === v ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {v === 'chat' ? 'Chat' : 'Draft'}
              </button>
            ))}
          </div>
        )}
        <div className="ml-auto flex">
          {messages.length > 0 && (
            <button type="button" className={iconButton} aria-label="Start over" title="Start over" onClick={() => setConfirming('reset')}>
              <RotateCcw className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className={iconButton}
            aria-label="AI settings"
            title="AI settings"
            aria-expanded={showSettings}
            aria-controls="assistant-settings"
            onClick={() => setShowSettings((v) => !v)}
          >
            <Settings className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <button type="button" className={iconButton} aria-label={docked ? 'Hide the chat' : 'Close'} title={docked ? 'Hide the chat' : 'Close (Esc)'} onClick={onClose}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {showSettings && (
        <AssistantSettings
          config={aiConfig}
          onChange={(patch) => {
            const next = { ...aiConfig, ...patch };
            setAiConfig(next);
            saveAiConfig(next);
          }}
        />
      )}

      {view === 'draft' && draft ? (
        <div className="panel-scroll min-h-0 flex-1 overflow-y-auto bg-slate-100 px-3 py-4 @lg:px-8 @lg:py-6" tabIndex={0} aria-label="Resume draft">
          <div className="mb-4">
            <TemplatePicker doc={draft.doc} editorTemplate={doc.templateId} onChange={chat.changeDraft} />
          </div>
          <div className="shadow-[0_8px_24px_-12px_rgba(51,85,110,0.35)]">
            <ScaledResume doc={draft.doc} />
          </div>
        </div>
      ) : (
        <div
          ref={scrollRef}
          tabIndex={0}
          aria-label="Conversation"
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.scrollHeight - el.scrollTop - el.clientHeight < 80) followRef.current = true;
            else if (el.scrollTop < lastTopRef.current) followRef.current = false;
            lastTopRef.current = el.scrollTop;
          }}
          className="panel-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600 @lg:px-6"
        >
          {empty ? (
            <div className="flex min-h-full flex-col justify-end gap-6">
              <div>
                <h3 className="max-w-[20ch] text-2xl font-semibold leading-tight tracking-tight text-balance @lg:text-[28px]">
                  Tell me about your work. I’ll write the resume.
                </h3>
                {(!docked || expanded) && (
                  <p className="mt-3 max-w-[56ch] text-[15px] leading-relaxed text-slate-600">
                    Use your own words, in any order. I’ll ask about anything important that’s missing, and only use facts you give me.
                  </p>
                )}
              </div>
              {!blank && doc.type === 'resume' && (
                <p className="text-sm text-slate-600">
                  {draft ? 'Starting with a blank page. ' : `I’ll write in “${doc.title}”, the resume that’s open. `}
                  <button
                    type="button"
                    onClick={draft ? chat.discardDraft : startNewResume}
                    className="rounded py-1 font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-950 focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer"
                  >
                    {draft ? `Use “${doc.title}” instead` : 'Start a new resume instead'}
                  </button>
                </p>
              )}
              <ul className="divide-y divide-slate-200 border-y border-slate-200">
                {STARTERS.map((s) => (
                  <li key={s.label}>
                    <button
                      type="button"
                      onClick={() => useStarter(s.text)}
                      className="flex min-h-14 w-full flex-col justify-center gap-x-3 px-1 py-2 text-left transition hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-teal-600 @lg:flex-row @lg:items-center @lg:justify-between @lg:px-3 cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-slate-900">{s.label}</span>
                      <span className="text-sm text-slate-600">{s.hint}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <ol className="space-y-6">
              {messages.map((m) =>
                m.role === 'user' ? (
                  <li key={m.id} className="flex justify-end">
                    <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-teal-700 px-4 py-2.5 text-[15px] leading-relaxed text-white wrap-anywhere">
                      <span className="sr-only">You said: </span>
                      {m.content}
                    </div>
                  </li>
                ) : (
                  <li key={m.id} className="max-w-[62ch]">
                    <div className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800 wrap-anywhere">
                      <span className="sr-only">Assistant said: </span>
                      {formatReply(m.content)}
                    </div>
                    {m.stopped && (
                      <p className="mt-2 text-sm text-slate-600">
                        Stopped before the {target} was updated.{' '}
                        {m === lastMessage && !busy && (
                          <button type="button" onClick={retry} className="rounded font-semibold text-teal-800 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer">
                            Try again
                          </button>
                        )}
                      </p>
                    )}
                    {m.fallbackNote && (
                      <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{m.fallbackNote}</p>
                    )}
                    {m.changes && m.changes.length > 0 && (
                      <details className="mt-2 text-sm text-slate-600">
                        <summary className="inline-flex cursor-pointer items-center gap-1.5 rounded py-1 font-medium text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-600">
                          <Check className="h-4 w-4" aria-hidden="true" />
                          {m.changes.length === 1 ? `1 change to your ${target}` : `${m.changes.length} changes to your ${target}`}
                        </summary>
                        <ul className="mt-1 space-y-0.5 pl-[22px]">
                          {m.changes.map((c, i) => (
                            <li key={i}>{c}</li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </li>
                )
              )}

              {busy && (
                <li className="max-w-[62ch]">
                  {streaming && (
                    <div className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800 wrap-anywhere">{formatReply(streaming)}</div>
                  )}
                  <p className={`flex items-center gap-2.5 text-sm text-slate-600 ${streaming ? 'mt-3' : ''}`}>
                    <span aria-hidden="true" className="assistant-typing">
                      <i /><i /><i />
                    </span>
                    {streaming ? `Updating your ${target}` : 'Reading what you wrote'}
                  </p>
                </li>
              )}

              {error && !busy && (
                <li role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
                  <span className="max-w-[48ch]">{error}</span>
                  <button type="button" onClick={retry} className={secondaryButton}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Try again
                  </button>
                </li>
              )}

              {live && !busy && messages.some((m) => m.changes?.length) && (
                <li>
                  <LiveCard
                    doc={doc}
                    editorTemplate={firstTemplate}
                    onChange={(update) => onReplaceDoc({ ...update(doc), updatedAt: new Date().toISOString() })}
                    onView={docked ? undefined : onClose}
                  />
                </li>
              )}

              {draft && draftHasContent && (
                <li>
                  <DraftCard
                    doc={draft.doc}
                    editorTemplate={doc.templateId}
                    onChange={chat.changeDraft}
                    onView={() => setView('draft')}
                    onUse={requestUse}
                    busy={busy}
                  />
                </li>
              )}
            </ol>
          )}
        </div>
      )}

      {confirming ? (
        <div role="group" aria-labelledby="assistant-confirm" className="shrink-0 border-t border-slate-200 bg-slate-50 px-4 py-4 @lg:px-6">
          <h3 id="assistant-confirm" ref={confirmRef} tabIndex={-1} className="text-base font-semibold outline-none">
            {confirming === 'apply' ? `“${doc.title}” already has content` : 'Start over?'}
          </h3>
          <p className="mt-1 max-w-[62ch] text-sm text-slate-600">
            {confirming === 'apply'
              ? `Keep it and save the draft as a new resume, or replace it.${
                  draft && draft.baseUpdatedAt !== doc.updatedAt ? ' You have edited it since this draft was started, and those edits are not in the draft.' : ''
                } If you replace it, Undo in the top bar brings it back.`
              : `This clears the chat${draft ? ' and the draft you have not used' : ''}. The ${doc.type === 'resume' ? 'resume' : 'document'} in your editor stays as it is.`}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {confirming === 'apply' ? (
              <>
                <button type="button" className={primaryButton} onClick={createNew}>Save as new resume</button>
                <button type="button" className={secondaryButton} onClick={replaceCurrent}>Replace it</button>
              </>
            ) : (
              <button
                type="button"
                className={primaryButton}
                onClick={() => {
                  chat.reset();
                  closeConfirm();
                  setView('chat');
                }}
              >
                Start over
              </button>
            )}
            <button type="button" className={secondaryButton} onClick={closeConfirm}>Cancel</button>
          </div>
        </div>
      ) : view === 'draft' && draft ? (
        <div className="flex shrink-0 flex-wrap gap-2 border-t border-slate-200 px-4 py-3 @lg:px-6">
          <button type="button" className={primaryButton} onClick={requestUse} disabled={busy}>Use this resume</button>
          <button type="button" className={secondaryButton} onClick={() => setView('chat')}>Back to chat</button>
        </div>
      ) : (
        <form
          className="shrink-0 px-3 pb-3 pt-2 @lg:px-6 @lg:pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {chips.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {chips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => submit(chip)}
                  className="min-h-9 rounded-lg border border-teal-200 bg-white px-3 text-[13px] font-medium text-teal-900 transition hover:border-teal-500 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2 rounded-2xl border border-slate-300 bg-white py-2 pl-4 pr-2 transition focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/25">
            <label htmlFor="assistant-input" className="sr-only">Message to the assistant</label>
            <textarea
              id="assistant-input"
              ref={inputRef}
              rows={2}
              value={input}
              onFocus={() => setAiConfig(loadAiConfig())}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                // On touch keyboards Enter adds a line, because there is no Shift+Enter.
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !matchMedia('(pointer: coarse)').matches) {
                  e.preventDefault();
                  submit();
                }
              }}
              aria-invalid={tooLong}
              aria-describedby="assistant-note"
              placeholder={messages.length ? 'Reply, or ask for a change' : 'Your jobs, what you did there, school, skills…'}
              className="panel-scroll max-h-[30dvh] min-h-[52px] flex-1 resize-none bg-transparent py-1 text-base leading-relaxed text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
            {busy ? (
              <button type="button" onClick={chat.stop} aria-label="Stop" title="Stop" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-white transition hover:bg-slate-900 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 cursor-pointer">
                <Square className="h-4 w-4 fill-current" aria-hidden="true" />
              </button>
            ) : (
              <button type="submit" disabled={!input.trim() || tooLong} aria-label="Send" title="Send" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white transition hover:bg-teal-800 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer">
                <ArrowUp className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>
          <p id="assistant-note" className={`mt-2 text-xs leading-relaxed ${tooLong ? 'font-medium text-rose-700' : 'text-slate-600'}`}>
            {tooLong
              ? `That is ${(input.length - ASSISTANT_LIMITS.messageChars).toLocaleString()} characters too long. Send it in parts.`
              : `Your messages and ${target} are sent to ${ownProvider ? providerLabel(aiConfig.provider) : 'Fresumey’s AI service'} to write the reply. AI makes mistakes, so check the result.`}
          </p>
        </form>
      )}
      <p className="sr-only" aria-live="polite">{chat.announcement}</p>
    </div>
  );

  if (docked) {
    if (!open) return null;
    return (
      <aside
        ref={panelRef}
        aria-labelledby="assistant-title"
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onPointerDown={() => setEngaged(true)}
        onFocus={() => setEngaged(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && confirming) closeConfirm();
        }}
        style={{
          width: expanded ? dockWidth : dockWidth - 60,
          height: expanded ? 'calc(100dvh - 6rem)' : 'min(560px, 72dvh, calc(100dvh - 6rem))',
        }}
        className={`no-print fixed bottom-4 right-4 z-20 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-[0_12px_32px_-16px_rgba(38,66,89,0.35)] transition-[width,height] duration-200 ease-out motion-reduce:transition-none ${
          expanded ? 'delay-75' : 'delay-200'
        }`}
      >
        {body}
      </aside>
    );
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="assistant-title"
      onCancel={(e) => {
        e.preventDefault();
        if (confirming) closeConfirm();
        else onClose();
      }}
      onClose={onClose}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="no-print m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-white p-0 text-slate-900 backdrop:bg-slate-700/35 sm:m-auto sm:h-[min(calc(100dvh-5.5rem),960px)] sm:w-[min(760px,calc(100vw-3rem))] sm:rounded-2xl sm:shadow-[0_24px_64px_-16px_rgba(38,66,89,0.45)]"
    >
      {body}
    </dialog>
  );
};
