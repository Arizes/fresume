import { useCallback, useEffect, useRef, useState } from 'react';
import { createId } from '../../data/defaultDocument';
import { ChatMessage } from '../../types/assistant';
import { AiProviderConfig, ResumeDocument } from '../../types/resume';
import { baseForDraft, ResumeDraft } from '../../utils/assistant/draft';
import { AssistantError, runAssistantTurn } from '../../utils/assistant/engine';
import { applyOps } from '../../utils/assistant/protocol';

const storageKey = (docId: string) => `fresume_assistant_v2:${docId}`;

interface SavedChat {
  messages: ChatMessage[];
  draft: ResumeDraft | null;
}

function loadChat(docId: string): SavedChat {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(docId)) || 'null');
    if (saved && Array.isArray(saved.messages)) {
      const draft = saved.draft?.doc?.header && saved.draft.doc.layout && saved.draft.doc.sections ? saved.draft : null;
      return { messages: saved.messages, draft };
    }
    // Conversations from the earlier assistant, without its canned greeting.
    const old = JSON.parse(localStorage.getItem(`fresume_assistant_v1:${docId}`) || 'null');
    if (Array.isArray(old)) {
      const messages = (old as ChatMessage[])
        .filter((m) => m.phase !== 'welcome' && typeof m.content === 'string')
        .map(({ id, role, content, timestamp }) => ({ id, role, content, timestamp }));
      return { messages, draft: null };
    }
  } catch {
    // Unreadable history starts a new chat.
  }
  return { messages: [], draft: null };
}

export function saveChat(docId: string, chat: SavedChat) {
  try {
    localStorage.setItem(storageKey(docId), JSON.stringify({ ...chat, messages: chat.messages.slice(-60) }));
  } catch {
    // Storage is full or blocked. The chat still works until the page closes.
  }
}

export function deleteChat(docId: string) {
  localStorage.removeItem(storageKey(docId));
  localStorage.removeItem(`fresume_assistant_v1:${docId}`);
}

function message(role: ChatMessage['role'], content: string, extra: Partial<ChatMessage> = {}): ChatMessage {
  return { id: createId(), role, content, timestamp: new Date().toISOString(), ...extra };
}

/** Conversation state for one resume. Mount it with the document id as `key`. */
export function useAssistantChat(
  doc: ResumeDocument,
  aiConfig: AiProviderConfig,
  /** Puts an updated resume on the page. */
  onUpdateDoc: (doc: ResumeDocument) => void,
  onTrackEvent: (name: string, meta?: Record<string, string | number>) => void
) {
  const [{ messages, draft }, setChat] = useState<SavedChat>(() => loadChat(doc.id));
  /** The reply being written, or null when idle. */
  const [streaming, setStreaming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const request = useRef<AbortController | null>(null);
  const latest = useRef({ doc, onUpdateDoc });
  useEffect(() => {
    latest.current = { doc, onUpdateDoc };
  });
  /** Replies write straight to the open resume. A cover letter has no resume to write to, so it gets a draft. */
  const live = doc.type === 'resume' && !draft;

  useEffect(() => saveChat(doc.id, { messages, draft }), [doc.id, messages, draft]);
  useEffect(() => () => request.current?.abort(), []);

  const run = async (history: ChatMessage[]) => {
    const controller = new AbortController();
    request.current = controller;
    setError(null);
    setStreaming('');
    setAnnouncement('The assistant is writing.');
    let partial = '';

    try {
      const working = draft?.doc ?? baseForDraft(doc);
      const phase = [...history].reverse().find((m) => m.phase)?.phase ?? 'basics';
      const turn = await runAssistantTurn({
        draft: working,
        history,
        phase,
        aiConfig,
        signal: controller.signal,
        onText: (text) => {
          partial = text;
          setStreaming(text);
        },
      });
      if (controller.signal.aborted) return;

      // The person may have edited the page while the reply was being written, so build on what is there now.
      const { doc: nextDoc, diffs } = applyOps(live ? latest.current.doc : working, turn.ops);
      const reply = message('assistant', turn.reply, {
        phase: turn.phase,
        chips: turn.chips,
        fallbackNote: turn.fallbackNote,
        changes: diffs.map((d) => d.label),
      });
      if (live) {
        if (diffs.length > 0) {
          latest.current.onUpdateDoc({ ...nextDoc, updatedAt: new Date().toISOString() });
          if (!history.some((m) => m.changes?.length)) onTrackEvent('ai_assistant_applied', { how: 'live' });
        }
        setChat((prev) => ({ ...prev, messages: [...history, reply] }));
        setAnnouncement(`${turn.reply}${diffs.length > 0 ? ' Your resume was updated.' : ''}`);
        return;
      }
      const hasDraft = diffs.length > 0 || Boolean(turn.templateRecommendations?.length);
      setChat((prev) => ({
        messages: [...history, reply],
        draft: hasDraft ? { doc: nextDoc, baseUpdatedAt: prev.draft?.baseUpdatedAt ?? doc.updatedAt } : prev.draft,
      }));
      setAnnouncement(`${turn.reply}${diffs.length > 0 ? ' Your draft was updated.' : ''}`);
    } catch (err) {
      if (controller.signal.aborted) {
        if (partial) setChat((prev) => ({ ...prev, messages: [...history, message('assistant', partial, { stopped: true })] }));
        else setError('You stopped this reply.');
        setAnnouncement('Stopped.');
        return;
      }
      if (!(err instanceof AssistantError)) console.error(err);
      setError(err instanceof AssistantError ? err.message : 'Something went wrong while reading the answer. Try again.');
    } finally {
      if (request.current === controller) {
        request.current = null;
        setStreaming(null);
      }
    }
  };

  const send = (text: string) => {
    const content = text.trim();
    if (!content || request.current) return;
    const history = [...messages, message('user', content)];
    setChat((prev) => ({ ...prev, messages: history }));
    onTrackEvent('ai_assistant_message', { provider: aiConfig.provider });
    void run(history);
  };

  /** Asks again for an answer to the last message the person sent. */
  const retry = () => {
    if (request.current) return;
    const last = messages.map((m) => m.role).lastIndexOf('user');
    if (last < 0) return;
    const history = messages.slice(0, last + 1);
    setChat((prev) => ({ ...prev, messages: history }));
    void run(history);
  };

  const stop = () => request.current?.abort();

  const reset = () => {
    request.current?.abort();
    setError(null);
    setAnnouncement('Started a new chat.');
    setChat({ messages: [], draft: null });
  };

  const changeDraft = useCallback((update: (doc: ResumeDocument) => ResumeDocument) => {
    setChat((prev) => (prev.draft ? { ...prev, draft: { ...prev.draft, doc: update(prev.draft.doc) } } : prev));
  }, []);

  const discardDraft = () => setChat((prev) => ({ ...prev, draft: null }));

  /** Records that the draft reached the editor and returns the finished conversation. */
  const markApplied = (note: string): SavedChat => {
    const chat = { messages: [...messages, message('assistant', note)], draft: null };
    setChat(chat);
    return chat;
  };

  return {
    messages, draft, live, streaming, error, announcement,
    send, retry, stop, reset, changeDraft, discardDraft, markApplied,
  };
}
