export const LANGUAGES = { en: 'English', 'zh-TW': '繁體中文', ja: '日本語' } as const;
export type Language = keyof typeof LANGUAGES;

/** What a grown-up tells Santa about the person he is calling. It travels inside the link, sealed. */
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
  /** Who the call is from, as the recipient knows them ("Mum and Dad"). */
  from: string;
  language: Language;
  /** When the link stops working (ms). */
  expiresAt: number;
}

export type Order = Omit<Invite, 'id' | 'expiresAt'>;
