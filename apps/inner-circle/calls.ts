// A live call of the circle, on this machine. It runs on two checkouts next to
// this one: Robin's open room (the LiveKit room, the avatars' agents and the
// coordinator that lets one avatar talk at a time) over Causeur's Live server
// (who speaks to whom, the avatars' ears, words and voices).
//
// Each avatar's agent is given what that avatar remembers and nothing else;
// what is said in the call comes back as the group's own messages.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { CAST } from './engine/cast.ts';
import type { Circle } from './engine/circle.ts';
import { forCall, gaveAway, type Think } from './engine/mind.ts';
import { GROUP } from './engine/types.ts';

const ROBIN = resolve(process.env.INNER_CIRCLE_ROBIN || '../robin-inner-circle');
const CAUSEUR = resolve(process.env.INNER_CIRCLE_CAUSEUR || '../causeur-one-path-final');
const PRESETS = resolve(process.env.INNER_CIRCLE_PRESETS || '../robin-resources/inner-circle/demo');
const RENDERER = process.env.INNER_CIRCLE_RENDERER || 'http://avatar-demo-gcp-us-central1.taild36ab5.ts.net';
const SECRETS = process.env.INNER_CIRCLE_SECRETS || 'default';
/** Simulated people for a recorded test ("Maya:maya.md,Jake:jake.md"); none in a real call. */
const CUSTOMERS = process.env.INNER_CIRCLE_TEST_PEOPLE || '';
const LIVE_PORT = Number(process.env.INNER_CIRCLE_LIVE_PORT) || 8022;
const ROOM_PORT = Number(process.env.INNER_CIRCLE_ROOM_PORT) || 54822;
const MINUTES = 20;
const PYTHON = join(CAUSEUR, '.venv/bin/python');
const room = `http://127.0.0.1:${ROOM_PORT}`;

export const callsAvailable = () => [ROBIN, PRESETS, PYTHON].every((path) => existsSync(path));

const env: NodeJS.ProcessEnv = { ...process.env, CAUSEUR_ROOT: CAUSEUR, PYTHONPATH: `${ROBIN}:${CAUSEUR}`, REMOTE_AVATAR_URL: RENDERER };
/** This Python has no certificates of its own on a Mac: certifi's. */
const certificates = () => { env.SSL_CERT_FILE ??= execFileSync(PYTHON, ['-c', 'import certifi;print(certifi.where())'], { encoding: 'utf8' }).trim(); };
let live: ChildProcess | null = null;
let current: { circle: Circle; child: ChildProcess; dir: string } | null = null;

const answers = async (url: string) => fetch(url).then((r) => r.ok ? r.json() : null).catch(() => null);

async function liveServer() {
  if (live && live.exitCode === null) return;
  certificates();
  let log = '';
  const child = spawn(PYTHON, [join(CAUSEUR, 'scripts/run_live.py'), '--port', String(LIVE_PORT), '--secrets', SECRETS, '--resources-dir', PRESETS], { cwd: CAUSEUR, env, stdio: ['ignore', 'pipe', 'pipe'] });
  live = child;
  for (const out of [child.stdout, child.stderr]) out.on('data', (d) => { if (log.length < 100_000) log += d; });
  for (let i = 0; i < 180; i++) {
    if (log.includes('Application startup complete')) return;
    if (child.exitCode !== null) break;
    await sleep(1000);
  }
  child.kill();
  throw new Error(`the Live server did not start (${log.match(/^\w*Error\b/gm)?.at(-1) ?? 'no error named'}): run it by hand to see why`);
}

/** Opens the circle's call, if this machine has none on. */
export async function startCall(circle: Circle, think: Think): Promise<boolean> {
  if (current || circle.call === 'starting') return false;
  const cast = CAST.filter((c) => circle.avatars.has(c.id));
  if (!cast.length || !callsAvailable()) return false;
  circle.call = 'starting';
  const dir = mkdtempSync(join(tmpdir(), 'inner-circle-'));
  const about = join(dir, 'circle.json');
  try {
    await liveServer();
    writeFileSync(about, JSON.stringify({ name: circle.name, avatars: Object.fromEntries(cast.map((c) => [c.name, forCall(c, circle)])) }), { mode: 0o600 });
    const child = spawn(PYTHON, ['-m', 'robin.sim', 'open', '--robins', cast.map((c) => `${c.name}:${c.preset}`).join(','), '--circle', about,
      '--minutes', String(MINUTES), '--port', String(ROOM_PORT), '--api-url', `http://127.0.0.1:${LIVE_PORT}/v1`, '--resources-dir', PRESETS,
      '--secrets', SECRETS, '--out', join(dir, 'run'), '--no-watch-video', ...(CUSTOMERS ? ['--customer', CUSTOMERS] : [])], { cwd: ROBIN, env, stdio: 'ignore' });
    current = { circle, child, dir };
    child.once('exit', () => closed(child));
    const joined = async () => (await answers(`${room}/status`))?.robins?.every((r: { joined: boolean; face: boolean }) => r.joined && r.face);
    // A renderer can take a minute or two to be free; without a face an avatar still talks.
    for (let i = 0; i < 150 && child.exitCode === null; i++) {
      if (await joined()) break;
      await sleep(1000);
    }
    if (child.exitCode !== null || !await answers(`${room}/status`)) throw new Error('the room did not open');
    circle.call = 'live';
    void follow(circle, child, join(dir, 'run/transcript.jsonl'), think);
    return true;
  } catch (err) {
    console.warn('[inner-circle] call: %s', (err as Error).message);
    await endCall(circle);
    circle.call = 'failed';
    rmSync(dir, { recursive: true, force: true });
    return false;
  } finally {
    rmSync(about, { force: true });   // it holds private words
  }
}

/** The words of the call, as they come, into the group. */
async function follow(circle: Circle, child: ChildProcess, path: string, think: Think) {
  let read = 0;
  for (let last = false; ;) {
    const lines = existsSync(path) ? readFileSync(path, 'utf8').split('\n').slice(0, -1) : [];
    for (const raw of lines.slice(read)) {
      read++;
      const { speaker, text } = JSON.parse(raw) as { speaker?: string; text?: string };
      const from = circle.byName(speaker ?? '');
      if (!from || !text) continue;
      const c = CAST.find((x) => x.id === from);
      const used = c ? await gaveAway(c, circle, text, think).catch(() => []) : [];
      circle.say(from, GROUP, text, used, true);
    }
    if (last) break;
    last = child.exitCode !== null || child.signalCode !== null;
    await sleep(700);
  }
  if (current?.child === child) current = null;
  circle.call = 'off';
  rmSync(join(path, '../..'), { recursive: true, force: true });
}

function closed(child: ChildProcess) {
  if (current?.child !== child) return;
  if (current.circle.call !== 'live') current = null;   // a live one is settled once its last words are read
}

/** A way into the call for one member, or for a page that only watches. */
export async function seat(circle: Circle, name: string, watch = false) {
  if (current?.circle !== circle || circle.call !== 'live') return null;
  const res = await fetch(`${room}/token`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(watch ? { watch: true } : { name }) }).catch(() => null);
  if (!res?.ok) return null;
  const { url, token, identity } = await res.json();
  return { url, token, identity };
}

export async function endCall(circle: Circle) {
  if (current?.circle !== circle) return;
  const { child } = current;
  child.kill('SIGTERM');
  for (let i = 0; i < 20 && child.exitCode === null && child.signalCode === null; i++) await sleep(500);
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
}

export async function shutdown() {
  if (current) await endCall(current.circle);
  live?.kill('SIGTERM');
}
