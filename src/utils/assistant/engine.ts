import { AssistantTurn, ChatMessage, InterviewPhase, ResumeOp } from '../../types/assistant';
import { AiProviderConfig, ResumeDocument } from '../../types/resume';
import { callLlmChat } from '../aiEngine';
import { groundOps } from './grounding';
import { runLocalAssistantTurn } from './localBrain';
import { parseAssistantOutput, readSseData, visibleReply } from './output';
import { ASSISTANT_LIMITS, AssistantRequestMessage, buildAssistantPrompt } from './prompt';
import { isBlankEntry, serializeDocForLlm } from './protocol';

export type AssistantErrorCode =
  | 'not_configured'
  | 'quota'
  | 'rate_limited'
  | 'too_long'
  | 'offline'
  | 'incomplete'
  | 'failed';

const ERROR_TEXT: Record<AssistantErrorCode, string> = {
  not_configured: 'The AI service is not set up on this site yet.',
  quota: "The free AI service has reached today's limit.",
  rate_limited: 'You are sending messages quickly. Wait a minute, then try again.',
  too_long: 'That message is too long. Send it in two or three parts.',
  offline: "We couldn't reach the AI service. Check your connection, then try again.",
  incomplete: 'The answer was cut off, so your draft was not changed. Try again, or send less at once.',
  failed: "The AI service didn't answer. Try again in a moment.",
};

export class AssistantError extends Error {
  constructor(readonly code: AssistantErrorCode, detail?: string) {
    super(detail || ERROR_TEXT[code]);
  }
}

export interface AssistantTurnRequest {
  draft: ResumeDocument;
  /** The conversation so far, ending with the person's new message. */
  history: ChatMessage[];
  phase: InterviewPhase;
  aiConfig: AiProviderConfig;
  signal: AbortSignal;
  /** Called with the readable reply as it grows. */
  onText: (reply: string) => void;
}

/** Keeps the newest messages that fit the limits, starting with one from the person. */
export function toRequestMessages(history: ChatMessage[]): AssistantRequestMessage[] {
  const kept: AssistantRequestMessage[] = [];
  let total = 0;
  for (let i = history.length - 1; i >= 0 && kept.length < ASSISTANT_LIMITS.messages; i--) {
    const { role, content } = history[i];
    if (!content.trim()) continue;
    total += content.length;
    if (kept.length > 0 && total > ASSISTANT_LIMITS.totalChars) break;
    kept.unshift({ role, content });
  }
  while (kept[0]?.role === 'assistant') kept.shift();
  return kept;
}

/** True when the person set up their own AI account, which is then used instead of Fresumey's. */
export function usesOwnProvider(config: AiProviderConfig): boolean {
  return config.provider === 'ollama' || (config.provider !== 'local' && Boolean(config.apiKey.trim()));
}

export async function askHosted(
  path: '/api/assistant' | '/api/proofread',
  body: object,
  signal: AbortSignal,
  onRaw: (raw: string) => void = () => {}
): Promise<string> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new AssistantError('offline');
  }
  if (!res.ok || !res.body || !res.headers.get('Content-Type')?.includes('text/event-stream')) {
    const failure = (await res.json().catch(() => null)) as { error?: string } | null;
    const code = failure?.error;
    if (code && Object.hasOwn(ERROR_TEXT, code)) throw new AssistantError(code as AssistantErrorCode);
    // A plain static host has no API and answers with a 404 or the app's own HTML.
    throw new AssistantError(res.ok || res.status === 404 || res.status === 405 ? 'not_configured' : 'failed');
  }

  let raw = '';
  let finished = false;
  try {
    for await (const data of readSseData(res.body)) {
      const event = JSON.parse(data) as { text?: string; done?: boolean; error?: string };
      if (event.error) {
        throw new AssistantError(Object.hasOwn(ERROR_TEXT, event.error) ? (event.error as AssistantErrorCode) : 'failed');
      }
      if (event.text) {
        raw += event.text;
        onRaw(raw);
      }
      if (event.done) finished = true;
    }
  } catch (err) {
    if (signal.aborted || err instanceof AssistantError) throw err;
    throw new AssistantError('incomplete');
  }
  if (!finished) throw new AssistantError('incomplete');
  return raw;
}

function runBasicTurn(req: AssistantTurnRequest, reason: string): AssistantTurn {
  const message = req.history[req.history.length - 1].content;
  const turn = runLocalAssistantTurn(req.draft, message, req.phase);
  return {
    ...turn,
    fallbackNote: `${reason} Using basic mode, which only picks out details written in a simple form.`,
  };
}

/** Everything the person has told us, used to check the model's claims. */
function sourceText(req: AssistantTurnRequest, resume: string): string {
  return [...req.history.filter((m) => m.role === 'user').map((m) => m.content), resume].join('\n');
}

/**
 * A summary may only describe jobs or courses in the draft. When it arrives with none, the model
 * forgot to add them, and asking once more fixes it.
 */
export function skippedEntries(ops: ResumeOp[], draft: ResumeDocument): boolean {
  return (
    ops.some((op) => op.op === 'setHeader' && op.fields.summary) &&
    !ops.some((op) => op.op === 'upsertEntry') &&
    Object.values(draft.sections).every((entries) => (entries || []).every(isBlankEntry))
  );
}

export async function runAssistantTurn(req: AssistantTurnRequest): Promise<AssistantTurn> {
  const { draft, aiConfig, signal, onText } = req;
  const messages = toRequestMessages(req.history);
  const resume = serializeDocForLlm(draft);
  if (
    messages.some((m) => m.content.length > ASSISTANT_LIMITS.messageChars) ||
    resume.length > ASSISTANT_LIMITS.resumeChars
  ) {
    throw new AssistantError('too_long');
  }

  let turn: AssistantTurn;
  if (usesOwnProvider(aiConfig)) {
    let raw: string;
    try {
      raw = await callLlmChat(aiConfig, {
        system: buildAssistantPrompt(resume),
        messages,
        maxTokens: 8000,
        signal,
      });
    } catch (err) {
      if (signal.aborted) throw err;
      throw new AssistantError(
        'failed',
        `Your own AI provider didn't answer (${err instanceof Error ? err.message : 'unknown error'}). Check the key and model in AI settings, or switch back to Fresumey AI.`
      );
    }
    turn = fromRaw(raw);
  } else {
    try {
      const ask = async () =>
        fromRaw(await askHosted('/api/assistant', { messages, resume }, signal, (raw) => onText(visibleReply(raw))));
      turn = await ask();
      if (skippedEntries(turn.ops, draft)) {
        const second = await ask().catch((err) => {
          if (signal.aborted) throw err;
          return turn;
        });
        if (!skippedEntries(second.ops, draft)) turn = second;
      }
    } catch (err) {
      if (err instanceof AssistantError && (err.code === 'not_configured' || err.code === 'quota')) {
        turn = runBasicTurn(req, err.message);
      } else {
        throw err;
      }
    }
  }
  return { ...turn, ops: groundOps(turn.ops, sourceText(req, resume), { history: req.history }) };
}

function fromRaw(raw: string): AssistantTurn {
  const parsed = parseAssistantOutput(raw);
  if (parsed.damaged) throw new AssistantError('incomplete');
  if (!parsed.reply && parsed.ops.length === 0) throw new AssistantError('failed');
  return {
    reply: parsed.reply || 'I updated your resume.',
    ops: parsed.ops,
    chips: parsed.chips,
    phase: 'refine',
    source: 'ai',
  };
}
