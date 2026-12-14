// The call: it rings, Santa answers, his tools put things on the screen, and
// it ends with something to keep.
import { useCallback, useEffect, useRef, useState } from 'react';
import { HangUpIcon, HostVideo, MicIcon, MicOffIcon, SendIcon, clock, useAvatar, useToolNet, type ToolCall } from '../../../src/kit/index.ts';
import { seasonOf } from '../engine/christmas.ts';
import { addWish, callState, FAREWELL_AT, farewell, mustDo, opening, said } from '../engine/director.ts';
import santa from '../host/portrait.jpg';
import type { OpenedCall } from './api.ts';
import { Keepsake } from './Keepsake.tsx';
import { Snow } from './Snow.tsx';
import { WORDS } from './words.ts';

const BUSY_RETRY_S = 20;
const SNOW_MS = 30_000;

export function Call({ opened, onAnother }: { opened: OpenedCall; onAnother: () => void }) {
  const { invite, callId } = opened;
  const w = WORDS[invite.language];
  const [season] = useState(() => seasonOf(new Date()));
  const [listOpen, setListOpen] = useState(false);
  const [sleighOpen, setSleighOpen] = useState(false);
  const [snowing, setSnowing] = useState(false);
  const [wishes, setWishes] = useState<string[]>([]);
  const wishesRef = useRef(wishes);
  const [talked, setTalked] = useState(false);
  const [declined, setDeclined] = useState(false);
  const [text, setText] = useState('');
  const withMic = useRef(true);
  const snowTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(snowTimer.current), []);
  useEffect(() => { document.documentElement.lang = invite.language; return () => { document.documentElement.lang = 'en'; }; }, [invite.language]);

  const onToolCall = useCallback(async ({ name, arguments: args }: ToolCall): Promise<string> => {
    switch (name) {
      case 'check_nice_list': setListOpen(true); return said.niceList(invite);
      case 'write_wish': {
        // From the ref, so two calls in a row both land.
        const next = addWish(wishesRef.current, args.wish);
        wishesRef.current = next.wishes;
        setWishes(next.wishes);
        return next.result;
      }
      case 'make_it_snow':
        setSnowing(true);
        clearTimeout(snowTimer.current);
        snowTimer.current = setTimeout(() => setSnowing(false), SNOW_MS);
        return said.snow();
      case 'check_sleigh': setSleighOpen(true); return said.sleigh(season);
    }
    throw new Error(`there is no tool called ${name}`);
  }, [invite, season]);

  const net = useToolNet({
    match: (heard) => { const name = mustDo(heard); return name ? { id: `net-${Date.now()}`, name, arguments: {} } : null; },
    run: onToolCall,
    avatar: () => avatarRef.current,
  });
  const avatar = useAvatar(`santas-calling/calls/${callId}`, {
    onToolCall: net.watch(onToolCall),
    onUserSaid: (heard) => net.heard(heard),
    onLive: () => setTalked(true),
  });
  const avatarRef = useRef(avatar);
  avatarRef.current = avatar;
  const { phase, errorCode, secondsLeft } = avatar;
  const live = phase === 'live';

  // Who he is talking to, and what is on their screen, as it changes.
  useEffect(() => { avatar.state(callState(invite, wishes, season)); }, [wishes]);

  const answer = useCallback((mic: boolean) => {
    withMic.current = mic;
    wishesRef.current = [];
    setWishes([]);
    setListOpen(false);
    setSleighOpen(false);
    setSnowing(false);
    void avatarRef.current.start({ mic });
  }, []);
  useEffect(() => { if (phase === 'starting') avatarRef.current.event(opening(invite), 60); }, [phase]);

  // Time to say goodbye, once a call; at nought the page hangs up itself, so it ends as a call that finished.
  const saidFarewell = useRef(false);
  useEffect(() => { if (phase === 'starting') saidFarewell.current = false; }, [phase]);
  useEffect(() => {
    if (!live || secondsLeft === null) return;
    if (secondsLeft <= FAREWELL_AT && !saidFarewell.current) {
      saidFarewell.current = true;
      avatarRef.current.event(farewell(invite), 25);
    }
    if (secondsLeft <= 1) void avatarRef.current.end();
  }, [live, secondsLeft]);

  // One Santa, one call at a time: whoever rings while he is talking waits here and is put through.
  const busy = phase === 'failed' && (errorCode === 'avatar_busy' || errorCode === 'concurrent_session_limit');
  const [retryIn, setRetryIn] = useState(BUSY_RETRY_S);
  useEffect(() => {
    if (!busy) return;
    let left = BUSY_RETRY_S;
    setRetryIn(left);
    const id = setInterval(() => {
      setRetryIn(--left);
      if (left > 0) return;
      clearInterval(id);
      answer(withMic.current);
    }, 1000);
    return () => clearInterval(id);
  }, [busy]);

  if (declined) return <main className="sc-notice"><h1>{w.calling}</h1><button type="button" className="sc-button" onClick={() => setDeclined(false)}>{w.callAgain}</button></main>;

  if (phase === 'idle') {
    return (
      <main className="sc-ring">
        <Snow />
        <img className="sc-ring-face" src={santa} alt="" width={448} height={576} />
        <h1>{w.calling} <span>{w.forName(invite.name)}</span></h1>
        <p className="sc-ring-from">{w.from}</p>
        <div className="sc-ring-actions">
          <button type="button" className="sc-answer" onClick={() => answer(true)}>{w.answer}</button>
          <button type="button" className="sc-text" onClick={() => answer(false)}>{w.answerTyping}</button>
          <button type="button" className="sc-text" onClick={() => setDeclined(true)}>{w.decline}</button>
        </div>
        <p className="sc-fine">{w.grownUp}</p>
      </main>
    );
  }

  if (phase === 'ended' && talked) {
    return <><Snow heavy /><Keepsake callId={callId} invite={invite} wishes={wishes} words={w} onAgain={() => answer(withMic.current)} onAnother={onAnother} /></>;
  }

  const send = () => { const t = text.trim(); if (t && live) { avatar.say(t); setText(''); } };
  const asks = [w.askList, w.askSnow, w.askSleigh];
  return (
    <div className="sc-call" data-live={live}>
      {snowing && <Snow heavy />}
      <div className="sc-stage">
        <HostVideo avatar={avatar} name={w.calling} poster={santa} className="sc-video">
          {!live && <Status phase={phase} code={errorCode} busy={busy} retryIn={retryIn} words={w} mic={withMic.current} onAgain={() => answer(withMic.current)} />}
          {live && avatar.audioBlocked && <button type="button" className="sc-hear" onClick={avatar.resumeAudio}>{w.tapToHear}</button>}
        </HostVideo>
        {live && (
          <div className="sc-controls">
            <button type="button" className="sc-round" onClick={() => avatar.setMic(!avatar.micOn)} aria-label={avatar.micOn ? w.mute : w.unmute} data-off={!avatar.micOn}>{avatar.micOn ? <MicIcon /> : <MicOffIcon />}</button>
            <button type="button" className="sc-round is-end" onClick={() => void avatar.end()} aria-label={w.hangUp}><HangUpIcon /></button>
            {secondsLeft !== null && <span className="sc-clock">{clock(secondsLeft)}</span>}
          </div>
        )}
      </div>

      {live && (
        <aside className="sc-desk">
          {listOpen && (
            <section className="sc-paper sc-list" aria-live="polite">
              <h2>{w.niceList}</h2>
              <p className="sc-list-name">{invite.name}</p>
              <p>{invite.proudOf}</p>
            </section>
          )}
          {sleighOpen && (
            <section className="sc-sleigh" aria-live="polite">
              <Sleigh />
              <p>{season.phase === 'before' ? <><b>{season.days}</b> {w.days(season.days)}</> : season.phase === 'eve' ? w.tonight : season.phase === 'day' ? w.today : w.after}</p>
            </section>
          )}
          <section className="sc-paper">
            <h2>{w.wishes}</h2>
            {wishes.length ? <ol className="sc-wishes" aria-live="polite">{wishes.map((wish) => <li key={wish}>{wish}</li>)}</ol> : <p className="sc-empty">{w.noWishes}</p>}
          </section>
          <div className="sc-asks">{asks.map((ask) => <button type="button" key={ask} onClick={() => avatar.say(ask)}>{ask}</button>)}</div>
          <form className="sc-type" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder={w.typeHere} aria-label={w.typeHere} />
            <button type="submit" disabled={!text.trim()} aria-label={w.send}><SendIcon /></button>
          </form>
        </aside>
      )}
    </div>
  );
}

function Status({ phase, code, busy, retryIn, words: w, mic, onAgain }: {
  phase: string; code?: string; busy: boolean; retryIn: number; words: (typeof WORDS)['en']; mic: boolean; onAgain: () => void;
}) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, w.placing.length - 1)), 6000);
    return () => clearInterval(id);
  }, []);
  const over = phase === 'failed' || phase === 'ended';
  const [title, detail] = busy ? [w.busy, w.busyDetail(retryIn)]
    : code === 'calls_used' ? [w.used, w.usedDetail]
    : code === 'line_closed' || code === 'insufficient_credits' || code === 'api_key_spend_cap_reached' ? [w.closed, w.closedDetail]
    : over ? [w.failed, w.failedDetail]
    : [w.placing[step], mic ? w.mic : ''];
  const canRetry = over && !busy && title === w.failed;
  return (
    <div className="sc-status" role="status" aria-live="polite">
      {!over && <span className="sc-dots" aria-hidden="true"><i /><i /><i /></span>}
      <strong>{title}</strong>
      {detail && <span>{detail}</span>}
      {canRetry && <button type="button" className="sc-button" onClick={onAgain}>{w.again}</button>}
    </div>
  );
}

const Sleigh = () => (
  <svg viewBox="0 0 260 70" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M170 24c2 14 8 20 22 20h34c8 0 12-6 12-16M166 56h66c10 0 14-6 14-12M184 44v12M222 44v12" />
      {[12, 64, 116].map((x) => <path key={x} d={`M${x} 34c4-8 10-8 14-4h16c6 0 8 4 8 8M${x + 6} 36l-6 18M${x + 14} 36l2 18M${x + 32} 36l-4 18M${x + 37} 36l6 16M${x + 2} 30l-4-10M${x + 2} 24l-6-2M${x + 5} 28l3-11M${x + 7} 22l5-3`} />)}
      <path d="M48 32h16M100 32h16M152 32h20" strokeWidth="1.5" />
    </g>
  </svg>
);
