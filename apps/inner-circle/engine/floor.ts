// Who speaks next in the group. Avatars answer people, and a little each
// other; they never keep a conversation going among themselves.
import { character } from './cast.ts';
import type { Circle } from './circle.ts';
import { addressed, ask, type Think } from './mind.ts';
import { GROUP, type RoomId } from './types.ts';

export const MAX_IN_A_ROW = 2;
const ENOUGH = 5;   // the urge it takes to speak unasked

/** Everything the avatars say in answer to the latest message in `room`. Stops when someone new speaks. */
export async function answer(circle: Circle, room: RoomId, think: Think): Promise<void> {
  const avatars = room === GROUP ? [...circle.avatars.keys()] : [room.split(':')[1]];
  const turns = room === GROUP ? MAX_IN_A_ROW : 1;
  const spoke = new Set<string>();
  for (let i = 0; i < turns; i++) {
    const last = circle.messages.filter((m) => m.room === room).at(-1);
    if (!last) return;
    const free = avatars.filter((a) => a !== last.from && !spoke.has(a)).map((a) => character(a)!);
    if (!free.length) return;
    for (const c of free) circle.typing.set(c.id, room);
    try {
      const replies = await Promise.all(free.map(async (c) => ({ c, r: await ask(c, circle, room, think).catch((err) => { console.warn('[inner-circle] %s could not think: %s', c.name, (err as Error).message); return null; }) })));
      const now = circle.messages.filter((m) => m.room === room).at(-1);
      if (now?.id !== last.id) return;   // someone spoke meanwhile: that is answered on its own
      const want = replies
        .filter((x): x is { c: typeof x.c; r: NonNullable<typeof x.r> } => Boolean(x.r?.text))
        .map((x) => ({ ...x, called: room !== GROUP || addressed(x.c, last.text) }))
        .filter((x) => x.called || (x.r.speak && x.r.urge >= ENOUGH))
        .sort((a, b) => Number(b.called) - Number(a.called) || b.r.urge - a.r.urge);
      if (!want.length) return;
      circle.say(want[0].c.id, room, want[0].r.text, want[0].r.used);
      spoke.add(want[0].c.id);
    } finally {
      for (const c of free) circle.typing.delete(c.id);
    }
  }
}
