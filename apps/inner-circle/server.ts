// Inner Circle's server side: the circles, one person's view of each, and the
// avatars' turns. In memory: a prototype.
//
// Everything asks with the person's own key (X-Circle-Key), and is answered
// with their side only.
import type { Request, Response } from 'express';
import type { AppServer } from '../../server/app-server.ts';
import { llmAvailable, structured } from '../../server/llm.ts';
import { callsAvailable, endCall, seat, shutdown, startCall } from './calls.ts';
import { CAST, faceOf } from './engine/cast.ts';
import { Circle } from './engine/circle.ts';
import { answer } from './engine/floor.ts';
import type { Think } from './engine/mind.ts';
import type { Person } from './engine/types.ts';

const KEEP_MS = 7 * 24 * 3600_000;
const MAX_CIRCLES = 500;
const circles = new Map<string, Circle>();   // invite code -> circle
const members = new Map<string, Circle>();   // a person's key -> circle

const think = ((req) => structured(req)) as Think;

function clean() {
  for (const [code, c] of circles) {
    if (Date.now() - c.at < KEEP_MS && circles.size < MAX_CIRCLES) continue;
    circles.delete(code);
    for (const p of c.people) members.delete(p.key);
  }
}

const app: AppServer = {
  id: 'inner-circle',
  title: 'Inner Circle',
  tagline: 'A group of friends, some of them avatars. They remember what you tell them. Not all of them can keep it.',
  brand: { color: '#e4572e', ink: '#ffffff' },
  shutdown,
  routes(router) {
    const mine = (req: Request, res: Response): { circle: Circle; me: Person } | null => {
      const key = String(req.headers['x-circle-key'] ?? '');
      const circle = members.get(key);
      const me = circle?.person(key);
      if (circle && me) return { circle, me };
      res.status(404).json({ error: 'unknown_key' });
      return null;
    };

    router.get('/cast', (_req, res) => { res.json({ cast: CAST.map(faceOf), talks: llmAvailable(), calls: callsAvailable() }); });

    router.post('/circles', (req, res) => {
      if (!llmAvailable()) return void res.status(503).json({ error: 'no_model', message: 'Set GEMINI_API_KEY: the avatars think with it' });
      const made = Circle.create(req.body?.name, req.body?.me, req.body?.photo);
      if (!made) return void res.status(400).json({ error: 'name' });
      clean();
      for (const id of Array.isArray(req.body?.avatars) ? req.body.avatars : []) made.circle.invite(String(id));
      circles.set(made.circle.code, made.circle);
      members.set(made.me.key, made.circle);
      res.status(201).json({ key: made.me.key, code: made.circle.code });
    });

    // What someone invited sees before they join: who is in, and who cannot keep a secret.
    router.get('/invites/:code', (req, res) => {
      const c = circles.get(req.params.code);
      if (!c) return void res.status(404).json({ error: 'unknown_invite' });
      res.json({ name: c.name, people: c.people.map((p) => p.name), avatars: CAST.filter((a) => c.avatars.has(a.id)).map(faceOf) });
    });
    router.post('/invites/:code', (req, res) => {
      const c = circles.get(req.params.code);
      if (!c) return void res.status(404).json({ error: 'unknown_invite' });
      const person = c.join(req.body?.me, req.body?.photo);
      if (!person) return void res.status(409).json({ error: 'name_taken' });
      members.set(person.key, c);
      res.status(201).json({ key: person.key });
    });

    router.get('/view', (req, res) => {
      const m = mine(req, res);
      if (!m) return;
      res.setHeader('Cache-Control', 'no-store');
      res.json(m.circle.viewFor(m.me.key));
    });

    router.post('/say', (req, res) => {
      const m = mine(req, res);
      if (!m) return;
      const message = m.circle.say(m.me.id, String(req.body?.room ?? ''), req.body?.text);
      if (!message) return void res.status(400).json({ error: 'not_said' });
      // In a call the avatars are on the line: their typed selves stay out of the group.
      if (!(message.room === 'group' && m.circle.call === 'live')) void answer(m.circle, message.room, think);
      res.status(201).json(m.circle.viewFor(m.me.key));
    });

    router.post('/avatars', (req, res) => {
      const m = mine(req, res);
      if (!m) return;
      if (!m.circle.invite(String(req.body?.id ?? ''))) return void res.status(409).json({ error: 'not_invited' });
      res.status(201).json(m.circle.viewFor(m.me.key));
    });

    router.post('/call', (req, res) => {
      const m = mine(req, res);
      if (!m) return;
      if (!callsAvailable()) return void res.status(503).json({ error: 'no_calls_here' });
      if (m.circle.call !== 'live' && m.circle.call !== 'starting') void startCall(m.circle, think);
      res.status(202).json(m.circle.viewFor(m.me.key));
    });
    router.post('/call/seat', async (req, res) => {
      const m = mine(req, res);
      if (!m) return;
      const s = await seat(m.circle, m.me.name, req.body?.watch === true);
      if (!s) return void res.status(409).json({ error: 'no_call' });
      res.status(201).json(s);
    });
    router.post('/call/end', async (req, res) => {
      const m = mine(req, res);
      if (!m) return;
      await endCall(m.circle);
      res.json({ ended: true });
    });
  },
};

export default app;
