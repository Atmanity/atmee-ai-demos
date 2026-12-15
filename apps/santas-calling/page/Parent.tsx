// The grown-up's own page: what the child wished for and said, and the calls left.
import { useCallback, useEffect, useState } from 'react';
import type { CallNote } from '../engine/notes.ts';
import { post } from './api.ts';

interface Report { name: string; callsLeft: number; calls: CallNote[] }
const REFRESH_MS = 8000;
const when = (at: number) => new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(at);
const length = (s: number) => (s < 60 ? 'under a minute' : `${Math.round(s / 60)} min`);

export function Parent({ token }: { token: string }) {
  const [report, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(false);

  const load = useCallback(() => post<Report>('/parent', { token }).then((r) => { setReport(r); setFailed(false); }, () => setFailed(true)), [token]);
  useEffect(() => {
    void load();
    const id = setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  if (!report) {
    return failed
      ? <main className="sc-notice"><h1>We can't open this page</h1><p>The link may be cut short or more than 30 days old, or you are offline.</p><button type="button" className="sc-button" onClick={() => void load()}>Try again</button></main>
      : <main className="sc-notice" aria-busy="true"><p>Opening your page…</p></main>;
  }
  const { name, calls, callsLeft } = report;
  const wishes = [...new Set(calls.flatMap((c) => c.wishes))];
  const remove = async () => { await post('/parent/delete', { token }).catch(() => setFailed(true)); setAsking(false); await load(); };
  return (
    <main className="sc-parent">
      <header>
        <h1>What {name} told Santa</h1>
        <p>{callsLeft === 1 ? '1 call left' : `${callsLeft} calls left`}. Only this link opens this page.</p>
      </header>
      {failed && <p role="status">Not up to date: we could not reach the server.</p>}
      {!calls.length ? <p className="sc-parent-none">Nothing yet. After {name} rings Santa, their wishes and the conversation appear here.</p> : (
        <div className="sc-parent-two">
          <section className="sc-paper">
            <h2>Wishes</h2>
            {wishes.length ? <ol className="sc-wishes">{wishes.map((w) => <li key={w}>{w}</li>)}</ol> : <p>{name} has not wished for anything yet.</p>}
          </section>
          <section className="sc-talks" aria-label="Conversations">
            {calls.map((call, i) => (
              <details key={call.at} open={i === 0}>
                <summary>{when(call.at)} <span>{length(call.seconds)}</span></summary>
                <dl>{call.lines.map((l, n) => <div key={n} data-who={l.who}><dt>{l.who === 'santa' ? 'Santa' : name}</dt><dd>{l.text}</dd></div>)}</dl>
              </details>
            ))}
            <p className="sc-fine">Written down by a computer as it heard it, so some words may be wrong.</p>
          </section>
        </div>
      )}
      {calls.length > 0 && (asking
        ? <div className="sc-actions"><button type="button" className="sc-button" onClick={() => void remove()}>Delete the wishes and conversations</button><button type="button" className="sc-button is-quiet" onClick={() => setAsking(false)}>Keep them</button></div>
        : <button type="button" className="sc-text" onClick={() => setAsking(true)}>Delete what is here</button>)}
    </main>
  );
}
