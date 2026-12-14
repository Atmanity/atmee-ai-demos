import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { GROUP, privately, type View } from '../engine/types.ts';
import { api } from './api.ts';
import { Call } from './Call.tsx';
import { Portrait } from './Portrait.tsx';

const POLL_MS = 1000;

export function Circle({ memberKey, watch }: { memberKey: string; watch: boolean }) {
  const [view, setView] = useState<View | null>(null);
  const [gone, setGone] = useState(false);
  const [room, setRoom] = useState<string>(GROUP);
  const [inCall, setInCall] = useState(false);
  const [menu, setMenu] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    let on = true;
    const look = () => api.view(memberKey).then((v) => { if (on) setView(v); }, (e) => { if (on && e.message === 'unknown_key') setGone(true); });
    void look();
    const id = setInterval(look, POLL_MS);
    return () => { on = false; clearInterval(id); };
  }, [memberKey]);

  // Whoever asked for the call is put through when it opens.
  const wanted = useRef(false);
  useEffect(() => {
    if (view?.call === 'live' && (wanted.current || watch)) { wanted.current = false; setInCall(true); }
    if (view?.call === 'off') setInCall(false);
    if (view?.call === 'failed' && wanted.current) { wanted.current = false; setNote('The call could not start. Try again in a minute.'); }
  }, [view?.call, watch]);

  const call = useCallback(async () => {
    setNote('');
    if (view?.call === 'live') return setInCall(true);
    wanted.current = true;
    await api.call(memberKey).then(setView, (e) => { wanted.current = false; setNote(e.message === 'no_calls_here' ? 'Calls are not set up on this server.' : 'The call could not start.'); });
  }, [memberKey, view?.call]);

  if (gone) return <main className="ic-door"><form><h1>This circle is closed.</h1><p className="ic-lede">The link no longer works.</p><a className="ic-go" href="#">Start a new one</a></form></main>;
  if (!view) return <main className="ic-door" aria-busy="true" />;
  if (inCall) return <Call view={view} memberKey={memberKey} watch={watch} onLeave={() => setInCall(false)} />;

  const open = (r: string) => { setRoom(r); setMenu(false); };
  const avatar = view.avatars.find((a) => privately(view.me.id, a.id) === room);
  const last = (r: string) => view.messages.filter((m) => m.room === r).at(-1)?.text;
  const share = async () => {
    const url = `${location.origin}${location.pathname}#join=${view.code}`;
    await navigator.clipboard.writeText(url).then(() => setNote('Invitation link copied. Send it to a friend.'), () => setNote(url));
  };

  return (
    <div className={`ic-app ${menu ? 'is-menu' : ''}`}>
      <nav className="ic-rail" aria-label="Chats">
        <p className="ic-brand">Inner Circle</p>
        <button className={`ic-row ${room === GROUP ? 'is-open' : ''}`} onClick={() => open(GROUP)}>
          <span className="ic-stack">{[...view.avatars, ...view.people].slice(0, 4).map((m) => <Portrait key={m.id} {...m} />)}</span>
          <span><b>{view.name}</b><small>{last(GROUP) ?? `${view.people.length + view.avatars.length} of you`}</small></span>
        </button>
        <h2>Just you and…</h2>
        {view.avatars.map((a) => (
          <button key={a.id} className={`ic-row ${avatar?.id === a.id ? 'is-open' : ''}`} onClick={() => open(privately(view.me.id, a.id))}>
            <Portrait {...a} /><span><b>{a.name}</b><small>{last(privately(view.me.id, a.id)) ?? a.tagline}</small></span>
          </button>
        ))}
        {view.bench.map((a) => (
          <button key={a.id} className="ic-row is-bench" onClick={() => void api.bring(memberKey, a.id).then(setView)}>
            <Portrait {...a} /><span><b>Add {a.name}</b><small>{a.secrecy}</small></span>
          </button>
        ))}
        <h2>Friends</h2>
        <ul>{view.people.map((p) => <li key={p.id}><Portrait {...p} />{p.name}{p.id === view.me.id && ' (you)'}</li>)}</ul>
        <button className="ic-quiet" onClick={share}>Invite a friend</button>
      </nav>

      <section className="ic-chat">
        <header>
          <button className="ic-menu" onClick={() => setMenu(true)} aria-label="All chats">‹</button>
          <div>
            <h1>{avatar?.name ?? view.name}</h1>
            <p>{avatar ? avatar.secrecy : [...view.people, ...view.avatars].map((m) => m.name).join(', ')}</p>
          </div>
          {!avatar && <button className="ic-call" disabled={view.call === 'starting'} onClick={call}>{view.call === 'live' ? 'Join the call' : view.call === 'starting' ? 'Getting everyone…' : 'Call everyone'}</button>}
        </header>
        {note && <p className="ic-note" role="status">{note}<button onClick={() => setNote('')} aria-label="Dismiss">×</button></p>}
        <Thread key={room} view={view} room={room} />
        <Composer key={`c-${room}`} to={avatar?.name ?? view.name} send={(text) => api.say(memberKey, room, text).then(setView)} />
      </section>
    </div>
  );
}

function Thread({ view, room }: { view: View; room: string }) {
  const end = useRef<HTMLDivElement>(null);
  const messages = view.messages.filter((m) => m.room === room);
  const typing = view.typing.filter((t) => t.room === room);
  const members = [...view.people, ...view.avatars];
  const avatar = view.avatars.find((a) => privately(view.me.id, a.id) === room);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [messages.length, typing.length]);
  return (
    <div className="ic-thread" role="log">
      {!messages.length && <p className="ic-empty">{avatar ? `Tell ${avatar.name} something. Only ${avatar.name} will see it here.` : 'Nobody has said anything yet.'}</p>}
      {messages.map((m, i) => {
        const who = members.find((x) => x.id === m.from);
        const mine = m.from === view.me.id;
        const first = messages[i - 1]?.from !== m.from;
        const callBegins = m.call && !messages[i - 1]?.call;
        return (
          <div key={m.id}>
            {callBegins && <p className="ic-mark">On the call</p>}
            <div className={`ic-said ${mine ? 'is-mine' : ''} ${view.avatars.some((a) => a.id === m.from) ? 'is-avatar' : ''} ${first ? 'is-first' : ''}`}>
              {!mine && (first && who ? <Portrait {...who} /> : <span className="ic-gap" />)}
              <div>
                {!mine && first && <b>{who?.name}</b>}
                <p>{m.text}</p>
                {m.yours && <small className="ic-out">You told {who?.name} this in private.</small>}
              </div>
            </div>
            {m.help && <aside className="ic-help"><b>If you might be in danger, please talk to a person now.</b> Call or text <a href="tel:988">988</a> (Suicide &amp; Crisis Lifeline), or call the Domestic Violence Hotline at <a href="tel:18007997233">1-800-799-7233</a>. In an emergency, call <a href="tel:911">911</a>. The avatars will not repeat this to anyone.</aside>}
          </div>
        );
      })}
      {room !== GROUP && typing.map((t) => <p key={t.who} className="ic-typing">{members.find((x) => x.id === t.who)?.name} is typing…</p>)}
      <div ref={end} />
    </div>
  );
}

function Composer({ to, send }: { to: string; send: (text: string) => Promise<unknown> }) {
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  const go = async (e: FormEvent) => {
    e.preventDefault();
    const words = text.trim();
    if (!words) return;
    setText('');
    setFailed(false);
    await send(words).catch(() => { setText(words); setFailed(true); });
  };
  return (
    <form className="ic-compose" onSubmit={go}>
      {failed && <p className="ic-error" role="alert">Not sent. Try again.</p>}
      <input aria-label={`Message ${to}`} placeholder={`Message ${to}`} value={text} maxLength={600} onChange={(e) => setText(e.target.value)} />
      <button disabled={!text.trim()}>Send</button>
    </form>
  );
}
