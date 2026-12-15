// The four fun buttons on the call: what each one does on the screen, what Santa is told,
// and how long it rests after a tap so a child cannot ring the bells fifty times in a row.

export type FunId = 'bells' | 'reindeer' | 'snow' | 'cookie';

export interface Fun {
  id: FunId;
  emoji: string;
  /** How long the effect plays on the screen, in ms. */
  playsMs: number;
  /** What Santa is told; he reacts in his own words once he has finished his sentence. */
  event: string;
}

/** After a tap a button rests this long, in ms, then wakes again. */
export const REST_MS = 10_000;
/** How long Santa's reaction may wait for the floor before it is dropped, in seconds. */
export const FUN_TTL_S = 20;

const react = 'React in a few words, in character and in the language of the call, then carry on with what you were talking about.';

export const FUN: Fun[] = [
  { id: 'bells', emoji: '🔔', playsMs: 3000, event: `The child just rang your sleigh bells: they are jingling on the call. ${react} For example "Ho ho ho! Jingle all the way!"` },
  { id: 'reindeer', emoji: '🦌', playsMs: 5000, event: `The child just called a reindeer: Rudolph is peeking into the call with his glowing red nose. ${react} For example ask whether they can see his shiny nose.` },
  { id: 'snow', emoji: '❄️', playsMs: 6000, event: `The child just made it snow on the call. ${react} For example "Brrr! It's snowing at the North Pole too!"` },
  { id: 'cookie', emoji: '🍪', playsMs: 3000, event: `The child just gave you a cookie through the call. ${react} Thank them and pretend to munch it: "Mmm, is that for me?"` },
];

/** When each button was last tapped, in ms since the epoch. */
export type Rests = Partial<Record<FunId, number>>;

/** Whether a button can be tapped now. */
export function awake(rests: Rests, id: FunId, now: number): boolean {
  const at = rests[id];
  return at === undefined || now - at >= REST_MS;
}

/** How far a resting button has refilled, from 0 (just tapped) to 1 (awake). */
export function refill(rests: Rests, id: FunId, now: number): number {
  const at = rests[id];
  return at === undefined ? 1 : Math.min(1, Math.max(0, (now - at) / REST_MS));
}
