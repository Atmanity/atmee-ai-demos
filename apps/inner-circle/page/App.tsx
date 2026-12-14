// Inner Circle: friends and avatars in one group. A person's key, and an
// invitation's code, live after the # of the link, which browsers never send.
import { useEffect, useState } from 'react';
import { FrontDoor } from './FrontDoor.tsx';
import { Circle } from './Circle.tsx';
import './inner-circle.css';

const link = () => new URLSearchParams(location.hash.slice(1));

export function App() {
  const [at, setAt] = useState(link);
  useEffect(() => {
    const follow = () => setAt(link());
    addEventListener('hashchange', follow);
    return () => removeEventListener('hashchange', follow);
  }, []);
  const key = at.get('k');
  // `watch`: this page only watches a call, unseen by it (to record one).
  return key ? <Circle key={key} memberKey={key} watch={at.has('watch')} /> : <FrontDoor code={at.get('join')} />;
}
