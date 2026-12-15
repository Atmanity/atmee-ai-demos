// The fun buttons' sounds, made in the browser: no files to load. They sit well under Santa's voice.
import type { FunId } from '../engine/fun.ts';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function out(): [AudioContext, GainNode] | null {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return [ctx, master!];
  } catch { return null; }
}

function ping(c: AudioContext, to: AudioNode, at: number, hz: number, level: number, decay: number) {
  for (const [mult, g] of [[1, 1], [2.76, 0.35]] as const) {
    const o = c.createOscillator();
    const v = c.createGain();
    o.type = 'sine';
    o.frequency.value = hz * mult;
    v.gain.setValueAtTime(0.0001, at);
    v.gain.exponentialRampToValueAtTime(level * g, at + 0.005);
    v.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    o.connect(v).connect(to);
    o.start(at);
    o.stop(at + decay + 0.05);
  }
}

function noise(c: AudioContext, to: AudioNode, at: number, length: number, level: number, filter: BiquadFilterType, hz: [number, number]) {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * length), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(hz[0], at);
  f.frequency.linearRampToValueAtTime(hz[1], at + length);
  const v = c.createGain();
  v.gain.setValueAtTime(0.0001, at);
  v.gain.linearRampToValueAtTime(level, at + length * 0.3);
  v.gain.linearRampToValueAtTime(0.0001, at + length);
  src.connect(f).connect(v).connect(to);
  src.start(at);
}

const BELL_NOTES = [1568, 2093, 1760, 2349, 1976];

/** Play a button's sound; quietly does nothing where the browser has no audio. */
export function playFun(id: FunId) {
  const got = out();
  if (!got) return;
  const [c, to] = got;
  const t = c.currentTime + 0.02;
  if (id === 'bells' || id === 'reindeer') {
    const n = id === 'bells' ? 12 : 6;
    for (let i = 0; i < n; i++) ping(c, to, t + i * 0.11 + Math.random() * 0.03, BELL_NOTES[i % BELL_NOTES.length], id === 'bells' ? 0.18 : 0.1, 0.45);
  }
  if (id === 'reindeer') {
    for (let i = 0; i < 4; i++) {
      const o = c.createOscillator();
      const v = c.createGain();
      const at = t + 0.75 + i * 0.22;
      o.frequency.setValueAtTime(220, at);
      o.frequency.exponentialRampToValueAtTime(90, at + 0.08);
      v.gain.setValueAtTime(0.35, at);
      v.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
      o.connect(v).connect(to);
      o.start(at);
      o.stop(at + 0.12);
    }
  }
  if (id === 'snow') noise(c, to, t, 1.6, 0.12, 'bandpass', [500, 2200]);
  if (id === 'cookie') for (let i = 0; i < 3; i++) noise(c, to, t + 0.5 + i * 0.13, 0.07, 0.5, 'highpass', [1800, 2600]);
}
