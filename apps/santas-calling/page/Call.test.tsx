// @vitest-environment jsdom
// The call, with the kit's call replaced by a recorder: what Santa's tools put
// on screen, his goodbye, and the wait for a busy Santa.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { AvatarHandlers } from '../../../src/kit/index.ts';
import { FAREWELL_AT, QUIET_MS } from '../engine/director.ts';
import type { OpenedCall } from './api.ts';

const fake = vi.hoisted(() => ({ handlers: {} as AvatarHandlers, phase: 'idle', errorCode: undefined as string | undefined, speaking: false, secondsLeft: 180, lines: [] as { id: number; who: string; text: string }[], states: [] as string[], events: [] as string[], starts: 0, ends: 0 }));
vi.mock('../../../src/kit/index.ts', async (original) => ({
  ...(await original<typeof import('../../../src/kit/index.ts')>()),
  useAvatar: (_app: string, handlers: AvatarHandlers) => {
    fake.handlers = handlers;
    return {
      phase: fake.phase, errorCode: fake.errorCode, speaking: fake.speaking, secondsLeft: fake.secondsLeft, heard: '', lines: fake.lines, micOn: true, audioBlocked: false,
      state: (t: string) => fake.states.push(t), event: (t: string) => fake.events.push(t),
      start: async () => { fake.starts++; }, end: async () => { fake.ends++; }, say: () => {}, setMic: () => {},
    };
  },
  HostVideo: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
const { Call } = await import('./Call.tsx');

const opened: OpenedCall = { callId: 'c', callsLeft: 3, lineOpen: true, invite: { id: 'i', name: 'Emma', age: null, proudOf: 'Looked after her grandmother', wish: '', avoid: '', from: 'Tom', language: 'en', calls: 3, minutes: 3, hours: 'afternoon', zone: 'UTC', expiresAt: 9e15 } };
const page = (extra = {}) => <Call opened={{ ...opened, ...extra }} />;
const tool = (name: string, args = {}) => act(async () => { await fake.handlers.onToolCall!({ id: '1', name, arguments: args }); });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  Object.assign(fake, { phase: 'idle', errorCode: undefined, speaking: false, secondsLeft: 180, lines: [], states: [], events: [], starts: 0, ends: 0 });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

test('nothing is placed until the child rings', () => {
  render(page());
  expect(fake.starts).toBe(0);
  fireEvent.click(screen.getByRole('button', { name: 'Call Santa' }));
  expect(fake.starts).toBe(1);
});

test('out of calls or out of hours, a child sees why Santa is away, and no button and nothing to buy', () => {
  const p = render(page({ callsLeft: 0 }));
  expect(screen.getByText('Santa is feeding the reindeer')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
  p.unmount();
  render(page({ lineOpen: false }));
  expect(screen.getByText('He is back at his phone at 3 in the afternoon.')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
});

test('his tools change the screen, and wishes reach what he knows', async () => {
  fake.phase = 'live';
  render(page());
  expect(screen.queryByText('The Nice List')).toBeNull();
  await tool('check_nice_list');
  expect(screen.getByText('Looked after her grandmother')).toBeTruthy();
  await act(async () => { await Promise.all([fake.handlers.onToolCall!({ id: 'a', name: 'write_wish', arguments: { wish: 'a telescope' } }), fake.handlers.onToolCall!({ id: 'b', name: 'write_wish', arguments: { wish: 'warm socks' } })]); });
  expect(screen.getByText('a telescope')).toBeTruthy();
  expect(screen.getByText('warm socks')).toBeTruthy();
  expect(fake.states.at(-1)).toContain('"a telescope", "warm socks"');
});

test('he is told once to say goodbye, and the call ends soon after he has', () => {
  fake.phase = 'live';
  const p = render(page());
  for (fake.secondsLeft = FAREWELL_AT; fake.secondsLeft > 40; fake.secondsLeft--) p.rerender(page());
  expect(fake.events.filter((e) => e.includes('time to go'))).toHaveLength(1);
  // A pause before he has said it is him thinking, not the end.
  fake.lines = [{ id: 1, who: 'avatar', text: 'Rudolph is very well!' }]; p.rerender(page());
  act(() => { vi.advanceTimersByTime(QUIET_MS * 2); });
  expect(fake.ends).toBe(0);
  fake.lines = [...fake.lines, { id: 2, who: 'avatar', text: 'Merry Christmas, Emma, and goodbye!' }]; fake.speaking = true; p.rerender(page());
  act(() => { vi.advanceTimersByTime(QUIET_MS * 2); });
  expect(fake.ends).toBe(0);
  fake.secondsLeft = 16; fake.speaking = false; p.rerender(page());
  // The clock going on ticking does not put the hang-up off.
  act(() => { vi.advanceTimersByTime(QUIET_MS / 2); });
  fake.secondsLeft = 14; p.rerender(page());
  act(() => { vi.advanceTimersByTime(QUIET_MS / 2); });
  expect(fake.ends).toBe(1);
});

test('a busy Santa is rung again by itself; a link with no calls left is not', () => {
  fake.phase = 'failed'; fake.errorCode = 'concurrent_session_limit';
  const p = render(page());
  expect(screen.getByText('Santa is on another call')).toBeTruthy();
  act(() => { vi.advanceTimersByTime(20_000); });
  expect(fake.starts).toBe(1);
  p.unmount();
  fake.errorCode = 'calls_used';
  render(page());
  act(() => { vi.advanceTimersByTime(60_000); });
  expect(fake.starts).toBe(1);
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});
