import { useEffect, useState, type FormEvent } from 'react';
import type { Face } from '../engine/types.ts';
import { api, smallPhoto, type Invite } from './api.ts';
import { Portrait } from './Portrait.tsx';

const WRONG: Record<string, string> = {
  name_taken: 'Someone in the circle already goes by that name. Try another.',
  name: 'Try another name: that one is taken by an avatar.',
  no_model: 'The avatars are not set up on this server yet (GEMINI_API_KEY is missing).',
  unknown_invite: 'This invitation no longer works. Ask your friend for a new link.',
};

export function FrontDoor({ code }: { code: string | null }) {
  const [cast, setCast] = useState<Face[]>([]);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [me, setMe] = useState('');
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState<string>();
  const [chosen, setChosen] = useState<string[]>(['dex', 'nora']);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (code) api.invite(code).then(setInvite, (e) => setError(WRONG[e.message] ?? 'Could not open this invitation.'));
    else api.cast().then((r) => setCast(r.cast), () => setError('Could not reach the server.'));
  }, [code]);

  const go = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { key } = code ? await api.join(code, { me, photo }) : await api.create({ name, me, photo, avatars: chosen });
      location.hash = `k=${key}`;
    } catch (err) {
      setError(WRONG[(err as Error).message] ?? 'That did not work. Try again.');
      setBusy(false);
    }
  };
  const faces = code ? invite?.avatars ?? [] : cast;

  return (
    <main className="ic-door">
      <form onSubmit={go}>
        <p className="ic-brand">Inner Circle</p>
        <h1>{code ? <>You're invited to {invite?.name ?? 'a circle'}.</> : <>Your friends, plus two who never log off.</>}</h1>
        <p className="ic-lede">{code
          ? invite && `${new Intl.ListFormat('en').format(invite.people)} ${invite.people.length > 1 ? 'are' : 'is'} already in.`
          : 'Start a group with real people and avatars. Talk together, talk one on one, or call everyone at once.'}</p>

        <div className="ic-cast">
          {faces.map((f) => {
            const inside = <><Portrait id={f.id} name={f.name} /><span><b>{f.name}</b><small>{f.tagline}</small><em>{f.secrecy}</em></span></>;
            return code ? <div key={f.id} className="ic-card is-in">{inside}</div> : (
              <label key={f.id} className={`ic-card ${chosen.includes(f.id) ? 'is-in' : ''}`}>
                <input type="checkbox" checked={chosen.includes(f.id)} onChange={() => setChosen((c) => c.includes(f.id) ? c.filter((x) => x !== f.id) : [...c, f.id])} />
                {inside}
              </label>
            );
          })}
        </div>

        <div className="ic-fields">
          <label>Your name<input required maxLength={24} value={me} onChange={(e) => setMe(e.target.value)} autoComplete="given-name" /></label>
          {!code && <label>Name the circle<input maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Sunday Crew" /></label>}
          <label className="ic-photo">
            {photo ? <img src={photo} alt="Your photo" /> : <span>Add a photo</span>}
            <input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await smallPhoto(f).catch(() => undefined)); }} />
          </label>
        </div>

        <p className="ic-terms"><b>Before you share anything:</b> avatars remember what you tell them, and some of them repeat it. If nobody can ever know, don't tell Dex.</p>
        {error && <p className="ic-error" role="alert">{error}</p>}
        <button className="ic-go" disabled={busy || (Boolean(code) && !invite)}>{code ? 'Join the circle' : 'Start the circle'}</button>
      </form>
    </main>
  );
}
