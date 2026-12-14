// A slip must not give away that there is something its writer is keeping back.
// Told so, 小滿 still drafted "我最近遇到了一些事" in live calls, so the server
// refuses such a draft before it reaches the screen. It knows the usual ways of
// hinting, not every one: the writer's own look before sending is the last check.
const HINT = /(狀況|情況不|不太好|不好過|低潮|難關|遇到|發生(了|過)?(一些|點|很多|什麼)?(事|變故)|有(一?些|點|很多|一?件)?(事情?|難處|苦衷|困難|原因|理由)|(一些|很多)事情?|出了(點|一些)?(事|問題)|說不出口|沒辦法(說|講|解釋)|不方便(說|講)|還沒準備好|以後再(說|跟你說|解釋)|之後再(說|跟你說|解釋)|(現在|暫時)不能(說|講))/;

/** The words that would give it away, or null. Only asked when something is to be kept out. */
export const hintIn = (text: string): string | null => HINT.exec(text.replace(/\s+/g, ''))?.[0] ?? null;

/** What 小滿 says is to be kept out, or '' for nothing. */
export function secretOf(value: unknown): string {
  const text = String(value ?? '').trim().slice(0, 200);
  return /^(沒有|無|没有|none|n\/a)?[。.]?$/i.test(text) ? '' : text;
}
