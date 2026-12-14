import { useState, type FormEvent } from 'react';
import portrait from '../host/portrait.jpg';

const linkFor = (key: string) => `${location.origin}${location.pathname}#k=${key}`;

export function FrontDoor() {
  const [me, setMe] = useState('');
  const [friend, setFriend] = useState('');
  const [links, setLinks] = useState<{ mine: string; friends: string } | null>(null);
  const [problem, setProblem] = useState('');
  const [copied, setCopied] = useState(false);

  async function open(e: FormEvent) {
    e.preventDefault();
    setProblem('');
    try {
      const res = await fetch('/api/apps/mutual-friend/pairs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ me, friend }) });
      if (res.status === 400) return setProblem('請填兩個不一樣的名字。');
      if (!res.ok) throw new Error(String(res.status));
      setLinks(await res.json());
    } catch {
      setProblem('現在連不上，請再試一次。');
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(linkFor(links!.friends));
      setCopied(true);
    } catch {
      setCopied(false);   // the link is on screen to copy by hand
    }
  }

  return (
    <main className="mf-door">
      <img className="mf-door-face" src={portrait} alt="小滿，坐在自己家的沙發上" />
      <div className="mf-door-words">
        <h1>轉圜</h1>
        <p className="mf-lead">話卡在你們中間的時候，先跟小滿說。<br />她是你們兩個的朋友。</p>
        {!links ? (
          <form onSubmit={(e) => void open(e)} className="mf-form">
            <label>你的名字<input value={me} onChange={(e) => setMe(e.target.value)} maxLength={12} required autoComplete="off" /></label>
            <label>朋友的名字<input value={friend} onChange={(e) => setFriend(e.target.value)} maxLength={12} required autoComplete="off" /></label>
            <button className="mf-go">找小滿</button>
            {problem && <p className="mf-problem" role="alert">{problem}</p>}
          </form>
        ) : (
          <div className="mf-links">
            <p>把這個連結給{friend}。它只開得了{friend}那一邊，看不到你的。</p>
            <div className="mf-copy"><input readOnly value={linkFor(links.friends)} aria-label={`${friend}的連結`} onFocus={(e) => e.target.select()} /><button type="button" onClick={() => void copy()}>{copied ? '已複製' : '複製連結'}</button></div>
            <a className="mf-go" href={linkFor(links.mine)}>進去找小滿</a>
            <p className="mf-small">你的連結也請留著，下次從那裡回來。</p>
          </div>
        )}
        <ul className="mf-promise">
          <li>你們各自跟小滿單獨講，她不會把一邊的話帶到另一邊。</li>
          <li>會傳過去的，只有你親手按下的那張紙條。</li>
        </ul>
      </div>
    </main>
  );
}
