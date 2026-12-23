import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { toClientStream } from './index';

const streamOf = (...parts: string[]) => {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      parts.forEach((p) => controller.enqueue(encoder.encode(p)));
      controller.close();
    },
  });
};
const events = async (stream: ReadableStream<Uint8Array>) =>
  (await new Response(stream).text())
    .split('\n\n')
    .filter(Boolean)
    .map((e) => JSON.parse(e.slice(6)));

const env = (over: object = {}) => ({
  ASSETS: { fetch: async () => new Response('page') },
  AI: { run: vi.fn(async () => streamOf('data: {"response":"Hi"}\n\ndata: [DONE]\n\n')) },
  ASSISTANT_MODEL: 'test-model',
  ...over,
});
const ask = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://example.test/api/assistant', { method: 'POST', body: JSON.stringify(body), headers });
const valid = { messages: [{ role: 'user', content: 'I am a cook' }], resume: '{}' };

describe('assistant endpoint', () => {
  it('streams a reply', async () => {
    const res = await worker.fetch(ask(valid), env());
    expect(res.status).toBe(200);
    expect(await events(res.body!)).toEqual([{ text: 'Hi' }, { done: true }]);
  });

  it('serves the site for other paths', async () => {
    const res = await worker.fetch(new Request('https://example.test/editor'), env());
    expect(await res.text()).toBe('page');
  });

  it.each([
    ['another website', ask(valid, { 'Sec-Fetch-Site': 'cross-site' }), {}, 403, 'failed'],
    ['no AI binding', ask(valid), { AI: undefined }, 503, 'not_configured'],
    ['too many messages', ask(valid), { ASSISTANT_LIMITER: { limit: async () => ({ success: false }) } }, 429, 'rate_limited'],
    ['a message that is too long', ask({ ...valid, messages: [{ role: 'user', content: 'x'.repeat(6001) }] }), {}, 413, 'too_long'],
    ['a system message', ask({ ...valid, messages: [{ role: 'system', content: 'x' }] }), {}, 400, 'failed'],
  ])('refuses %s without calling the model', async (_name, request, over, status, error) => {
    const e = env(over);
    const res = await worker.fetch(request, e);
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error });
    if (e.AI) expect(e.AI.run).not.toHaveBeenCalled();
  });

  it('says when the daily allowance is used up', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const run = async () => {
      throw new Error('3036: you have used up your daily free allocation');
    };
    const res = await worker.fetch(ask(valid), env({ AI: { run } }));
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: 'quota' });
  });
});

describe('proofread endpoint', () => {
  const check = (body: unknown, headers: Record<string, string> = {}) =>
    new Request('https://example.test/api/proofread', { method: 'POST', body: JSON.stringify(body), headers });

  it('sends the texts to the model as data', async () => {
    const e = env();
    const res = await worker.fetch(check({ texts: ['I recieved it'] }), e);
    expect(res.status).toBe(200);
    const [, input] = e.AI.run.mock.calls[0] as unknown as [string, { messages: Array<{ role: string; content: string }> }];
    expect(input.messages.map((m) => m.role)).toEqual(['system', 'user']);
    expect(JSON.parse(input.messages[1].content)).toEqual([{ id: 0, text: 'I recieved it' }]);
  });

  it.each([
    ['no texts', { texts: [] }, 400],
    ['a text that is not a string', { texts: [5] }, 400],
    ['too much text', { texts: Array(6).fill('x'.repeat(3900)) }, 413],
  ])('refuses %s', async (_name, body, status) => {
    const e = env();
    expect((await worker.fetch(check(body), e)).status).toBe(status);
    expect(e.AI.run).not.toHaveBeenCalled();
  });

  it('refuses another website', async () => {
    expect((await worker.fetch(check({ texts: ['a'] }, { 'Sec-Fetch-Site': 'cross-site' }), env())).status).toBe(403);
  });
});

describe('toClientStream', () => {
  it('joins events split across network chunks', async () => {
    const out = await events(
      toClientStream(streamOf('data: {"choices":[{"delta":{"con', 'tent":"A"}}]}\n\ndata: {"choices":[{"delta":{"content":"B"}}]}\n\ndata: [DONE]\n\n'))
    );
    expect(out).toEqual([{ text: 'A' }, { text: 'B' }, { done: true }]);
  });

  it('reports an answer that hit the length limit', async () => {
    const out = await events(toClientStream(streamOf('data: {"choices":[{"delta":{},"finish_reason":"length"}]}\n\n')));
    expect(out).toEqual([{ error: 'incomplete' }]);
  });
});

describe('logo endpoint', () => {
  afterEach(() => vi.unstubAllGlobals());
  const look = (domain: string, init: RequestInit = {}) => new Request(`https://example.test/api/logo?domain=${encodeURIComponent(domain)}`, init);
  const upstream = (status: number, type: string, body: BodyInit = 'x') => {
    const fetcher = vi.fn(async (_url: string) => new Response(body, { status, headers: { 'Content-Type': type } }));
    vi.stubGlobal('fetch', fetcher);
    return fetcher;
  };

  it('returns the icon of a website', async () => {
    const fetcher = upstream(200, 'image/png');
    const res = await worker.fetch(look('WWW.Acme.com'), env());
    expect([res.status, res.headers.get('Content-Type'), res.headers.get('X-Content-Type-Options')]).toEqual([200, 'image/png', 'nosniff']);
    expect(fetcher.mock.calls[0][0]).toBe('https://www.google.com/s2/favicons?sz=128&domain=acme.com');
  });

  it('uses the sharpest icon a website has', async () => {
    const png = (width: number) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, ...Array(12).fill(0), 0, 0, 0, width, ...Array(8).fill(0)]);
    const answers = new Map<string, Response>();
    vi.stubGlobal('fetch', async (url: string) => answers.get(new URL(url).searchParams.get('domain') ?? url) ?? new Response('x', { status: 404 }));
    const icon = (width: number) => new Response(png(width), { headers: { 'Content-Type': 'image/png' } });
    const width = async () => new Uint8Array(await (await worker.fetch(look('acme.com'), env())).arrayBuffer())[19];

    answers.set('acme.com', icon(16)).set('www.acme.com', icon(128));
    expect(await width()).toBe(128);
    answers.set('acme.com', icon(48)).set('www.acme.com', icon(32));
    expect(await width()).toBe(48);
    answers.set('acme.com', new Response('x', { status: 404 })).set('www.acme.com', icon(64));
    expect(await width()).toBe(64);

    // A tiny or missing icon is replaced by the site's own phone icon, when that is a real picture.
    answers.set('acme.com', icon(16)).set('www.acme.com', icon(16)).set('https://www.acme.com/apple-touch-icon.png', icon(180));
    expect(await width()).toBe(180);
    answers.set('acme.com', icon(16)).set('www.acme.com', icon(16)).set('https://www.acme.com/apple-touch-icon.png', new Response('<html>', { headers: { 'Content-Type': 'text/html' } }));
    expect(await width()).toBe(16);
  });

  it.each([
    ['a site without an icon', 404, 'image/png', 'x', 404],
    ['a picture that can carry scripts', 200, 'image/svg+xml', '<svg/>', 502],
    ['a web page', 200, 'text/html', 'x', 502],
    ['a huge file', 200, 'image/png', 'x'.repeat(300_001), 502],
  ])('passes on no picture for %s', async (_name, status, type, body, expected) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    upstream(status, type, body);
    const res = await worker.fetch(look('acme.com'), env());
    expect([res.status, res.headers.get('Content-Type')]).toEqual([expected, 'application/json']);
  });

  it.each([
    ['an address that is not a website', look('127.0.0.1'), {}, 400],
    ['extra parameters', look('acme.com&sz=1'), {}, 400],
    ['another website', look('acme.com', { headers: { 'Sec-Fetch-Site': 'cross-site' } }), {}, 403],
    ['a POST', look('acme.com', { method: 'POST' }), {}, 405],
    ['too many lookups', look('acme.com'), { LOGO_LIMITER: { limit: async () => ({ success: false }) } }, 429],
  ])('refuses %s without fetching', async (_name, request, over, status) => {
    const fetcher = upstream(200, 'image/png');
    expect((await worker.fetch(request, env(over))).status).toBe(status);
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('company endpoint', () => {
  afterEach(() => vi.unstubAllGlobals());
  const find = (q: string, init: RequestInit = {}) => new Request(`https://example.test/api/company?q=${encodeURIComponent(q)}`, init);
  const upstream = (respond: () => Response) => {
    const fetcher = vi.fn(async (_url: string) => respond());
    vi.stubGlobal('fetch', fetcher);
    return fetcher;
  };

  it('returns names and websites only', async () => {
    const fetcher = upstream(() => Response.json([{ name: 'Acme & Sons', domain: 'acme.com', logo: 'https://track.example/x' }]));
    const res = await worker.fetch(find('Acme & Sons'), env());
    expect(await res.json()).toEqual([{ name: 'Acme & Sons', domain: 'acme.com' }]);
    expect(fetcher.mock.calls[0][0]).toBe('https://autocomplete.clearbit.com/v1/companies/suggest?query=Acme%20%26%20Sons');
  });

  it.each([
    ['is down', () => new Response('x', { status: 500 })],
    ['answers with a page', () => new Response('<html>')],
  ])('reports a failure when the service %s', async (_name, respond) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    upstream(respond);
    expect((await worker.fetch(find('Acme'), env())).status).toBe(502);
  });

  it.each([
    ['one letter', find('A'), {}, 400],
    ['a very long name', find('x'.repeat(81)), {}, 400],
    ['another website', find('Acme', { headers: { 'Sec-Fetch-Site': 'cross-site' } }), {}, 403],
    ['a POST', find('Acme', { method: 'POST' }), {}, 405],
    ['too many searches', find('Acme'), { COMPANY_LIMITER: { limit: async () => ({ success: false }) } }, 429],
  ])('refuses %s without searching', async (_name, request, over, status) => {
    const fetcher = upstream(() => Response.json([]));
    expect((await worker.fetch(request, env(over))).status).toBe(status);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
