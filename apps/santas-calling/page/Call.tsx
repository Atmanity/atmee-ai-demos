// The call: the child rings, Santa picks up, his tools put things on the screen, and
// it ends with something to keep.
import { useCallback, useEffect, useRef, useState } from 'react';
import { HangUpIcon, HostVideo, MicIcon, MicOffIcon, SendIcon, clock, useAvatar, useToolNet, type ToolCall } from '../../../src/kit/index.ts';
import { seasonOf } from '../engine/christmas.ts';
import { addWish, callState, FAREWELL_AT, farewell, mustDo, opening, QUIET_MS, said, saidGoodbye } from '../engine/director.ts';
import { HOURS } from '../engine/limits.ts';
import santa from '../host/portrait.jpg';
import { post, type OpenedCall } from './api.ts';
import { Keepsake } from './Keepsake.tsx';
import { Snow } from './Snow.tsx';
import { WORDS } from './words.ts';

const BUSY_RETRY_S = 20;
const SNOW_MS = 30_000;

export function Call({ opened }: { opened: OpenedCall }) {
  const { invite, callId } = opened;
  const w = WORDS[invite.language];
  const [season] = useState(() => seasonOf(new Date()));
  const [listOpen, setListOpen] = useState(false);
  const [sleighOpen, setSleighOpen] = useState(false);
  const [snowing, setSnowing] = useState(false);
  const [wishes, setWishes] = useState<string[]>([]);
  const wishesRef = useRef(wishes);
  const [talked, setTalked] = useState(false);
  const [left, setLeft] = useState(opened.callsLeft);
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
    onLive: () => { setTalked(true); setLeft((n) => Math.max(0, n - 1)); },
  });
  const avatarRef = useRef(avatar);
  avatarRef.current = avatar;
  const { phase, errorCode, secondsLeft } = avatar;
  const live = phase === 'live';

  // Who he is talking to, and what is on their screen, as it changes.
  useEffect(() => { avatar.state(callState(invite, wishes, season)); }, [wishes]);

  const ring = useCallback((mic: boolean) => {
    withMic.current = mic;
    wishesRef.current = [];
    setWishes([]);
    setListOpen(false);
    setSleighOpen(false);
    setSnowing(false);
    void avatarRef.current.start({ mic });
  }, []);
  useEffect(() => { if (phase === 'starting') avatarRef.current.event(opening(invite), 60); }, [phase]);

  // The grown-up's page gets the call as it goes, so a page closed halfway loses little.
  const { lines } = avatar;
  useEffect(() => {
    if (!talked || !lines.length) return;
    const id = setTimeout(() => {
      void post(`/calls/${callId}/note`, { wishes, lines: lines.map((l) => ({ who: l.who === 'avatar' ? 'santa' : 'child', text: l.text })) }).catch(() => {});
    }, live ? 800 : 0);
    return () => clearTimeout(id);
  }, [talked, live, lines, wishes]);

  // Time to say goodbye, once a call; at nought the page hangs up itself, so it ends as a call that finished.
  const saidFarewell = useRef(false);
  const linesBefore = useRef(0);
  useEffect(() => { if (phase === 'starting') saidFarewell.current = false; }, [phase]);
  useEffect(() => {
    if (!live || secondsLeft === null) return;
    if (secondsLeft <= FAREWELL_AT && !saidFarewell.current) {
      saidFarewell.current = true;
      linesBefore.current = avatarRef.current.lines.length;
      avatarRef.current.event(farewell(invite), 45);
    }
    if (secondsLeft <= 1) void avatarRef.current.end();
  }, [live, secondsLeft]);

  // Goodbye said and nobody talking: hang up, before the clock would.
  const closing = live && saidFarewell.current && lines.slice(linesBefore.current).some((l) => l.who === 'avatar' && saidGoodbye(l.text));
  useEffect(() => {
    if (!closing || avatar.speaking || avatar.heard) return;
    const id = setTimeout(() => void avatarRef.current.end(), QUIET_MS);
    return () => clearTimeout(id);
  }, [closing, avatar.speaking, avatar.heard, avatar.lines.length]);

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
      ring(withMic.current);
    }, 1000);
    return () => clearInterval(id);
  }, [busy]);

  if (phase === 'idle') {
    const away = !left ? [w.used, w.usedDetail] : !opened.lineOpen ? [w.resting, w.restingDetail(HOURS[invite.hours][0])] : null;
    return (
      <main className="sc-ring" data-away={!!away}>
        <Snow />
        <img className="sc-ring-face" src={santa} alt="" width={448} height={576} />
        <h1>{away ? away[0] : w.hello(invite.name)}</h1>
        <p className="sc-ring-from">{away ? away[1] : w.invite}</p>
        {!away && (
          <div className="sc-ring-actions">
            <button type="button" className="sc-answer" onClick={() => ring(true)}><PhoneIcon />{w.ring}</button>
            <p>{w.left(left)}</p>
            <button type="button" className="sc-text" onClick={() => ring(false)}>{w.ringTyping}</button>
          </div>
        )}
        <p className="sc-fine">{w.grownUp}</p>
      </main>
    );
  }

  if (phase === 'ended' && talked) {
    return <><Snow heavy /><Keepsake callId={callId} invite={invite} wishes={wishes} words={w} onAgain={left > 0 ? () => ring(withMic.current) : undefined} /></>;
  }

  const send = () => { const t = text.trim(); if (t && live) { avatar.say(t); setText(''); } };
  const asks = [w.askList, w.askSnow, w.askSleigh];
  return (
    <div className="sc-call" data-live={live}>
      {snowing && <Snow heavy />}
      <div className="sc-stage">
        <HostVideo avatar={avatar} name={w.calling} poster={santa} className="sc-video">
          {!live && <Status phase={phase} code={errorCode} busy={busy} retryIn={retryIn} from={HOURS[invite.hours][0]} words={w} mic={withMic.current} onAgain={() => ring(withMic.current)} />}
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

function Status({ phase, code, busy, retryIn, from, words: w, mic, onAgain }: {
  phase: string; code?: string; busy: boolean; retryIn: number; from: number; words: (typeof WORDS)['en']; mic: boolean; onAgain: () => void;
}) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, w.placing.length - 1)), 6000);
    return () => clearInterval(id);
  }, []);
  const over = phase === 'failed' || phase === 'ended';
  const [title, detail] = busy ? [w.busy, w.busyDetail(retryIn)]
    : code === 'calls_used' ? [w.used, w.usedDetail]
    : code === 'line_resting' ? [w.resting, w.restingDetail(from)]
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

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02z" /></svg>
);

const Sleigh = () => (
  <svg viewBox="0 0 260 70" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M170 24c2 14 8 20 22 20h34c8 0 12-6 12-16M166 56h66c10 0 14-6 14-12M184 44v12M222 44v12" />
      {[12, 64, 116].map((x) => <path key={x} d={`M${x} 34c4-8 10-8 14-4h16c6 0 8 4 8 8M${x + 6} 36l-6 18M${x + 14} 36l2 18M${x + 32} 36l-4 18M${x + 37} 36l6 16M${x + 2} 30l-4-10M${x + 2} 24l-6-2M${x + 5} 28l3-11M${x + 7} 22l5-3`} />)}
      <path d="M48 32h16M100 32h16M152 32h20" strokeWidth="1.5" />
    </g>
  </svg>
);
