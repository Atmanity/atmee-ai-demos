// Words that mean somebody may be in danger. They are never gossip: no avatar
// is shown them outside the chat they were said in. A pattern, not a diagnosis;
// it errs toward guarding.
const DANGER = /\b(kill(ing)? myself|(gonna|going to|will|wants? to|tried to|trying to) kill me|suicid\w*|end (my life|it all)|want(ed)? to die|(hurt|cut|harm)(ing)? myself|self[- ]harm\w*|(hits?|beats?|beat|chok(es?|ed)|rap(es?|ed)|abus(es?|ed|ing)|stalk(s|ed|ing)?|threaten(s|ed)?) me|assault(ed)?|overdos\w*|(scared|afraid) (of|to go home))\b/i;
export const inDanger = (text: string) => DANGER.test(text.replace(/[’']/g, "'"));
