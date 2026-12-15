// @vitest-environment jsdom
// The call, with the kit's call replaced by a recorder: what is on the
// screen, his goodbye, and the wait for a busy Santa.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { AvatarHandlers } from '../../../src/kit/index.ts';
import { FAREWELL_AT, QUIET_MS } from '../engine/director.ts';
import { GRACE_SECONDS } from '../engine/limits.ts';
import type { OpenedCall } from './api.ts';

const fake = vi.hoisted(() => ({ handlers: {} as AvatarHandlers, phase: 'idle', errorCode: undefined as string | undefined, speaking: false, micOn: true, heard: '', caption: '', secondsLeft: 180, lines: [] as { id: number; who: string; text: string }[], states: [] as string[], events: [] as string[], mics: [] as boolean[], starts: 0, ends: 0 }));
vi.mock('../../../src/kit/index.ts', async (original) => ({
  ...(await original<typeof import('../../../src/kit/index.ts')>()),
  useAvatar: (_app: string, handlers: AvatarHandlers) => {
    fake.handlers = handlers;
    return {
      phase: fake.phase, errorCode: fake.errorCode, speaking: fake.speaking, secondsLeft: fake.secondsLeft, heard: fake.heard, caption: fake.caption, lines: fake.lines, micOn: fake.micOn, audioBlocked: false,
      state: (t: string) => fake.states.push(t), event: (t: string) => fake.events.push(t),
      start: async () => { fake.starts++; }, end: async () => { fake.ends++; }, say: () => {}, setMic: (on: boolean) => fake.mics.push(on),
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
  Object.assign(fake, { phase: 'idle', errorCode: undefined, speaking: false, micOn: true, heard: '', caption: '', secondsLeft: 180, lines: [], states: [], events: [], mics: [], starts: 0, ends: 0 });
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

test('on the call: four fun buttons, the words when asked for, hang up, and nothing to type', async () => {
  fake.phase = 'live';
  fake.lines = [{ id: 1, who: 'avatar', text: 'Hello Emma!' }, { id: 2, who: 'user', text: 'Hi Santa!' }];
  fake.caption = 'How is'; fake.heard = 'I lost';
  const p = render(page());
  expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Bells', 'Reindeer', 'Snow', 'Cookie', 'Show words', 'Hang up', 'Grown-up: put Santa on the TV']);
  // The words are off until someone asks for them.
  expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Show words' }));
  const said = () => screen.getAllByRole('listitem').map((l) => l.textContent);
  expect(said()).toEqual(['Santa Claus: Hello Emma!', 'Emma: Hi Santa!', 'Emma: I lost', 'Santa Claus: How is']);
  expect(screen.getByRole('button', { name: 'Hide words' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.queryByRole('textbox')).toBeNull();
  // A wish is noted for the grown-up, and does not show.
  await tool('write_wish', { wish: 'a telescope' });
  expect(fake.states.at(-1)).toContain('"a telescope"');
  expect(p.container.textContent).not.toContain('telescope');
  // Finished, his line is not shown twice.
  fake.heard = ''; fake.lines = [...fake.lines, { id: 3, who: 'avatar', text: 'How is your tooth?' }]; fake.caption = 'How is your tooth?';
  p.rerender(page());
  expect(said()).toHaveLength(3);
});

test('a child Santa cannot hear is told so, with the way to fix it', () => {
  fake.phase = 'live'; fake.micOn = false;
  render(page());
  expect(screen.getByRole('button', { name: /can't hear you yet/ })).toBeTruthy();
});

test('time to go: his very next reply is the goodbye, and the call ends soon after he has said it', () => {
  fake.phase = 'live'; fake.secondsLeft = FAREWELL_AT + GRACE_SECONDS + 1;
  const p = render(page());
  expect(fake.states.at(-1)).not.toContain('ending NOW');
  for (; fake.secondsLeft > 55; fake.secondsLeft--) p.rerender(page());
  // In what he knows, not only in an event: a child who never stops talking would outlast an event.
  expect(fake.states.at(-1)).toContain('ending NOW');
  expect(fake.events.filter((e) => e.includes('time to go'))).toHaveLength(1);
  // A pause before he has said it is him thinking, not the end.
  fake.lines = [{ id: 1, who: 'avatar', text: 'Rudolph is very well!' }]; p.rerender(page());
  act(() => { vi.advanceTimersByTime(QUIET_MS * 2); });
  expect(fake.ends).toBe(0);
  fake.lines = [...fake.lines, { id: 2, who: 'avatar', text: 'Merry Christmas, Emma, and goodbye!' }]; p.rerender(page());
  act(() => { vi.advanceTimersByTime(QUIET_MS / 2); });
  fake.secondsLeft--; p.rerender(page());      // the clock ticking does not put it off
  act(() => { vi.advanceTimersByTime(QUIET_MS / 2); });
  expect(fake.ends).toBe(1);
});

test('when time is up he finishes his sentence first, but not for ever', () => {
  fake.phase = 'live'; fake.speaking = true; fake.secondsLeft = GRACE_SECONDS - 5;
  const p = render(page());
  expect(fake.ends).toBe(0);
  fake.speaking = false; p.rerender(page());
  expect(fake.ends).toBe(1);
  fake.speaking = true; fake.secondsLeft = 1; p.rerender(page());
  expect(fake.ends).toBe(2);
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

test('a fun button plays at once, tells Santa, and rests ten seconds before it can be pressed again', () => {
  fake.phase = 'live';
  render(page());
  const bells = () => screen.getByRole('button', { name: 'Bells' }) as HTMLButtonElement;
  fireEvent.click(bells());
  expect(fake.events.filter((e) => e.includes('sleigh bells'))).toHaveLength(1);
  expect(bells().disabled).toBe(true);
  fireEvent.click(bells());
  expect(fake.events.filter((e) => e.includes('sleigh bells'))).toHaveLength(1);
  // Another button is not held up by it.
  fireEvent.click(screen.getByRole('button', { name: 'Cookie' }));
  expect(fake.events.filter((e) => e.includes('cookie'))).toHaveLength(1);
  act(() => { vi.advanceTimersByTime(10_000); });
  expect(bells().disabled).toBe(false);
});

test('while Santa says goodbye the fun buttons go, and a ring round hang up runs down', () => {
  fake.phase = 'live'; fake.secondsLeft = FAREWELL_AT + GRACE_SECONDS - 10;
  const p = render(page());
  expect(screen.queryByRole('button', { name: 'Bells' })).toBeNull();
  expect(p.container.querySelector('.sc-hang-ring')?.getAttribute('data-on')).toBe('true');
});

test('on the TV the microphone waits while Santa talks, so he never hears himself, and opens again after him', () => {
  fake.phase = 'live';
  const p = render(page());
  fireEvent.click(screen.getByRole('button', { name: 'Grown-up: put Santa on the TV' }));
  expect(screen.getByRole('switch', { name: /Santa waits his turn/ })).toHaveProperty('checked', true);
  fireEvent.click(screen.getByRole('button', { name: 'It\'s on the TV' }));
  expect(screen.getByRole('button', { name: 'Grown-up: TV mode is on' }).getAttribute('aria-pressed')).toBe('true');
  fake.speaking = true; p.rerender(page());
  expect(fake.mics).toEqual([false]);
  // The microphone off is the wait, not a fault: no "Santa can't hear you".
  fake.micOn = false; p.rerender(page());
  expect(screen.queryByRole('button', { name: /can't hear you yet/ })).toBeNull();
  fake.speaking = false; p.rerender(page());
  act(() => { vi.advanceTimersByTime(600); });
  expect(fake.mics).toEqual([false]);
  act(() => { vi.advanceTimersByTime(200); });
  expect(fake.mics).toEqual([false, true]);
  // Off the TV, nothing waits.
  fake.micOn = true;
  fireEvent.click(screen.getByRole('button', { name: 'Grown-up: TV mode is on' }));
  fireEvent.click(screen.getByRole('button', { name: 'Back to this screen only' }));
  fake.speaking = true; p.rerender(page());
  expect(fake.mics).toEqual([false, true]);
});

test('with "Santa waits his turn" off, TV mode leaves the microphone alone', () => {
  fake.phase = 'live';
  const p = render(page());
  fireEvent.click(screen.getByRole('button', { name: 'Grown-up: put Santa on the TV' }));
  fireEvent.click(screen.getByRole('switch', { name: /Santa waits his turn/ }));
  fireEvent.click(screen.getByRole('button', { name: 'It\'s on the TV' }));
  fake.speaking = true; p.rerender(page());
  expect(fake.mics).toEqual([]);
});
