import { useEffect, useRef } from 'react';

/** Snow over the whole screen: a light drift, or a real fall. Still flakes for anyone who asks for less motion. */
export function Snow({ heavy = false }: { heavy?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const g = canvas.getContext('2d');
    if (!g) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const flakes = Array.from({ length: heavy ? 170 : 36 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * (heavy ? 3.4 : 2), v: 0.03 + Math.random() * 0.07, sway: Math.random() * 6.28 }));
    let frame = 0, last = performance.now();
    const size = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = 'rgba(255,252,244,.82)';
      for (const f of flakes) {
        f.y += f.v * dt * (heavy ? 1.8 : 1);
        f.sway += dt;
        if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
        g.beginPath();
        g.arc((f.x + Math.sin(f.sway) * 0.012) * canvas.width, f.y * canvas.height, f.r, 0, 6.29);
        g.fill();
      }
      if (!still) frame = requestAnimationFrame(draw);
    };
    const resize = () => { size(); if (still) draw(performance.now()); };
    size();
    draw(last);
    addEventListener('resize', resize);
    return () => { cancelAnimationFrame(frame); removeEventListener('resize', resize); };
  }, [heavy]);
  return <canvas ref={ref} className="sc-snow" aria-hidden="true" data-heavy={heavy} />;
}
