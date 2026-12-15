// The grown-up's sheet for putting Santa on the TV by mirroring, and the chip that says whose turn it is.
import { useEffect, useRef } from 'react';
import { mirrorHow } from './tv.ts';
import type { Words } from './words.ts';

/** Our own words with <b>…</b> for the names of buttons, as React nodes. */
function bold(text: string) {
  return text.split(/<b>(.*?)<\/b>/).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
}

export function TvSheet({ words: w, on, wait, onWait, onDone, onOff, onClose }: {
  words: Words; on: boolean; wait: boolean; onWait: (wait: boolean) => void; onDone: () => void; onOff: () => void; onClose: () => void;
}) {
  const how = mirrorHow(navigator.userAgent, navigator.maxTouchPoints > 0);
  const steps = how === 'chrome' && /Macintosh/.test(navigator.userAgent) ? [...w.tv.chrome] : w.tv[how];
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, []);
  return (
    <div className="sc-sheet-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sc-sheet" role="dialog" aria-modal="true" aria-labelledby="sc-tv-title">
        <h2 id="sc-tv-title">{w.tv.title}</h2>
        <p>{w.tv.intro}</p>
        <ol className="sc-steps">{steps.map((s, i) => <li key={i}>{bold(s)}</li>)}</ol>
        <label className="sc-switch">
          <span><b>{w.tv.wait}</b><br />{w.tv.waitDetail}</span>
          <input type="checkbox" role="switch" checked={wait} onChange={(e) => onWait(e.target.checked)} />
        </label>
        {on
          ? <button type="button" ref={first} className="sc-sheet-go" onClick={onOff}>{w.tv.off}</button>
          : <button type="button" ref={first} className="sc-sheet-go" onClick={onDone}>{w.tv.done}</button>}
        <button type="button" className="sc-sheet-no" onClick={onClose}>{w.tv.notNow}</button>
      </div>
    </div>
  );
}

/** In TV mode: a grey microphone while Santa talks, a green one when it is the child's turn. */
export function Turn({ santa, words: w }: { santa: boolean; words: Words }) {
  return (
    <div className="sc-turn" data-santa={santa} aria-hidden="true">
      <span className="sc-turn-mic">🎤</span>{santa ? `🤫 ${w.tv.santaTurn}` : `👂 ${w.tv.yourTurn}`}
    </div>
  );
}
