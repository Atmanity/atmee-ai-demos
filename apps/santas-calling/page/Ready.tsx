// What the grown-up gets: Santa's number, as a card to print, a link to send, or the button on this device.
import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import santa from '../host/portrait.jpg';

/** The link as one SVG path, a square per dark module. */
export function qrPath(text: string): { size: number; path: string } {
  const qr = qrcode(0, 'L');
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  let path = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  return { size, path };
}

export function Ready({ name, link, parentLink, onAnother }: { name: string; link: string; parentLink: string; onAnother: () => void }) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const [kept, setKept] = useState(false);
  const qr = useMemo(() => qrPath(link), [link]);
  const canShare = typeof navigator.share === 'function';
  const copy = () => navigator.clipboard.writeText(link).then(() => setCopied('yes'), () => setCopied('failed'));
  const share = () => navigator.share({ title: 'Santa\'s number', text: `Santa's number, for ${name}.`, url: link }).catch(() => {});
  return (
    <main className="sc-ready">
      <section className="sc-card" aria-label={`Santa's number card for ${name}`}>
        <img src={santa} alt="" width={448} height={576} />
        <div>
          <h2>Santa's number</h2>
          <p>For {name}</p>
          <svg viewBox={`-4 -4 ${qr.size + 8} ${qr.size + 8}`} role="img" aria-label="QR code that opens the call" shapeRendering="crispEdges"><path d={qr.path} fill="#17302a" /></svg>
          <small>Point a phone's camera here, with a grown-up.</small>
        </div>
      </section>
      <div className="sc-ready-do">
        <h1>{name} can ring Santa now</h1>
        <p>Print the card, send the link, or hand over this screen. The number works for 30 days.</p>
        <div className="sc-actions">
          <a className="sc-button" href={link}>Hand over this screen</a>
          <button type="button" className="sc-button is-quiet" onClick={() => print()}>Print the card</button>
          {canShare && <button type="button" className="sc-button is-quiet" onClick={() => void share()}>Share the link</button>}
          <button type="button" className="sc-button is-quiet" onClick={() => void copy()}>{copied === 'yes' ? 'Copied' : 'Copy the link'}</button>
        </div>
        {copied === 'failed' && <input className="sc-link" readOnly value={link} aria-label="Your browser blocked copying. Copy the link from here." autoFocus onFocus={(e) => e.target.select()} />}
        <p className="sc-fine">Anyone with the card or the link can read what you wrote and use {name}'s calls, so keep it in the family.</p>
        <section className="sc-yours">
          <h2>Your own page</h2>
          <p>Read what {name} wished for and talked about. Save this link before you hand over the screen; it is only for you.</p>
          <div className="sc-actions">
            <a className="sc-button is-quiet" href={parentLink} target="_blank" rel="noopener">Open your page</a>
            <button type="button" className="sc-button is-quiet" onClick={() => void navigator.clipboard.writeText(parentLink).then(() => setKept(true), () => {})}>{kept ? 'Copied' : 'Copy your link'}</button>
          </div>
        </section>
        <button type="button" className="sc-text" onClick={onAnother}>Make a number for someone else</button>
      </div>
    </main>
  );
}
