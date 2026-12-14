// 轉圜's server side: it holds the slips two friends pass through 小滿, and gives
// each of them, and 小滿 on each call, one side only. In memory: a prototype.
import type { Request } from 'express';
import type { AppServer } from '../../server/app-server.ts';
import { INSTRUCTIONS, said, stateFor, told, TOOLS } from './engine/director.ts';
import { hintIn, secretOf } from './engine/hints.ts';
import { Pair } from './engine/mailbox.ts';

const KEEP_MS = 7 * 24 * 3600_000;
const MAX_PAIRS = 2000;
const pairs = new Map<string, Pair>();   // each person's key -> their pair

function forget(pair: Pair) { for (const p of pair.people) pairs.delete(p.key); }

function clean() {
  for (const pair of new Set(pairs.values())) if (Date.now() - pair.at > KEEP_MS) forget(pair);
  while (pairs.size >= MAX_PAIRS * 2) forget(pairs.values().next().value!);
}

// The key travels in a header, never in a URL a log would keep.
const keyOf = (req: Request) => String(req.headers['x-friend-key'] ?? '');

/** One person's side, and what 小滿 is told of it. */
function side(pair: Pair, key: string) {
  const view = pair.viewFor(key)!;
  return { view, state: stateFor(view) };
}

const app: AppServer = {
  id: 'mutual-friend',
  title: '轉圜',
  tagline: '吵架了、不敢說：讓共同的朋友小滿，替你傳一張紙條。',
  brand: { color: '#a8371f', ink: '#ffffff' },
  maxSeconds: 600,
  appTools: { instructions: INSTRUCTIONS, tools: TOOLS },
  routes(router) {
    router.post('/pairs', (req, res) => {
      const pair = Pair.create(req.body?.me, req.body?.friend);
      if (!pair) return void res.status(400).json({ error: 'names' });
      clean();
      for (const p of pair.people) pairs.set(p.key, pair);
      res.status(201).json({ mine: pair.people[0].key, friends: pair.people[1].key });
    });

    const mine = (req: Request) => {
      const key = keyOf(req);
      const pair = pairs.get(key);
      if (pair) pair.at = Date.now();
      return pair ? { key, pair } : null;
    };

    router.get('/side', (req, res) => {
      const me = mine(req);
      if (!me) return void res.status(404).json({ error: 'unknown_key' });
      res.setHeader('Cache-Control', 'no-store');
      res.json(side(me.pair, me.key));
    });

    // 小滿's calls: she writes or tears up the draft of the person she is talking to.
    router.post('/tool', (req, res) => {
      const me = mine(req);
      if (!me) return void res.status(404).json({ error: 'unknown_key' });
      const { name, arguments: args } = req.body as { name?: string; arguments?: { text?: unknown; keep_out?: unknown } };
      let result: string;
      if (name === 'write_slip') {
        // What to keep out is only handed back to 小滿 on this call: it is stored nowhere.
        const keepOut = secretOf(args?.keep_out);
        const hint = keepOut ? hintIn(String(args?.text ?? '')) : null;
        const words = hint ? null : me.pair.write(me.key, args?.text);
        result = hint ? said.hinted(hint) : words ? said.written(words, keepOut) : said.empty();
      } else if (name === 'tear_slip') {
        result = me.pair.tear(me.key) ? said.torn() : said.nothing();
      } else return void res.status(400).json({ error: 'unknown_tool' });
      res.json({ ...side(me.pair, me.key), result });
    });

    // The person's own presses: the only way a slip leaves.
    router.post('/send', (req, res) => {
      const me = mine(req);
      if (!me) return void res.status(404).json({ error: 'unknown_key' });
      const words = me.pair.send(me.key, req.body?.draftId, req.body?.text);
      const now = side(me.pair, me.key);
      if (!words) return void res.status(409).json({ error: 'slip_changed', ...now });
      res.json({ ...now, event: told.sent(now.view, words) });
    });

    router.post('/tear', (req, res) => {
      const me = mine(req);
      if (!me) return void res.status(404).json({ error: 'unknown_key' });
      const torn = me.pair.tear(me.key);
      const now = side(me.pair, me.key);
      res.json({ ...now, event: torn ? told.torn(now.view) : null });
    });

    router.post('/pause', (req, res) => {
      const me = mine(req);
      if (!me) return void res.status(404).json({ error: 'unknown_key' });
      me.pair.pause(me.key, req.body?.on === true);
      res.json(side(me.pair, me.key));
    });
  },
};

export default app;
