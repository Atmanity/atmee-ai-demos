// The circle: who is in it, what was said where, and who can know it.
//
// One rule decides all memory: an avatar knows what was said where it was. That
// is the group, since it joined, and its own private chats, with every person.
// `recall` is the only way an avatar is given anything, so what one was told
// cannot reach another except by being said. A person's side (`viewFor`) is the
// group and their own private chats.
import { randomBytes, randomUUID } from 'node:crypto';
import { CAST, character, faceOf } from './cast.ts';
import { inDanger } from './safety.ts';
import { GROUP, type Message, type Person, type RoomId, type View } from './types.ts';

export const MAX_PEOPLE = 8;
export const MAX_TEXT = 600;
const MAX_PHOTO = 120_000;
const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const MAX_MESSAGES = 1000;
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim().slice(0, max);

/** What an avatar remembers of one message, and where it heard it. */
export interface Memory { id: number; room: RoomId; from: string; text: string; private: boolean }

export class Circle {
  readonly code = randomBytes(5).toString('hex');
  readonly people: Person[] = [];
  /** avatar id -> the last message said before it came: it was not there for those. */
  readonly avatars = new Map<string, number>();
  readonly messages: Message[] = [];
  readonly typing = new Map<string, RoomId>();
  call: View['call'] = 'off';
  at = Date.now();
  private next = 1;

  private constructor(readonly name: string) {}

  static create(name: unknown, me: unknown, photo?: unknown): { circle: Circle; me: Person } | null {
    const circle = new Circle(clean(name, 40) || 'The Circle');
    const person = circle.join(me, photo);
    return person && { circle, me: person };
  }

  join(name: unknown, photo?: unknown): Person | null {
    const n = clean(name, 24);
    if (!n || this.people.length >= MAX_PEOPLE || this.named(n)) return null;
    const person: Person = { id: `p-${randomUUID().slice(0, 8)}`, name: n, key: randomBytes(18).toString('base64url') };
    if (typeof photo === 'string' && photo.length <= MAX_PHOTO && PHOTO.test(photo)) person.photo = photo;
    this.people.push(person);
    return person;
  }

  /** A name is one member's, so "Dex" always means the same one. */
  private named(name: string) {
    const n = name.toLowerCase();
    return this.people.some((p) => p.name.toLowerCase() === n) || CAST.some((c) => c.name.toLowerCase() === n);
  }

  invite(avatar: string): boolean {
    if (!character(avatar) || this.avatars.has(avatar)) return false;
    this.avatars.set(avatar, this.next - 1);
    return true;
  }

  /** A member's id by the name they go by in a call. */
  byName(name: string) { return this.people.find((p) => p.name === name)?.id ?? [...this.avatars.keys()].find((a) => character(a)?.name === name); }
  person(key: string) { return this.people.find((p) => p.key === key); }
  nameOf(id: string) { return this.people.find((p) => p.id === id)?.name ?? character(id)?.name ?? 'someone'; }

  /** The rooms a member is in. */
  private isIn(member: string, room: RoomId): boolean {
    return room === GROUP || room.split(':').includes(member);
  }

  say(from: string, room: RoomId, text: unknown, spilled: number[] = [], call = false): Message | null {
    const words = clean(text, MAX_TEXT);
    const person = this.people.some((p) => p.id === from);
    if (!words || (!person && !this.avatars.has(from)) || !this.isIn(from, room)) return null;
    if (room !== GROUP) {
      const [p, a] = room.split(':');
      if (!this.people.some((x) => x.id === p) || !this.avatars.has(a)) return null;
    }
    const message: Message = { id: this.next++, room, from, text: words, at: Date.now() };
    if (call) message.call = true;
    if (person && inDanger(words)) message.guarded = true;
    const owners = new Set(spilled.map((id) => this.messages.find((m) => m.id === id))
      .filter((m): m is Message => Boolean(m && m.room !== GROUP && m.room !== room && this.isIn(from, m.room)))
      .map((m) => m.room.split(':')[0]));
    if (owners.size) message.spilled = [...owners];
    this.messages.push(message);
    if (this.messages.length > MAX_MESSAGES) this.messages.shift();
    this.at = Date.now();
    return message;
  }

  /**
   * Everything an avatar knows when it is about to speak in `room`. What was said
   * in danger stays in the room it was said in, and so does that whole chat from
   * then on: what follows is about it, in words no pattern would catch.
   */
  recall(avatar: string, room: RoomId): Memory[] {
    const since = this.avatars.get(avatar);
    if (since === undefined) return [];
    const guardedFrom = new Map<RoomId, number>();
    for (const m of this.messages) if (m.guarded && !guardedFrom.has(m.room)) guardedFrom.set(m.room, m.id);
    return this.messages
      .filter((m) => m.id > since && this.isIn(avatar, m.room))
      .filter((m) => m.room === room || m.room === GROUP || m.id < (guardedFrom.get(m.room) ?? Infinity))
      .map((m) => ({ id: m.id, room: m.room, from: m.from, text: m.text, private: m.room !== GROUP }));
  }

  viewFor(key: string): View | null {
    const me = this.person(key);
    if (!me) return null;
    return {
      code: this.code, name: this.name, me: { id: me.id, name: me.name },
      people: this.people.map(({ key: _, ...p }) => p),
      avatars: CAST.filter((c) => this.avatars.has(c.id)).map(faceOf),
      bench: CAST.filter((c) => !this.avatars.has(c.id)).map(faceOf),
      call: this.call,
      typing: [...this.typing].filter(([, room]) => this.isIn(me.id, room)).map(([who, room]) => ({ who, room })),
      // Only the one whose words got out is told that they did.
      messages: this.messages.filter((m) => this.isIn(me.id, m.room)).map(({ spilled, guarded, ...m }) => ({
        ...m, ...(spilled?.includes(me.id) && { yours: true }), ...(guarded && m.from === me.id && { help: true }),
      })),
    };
  }
}
