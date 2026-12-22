import { ResumeOp } from '../../types/assistant';
import { UPDATE_OPEN } from './prompt';
import { validateOps } from './protocol';

export interface ParsedOutput {
  reply: string;
  ops: ResumeOp[];
  chips: string[];
  /** The model started an update that could not be read, so the draft must stay as it was. */
  damaged: boolean;
}

const TAG_START = UPDATE_OPEN.slice(0, -1);

function findUpdateStart(raw: string): number {
  const tag = raw.indexOf(TAG_START);
  if (tag >= 0) return tag;
  // Some models use a code fence or bare JSON instead of the tag.
  const other = raw.search(/```|\{\s*"(?:ops|chips)"/);
  return other;
}

/** The part of a partly streamed answer that is safe to show. */
export function visibleReply(raw: string): string {
  const start = findUpdateStart(raw);
  if (start >= 0) return raw.slice(0, start).trim();
  // Hold back a tag that has only partly arrived.
  const lastOpen = raw.lastIndexOf('<');
  if (lastOpen >= 0 && TAG_START.startsWith(raw.slice(lastOpen))) {
    return raw.slice(0, lastOpen).trim();
  }
  return raw.trimStart();
}

export function hasStartedUpdate(raw: string): boolean {
  return findUpdateStart(raw) >= 0;
}

/**
 * Models now and then add or drop a bracket between operations. This reads each `{"op":...}`
 * object by itself, and gives up if any of them is broken so nothing is silently lost.
 */
function salvageOps(block: string): unknown[] | null {
  const ops: unknown[] = [];
  const starts = /\{\s*"op"\s*:/g;
  for (let m = starts.exec(block); m; m = starts.exec(block)) {
    let depth = 0;
    let inString = false;
    let end = -1;
    for (let i = m.index; i < block.length && end < 0; i++) {
      const c = block[i];
      if (inString) {
        if (c === '\\') i++;
        else if (c === '"') inString = false;
      } else if (c === '"') inString = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) end = i + 1;
    }
    if (end < 0) return null;
    try {
      ops.push(JSON.parse(block.slice(m.index, end)));
    } catch {
      return null;
    }
    starts.lastIndex = end;
  }
  return ops.length > 0 ? ops : null;
}

export function parseAssistantOutput(raw: string): ParsedOutput {
  const start = findUpdateStart(raw);
  // Now and then the model carries on talking after the update.
  const after = raw.match(/<\\?\/resume_update>([^]*)$/)?.[1].trim();
  const reply = [visibleReply(raw).trim(), after].filter(Boolean).join('\n\n');
  if (start < 0) return { reply, ops: [], chips: [], damaged: false };

  const block = raw.slice(start);
  const from = block.indexOf('{');
  const to = block.lastIndexOf('}');
  try {
    const parsed = JSON.parse(block.slice(from, to + 1)) as Record<string, unknown>;
    const chips = Array.isArray(parsed.chips)
      ? parsed.chips
          .filter((c): c is string => typeof c === 'string' && c.trim().length > 0 && c.length <= 60 && !c.trim().endsWith('?'))
          .slice(0, 3)
      : [];
    return { reply, ops: validateOps(parsed.ops), chips, damaged: false };
  } catch {
    const ops = salvageOps(block);
    return ops
      ? { reply, ops: validateOps(ops), chips: [], damaged: false }
      : { reply, ops: [], chips: [], damaged: true };
  }
}

/** Splits a server-sent-event stream into its `data:` payloads. */
export async function* readSseData(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() + '\n' : decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (line.startsWith('data:')) yield line.slice(5).trim();
      }
      if (done) return;
    }
  } finally {
    // Also runs when the consumer stops early, which cancels the request upstream.
    await reader.cancel().catch(() => undefined);
  }
}
