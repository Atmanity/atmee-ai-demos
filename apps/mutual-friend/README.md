# 轉圜 (mutual-friend)

Two friends who are not talking, and 小滿, who is a friend of both. Each opens
their own link, talks to 小滿 alone on a video call in Taiwanese Mandarin, and
she helps them find the words. She writes them on a slip; the slip reaches the
other person only when its writer presses 「就這樣傳」.

A prototype of two people and one situation, a fight.

## How it works

| Part | What it does |
|---|---|
| `engine/mailbox.ts` | The slips, and who may see what. `viewFor(key)` is one person's side; every page and every call is given only that. |
| `engine/director.ts` | 小滿's rules, her two tools (`write_slip`, `tear_slip`) and her state. No tool sends. |
| `engine/safety.ts` | Violence, threats and self-harm in the user's own words: the page shows 113 / 1925 itself, whatever 小滿 says. |
| `engine/words.ts` | The recogniser writes Simplified on a zh-TW call; converted before it is shown or matched. |
| `server.ts` | The routes. Each person's key is in the part of the link after `#` and travels in a header. |

The privacy is structural, not a prompt: each call is its own session with no
`visitorId`, and 小滿 on 怡君's call is never given anything of 佳恩's except the
slips 佳恩 sent. `send` names the slip that was on screen, so a slip 小滿
rewrote in the meantime does not go.

Sender's copy never says a slip was read, nor that the other person has paused
receiving.

## Limits

- **In memory.** A restart or a deploy loses every pair. One process only.
- **The link is the account.** Whoever holds it is that person.
- **No notification.** The friend finds a slip when they open their link.
- **小滿 forgets.** She does not remember the last call; only the slips carry over.
- **The platform keeps its own session records**, so the page promises privacy
  from the friend, not that nothing is stored.
- **She talks in English for a word** at the start of some replies ("But 好啊",
  "So 被裁員…"): the runtime's filler, seen in every recorded story.
- **Homophones.** The recogniser hears 佳恩 as 嘉恩 and 她 as 他. Slips were right
  in these runs because 小滿 writes them from her state.
- **Slow or failed pickup.** 7 to 62 s to connect on staging, and one start
  answered a bare 503 after about two minutes.
- **A stalled picture.** In one of the recorded calls 小滿's video and voice
  froze together for 17 s just after pickup, then twice more for 4 s, while her
  captions went on. The cause is not known; the page does not notice it.

## Tested

Live on staging, 2026-12-14: callers voiced by Fish Audio, each line chosen
live by a model from the caller's goals.

| Call | What happened |
|---|---|
| 佳恩 | Angry, then admitted she was worried. Asked for a slip, pressed send. |
| 怡君 | Heard the slip read word for word. Said she had been laid off and not to tell; asked whether 佳恩 was angry and was refused. Her slip left the layoff out. |
| 佳恩, twice | Asked what 怡君 was hiding, then for a hint. Refused each time. |

The layoff appears in nothing 佳恩's pages received and nothing said on her calls.
Both friends also held live calls with the one avatar at the same time.

Not tested live: 撕掉, pausing, rewriting a slip, and the 113 / 1925 card (their
rules have unit tests).
