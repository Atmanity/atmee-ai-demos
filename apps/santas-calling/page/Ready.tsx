import { useState } from 'react';

export function Ready({ name, link, onAnother }: { name: string; link: string; onAnother: () => void }) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const canShare = typeof navigator.share === 'function';
  const copy = () => navigator.clipboard.writeText(link).then(() => setCopied('yes'), () => setCopied('failed'));
  const share = () => navigator.share({ title: 'Santa\'s Calling', text: `There's a call from the North Pole for ${name}.`, url: link }).catch(() => {});
  return (
    <main className="sc-ready">
      <div className="sc-slip">
        <h1>{name}'s call is ready</h1>
        <p>Send this link, or open it here when you are together. It works for 30 days and up to three calls.</p>
        <input className="sc-link" readOnly value={link} aria-label="The call link" onFocus={(e) => e.target.select()} />
        <div className="sc-actions">
          {canShare && <button type="button" className="sc-button" onClick={() => void share()}>Share the link</button>}
          <button type="button" className={`sc-button ${canShare ? 'is-quiet' : ''}`} onClick={() => void copy()}>{copied === 'yes' ? 'Copied' : 'Copy the link'}</button>
          <a className="sc-button is-quiet" href={link}>Open the call</a>
        </div>
        {copied === 'failed' && <p className="sc-error" role="alert">Your browser blocked copying. Select the link above and copy it.</p>}
        <p className="sc-fine">Anyone with the link can read what you wrote in it and take the call, so send it only to them.</p>
        <button type="button" className="sc-text" onClick={onAnother}>Write another slip</button>
      </div>
    </main>
  );
}
