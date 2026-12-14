// The order form, checked the same way in the page (to show what is missing)
// and on the server (which trusts nothing the page sends).
import { CALLS, HOURS, MINUTES, zoneOf, type Hours } from './limits.ts';
import { LANGUAGES, type Language, type Order } from './types.ts';

export const LIMITS = { name: 30, proudOf: 220, wish: 160, avoid: 200, from: 40 } as const;

// Control, zero-width and direction characters.
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]+/g;
/** One line of plain text, at most `max` characters. */
export const line = (value: unknown, max: number) =>
  [...String(value ?? '').replace(CONTROL, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();
/** A name: letters, marks, digits, spaces and the punctuation names use. Santa says it out loud, in the call and in his video. */
export const nameOf = (value: unknown, max: number) => line(String(value ?? '').replace(/[^\p{L}\p{M}\p{N} '’.\-&,]/gu, ' '), max);

export type OrderField = 'name' | 'proudOf' | 'age' | 'grownUp';
export type OrderResult = { ok: true; order: Order } | { ok: false; field: OrderField };

export function checkOrder(input: unknown): OrderResult {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const name = nameOf(raw.name, LIMITS.name);
  if (!/\p{L}/u.test(name)) return { ok: false, field: 'name' };
  let age: number | null = null;
  if (raw.age !== undefined && raw.age !== null && String(raw.age).trim() !== '') {
    age = Number(raw.age);
    if (!Number.isInteger(age) || age < 1 || age > 120) return { ok: false, field: 'age' };
  }
  const proudOf = line(raw.proudOf, LIMITS.proudOf);
  if (!proudOf) return { ok: false, field: 'proudOf' };
  if (raw.grownUp !== true) return { ok: false, field: 'grownUp' };
  const language = (Object.hasOwn(LANGUAGES, String(raw.language)) ? raw.language : 'en') as Language;
  const oneOf = (allowed: readonly number[], value: unknown) => (allowed.includes(Number(value)) ? Number(value) : 3);
  const hours = (Object.hasOwn(HOURS, String(raw.hours)) ? raw.hours : 'day') as Hours;
  return {
    ok: true,
    order: { name, age, proudOf, wish: line(raw.wish, LIMITS.wish), avoid: line(raw.avoid, LIMITS.avoid), from: nameOf(raw.from, LIMITS.from), language,
      calls: oneOf(CALLS, raw.calls), minutes: oneOf(MINUTES, raw.minutes), hours, zone: zoneOf(raw.zone) },
  };
}
