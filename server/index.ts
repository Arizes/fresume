import { readSseData } from '../src/utils/assistant/output';
import { ASSISTANT_LIMITS, AssistantRequestMessage, buildAssistantPrompt } from '../src/utils/assistant/prompt';
import { cleanDomain } from '../src/utils/companyLink';
import { COMPANY_QUERY_MAX, readCompanies } from '../src/utils/companySearch';
import { PROOFREAD_LIMITS, PROOFREAD_PROMPT, proofreadMessage } from '../src/utils/proofread/prompt';

/**
 * The Worker behind fresumey.com. Static files are served by the assets binding; this script
 * only answers POST /api/assistant (the resume chat) and POST /api/proofread (the spelling check),
 * which both run on Cloudflare Workers AI, GET /api/logo (a company's public website icon)
 * and GET /api/company (company names and their websites).
 * Workers AI is reached through a binding, so there is no API key to store or leak.
 */

interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  AI?: { run(model: string, input: unknown): Promise<unknown> };
  ASSISTANT_MODEL?: string;
  ASSISTANT_LIMITER?: RateLimiter;
  LOGO_LIMITER?: RateLimiter;
  COMPANY_LIMITER?: RateLimiter;
}

const MAX_BODY_BYTES = 200_000;

function fail(status: number, error: string, headers: Record<string, string> = {}): Response {
  return Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

interface ModelMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** Turns a request body into model messages, or says why it can't. */
type ReadInput = (body: unknown) => ModelMessage[] | 'too_long' | null;

const readChat: ReadInput = (body) => {
  if (!body || typeof body !== 'object') return null;
  const { messages, resume } = body as Record<string, unknown>;
  if (!Array.isArray(messages) || messages.length === 0 || typeof resume !== 'string') return null;
  if (messages.length > ASSISTANT_LIMITS.messages || resume.length > ASSISTANT_LIMITS.resumeChars) return 'too_long';

  const clean: AssistantRequestMessage[] = [];
  let total = 0;
  for (const m of messages) {
    if (!m || typeof m !== 'object') return null;
    const { role, content } = m as Record<string, unknown>;
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string' || !content.trim()) return null;
    total += content.length;
    if (content.length > ASSISTANT_LIMITS.messageChars) return 'too_long';
    clean.push({ role, content });
  }
  if (total > ASSISTANT_LIMITS.totalChars) return 'too_long';
  if (clean[clean.length - 1].role !== 'user') return null;
  return [{ role: 'system', content: buildAssistantPrompt(resume) }, ...clean];
};

const readProofread: ReadInput = (body) => {
  const texts = (body as { texts?: unknown } | null)?.texts;
  if (!Array.isArray(texts) || texts.length === 0) return null;
  if (!texts.every((t): t is string => typeof t === 'string' && t.trim() !== '')) return null;
  if (
    texts.length > PROOFREAD_LIMITS.texts ||
    texts.some((t) => t.length > PROOFREAD_LIMITS.textChars) ||
    texts.join('').length > PROOFREAD_LIMITS.totalChars
  ) {
    return 'too_long';
  }
  return [
    { role: 'system', content: PROOFREAD_PROMPT },
    { role: 'user', content: proofreadMessage(texts) },
  ];
};

/** Workers AI reports failures as messages that start with its internal error code. */
function classify(err: unknown): string {
  const text = err instanceof Error ? err.message : String(err);
  if (/\b(?:3036|4006)\b|daily free allocation/i.test(text)) return 'quota';
  return 'failed';
}

interface ModelChunk {
  response?: string | null;
  choices?: Array<{ delta?: { content?: string | null }; finish_reason?: string | null }>;
}

/** Turns the model's own stream format into `{text}`, `{done}` and `{error}` events. */
export function toClientStream(upstream: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const chunks = readSseData(upstream);
  return new ReadableStream({
    async pull(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      try {
        while (true) {
          const { done, value } = await chunks.next();
          if (done || value === '[DONE]') {
            send({ done: true });
            controller.close();
            await chunks.return(undefined);
            return;
          }
          if (!value) continue;
          const chunk = JSON.parse(value) as ModelChunk;
          const choice = chunk.choices?.[0];
          if (choice?.finish_reason === 'length') {
            send({ error: 'incomplete' });
            controller.close();
            await chunks.return(undefined);
            return;
          }
          const text = choice?.delta?.content ?? chunk.response;
          if (typeof text === 'string' && text) {
            send({ text });
            return;
          }
        }
      } catch (err) {
        console.error('assistant stream failed', err);
        send({ error: classify(err) });
        controller.close();
      }
    },
    async cancel() {
      await chunks.return(undefined);
    },
  });
}

async function handleAi(request: Request, env: Env, readInput: ReadInput): Promise<Response> {
  if (request.method !== 'POST') return fail(405, 'failed', { Allow: 'POST' });
  // Browsers always send this header, so other websites cannot spend this site's allowance.
  const site = request.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin') return fail(403, 'failed');
  if (!env.AI || !env.ASSISTANT_MODEL) return fail(503, 'not_configured');

  if (env.ASSISTANT_LIMITER) {
    const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const { success } = await env.ASSISTANT_LIMITER.limit({ key });
    if (!success) return fail(429, 'rate_limited', { 'Retry-After': '60' });
  }

  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_BODY_BYTES) return fail(413, 'too_long');
  const messages = readInput(await request.json().catch(() => null));
  if (messages === 'too_long') return fail(413, 'too_long');
  if (!messages) return fail(400, 'failed');

  try {
    const result = await env.AI.run(env.ASSISTANT_MODEL, {
      messages,
      stream: true,
      max_tokens: 6000,
      temperature: 0.2,
      reasoning_effort: 'low',
    });
    if (!(result instanceof ReadableStream)) throw new Error('The model did not return a stream');
    return new Response(toClientStream(result), {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    console.error('assistant request failed', err);
    const code = classify(err);
    return fail(code === 'quota' ? 429 : 502, code);
  }
}

const MAX_LOGO_BYTES = 300_000;
/** In pixels. Smaller icons look blurred in print. */
const SHARP_ENOUGH = 32;
// SVG is left out: it can carry scripts, and this response comes from the site's own address.
const LOGO_TYPES = /^image\/(?:png|jpeg|gif|webp|x-icon|vnd\.microsoft\.icon)\b/;

interface Icon {
  type: string;
  image: ArrayBuffer;
  /** In pixels. Only read from PNG files, which is what the service sends; 0 for others. */
  width: number;
}

/** One website's icon, or null when it has none. */
async function fetchIcon(host: string): Promise<Icon | null> {
  const res = await fetch(`https://www.google.com/s2/favicons?sz=128&domain=${encodeURIComponent(host)}`, {
    signal: AbortSignal.timeout(6000),
  });
  return readIcon(res);
}

/** The large icon many websites keep for phone home screens, straight from the site. */
async function fetchPhoneIcon(host: string): Promise<Icon | null> {
  // Redirects are not followed, so a website can't send this request somewhere else.
  const res = await fetch(`https://${host}/apple-touch-icon.png`, { redirect: 'manual', signal: AbortSignal.timeout(4000) });
  if (Number(res.headers.get('Content-Length')) > MAX_LOGO_BYTES) return null;
  const icon = res.ok ? await readIcon(res) : null;
  return icon?.width ? icon : null;
}

async function readIcon(res: Response): Promise<Icon | null> {
  // The service answers 404, with a grey globe, when a site has no icon.
  if (res.status === 404) return null;
  const type = res.headers.get('Content-Type') ?? '';
  const image = await res.arrayBuffer();
  if (!res.ok || !LOGO_TYPES.test(type) || image.byteLength > MAX_LOGO_BYTES) throw new Error(`Icon service: ${res.status} ${type}`);
  const isPng = image.byteLength > 24 && new DataView(image).getUint32(0) === 0x89504e47;
  return { type, image, width: isPng ? new DataView(image).getUint32(16) : 0 };
}

/** Fetches a website's icon here, so the visitor's browser never contacts the icon service. */
async function handleLogo(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') return fail(405, 'failed', { Allow: 'GET' });
  const site = request.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin') return fail(403, 'failed');
  const domain = cleanDomain(new URL(request.url).searchParams.get('domain') ?? '');
  if (!domain) return fail(400, 'failed');

  if (env.LOGO_LIMITER) {
    const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const { success } = await env.LOGO_LIMITER.limit({ key });
    if (!success) return fail(429, 'rate_limited', { 'Retry-After': '60' });
  }

  try {
    // Some sites only have an icon, or a sharp one, at their www address.
    const found = await Promise.allSettled([fetchIcon(domain), fetchIcon(`www.${domain}`)]);
    const usable = (results: PromiseSettledResult<Icon | null>[]) =>
      results.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []));
    const icons = usable(found);
    if (icons.every((icon) => icon.width > 0 && icon.width < SHARP_ENOUGH)) {
      icons.push(...usable(await Promise.allSettled([fetchPhoneIcon(`www.${domain}`), fetchPhoneIcon(domain)])));
    }
    if (!icons.length) {
      const failed = found.find((r) => r.status === 'rejected');
      if (failed) throw failed.reason;
      return fail(404, 'no_logo');
    }
    const best = icons.reduce((a, b) => (b.width > a.width ? b : a));
    return new Response(best.image, {
      headers: { 'Content-Type': best.type, 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch (err) {
    console.error('logo lookup failed', err);
    return fail(502, 'failed');
  }
}

/**
 * Finds companies by name, for the suggestions under a job. The lookup service is free and needs no
 * key, but comes without a guarantee; the editor works the same without its answers.
 */
async function handleCompany(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') return fail(405, 'failed', { Allow: 'GET' });
  const site = request.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin') return fail(403, 'failed');
  const query = (new URL(request.url).searchParams.get('q') ?? '').trim();
  if (query.length < 2 || query.length > COMPANY_QUERY_MAX) return fail(400, 'failed');

  if (env.COMPANY_LIMITER) {
    const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const { success } = await env.COMPANY_LIMITER.limit({ key });
    if (!success) return fail(429, 'rate_limited', { 'Retry-After': '60' });
  }

  try {
    const res = await fetch(`https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(query)}`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`Company service: ${res.status}`);
    return Response.json(readCompanies(await res.json()), {
      headers: { 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch (err) {
    console.error('company lookup failed', err);
    return fail(502, 'failed');
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/assistant') return handleAi(request, env, readChat);
    if (pathname === '/api/proofread') return handleAi(request, env, readProofread);
    if (pathname === '/api/company') return handleCompany(request, env);
    if (pathname === '/api/logo') return handleLogo(request, env);
    if (pathname.startsWith('/api/')) return fail(404, 'failed');
    return env.ASSETS.fetch(request);
  },
};
