// What passes between two friends, and the only way it can. 小滿 drafts a slip;
// nothing reaches the other person until its writer sends the exact words
// themselves. Each person is known by their own secret key, and everything a
// page or a call is ever given comes from viewFor(): one person's side.
import { randomBytes } from 'node:crypto';
import type { View } from './types.ts';

export const MAX_SLIP = 200;
export const MAX_NAME = 12;

interface Person { key: string; name: string; draft: { id: string; text: string } | null; paused: boolean }
interface Slip { id: string; from: 0 | 1; text: string; at: number }

const newId = (bytes = 6) => randomBytes(bytes).toString('base64url');
const tidy = (text: unknown, max: number) => [...String(text ?? '').replace(/\s+/g, ' ').trim()].slice(0, max).join('');

export class Pair {
  readonly people: [Person, Person];
  readonly slips: Slip[] = [];
  at = Date.now();

  constructor(first: string, second: string) {
    const person = (name: string): Person => ({ key: newId(18), name, draft: null, paused: false });
    this.people = [person(first), person(second)];
  }

  static create(first: unknown, second: unknown): Pair | null {
    const [a, b] = [tidy(first, MAX_NAME), tidy(second, MAX_NAME)];
    return a && b && a !== b ? new Pair(a, b) : null;
  }

  private sideOf(key: string): 0 | 1 | null {
    const i = this.people.findIndex((p) => p.key === key);
    return i === 0 || i === 1 ? i : null;
  }

  /**
   * One person's side. The other person's draft, pause and calls are never in
   * it, so neither their friend's page nor 小滿 on that call can give them away.
   */
  viewFor(key: string): View | null {
    const side = this.sideOf(key);
    if (side === null) return null;
    const me = this.people[side];
    return {
      me: me.name, friend: this.people[side === 0 ? 1 : 0].name, draft: me.draft, paused: me.paused,
      slips: this.slips.filter((s) => s.from === side || !me.paused).map((s) => ({ id: s.id, mine: s.from === side, text: s.text, at: s.at })),
    };
  }

  /** 小滿 puts a slip on the writer's own screen (replacing the one there). Nothing is sent. */
  write(key: string, text: unknown): string | null {
    const side = this.sideOf(key);
    const words = tidy(text, MAX_SLIP);
    if (side === null || !words) return null;
    this.people[side].draft = { id: newId(), text: words };
    return words;
  }

  tear(key: string): boolean {
    const side = this.sideOf(key);
    if (side === null || !this.people[side].draft) return false;
    this.people[side].draft = null;
    return true;
  }

  /**
   * The writer's own press. It names the slip they were looking at: if 小滿
   * rewrote it meanwhile, nothing goes, and they see the new one first.
   */
  send(key: string, draftId: unknown, text: unknown): string | null {
    const side = this.sideOf(key);
    const words = tidy(text, MAX_SLIP);
    if (side === null || !words || this.people[side].draft?.id !== draftId) return null;
    this.people[side].draft = null;
    this.slips.push({ id: newId(), from: side, text: words, at: Date.now() });
    return words;
  }

  /** Stop receiving for now. The other person is not told; slips wait. */
  pause(key: string, on: boolean): void {
    const side = this.sideOf(key);
    if (side !== null) this.people[side].paused = on;
  }
}
