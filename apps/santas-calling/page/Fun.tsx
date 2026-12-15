// The fun buttons, and what each one does on the screen while Santa reacts.
import { useEffect, useState } from 'react';
import { FUN, refill, type FunId, type Rests } from '../engine/fun.ts';
import { Snow } from './Snow.tsx';

export function FunButtons({ rests, now, playing, labels, onTap }: {
  rests: Rests; now: number; playing: FunId | null; labels: Record<FunId | 'group', string>; onTap: (id: FunId) => void;
}) {
  return (
    <div className="sc-fun" role="group" aria-label={labels.group}>
      <div className="sc-fun-tray">
        {FUN.map((f) => {
          const filled = refill(rests, f.id, now);
          const resting = filled < 1;
          return (
            <div key={f.id} className="sc-fun-item">
              <button type="button" className="sc-fun-b" data-playing={playing === f.id} data-resting={resting}
                style={{ '--fill': `${Math.round(filled * 100)}%` } as React.CSSProperties}
                aria-label={labels[f.id]} disabled={resting} onClick={() => onTap(f.id)}>
                <span aria-hidden="true">{f.emoji}</span>
              </button>
              <span className="sc-fun-label" aria-hidden="true">{labels[f.id]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The effect laid over Santa. `run` changes with every tap, so the same effect plays again. */
export function Effect({ id, run }: { id: FunId | null; run: number }) {
  if (!id) return null;
  return <div className={`sc-fx sc-fx-${id}`} key={run} aria-hidden="true">{FX[id]}</div>;
}

const FX: Record<FunId, React.ReactNode> = {
  bells: <>
    <span className="sc-bell sc-bell-l">🔔</span><span className="sc-bell sc-bell-r">🔔</span>
    <span className="sc-mnote" style={{ left: '30%', top: '18%' }}>♪</span>
    <span className="sc-mnote" style={{ right: '28%', top: '22%', animationDelay: '.5s' }}>♫</span>
    <span className="sc-mnote" style={{ left: '18%', top: '36%', animationDelay: '1s' }}>♪</span>
  </>,
  reindeer: <div className="sc-deer"><span className="sc-deer-body">🦌</span><span className="sc-deer-nose" /></div>,
  snow: <SnowBurst />,
  cookie: <>
    <span className="sc-cookie">🍪</span>
    <span className="sc-crunch">crunch!</span>
    <span className="sc-crumbs">· ∙ · ∙</span>
  </>,
};

function SnowBurst() {
  const [on, setOn] = useState(true);
  useEffect(() => { const id = setTimeout(() => setOn(false), 5200); return () => clearTimeout(id); }, []);
  return <>
    <div className="sc-fx-snow" data-on={on}><Snow heavy /></div>
    <span className="sc-flake" style={{ left: '8%', top: '16%' }}>❄️</span>
    <span className="sc-flake" style={{ right: '10%', top: '34%', fontSize: '3.2em', animationDelay: '-1.2s' }}>❄️</span>
    <span className="sc-flake" style={{ left: '30%', top: '46%', fontSize: '1.8em', animationDelay: '-2s' }}>❄️</span>
  </>;
}
