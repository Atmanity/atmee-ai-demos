// The call, as on a phone: the child rings and Santa fills the screen. Nothing to type: four fun
// buttons, the words if they want them, and hang up. On a computer Santa sits in a frame with the
// buttons beside him. It ends with something to keep.
import { useCallback, useEffect, useRef, useState } from 'react';
import { HangUpIcon, HostVideo, useAvatar, type Avatar, type ToolCall } from '../../../src/kit/index.ts';
import { seasonOf } from '../engine/christmas.ts';
import { awake, FUN, FUN_TTL_S, type FunId, type Rests } from '../engine/fun.ts';
import { addWish, callState, FAREWELL_AT, farewell, opening, QUIET_MS, saidGoodbye } from '../engine/director.ts';
import { GRACE_SECONDS, HOURS } from '../engine/limits.ts';
import santa from '../host/portrait.jpg';
import { post, type OpenedCall } from './api.ts';
import { Effect, FunButtons } from './Fun.tsx';
import { Keepsake } from './Keepsake.tsx';
import { playFun } from './sounds.ts';
import { TV_TAIL_MS } from './tv.ts';
import { Turn, TvSheet } from './Tv.tsx';
import { Snow } from './Snow.tsx';
import { WORDS } from './words.ts';

const BUSY_RETRY_S = 20;

export function Call({ opened }: { opened: OpenedCall }) {
  const { invite, callId } = opened;
  const w = WORDS[invite.language];
  const [season] = useState(() => seasonOf(new Date()));
  const [wishes, setWishes] = useState<string[]>([]);
  const wishesRef = useRef(wishes);
  const [talked, setTalked] = useState(false);
  const [left, setLeft] = useState(opened.callsLeft);
  useEffect(() => { document.documentElement.lang = invite.language; return () => { document.documentElement.lang = 'en'; }; }, [invite.language]);

  const onToolCall = useCallback(({ name, arguments: args }: ToolCall) => {
    if (name !== 'write_wish') throw new Error(`there is no tool called ${name}`);
    // From the ref, so two calls in a row both land.
    wishesRef.current = addWish(wishesRef.current, args.wish);
    setWishes(wishesRef.current);
  }, []);

  const avatar = useAvatar(`santas-calling/calls/${callId}`, {
    onToolCall,
    onLive: () => { setTalked(true); setLeft((n) => Math.max(0, n - 1)); },
  });
  const avatarRef = useRef(avatar);
  avatarRef.current = avatar;
  const { phase, errorCode, secondsLeft } = avatar;
  const live = phase === 'live';

  // The time the child has; what is left after it is only for a sentence he is in the middle of.
  const timeLeft = secondsLeft === null ? null : secondsLeft - GRACE_SECONDS;
  // Time to say goodbye. It is part of what he knows, so his next reply is the goodbye even when the
  // child never stops talking; the event is for a child who has gone quiet (it waits for a free floor).
  const leaving = live && timeLeft !== null && timeLeft <= FAREWELL_AT;

  // Who he is talking to, and what he has noted, as it changes.
  useEffect(() => { avatar.state(callState(invite, wishes, season, leaving)); }, [wishes, leaving]);

  const ring = useCallback(() => {
    wishesRef.current = [];
    setWishes([]);
    void avatarRef.current.start({ mic: true });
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

  const linesBefore = useRef(0);
  useEffect(() => {
    if (!leaving) return;
    linesBefore.current = avatarRef.current.lines.length;
    avatarRef.current.event(farewell(invite), 45);
  }, [leaving]);
  // Time is up: hang up between his sentences, or when the line itself runs out.
  const { speaking } = avatar;
  useEffect(() => {
    if (live && timeLeft !== null && ((timeLeft <= 1 && !speaking) || timeLeft <= 1 - GRACE_SECONDS)) void avatarRef.current.end();
  }, [live, timeLeft, speaking]);

  // Goodbye said and nobody talking: hang up, before the clock would.
  const closing = leaving && lines.slice(linesBefore.current).some((l) => l.who === 'avatar' && saidGoodbye(l.text));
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
      ring();
    }, 1000);
    return () => clearInterval(id);
  }, [busy]);

  // The fun buttons: the effect plays here at once, Santa hears about it when he has the floor.
  const [rests, setRests] = useState<Rests>({});
  const [fx, setFx] = useState<{ id: FunId; run: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const resting = Object.values(rests).some((at) => now - at! < 10_000);
  useEffect(() => {
    if (!resting) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [resting]);
  useEffect(() => {
    if (!fx) return;
    const id = setTimeout(() => setFx(null), FUN.find((f) => f.id === fx.id)!.playsMs);
    return () => clearTimeout(id);
  }, [fx]);
  const tapFun = (id: FunId) => {
    const at = Date.now();
    if (!awake(rests, id, at)) return;
    setRests((r) => ({ ...r, [id]: at }));
    setNow(at);
    setFx((f) => ({ id, run: (f?.run ?? 0) + 1 }));
    playFun(id);
    avatar.event(FUN.find((f) => f.id === id)!.event, FUN_TTL_S);
  };
  const [wordsOn, setWordsOn] = useState(false);

  // On the TV, by mirroring: Santa's voice comes out of the TV, which the microphone would hear, so
  // while he talks the microphone pauses, and opens a beat after he stops (the TV plays a beat behind).
  const [tvSheet, setTvSheet] = useState(false);
  const [tv, setTv] = useState(false);
  const [waitTurn, setWaitTurn] = useState(true);
  const [paused, setPaused] = useState(false);
  const holding = live && tv && waitTurn;
  useEffect(() => {
    if (!holding) {
      if (paused) { setPaused(false); avatarRef.current.setMic(true); }
      return;
    }
    if (speaking) {
      if (!paused) { setPaused(true); avatarRef.current.setMic(false); }
      return;
    }
    if (!paused) return;
    const id = setTimeout(() => { setPaused(false); avatarRef.current.setMic(true); }, TV_TAIL_MS);
    return () => clearTimeout(id);
  }, [holding, speaking, paused]);

  if (phase === 'idle') {
    const away = !left ? [w.used, w.usedDetail] : !opened.lineOpen ? [w.resting, w.restingDetail(HOURS[invite.hours][0])] : null;
    return (
      <main className="sc-ring" data-away={!!away}>
        <Lights />
        <Still face={away ? 'away' : 'waiting'} title={away ? away[0] : w.waiting} detail={away?.[1]}
          note={w.withGrownUp}
          action={!away && <>
            <button type="button" className="sc-call sc-nudge" onClick={ring} aria-label={w.ring}><PhoneIcon /></button>
            <p className="sc-left">{w.left(left)}</p>
          </>} />
      </main>
    );
  }

  if (phase === 'ended' && talked) {
    return <><Snow heavy /><Keepsake callId={callId} invite={invite} wishes={wishes} words={w} onAgain={left > 0 ? ring : undefined} /></>;
  }

  const goodbyeFill = leaving && timeLeft !== null ? Math.max(0, Math.min(1, timeLeft / FAREWELL_AT)) : null;
  return (
    <main className="sc-room" data-words={live && wordsOn}>
      <Lights />
      <div className="sc-phone">
        <HostVideo avatar={avatar} name={w.calling} poster={santa} captions={false} className="sc-video">
          {live && <span className="sc-np"><i />{w.northPole}</span>}
          {live && <Effect id={fx?.id ?? null} run={fx?.run ?? 0} />}
          {live && holding && <Turn santa={paused} words={w} />}
        </HostVideo>
        {!live && <Status phase={phase} code={errorCode} busy={busy} retryIn={retryIn} from={HOURS[invite.hours][0]} words={w} onAgain={ring} onHangUp={() => void avatar.end()} />}
        {live && wordsOn && <Transcript avatar={avatar} you={invite.name} santa={w.calling} />}
        {live && (avatar.audioBlocked || (!avatar.micOn && !paused)) && (
          <div className="sc-fix-wrap">
            {avatar.audioBlocked
              ? <button type="button" className="sc-big-gold" onClick={avatar.resumeAudio} aria-label={w.tapToHear}>🔊</button>
              : <button type="button" className="sc-fix" onClick={() => avatar.setMic(true)}><span aria-hidden="true">🎤</span>{w.noMic}<b>{w.micOn}</b></button>}
          </div>
        )}
        {live && !leaving && <FunButtons rests={rests} now={now} playing={fx?.id ?? null} labels={w.fun} onTap={tapFun} />}
        {live && (
          <div className="sc-controls">
            <button type="button" className="sc-round" aria-pressed={wordsOn} aria-label={wordsOn ? w.hideWords : w.showWords} onClick={() => setWordsOn((on) => !on)}>💬</button>
            <span className="sc-hang-ring" data-on={goodbyeFill !== null} style={{ '--left': `${Math.round((goodbyeFill ?? 1) * 100)}%` } as React.CSSProperties}>
              <button type="button" className="sc-hangup" onClick={() => void avatar.end()} aria-label={w.hangUp}><HangUpIcon /></button>
              {goodbyeFill !== null && <span className="sc-hang-deer" aria-hidden="true">🦌</span>}
            </span>
            <button type="button" className="sc-round sc-tvb" aria-pressed={tv} aria-label={tv ? w.tv.on : w.tv.open} onClick={() => setTvSheet(true)}>📺</button>
          </div>
        )}
      </div>
      {live && tvSheet && (
        <TvSheet words={w} on={tv} wait={waitTurn} onWait={setWaitTurn}
          onDone={() => { setTv(true); setTvSheet(false); }} onOff={() => { setTv(false); setTvSheet(false); }} onClose={() => setTvSheet(false)} />
      )}
    </main>
  );
}

/** The portrait, a title and what to do: the screens before Santa picks up, and when he cannot. */
function Still({ face, title, detail, action, note, dots }: {
  face: 'waiting' | 'ringing' | 'away'; title: string; detail?: React.ReactNode; action?: React.ReactNode; note?: React.ReactNode; dots?: boolean;
}) {
  return (
    <div className="sc-still">
      <img className="sc-face" data-face={face} src={santa} alt="" width={448} height={576} />
      <h1>{title}</h1>
      {dots && <span className="sc-dots" aria-hidden="true"><i /><i /><i /></span>}
      {detail && <p className="sc-detail">{detail}</p>}
      {action && <div className="sc-still-act">{action}</div>}
      {note && <p className="sc-fine">{note}</p>}
    </div>
  );
}

/** String lights along the top. */
const Lights = () => <div className="sc-lights" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} />)}</div>;

/** Both sides' words as they are said, the newest at the bottom; what came before is a swipe away. */
function Transcript({ avatar, you, santa: name }: { avatar: Avatar; you: string; santa: string }) {
  const list = useRef<HTMLOListElement>(null);
  const { lines, heard, caption } = avatar;
  // The caption stays after he has finished, when it is already the last of his lines.
  const saying = caption && caption !== lines.filter((l) => l.who === 'avatar').at(-1)?.text ? caption : '';
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [lines, heard, saying]);
  const row = (key: string | number, who: 'avatar' | 'user', text: string) => (
    <li key={key} data-who={who}><span className="sc-who">{who === 'avatar' ? name : you}: </span>{text}</li>
  );
  return (
    <ol className="sc-lines" ref={list} tabIndex={0} aria-live="polite">
      {lines.map((l) => row(l.id, l.who, l.text))}
      {heard && row('heard', 'user', heard)}
      {saying && row('saying', 'avatar', saying)}
    </ol>
  );
}

function Status({ phase, code, busy, retryIn, from, words: w, onAgain, onHangUp }: {
  phase: string; code?: string; busy: boolean; retryIn: number; from: number; words: (typeof WORDS)['en']; onAgain: () => void; onHangUp: () => void;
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
    : [w.ringing, w.placing[step]];
  const canRetry = over && !busy && title === w.failed;
  return (
    <div className="sc-status" role="status" aria-live="polite">
      <Still face={over && !busy ? 'away' : 'ringing'} title={title} detail={detail} dots={!over || busy}
        action={canRetry ? <button type="button" className="sc-call" onClick={onAgain} aria-label={w.again}>↻</button>
          : !over ? <button type="button" className="sc-hangup" onClick={onHangUp} aria-label={w.hangUp}><HangUpIcon /></button> : undefined}
        note={!over ? w.mic : undefined} />
    </div>
  );
}

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02z" /></svg>
);
