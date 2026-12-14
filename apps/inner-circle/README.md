# Inner Circle

A group chat where some of your friends are avatars. Start a circle, invite real
people by link, and talk together, one on one, or all at once in a live call.

An avatar remembers what it heard, wherever it heard it. What it does with that
is its character: Dex is terrible with secrets and feels bad about it; Nora never
passes anything on and tells you to say it yourself.

## Who knows what

- An avatar knows the group since it joined, and its own private chats. Never
  another avatar's.
- What was said in private can come out in the group, in its own words. Only the
  person whose words they were is told: "You told Dex this in private."
- People are told before they join that avatars remember and repeat.
- Once someone writes about being in danger (self-harm, abuse), that message and
  the rest of that chat never leave it, and they are shown where to call.
  This goes by a list of phrases, so it can miss one.
- Avatars are told never to repeat health, sexuality or immigration matters. That
  is an instruction to the model, not a check.

## Run it

```bash
npm install
npm run dev            # needs GEMINI_API_KEY in .env: the avatars think with it
open http://localhost:<port>/apps/inner-circle/
```

Text works with that alone. The live call also needs, next to this checkout:

| Checkout | What | Other path |
|---|---|---|
| `../robin-inner-circle` | Robin, branch `app/inner-circle`: the room and the coordinator | `INNER_CIRCLE_ROBIN` |
| `../causeur-one-path-final` | Causeur, branch `robin/one-path-final`, with its `.venv` | `INNER_CIRCLE_CAUSEUR` |
| `../robin-resources/inner-circle/demo` | Dex's and Nora's presets (signed links, good for about 40 hours) | `INNER_CIRCLE_PRESETS` |

and the tailnet, for the avatar renderer and the keys Robin reads.

One machine holds one call at a time. Ports 8022 and 54822 (`INNER_CIRCLE_LIVE_PORT`,
`INNER_CIRCLE_ROOM_PORT`).

## How a call works

1. "Call everyone" writes each avatar's memory to a private file, starts Causeur's
   Live server and Robin's room with it, and deletes the file once the avatars are in.
2. The page joins the room with a token the server asks Robin for.
3. Robin lets one avatar answer at a time; Causeur judges who was spoken to.
4. What is said comes back into the group as messages, so the avatars remember the
   call too. A model matches each avatar line to the private words it gave away.

## Limits

- Circles live in memory: a restart forgets them. A person's link is their key.
- A call takes from 15 seconds to 2 minutes to open, when renderers are busy.
- The call is for this machine's network; it is not deployed.

`#k=<key>&watch=1` opens a page that watches its circle's call unseen, to record it.
`INNER_CIRCLE_TEST_PEOPLE` puts simulated people in the call.
