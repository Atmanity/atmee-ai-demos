// 轉圜: two friends who are not talking, and 小滿, who is a friend of both.
// Each opens their own link (the key is in the part after #, which browsers
// never send), talks to 小滿 alone, and passes slips through her.
import { useEffect, useState } from 'react';
import { FrontDoor } from './FrontDoor.tsx';
import { Room } from './Room.tsx';
import './mutual-friend.css';

const keyInLink = () => new URLSearchParams(location.hash.slice(1)).get('k');

export function App() {
  const [key, setKey] = useState(keyInLink);
  useEffect(() => {
    const follow = () => setKey(keyInLink());
    addEventListener('hashchange', follow);
    return () => removeEventListener('hashchange', follow);
  }, []);
  return key ? <Room key={key} friendKey={key} /> : <FrontDoor />;
}
