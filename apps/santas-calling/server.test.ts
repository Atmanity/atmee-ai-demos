// The routes, with the Avatar API faked: who may place a call, what it asks for, and what is ended.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express, { Router } from 'express';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import type { AppServer } from '../../server/app-server.ts';

const BASE = 'https://santa-api.test';
const realFetch = globalThis.fetch;
const asked: { method: string; path: string; body: any; headers: Record<string, string> }[] = [];
let sessionAnswer: () => Response | Promise<Response>;
let clipAnswer: () => Response;
let n = 0;
let server: Server;
let url: string;
let app: AppServer;

beforeAll(async () => {
  Object.assign(process.env, { SANTA_ATMEE_BASE_URL: BASE, SANTA_ATMEE_API_KEY: 'prod-key', SANTA_LINK_SECRET: 's', AVATAR_SANTAS_CALLING: 'santa-avatar' });
  vi.stubGlobal('fetch', async (input: string | URL, init: RequestInit = {}) => {
    const u = String(input);
    if (u === 'https://files.test/clip.mp4') return new Response('mp4', { status: 200, headers: { 'content-length': '3' } });
    if (!u.startsWith(BASE)) return realFetch(input, init);
    const path = u.slice(BASE.length);
    asked.push({ method: init.method ?? 'GET', path, body: init.body ? JSON.parse(String(init.body)) : undefined, headers: init.headers as Record<string, string> });
    if (path === '/v1/session') return sessionAnswer();
    if (path.endsWith('/end')) return Response.json({ status: 'completed' });
    if (path === '/v1/generation/clips') return clipAnswer();
    return Response.json({ status: 'ready', clip: { url: 'https://files.test/clip.mp4' } });
  });
  app = (await import('./server.ts')).default;
  const router = Router();
  app.routes!(router);
  server = createServer(express().use(express.json(), router));
  url = await new Promise((r) => server.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)));
});
afterAll(() => { server.close(); vi.unstubAllGlobals(); });
beforeEach(() => {
  asked.length = 0;
  sessionAnswer = () => Response.json({ sessionId: `s-${++n}`, serverUrl: 'wss://x', userToken: 't', actualDurationSeconds: 180 }, { status: 201 });
  clipAnswer = () => Response.json({ clip: {} });
});

const post = async (path: string, body?: unknown) => {
  const res = await fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
  return { status: res.status, json: await res.json() as any };
};
const order = (extra = {}) => ({ name: 'Mia', age: '6', proudOf: 'Reads to her brother', language: 'ja', hours: 'any', grownUp: true, ...extra });
const ring = async (extra = {}) => {
  const { json: { token } } = await post('/orders', order(extra));
  return { token, callId: (await post('/calls', { token })).json.callId as string };
};

test('an incomplete order makes no link', async () => {
  expect(await post('/orders', order({ proudOf: '' }))).toEqual({ status: 400, json: { error: 'incomplete', field: 'proudOf' } });
});

test('opening a link spends nothing; answering starts Santa in its language, without his own welcome', async () => {
  const { callId } = await ring();
  expect(asked).toEqual([]);
  const r = await post(`/calls/${callId}/session`);
  expect(r.status).toBe(201);
  expect(Object.keys(r.json).sort()).toEqual(['maxSeconds', 'serverUrl', 'sessionId', 'userToken']);
  expect(asked[0].body).toMatchObject({ avatarId: 'santa-avatar', language: 'ja', welcome: false, maxDurationSeconds: 180 });
  expect(asked[0].headers['X-Api-Key']).toBe('prod-key');
  // Nothing about the person goes into the session's stored metadata.
  expect(JSON.stringify(asked[0].body)).not.toMatch(/Mia|brother/);
});

test('no link, no call', async () => {
  expect((await post('/calls', { token: 'made-up' })).status).toBe(404);
  expect((await post('/calls/none/session')).status).toBe(404);
  expect(asked).toEqual([]);
});

test('three calls a link, however often it is opened; a busy Santa does not use one up', async () => {
  const { token, callId } = await ring();
  sessionAnswer = () => Response.json({ error: 'avatar_busy' }, { status: 409, headers: { 'retry-after': '30' } });
  for (let i = 0; i < 5; i++) expect(await post(`/calls/${callId}/session`)).toEqual({ status: 409, json: { error: 'avatar_busy', retryAfter: 30 } });
  sessionAnswer = () => Response.json({ sessionId: `s-${++n}`, serverUrl: 'x', userToken: 't' }, { status: 201 });
  for (let i = 0; i < 3; i++) {
    const again = (await post('/calls', { token })).json.callId;
    expect((await post(`/calls/${again}/session`)).status).toBe(201);
  }
  expect(await post(`/calls/${callId}/session`)).toEqual({ status: 403, json: { error: 'calls_used' } });
});

test('the grown-up\'s limits hold on the server: calls, minutes and hours', async () => {
  const one = await ring({ calls: 1, minutes: 2 });
  expect((await post(`/calls/${one.callId}/session`)).status).toBe(201);
  expect(asked[0].body.maxDurationSeconds).toBe(120);
  expect((await post(`/calls/${one.callId}/session`)).json).toEqual({ error: 'calls_used' });
  expect((await post('/calls', { token: one.token })).json.callsLeft).toBe(0);
  vi.setSystemTime(new Date('2026-12-20T22:00:00Z'));
  try {
    const night = await ring({ hours: 'day', zone: 'UTC' });
    expect((await post('/calls', { token: night.token })).json).toMatchObject({ lineOpen: false, callsLeft: 3 });
    expect(await post(`/calls/${night.callId}/session`)).toEqual({ status: 403, json: { error: 'line_resting' } });
  } finally { vi.useRealTimers(); }
  expect(asked).toHaveLength(1);
});

test('what was said reaches the grown-up\'s page, through their link alone, until they delete it', async () => {
  const { json: { token, parentToken } } = await post('/orders', order());
  const { callId } = (await post('/calls', { token })).json;
  const note = { wishes: ['a telescope', ''], lines: [{ who: 'santa', text: 'Ho ho ho!' }, { who: 'child', text: 'Hi\nSanta' }, { who: 'child' }] };
  expect((await post(`/calls/${callId}/note`, note)).status).toBe(404);    // nothing to note before a call
  await post(`/calls/${callId}/session`);
  await post(`/calls/${callId}/note`, { lines: note.lines.slice(0, 1) });
  await post(`/calls/${callId}/note`, note);
  expect((await post('/parent', { token })).status).toBe(404);             // the child's link does not open it
  expect((await post('/calls', { token: parentToken })).status).toBe(404);
  const { json } = await post('/parent', { token: parentToken });
  expect(json).toMatchObject({ name: 'Mia', callsLeft: 2, calls: [{ wishes: ['a telescope'], lines: [{ who: 'santa', text: 'Ho ho ho!' }, { who: 'child', text: 'Hi Santa' }] }] });
  expect(json.calls).toHaveLength(1);
  await post(`/calls/${callId}/session`);
  await post(`/calls/${callId}/note`, { wishes: ['socks'] });
  expect((await post('/parent', { token: parentToken })).json.calls.map((c: any) => c.wishes)).toEqual([['socks'], ['a telescope']]);
  expect((await post('/parent/delete', { token })).status).toBe(404);
  await post('/parent/delete', { token: parentToken });
  expect((await post('/parent', { token: parentToken })).json.calls).toEqual([]);
});

test('a call is ended only through the link it was placed on', async () => {
  const a = await ring();
  const b = await ring();
  const { json: { sessionId } } = await post(`/calls/${a.callId}/session`);
  expect((await post(`/calls/${b.callId}/session/${sessionId}/end`)).status).toBe(404);
  expect((await post(`/calls/${a.callId}/session/${sessionId}/end`)).status).toBe(200);
});

test('a page that closes while Santa is on his way leaves no call running', async () => {
  const { callId } = await ring();
  let arrive!: (r: Response) => void;
  sessionAnswer = () => new Promise((r) => { arrive = r; });
  const leave = new AbortController();
  const asking = fetch(`${url}/calls/${callId}/session`, { method: 'POST', signal: leave.signal }).catch(() => null);
  await vi.waitFor(() => expect(asked).toHaveLength(1));
  leave.abort();
  await asking;
  await new Promise((r) => setTimeout(r, 50));
  arrive(Response.json({ sessionId: 'lost', serverUrl: 'x', userToken: 't' }, { status: 201 }));
  await vi.waitFor(() => expect(asked.map((a) => a.path)).toContain('/v1/session/lost/end'));
});

test('the video is for after a call, says the name, and is asked for under one id per link', async () => {
  const { token, callId } = await ring();
  expect((await post(`/calls/${callId}/clip`)).status).toBe(404);
  await post(`/calls/${callId}/session`);
  clipAnswer = () => Response.json({ error: 'request_in_progress' }, { status: 409 });
  expect((await post(`/calls/${callId}/clip`)).json).toEqual({ status: 'rendering' });
  clipAnswer = () => Response.json({ clip: {} });
  const reopened = (await post('/calls', { token })).json.callId;
  expect((await post(`/calls/${reopened}/clip`)).json).toEqual({ status: 'ready' });
  const clips = asked.filter((a) => a.path === '/v1/generation/clips');
  expect(clips[0].body.transcript).toContain('Mia');
  expect(new Set(clips.map((c) => c.headers['Idempotency-Key'])).size).toBe(1);
  const file = await fetch(`${url}/calls/${callId}/santa.mp4`);
  expect([file.status, file.headers.get('content-type'), await file.text()]).toEqual([200, 'video/mp4', 'mp4']);
});

test('shutting down hangs up every call still live', async () => {
  const { callId } = await ring();
  const { json: { sessionId } } = await post(`/calls/${callId}/session`);
  await app.shutdown!();
  expect(asked.map((a) => a.path)).toContain(`/v1/session/${sessionId}/end`);
});
