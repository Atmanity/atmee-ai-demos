// Santa's Calling, the server's half. It seals an order into its link, opens
// the link when the child rings, and places that call. Santa lives on the
// production Avatar API while the rest of the site may run on another one, so
// the app has its own key (SANTA_ATMEE_API_KEY) and its own session routes:
// /calls/<id>/session in the shape the page kit expects.
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import type { AppServer } from '../../server/app-server.ts';
import { CLIP_PROMPT, CLIP_WORDS, INSTRUCTIONS, TOOLS } from './engine/director.ts';
import { Ledger } from './engine/ledger.ts';
import { GRACE_SECONDS, lineOpen, MINUTES } from './engine/limits.ts';
import { Notes, noteOf } from './engine/notes.ts';
import { checkOrder } from './engine/order.ts';
import { clipRequestId, openLink, openParent, sealOrder, sealParent } from './engine/seal.ts';
import type { Invite } from './engine/types.ts';

const ID = 'santas-calling';
const BASE = process.env.SANTA_ATMEE_BASE_URL || 'https://api.atmanity.us';
const KEY = process.env.SANTA_ATMEE_API_KEY || '';
const AVATAR = process.env.AVATAR_SANTAS_CALLING || (JSON.parse(readFileSync(`apps/${ID}/avatar.json`, 'utf8')).avatarId as string) || '';
const SECRET = process.env.SANTA_LINK_SECRET || randomBytes(32).toString('hex');
if (!process.env.SANTA_LINK_SECRET) console.warn('[%s] SANTA_LINK_SECRET is not set: links stop working when this server restarts', ID);

const LONGEST = Math.max(...MINUTES) * 60 + GRACE_SECONDS;
const ledger = new Ledger(Number(process.env.SANTA_DAILY_CALLS) || 100);

interface Call { invite: Invite; at: number; sessions: Set<string>; last?: string }
const notes = new Notes();
const calls = new Map<string, Call>();
const live = new Set<string>();

async function api(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const res = await fetch(BASE + path, {
    method, headers: { 'X-Api-Key': KEY, 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: (await res.json().catch(() => ({}))) as any, retryAfter: Number(res.headers.get('retry-after')) || 0 };
}

// Ending twice is safe, so the two errors that mean "try again" are.
async function endCall(sessionId: string) {
  for (let attempt = 1; ; attempt++) {
    const r = await api('POST', `/v1/session/${sessionId}/end`);
    if ((r.status !== 500 && r.status !== 503) || attempt === 3) {
      if (r.status === 200) live.delete(sessionId);
      return r;
    }
    await new Promise((resolve) => setTimeout(resolve, Math.min(r.retryAfter || 2, 10) * 1000));
  }
}

const app: AppServer = {
  id: ID,
  title: 'Call Santa',
  tagline: 'A child rings the North Pole, and Santa picks up knowing who they are.',
  brand: { color: '#8f1d1a', ink: '#fbf3e1' },
  maxSeconds: LONGEST,
  ownSessions: true,
  appTools: { instructions: INSTRUCTIONS, tools: TOOLS },
  routes(router) {
    router.post('/orders', (req, res) => {
      const checked = checkOrder(req.body);
      if (!checked.ok) return void res.status(400).json({ error: 'incomplete', field: checked.field });
      const token = sealOrder(checked.order, SECRET);
      const opened = openLink(token, SECRET);
      res.status(201).json({ token, parentToken: opened.ok ? sealParent(opened.invite, SECRET) : '' });
    });

    // Opening a link costs nothing: it shows the button. Only ringing does.
    router.post('/calls', (req, res) => {
      const opened = openLink(req.body?.token, SECRET);
      if (!opened.ok) return void res.status(opened.reason === 'bad_link' ? 404 : 410).json({ error: opened.reason });
      for (const [id, call] of calls) if (Date.now() - call.at > 6 * 3600_000) calls.delete(id);
      const id = randomBytes(12).toString('hex');
      calls.set(id, { invite: opened.invite, at: Date.now(), sessions: new Set() });
      res.status(201).json({ callId: id, invite: opened.invite, callsLeft: ledger.left(opened.invite), lineOpen: lineOpen(opened.invite) });
    });

    router.post('/calls/:call/session', async (req, res) => {
      const call = calls.get(req.params.call);
      if (!call) return void res.status(404).json({ error: 'bad_link' });
      if (!KEY || !AVATAR) return void res.status(503).json({ error: 'no_avatar' });
      const { invite } = call;
      if (!lineOpen(invite)) return void res.status(403).json({ error: 'line_resting' });
      const taken = ledger.take(invite);
      if (taken !== 'ok') return void res.status(403).json({ error: taken });
      // A page closed while Santa is on his way can neither join the call nor end it: it is ended here.
      let gone = false;
      res.on('close', () => { if (!res.writableEnded) gone = true; });
      let placed = false;
      try {
        const r = await api('POST', '/v1/session', {
          avatarId: AVATAR, maxDurationSeconds: invite.minutes * 60 + GRACE_SECONDS, language: invite.language, welcome: false,
          metadata: { app: ID }, appTools: app.appTools,
        });
        if (r.status !== 201) {
          console.warn('[%s] POST /v1/session -> %d %s %s', ID, r.status, r.json.error ?? '', r.json.message ?? '');
          return void res.status(r.status).json({ error: r.json.error || `http_${r.status}`, retryAfter: r.retryAfter });
        }
        const { sessionId, serverUrl, userToken, actualDurationSeconds } = r.json;
        placed = !gone;
        live.add(sessionId);
        setTimeout(() => live.delete(sessionId), (LONGEST + 120) * 1000).unref();
        if (gone) return void await endCall(sessionId);
        call.sessions.add(sessionId);
        call.last = sessionId;
        console.log('[%s] session %s', ID, sessionId);
        res.status(201).json({ sessionId, serverUrl, userToken, maxSeconds: actualDurationSeconds ?? invite.minutes * 60 + GRACE_SECONDS });
      } finally {
        if (!placed) ledger.giveBack(invite.id);
      }
    });

    router.post('/calls/:call/session/:session/end', async (req, res) => {
      if (!calls.get(req.params.call)?.sessions.has(req.params.session)) return void res.status(404).json({ error: 'not_found' });
      const r = await endCall(req.params.session);
      res.status(r.status).json(r.json);
    });

    // What was said and wished for, for the grown-up's page. The room has no feed to the server, so the child's page sends it.
    router.post('/calls/:call/note', (req, res) => {
      const call = calls.get(req.params.call);
      if (!call?.last) return void res.status(404).json({ error: 'not_found' });
      notes.save(call.invite, call.last, noteOf(req.body));
      res.json({});
    });

    router.post('/parent', (req, res) => {
      const opened = openParent(req.body?.token, SECRET);
      if (!opened.ok) return void res.status(opened.reason === 'bad_link' ? 404 : 410).json({ error: opened.reason });
      const { id, name } = opened.invite;
      res.setHeader('Cache-Control', 'no-store');
      res.json({ name, callsLeft: ledger.left(opened.invite), calls: notes.of(id) });
    });

    router.post('/parent/delete', (req, res) => {
      const opened = openParent(req.body?.token, SECRET);
      if (!opened.ok) return void res.status(404).json({ error: opened.reason });
      notes.forget(opened.invite.id);
      res.json({});
    });

    // Santa's video to keep: one per link, after a call. A render can outlast the request
    // (409 request_in_progress); the page then asks for its status.
    router.post('/calls/:call/clip', async (req, res) => {
      const call = calls.get(req.params.call);
      if (!call || !ledger.used(call.invite.id)) return void res.status(404).json({ error: 'not_found' });
      if (!KEY || !AVATAR) return void res.status(503).json({ error: 'no_avatar' });
      const { invite } = call;
      const r = await api('POST', '/v1/generation/clips', {
        avatarId: AVATAR, transcript: CLIP_WORDS[invite.language](invite.name), prompt: CLIP_PROMPT, resolution: { width: 480, height: 640 },
      }, { 'Idempotency-Key': clipRequestId(invite.id) });
      if (r.status === 200) return void res.json({ status: 'ready' });
      if (r.status === 409 && r.json.error === 'request_in_progress') return void res.json({ status: 'rendering' });
      console.warn('[%s] POST /v1/generation/clips -> %d %s %s', ID, r.status, r.json.error ?? '', r.json.message ?? '');
      res.status(502).json({ error: 'clip_failed' });
    });

    const clipOf = (call: Call) => api('GET', `/v1/generation/clips/${clipRequestId(call.invite.id)}`);

    router.get('/calls/:call/clip', async (req, res) => {
      const call = calls.get(req.params.call);
      if (!call || !ledger.used(call.invite.id)) return void res.status(404).json({ error: 'not_found' });
      const r = await clipOf(call);
      if (r.status !== 200) return void res.status(502).json({ error: 'clip_failed' });
      res.json({ status: r.json.status });
    });

    // Through this server, so the browser can save it under a name of its own.
    router.get('/calls/:call/santa.mp4', async (req, res) => {
      const call = calls.get(req.params.call);
      if (!call || !ledger.used(call.invite.id)) return void res.status(404).end();
      const url = (await clipOf(call)).json?.clip?.url;
      if (!url) return void res.status(404).end();
      const file = await fetch(url, { headers: req.headers.range ? { Range: req.headers.range } : {} });
      if (!file.ok || !file.body) return void res.status(502).end();
      res.status(file.status);
      for (const h of ['content-length', 'content-range', 'accept-ranges']) if (file.headers.has(h)) res.setHeader(h, file.headers.get(h)!);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Cache-Control', 'private, no-store');
      Readable.fromWeb(file.body as any).on('error', () => res.destroy()).pipe(res);
    });
  },
  shutdown: () => Promise.allSettled([...live].map(endCall)),
};

export default app;
