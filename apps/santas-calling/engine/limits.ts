// What the grown-up allows: how many calls, how long, and at what hours. The server holds to it; the page only shows it.
import type { Invite } from './types.ts';

export const CALLS = [1, 3, 5] as const;
export const MINUTES = [2, 3] as const;
/** On top of the minutes, only so Santa can finish a sentence he is in the middle of. */
export const GRACE_SECONDS = 20;
/** From this hour, until that one, on the clock where the form was filled in. */
export const HOURS = { day: [8, 20], afternoon: [15, 20], any: [0, 24] } as const;
export type Hours = keyof typeof HOURS;

export const zoneOf = (value: unknown): string => {
  try { return new Intl.DateTimeFormat('en', { timeZone: String(value) }).resolvedOptions().timeZone; } catch { return 'UTC'; }
};

/** Whether Santa picks up now. */
export function lineOpen(invite: Pick<Invite, 'hours' | 'zone'>, now = new Date()): boolean {
  const [from, until] = HOURS[invite.hours];
  const hour = Number(new Intl.DateTimeFormat('en', { timeZone: invite.zone, hour: 'numeric', hourCycle: 'h23' }).format(now));
  return hour >= from && hour < until;
}
