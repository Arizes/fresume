import { describe, expect, it, vi } from 'vitest';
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
