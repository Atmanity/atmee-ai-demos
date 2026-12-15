import { expect, test } from 'vitest';
import { awake, FUN, refill, REST_MS } from './fun.ts';

test('a button rests after a tap and wakes once the rest is over', () => {
  const rests = { bells: 1000 };
  expect(awake(rests, 'bells', 1000 + REST_MS - 1)).toBe(false);
  expect(awake(rests, 'bells', 1000 + REST_MS)).toBe(true);
  expect(awake(rests, 'cookie', 1000)).toBe(true);
});

test('a resting button shows how far it has refilled', () => {
  expect(refill({}, 'snow', 5)).toBe(1);
  expect(refill({ snow: 0 }, 'snow', REST_MS / 4)).toBe(0.25);
  expect(refill({ snow: 0 }, 'snow', REST_MS * 2)).toBe(1);
});

test('every button tells Santa what happened and asks for a short reaction', () => {
  expect(FUN.map((f) => f.id)).toEqual(['bells', 'reindeer', 'snow', 'cookie']);
  for (const f of FUN) expect(f.event).toMatch(/^The child just .*React in a few words/);
});
