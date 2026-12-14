// Santa's Calling. Without a call in the address: the order form. With one:
// the incoming call it carries.
import { useEffect, useState } from 'react';
import { ApiError, linkFor, post, tokenIn, type OpenedCall } from './api.ts';
import { Call } from './Call.tsx';
import { Order } from './Order.tsx';
import { Ready } from './Ready.tsx';
import './santa.css';

const LINK_ERRORS: Record<string, [string, string]> = {
  bad_link: ['We can\'t find this call', 'The link may have been cut short. Ask for it again, and open the whole link.'],
  link_expired: ['This call has expired', 'Links last 30 days. Ask whoever sent it for a new one.'],
  offline: ['No connection', 'Check your internet connection, then open the link again.'],
};

export function App() {
  const [token, setToken] = useState(() => tokenIn(location.hash));
  const [sent, setSent] = useState<{ token: string; name: string } | null>(null);
  const [opened, setOpened] = useState<OpenedCall | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const follow = () => setToken(tokenIn(location.hash));
    addEventListener('hashchange', follow);
    return () => removeEventListener('hashchange', follow);
  }, []);

  useEffect(() => {
    setOpened(null);
    setError(null);
    if (!token) return;
    let current = true;
    post<OpenedCall>('/calls', { token }).then(
      (call) => { if (current) setOpened(call); },
      (err) => { if (current) setError(err instanceof ApiError ? err.code : 'offline'); },
    );
    return () => { current = false; };
  }, [token]);

  const orderNew = () => {
    history.pushState(null, '', location.pathname);
    setToken(null);
    setSent(null);
  };

  if (!token) {
    return sent
      ? <Ready name={sent.name} link={linkFor(sent.token)} onAnother={() => setSent(null)} />
      : <Order onSent={(t, name) => { setSent({ token: t, name }); scrollTo(0, 0); }} />;
  }
  if (error) {
    const [title, detail] = LINK_ERRORS[error] ?? LINK_ERRORS.offline;
    return (
      <main className="sc-notice">
        <h1>{title}</h1><p>{detail}</p>
        <button type="button" className="sc-button" onClick={orderNew}>Order a new call</button>
      </main>
    );
  }
  if (!opened) return <main className="sc-notice" aria-busy="true"><p>Finding your call…</p></main>;
  return <Call key={opened.callId} opened={opened} onAnother={orderNew} />;
}
