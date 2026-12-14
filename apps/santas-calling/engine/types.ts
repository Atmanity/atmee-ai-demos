import type { Hours } from './limits.ts';

export const LANGUAGES = { en: 'English', 'zh-TW': '繁體中文', ja: '日本語' } as const;
export type Language = keyof typeof LANGUAGES;

/** What a grown-up tells Santa about the person who will ring him. It travels inside the link, sealed. */
export interface Invite {
  /** The link's own id: what its calls and its one video are counted under. */
  id: string;
  name: string;
  age: number | null;
  /** Something they did well this year. */
  proudOf: string;
  /** What their letter asked for. */
  wish: string;
  /** What Santa should steer clear of ("don't promise the puppy"). */
  avoid: string;
  /** Who gave them his number, as the recipient knows them ("Mum and Dad"). */
  from: string;
  language: Language;
  /** What the grown-up allows (limits.ts). */
  calls: number;
  minutes: number;
  hours: Hours;
  zone: string;
  /** When the link stops working (ms). */
  expiresAt: number;
}

export type Order = Omit<Invite, 'id' | 'expiresAt'>;
