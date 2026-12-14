/** A room is the whole circle ('group') or one person's private chat with one avatar ('<person>:<avatar>'). */
export type RoomId = string;
export const GROUP: RoomId = 'group';
export const privately = (person: string, avatar: string): RoomId => `${person}:${avatar}`;

export interface Person { id: string; name: string; key: string; photo?: string }

export interface Message {
  id: number;
  room: RoomId;
  from: string;          // a person's or an avatar's id
  text: string;
  at: number;
  /** Said by someone who may be in danger: no avatar may carry it anywhere else. */
  guarded?: boolean;
  /** Said out loud in a call. */
  call?: boolean;
  /** Whose private words this message repeats (an avatar let them out). */
  spilled?: string[];
}

export interface Face { id: string; name: string; tagline: string; secrecy: string }

/** One person's side of the circle: the group, and their own private chats. Nothing else. */
export interface View {
  code: string;
  name: string;
  me: { id: string; name: string };
  people: { id: string; name: string; photo?: string }[];
  avatars: Face[];
  bench: Face[];         // avatars not invited yet
  /** The live call: none, getting ready, or on. */
  call: 'off' | 'starting' | 'live' | 'failed';
  typing: { room: RoomId; who: string }[];
  messages: (Omit<Message, 'spilled' | 'guarded'> & { yours?: boolean; help?: boolean })[];
}
