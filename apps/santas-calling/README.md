# Call Santa

A child rings Santa on a video call, and he picks up already knowing who they are. Their grown-up
sets it up once, decides how often, how long and when, and afterwards reads what the child wished
for and talked about on a page of their own.

Open it at `/apps/santas-calling/`.

## How it works

```
grown-up's form ─POST /orders─▶ two sealed links:  #call=…   the child's button (QR card, link, or this screen)
                                                   #parent=… the grown-up's page
child: Call Santa ─POST /calls/<id>/session ─▶ POST /v1/session (production) ─▶ LiveKit room
   during the call ─POST /calls/<id>/note ───▶ wishes and words, kept for the grown-up
   afterwards ──────POST /calls/<id>/clip ───▶ POST /v1/generation/clips (avatarId + transcript)
grown-up's page ────POST /parent ────────────▶ wishes, conversations, calls left; delete
```

| Part | Where |
|---|---|
| The links | `engine/seal.ts`: AES-256-GCM under `SANTA_LINK_SECRET`, good for 30 days, with a different key for each kind, so a child's link never opens the grown-up's page. The token sits after the `#`, which browsers never send, so it reaches no access log. |
| The grown-up's limits | `engine/limits.ts`: 1, 3 or 5 calls, 2 or 3 minutes, and the hours Santa answers, on their clock. The server enforces all three. |
| When a limit is reached | The child reads that Santa is asleep or feeding the reindeer. They never see a price, a purchase or a request to ask for more. |
| What Santa knows | `engine/director.ts` `callState`, sent as `state`: the child, what they did well, the letter, what to avoid, the wish list, the days to Christmas. The grown-up's words are quoted and marked as facts, not instructions. |
| His hello | The session starts with `welcome: false` and an opening `event`, so he answers the phone to this child by name. |
| The call room | Mobile first: Santa fills the screen, with four fun buttons (bells, a reindeer, snow, a cookie), a 💬 toggle for the words (off by default) and hang up. Nothing to type; if the microphone is off or the sound is blocked, the child is told so. On a computer Santa sits in a gold frame with the buttons in a rail beside him and the words in a side panel. Motion and sound follow the design's board K and stop under reduced motion. |
| Fun buttons | `engine/fun.ts`: a tap plays the effect and its sound on the child's screen at once (`page/Fun.tsx`, `page/sounds.ts`, made in the browser, no files), and sends Santa an `event` saying what happened; he reacts in a few words once he has the floor. Each button then rests 10 s. They go while Santa says goodbye, and a gold ring round hang up runs down instead. |
| Santa on the TV | `page/Tv.tsx`, `page/tv.ts`: 📺 opens a sheet for the grown-up with the steps to mirror this device to the TV (AirPlay on an iPhone, iPad or Mac, Cast in Chrome or on Android), picked from the device. In TV mode Santa's voice comes out of the TV, where the microphone would hear it, so by default the microphone pauses while he talks and opens 0.7 s after he stops; a chip shows whose turn it is. A web page cannot send the call to a TV itself, and the Avatar API has no viewer token for a second screen. |
| His one tool | `write_wish` (`notify`): notes a wish silently, for the grown-up's page and the list after the call. |
| The goodbye | At 60 s left the goodbye goes into his `state`, so his next reply is the goodbye even when the child never stops talking. An `event` alone was lost twice in live calls: it waits for a free floor and then expires. The call ends a few quiet seconds after he has said it. If time runs out mid-sentence he has up to 20 s more to finish. |
| The grown-up's page | `engine/notes.ts`: the child's page sends the wishes and the transcript as the call goes on, since the room has no feed to the server. The child's screen says a grown-up can read it. |
| Languages | English, Traditional Chinese and Japanese for the child's screens and the call. The grown-up's pages are in English. |
| Safety | The guardrails in `avatar.json`: no promised presents, no personal questions, no secrets, no threats, a trusted grown-up when a child is in trouble, and no claim to be human when sincerely asked. |

`avatar.json` is the record of his persona; the avatar itself was set from it with `atmee avatars update`.

## Settings

Santa lives on the **production** Avatar API, whatever the rest of the site uses, so the app starts
its own sessions (`ownSessions`) with its own key.

| Variable | |
|---|---|
| `SANTA_ATMEE_API_KEY` | Production key bound to the Santa avatar, scopes `sessions`, `avatars:read`, `generation:write`. Give it a spend cap (it is the limit that always holds) and a longest session of at least 200 s. |
| `SANTA_LINK_SECRET` | Seals the links. Unset, links die with the process. Changing it breaks every link already made. |
| `SANTA_DAILY_CALLS` | Calls a day over all links (100). |
| `SANTA_ATMEE_BASE_URL` | Default `https://api.atmanity.us`. |
| `AVATAR_SANTAS_CALLING` | Another avatar in place of the one in `avatar.json`. |

A call costs up to about 6.7 credits (3 minutes at 2 a minute, plus at most 20 s to finish) and the video 0.3 to 0.5.

## Live run

14 December 2026, production, phone size, a synthetic child's voice answering on its own: Santa greeted
Emma by name, raised her brother's bike in his second reply, noted the telescope without promising it,
said goodbye, answered hers, and the call ended 5 s later, after 172 s. Her wish and the whole
conversation were on the parent's page. About 6.3 credits with the video.

## Limits

- **Not ready to sell.** There is no payment, sign-in or verified parental consent, and the app
  handles children's words: it needs legal review (COPPA and the like) before it is public.
- **One call at a time,** for the avatar and, on the account's current plan, for the whole account.
  A public launch needs more concurrent sessions and several copies of Santa.
- **Memory only.** Call counts, wishes and conversations are lost when the server restarts. A real
  launch needs a database.
- **Santa does not remember the last call.** Each one starts from the form.
- **Nobody is alerted.** If a child says something worrying, Santa points them to a trusted
  grown-up and it is in the transcript, but the grown-up has to read it.
- **He can still open with a filler.** Asked to promise a present he declines, but in two live
  calls on 14 December he put a "yes" in front of it ("Ho ho ho, yes, yes, Oh, I never promise presents").
