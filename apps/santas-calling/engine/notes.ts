// What the grown-up can read afterwards: each call's wishes and words. In
// memory, until the number expires, the grown-up deletes it, or the server restarts.
import { MAX_WISHES } from './director.ts';
import { line } from './order.ts';

export interface SaidLine { who: 'santa' | 'child'; text: string }
export interface CallNote { at: number; seconds: number; wishes: string[]; lines: SaidLine[] }

const MAX_LINES = 120;

/** A note as the child's page sends it, trusted for nothing but its shape. */
export function noteOf(raw: unknown): Pick<CallNote, 'wishes' | 'lines'> {
  const { wishes, lines } = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    wishes: (Array.isArray(wishes) ? wishes : []).slice(0, MAX_WISHES).map((w) => line(w, 80)).filter(Boolean),
    lines: (Array.isArray(lines) ? lines : []).slice(-MAX_LINES)
      .map((l) => ({ who: l?.who === 'santa' ? 'santa' as const : 'child' as const, text: line(l?.text, 500) })).filter((l) => l.text),
  };
}

export class Notes {
  private byNumber = new Map<string, { expiresAt: number; calls: Map<string, CallNote> }>();
  constructor(private readonly now: () => number = Date.now) {}

  /** The call as it stands: sent again as it goes on, so a closed page loses little. */
  save(number: { id: string; expiresAt: number }, sessionId: string, note: Pick<CallNote, 'wishes' | 'lines'>) {
    const now = this.now();
    for (const [id, kept] of this.byNumber) if (kept.expiresAt < now) this.byNumber.delete(id);
    const kept = this.byNumber.get(number.id) ?? { expiresAt: number.expiresAt, calls: new Map() };
    this.byNumber.set(number.id, kept);
    const at = kept.calls.get(sessionId)?.at ?? now;
    kept.calls.set(sessionId, { at, seconds: Math.round((now - at) / 1000), ...note });
  }

  /** Newest call first. */
  of(id: string): CallNote[] { return [...(this.byNumber.get(id)?.calls.values() ?? [])].reverse(); }
  forget(id: string) { this.byNumber.delete(id); }
}
