// What limits the spending: calls per link and calls per day. In memory, so a
// restart forgets it; the API key's spend cap is the limit that always holds.
export const CALLS_PER_LINK = 3;

export class Ledger {
  private perLink = new Map<string, { used: number; expiresAt: number }>();
  private day = '';
  private today = 0;
  constructor(private readonly dailyCalls: number, private readonly now: () => number = Date.now) {}

  left(id: string) { return Math.max(0, CALLS_PER_LINK - (this.perLink.get(id)?.used ?? 0)); }

  /** Whether the link has had a call (its video is for after one). */
  used(id: string) { return this.left(id) < CALLS_PER_LINK; }

  /** Takes a call off the link and the day, or says which ran out. Taken before the call is placed, so two at once cannot share the last one. */
  take(id: string, expiresAt: number): 'ok' | 'calls_used' | 'line_closed' {
    this.roll();
    if (!this.left(id)) return 'calls_used';
    if (this.today >= this.dailyCalls) return 'line_closed';
    this.today++;
    this.perLink.set(id, { used: CALLS_PER_LINK - this.left(id) + 1, expiresAt });
    return 'ok';
  }

  /** The call could not be placed: it does not count. */
  giveBack(id: string) {
    const link = this.perLink.get(id);
    if (!link?.used) return;
    link.used--;
    this.today = Math.max(0, this.today - 1);
  }

  private roll() {
    const day = new Date(this.now()).toISOString().slice(0, 10);
    if (day === this.day) return;
    this.day = day;
    this.today = 0;
    for (const [id, link] of this.perLink) if (link.expiresAt < this.now()) this.perLink.delete(id);
  }
}
