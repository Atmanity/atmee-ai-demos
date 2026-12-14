// After the call: the certificate, and a short video of Santa saying goodbye by name.
import { useEffect, useRef, useState } from 'react';
import type { Invite } from '../engine/types.ts';
import { API, post } from './api.ts';
import { drawCertificate } from './certificate.ts';
import type { Words } from './words.ts';

const POLL_MS = 5000;
const GIVE_UP_MS = 8 * 60_000;

export function Keepsake({ callId, invite, wishes, words: w, onAgain, onAnother }: {
  callId: string; invite: Invite; wishes: string[]; words: Words; onAgain: () => void; onAnother: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [clip, setClip] = useState<'none' | 'making' | 'ready' | 'failed'>('none');
  const gone = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);
  useEffect(() => { void drawCertificate(canvas.current!, invite.name, invite.proudOf, w); }, [invite, w]);

  const save = () => canvas.current!.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `nice-list-${invite.name}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }, 'image/png');

  // The render can outlast one request: the same link always asks for the same video, so asking again is safe.
  async function make() {
    setClip('making');
    const since = Date.now();
    try {
      let { status } = await post<{ status: string }>(`/calls/${callId}/clip`);
      while (status === 'rendering' && Date.now() - since < GIVE_UP_MS && !gone.current) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        const res = await fetch(`${API}/calls/${callId}/clip`).catch(() => null);
        if (!res) continue;             // offline for a moment
        if (!res.ok) throw new Error('clip');
        status = (await res.json()).status;
      }
      if (!gone.current) setClip(status === 'ready' ? 'ready' : 'failed');
    } catch {
      if (!gone.current) setClip('failed');
    }
  }

  const video = `${API}/calls/${callId}/santa.mp4`;
  return (
    <main className="sc-keep">
      <h1>{w.thanks(invite.name)}</h1>
      <p>{w.keep}</p>
      <div className="sc-keep-two">
        <section>
          <canvas ref={canvas} role="img" aria-label={`${w.certificate}: ${invite.name} ${w.certLine}`} />
          <button type="button" className="sc-button" onClick={save}>{w.save}</button>
        </section>
        <section>
          <div className="sc-clip">
            {clip === 'ready' ? <video src={video} controls playsInline autoPlay aria-label={w.videoTitle} /> : (
              <div className="sc-clip-empty" role="status">
                <strong>{w.videoTitle}</strong>
                {clip === 'making' && <><span className="sc-dots" aria-hidden="true"><i /><i /><i /></span><span>{w.making}</span></>}
                {clip === 'failed' && <span>{w.videoFailed}</span>}
              </div>
            )}
          </div>
          {clip === 'ready'
            ? <a className="sc-button" href={video} download={`santa-${invite.name}.mp4`}>{w.save}</a>
            : <button type="button" className="sc-button" disabled={clip === 'making'} onClick={() => void make()}>{clip === 'failed' ? w.retry : w.makeVideo}</button>}
        </section>
      </div>
      {wishes.length > 0 && <section className="sc-paper"><h2>{w.wishes}</h2><ol className="sc-wishes">{wishes.map((x) => <li key={x}>{x}</li>)}</ol></section>}
      <div className="sc-actions">
        <button type="button" className="sc-text" onClick={onAgain}>{w.callAgain}</button>
        <button type="button" className="sc-text" onClick={onAnother}>{w.another}</button>
      </div>
    </main>
  );
}
