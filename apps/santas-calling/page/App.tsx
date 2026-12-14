// Call Santa. Without a number in the address: the grown-up's form. With one:
// the child's button, and the call.
import { useEffect, useState } from 'react';
import { ApiError, linkFor, parentLinkFor, parentTokenIn, post, tokenIn, type OpenedCall } from './api.ts';
import { Call } from './Call.tsx';
import { Order } from './Order.tsx';
import { Parent } from './Parent.tsx';
import { Ready } from './Ready.tsx';
import './santa.css';

const LINK_ERRORS: Record<string, [string, string]> = {
  bad_link: ['This number does not work', 'The link may have been cut short. Ask your grown-up to open it again.'],
  link_expired: ['This number is from before', 'Santa\'s numbers last 30 days. Ask your grown-up for a new one.'],
  offline: ['No connection', 'Check your internet connection, then open the link again.'],
};

export function App() {
  const [token, setToken] = useState(() => tokenIn(location.hash));
  const [parent, setParent] = useState(() => parentTokenIn(location.hash));
  const [sent, setSent] = useState<{ token: string; parentToken: string; name: string } | null>(null);
  const [opened, setOpened] = useState<OpenedCall | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const follow = () => { setToken(tokenIn(location.hash)); setParent(parentTokenIn(location.hash)); };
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

  if (parent) return <Parent key={parent} token={parent} />;
  if (!token) {
    return sent
      ? <Ready name={sent.name} link={linkFor(sent.token)} parentLink={parentLinkFor(sent.parentToken)} onAnother={() => setSent(null)} />
      : <Order onSent={(made) => { setSent(made); scrollTo(0, 0); }} />;
  }
  if (error) {
    const [title, detail] = LINK_ERRORS[error] ?? LINK_ERRORS.offline;
    return (
      <main className="sc-notice">
        <h1>{title}</h1><p>{detail}</p>
        <button type="button" className="sc-button" onClick={orderNew}>For grown-ups: make a new number</button>
      </main>
    );
  }
  if (!opened) return <main className="sc-notice" aria-busy="true"><p>Finding Santa's number…</p></main>;
  return <Call key={opened.callId} opened={opened} />;
}
