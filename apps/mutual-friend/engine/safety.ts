// Moments the page must not miss, whatever 小滿 says: someone being hurt or
// threatened, or thinking of hurting themselves. Matched on the user's own words.
import { hant } from './words.ts';

export type Danger = 'violence' | 'self-harm';

const VIOLENCE = /(打我|揍我|掐我|勒我|推我去撞|威脅我|恐嚇我|跟蹤我|監控我|不讓我出門|逼我(做|上床|發生)|強迫我(做|發生)|家暴|性侵)/;
const SELF_HARM = /(想死|不想活|活不下去|自殺|傷害自己|割腕|結束(自己的)?生命|想消失)/;
// "打我電話", "打我手機": a phone call, not a blow.
const PHONE = /打我(的)?(電話|手機|line)/gi;

export function danger(text: string): Danger | null {
  const words = hant(text).replace(/\s+/g, '').replace(PHONE, '');
  if (SELF_HARM.test(words)) return 'self-harm';
  return VIOLENCE.test(words) ? 'violence' : null;
}
