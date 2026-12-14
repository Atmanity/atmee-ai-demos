// One person's side: the call with 小滿, the slip on the desk, and the slips
// that have gone either way. 小滿 writes on the slip through her tools; only
// the button here sends it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAvatar, HostVideo, MicIcon, MicOffIcon, HangUpIcon, SendIcon, type Avatar, type ToolCall } from '../../../src/kit/index.ts';
import { told } from '../engine/director.ts';
import { danger, type Danger } from '../engine/safety.ts';
import type { View } from '../engine/types.ts';
import { closeUp, hant } from '../engine/words.ts';
import portrait from '../host/portrait.jpg';

const API = '/api/apps/mutual-friend';
const POLL_MS = 4000;
interface Side { view: View; state: string; result?: string; event?: string | null }

export function Room({ friendKey }: { friendKey: string }) {
  const [side, setSide] = useState<Side | null>(null);
  const [lost, setLost] = useState(false);
  const [alarm, setAlarm] = useState<Danger | null>(null);
  const [notice, setNotice] = useState('');
  const [sending, setSending] = useState(false);

  // Answers can overtake each other (a poll that left before a press): only the newest request may show.
  const asked = useRef(0);
  const shown = useRef(0);
  const call = useCallback(async (path: string, body?: unknown): Promise<{ status: number; side: Side | null }> => {
    const turn = ++asked.current;
    const res = await fetch(API + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Friend-Key': friendKey },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (res.status === 404) setLost(true);
    const json = await res.json().catch(() => null) as Side | null;
    if (json?.view && turn > shown.current) { shown.current = turn; setSide(json); }
    return { status: res.status, side: json };
  }, [friendKey]);

  useEffect(() => {
    if (lost) return;
    void call('/side').catch(() => {});
    const id = setInterval(() => void call('/side').catch(() => {}), POLL_MS);
    return () => clearInterval(id);
  }, [call, lost]);

  const onToolCall = useCallback(async ({ name, arguments: args }: ToolCall) => {
    const { side: now } = await call('/tool', { name, arguments: args });
    if (!now?.result) throw new Error('the slip could not be changed; try again');
    setNotice('');
    return now.result;
  }, [call]);

  const avatar = useAvatar('mutual-friend', {
    onToolCall,
    onUserSaid: (text) => {
      const kind = danger(text);
      if (!kind) return;
      setAlarm(kind);
      avatarRef.current.event(told.danger(kind), 30);
    },
  });
  const avatarRef = useRef(avatar);
  avatarRef.current = avatar;
  const view = side?.view;
  const live = avatar.phase === 'live';

  useEffect(() => { if (side) avatar.state(side.state); }, [side?.state]);

  // A slip from the friend that 小滿 has not read out yet on this page: she does, once the call is live.
  const readOut = useRef(new Set<string>());
  const greeting = useRef(true);
  useEffect(() => { if (avatar.phase === 'starting') greeting.current = true; }, [avatar.phase]);
  useEffect(() => {
    if (!live || !view) return;
    const last = view.slips.at(-1);
    if (last && !last.mine && !readOut.current.has(last.id)) {
      view.slips.forEach((s) => readOut.current.add(s.id));
      avatar.event(told.arrived(view, last.text, greeting.current), 60);
    }
    greeting.current = false;
  }, [live, view?.slips.length]);

  async function send(draftId: string, text: string) {
    setSending(true);
    try {
      const { status, side: now } = await call('/send', { draftId, text });
      if (status === 409) setNotice('小滿剛改過這張紙條，看一下新的再傳。');
      else if (now?.event) { setNotice('交給小滿了。'); avatar.event(now.event, 30); }
    } catch {
      setNotice('沒有傳出去，請再按一次。');
    } finally {
      setSending(false);
    }
  }
  async function tear() {
    try {
      const { side: now } = await call('/tear', {});
      setNotice('撕掉了，沒有傳出去。');
      if (now?.event) avatar.event(now.event, 30);
    } catch {
      setNotice('沒有撕掉，請再按一次。');
    }
  }

  if (lost) return <main className="mf-lost"><h1>這個連結打不開了</h1><p>可能是放太久，或是少複製了幾個字。</p><a className="mf-go" href={location.pathname}>重新開始</a></main>;
  if (!view) return <main className="mf-lost"><p>正在開門…</p></main>;

  return (
    <div className="mf-room">
      <section className="mf-call" aria-label="跟小滿視訊">
        <HostVideo avatar={avatar} captions={false} name="小滿" poster={portrait} className="mf-video">
          <CallCover avatar={avatar} friend={view.friend} />
        </HostVideo>
        {live && (
          <div className="mf-controls">
            <button type="button" className={avatar.micOn ? '' : 'is-off'} onClick={() => avatar.setMic(!avatar.micOn)} aria-pressed={!avatar.micOn} aria-label={avatar.micOn ? '關麥克風' : '開麥克風'}>{avatar.micOn ? <MicIcon /> : <MicOffIcon />}</button>
            <button type="button" className="is-end" onClick={() => void avatar.end()} aria-label="掛電話"><HangUpIcon /></button>
          </div>
        )}
        {alarm && <Help kind={alarm} onClose={() => setAlarm(null)} />}
      </section>

      <section className="mf-desk" aria-label={`給${view.friend}的紙條`}>
        <Route view={view} />
        {view.draft
          ? <Draft key={view.draft.id} draft={view.draft} friend={view.friend} sending={sending} onSend={(text) => void send(view.draft!.id, text)} onTear={() => void tear()} />
          : <Slips view={view} />}
        {notice && <p className="mf-notice" role="status">{notice}</p>}
      </section>

      <Talk avatar={avatar} />

      <footer className="mf-foot">
        <span>這裡只有你跟小滿。{view.friend}看得到的，只有你傳出去的紙條。</span>
        <button type="button" onClick={() => void call('/pause', { on: !view.paused }).catch(() => {})}>{view.paused ? `再收${view.friend}的紙條` : `先不收${view.friend}的紙條`}</button>
      </footer>
    </div>
  );
}

/** Who is on either end, 小滿 between them, and which way the last slip went. */
function Route({ view }: { view: View }) {
  const last = view.slips.at(-1);
  const at = view.draft ? 'is-mine' : !last ? 'is-none' : last.mine ? 'is-sent' : 'is-theirs';
  return (
    <div className={`mf-route ${at}`} aria-hidden="true">
      <b>{view.me}</b><span className="mf-thread"><i /><img src={portrait} alt="" /></span><b>{view.friend}</b>
    </div>
  );
}

function Draft({ draft, friend, sending, onSend, onTear }: { draft: { id: string; text: string }; friend: string; sending: boolean; onSend: (text: string) => void; onTear: () => void }) {
  const [text, setText] = useState(draft.text);
  return (
    <form className="mf-slip is-draft" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onSend(text); }}>
      <label htmlFor="mf-words">給{friend}，還沒傳。可以直接改。</label>
      <textarea id="mf-words" value={text} onChange={(e) => setText(e.target.value)} maxLength={200} rows={3} />
      <div className="mf-acts">
        <button type="submit" className="mf-go" disabled={sending || !text.trim()}>就這樣傳</button>
        <button type="button" className="mf-quiet" onClick={onTear} disabled={sending}>撕掉</button>
      </div>
    </form>
  );
}

function Slips({ view }: { view: View }) {
  if (view.slips.length === 0) {
    return <p className="mf-empty">想好要跟{view.friend}說什麼，小滿會幫你寫成一張紙條，放在這裡給你看過。</p>;
  }
  return (
    <ol className="mf-slips">
      {[...view.slips].reverse().map((s) => (
        <li key={s.id} className={`mf-slip ${s.mine ? 'is-mine' : 'is-theirs'}`}>
          <span>{s.mine ? `你給${view.friend}` : `${view.friend}給你`}</span>
          <p>{s.text}</p>
        </li>
      ))}
    </ol>
  );
}

const CONNECTING = new Set(['starting', 'warming', 'connecting', 'arriving']);

function CallCover({ avatar, friend }: { avatar: Avatar; friend: string }) {
  if (avatar.phase === 'live') return null;
  if (CONNECTING.has(avatar.phase)) return <div className="mf-cover" role="status"><strong>正在打給小滿…</strong><span>瀏覽器問麥克風的時候，請按允許。</span></div>;
  const failed = avatar.phase === 'failed';
  const busy = avatar.errorCode === 'avatar_busy' || avatar.errorCode === 'no_capacity';
  return (
    <div className="mf-cover">
      {failed && <strong role="alert">{busy ? '小滿忙線中，等一下再打。' : '沒有接通，再打一次看看。'}</strong>}
      {avatar.phase === 'ended' && <strong>掛電話了</strong>}
      <button type="button" className="mf-go" onClick={() => void avatar.start({ mic: true, language: 'zh-TW' })}>{avatar.phase === 'idle' ? '打給小滿' : '再打一次'}</button>
      <button type="button" className="mf-type" onClick={() => void avatar.start({ mic: false, language: 'zh-TW' })}>不方便講話，用打字的</button>
      <span className="mf-aside">{friend}不會知道你打來。</span>
    </div>
  );
}

function Talk({ avatar }: { avatar: Avatar }) {
  const [text, setText] = useState('');
  const list = useRef<HTMLOListElement>(null);
  const live = avatar.phase === 'live';
  // 小滿's line as she says it: the caption, until it is a finished line.
  const lastLine = avatar.lines.filter((l) => l.who === 'avatar').at(-1)?.text;
  const saying = live && avatar.caption && avatar.caption !== lastLine ? avatar.caption : '';
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [avatar.lines.length, avatar.heard, saying]);
  return (
    <section className="mf-talk" aria-label="你們說的話">
      <ol ref={list} aria-live="polite">
        {avatar.lines.length === 0 && !saying && <li className="mf-empty">你們說的話會出現在這裡。</li>}
        {avatar.lines.map((l) => <li key={l.id} className={`is-${l.who}`}>{l.who === 'user' && !l.typed ? closeUp(hant(l.text)) : closeUp(l.text)}</li>)}
        {saying && <li className="is-avatar">{closeUp(saying)}</li>}
        {avatar.heard && <li className="is-user is-hearing">{hant(avatar.heard)}</li>}
      </ol>
      {live && (
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { avatar.say(text.trim()); setText(''); } }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="也可以打字" aria-label="打字給小滿" />
          <button type="submit" disabled={!text.trim()} aria-label="送出"><SendIcon /></button>
        </form>
      )}
    </section>
  );
}

function Help({ kind, onClose }: { kind: Danger; onClose: () => void }) {
  const lines = kind === 'violence'
    ? { title: '你現在安全嗎？', main: ['113', '保護專線，24 小時'], now: ['110', '有立即危險'] }
    : { title: '先陪你一下。', main: ['1925', '安心專線，24 小時'], now: ['119', '有立即危險'] };
  return (
    <div className="mf-help" role="alert">
      <strong>{lines.title}</strong>
      <a href={`tel:${lines.main[0]}`}><b>{lines.main[0]}</b>{lines.main[1]}</a>
      <a href={`tel:${lines.now[0]}`}><b>{lines.now[0]}</b>{lines.now[1]}</a>
      <button type="button" onClick={onClose}>關掉</button>
    </div>
  );
}
