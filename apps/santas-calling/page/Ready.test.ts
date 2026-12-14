import jsQR from 'jsqr';
import { expect, test } from 'vitest';
import { sealOrder } from '../engine/seal.ts';
import { LIMITS } from '../engine/order.ts';
import { qrPath } from './Ready.tsx';

test('the card\'s code scans back to the whole link', () => {
  const p = (n: number) => 'x'.repeat(n);
  const token = sealOrder({ name: p(LIMITS.name), age: 6, proudOf: p(LIMITS.proudOf), wish: p(LIMITS.wish), avoid: p(LIMITS.avoid), from: p(LIMITS.from), language: 'zh-TW', calls: 3, minutes: 3, hours: 'day', zone: 'America/Argentina/Buenos_Aires' }, 's');
  const link = `https://example.com/apps/santas-calling/#call=${token}`;
  const { size, path } = qrPath(link);
  const k = 4, w = (size + 8) * k;
  const data = new Uint8ClampedArray(w * w * 4).fill(255);
  for (const [, x, y] of path.matchAll(/M(\d+) (\d+)/g)) for (let i = 0; i < k * k; i++) data.fill(0, (((+y + 4) * k + Math.floor(i / k)) * w + (+x + 4) * k + (i % k)) * 4, (((+y + 4) * k + Math.floor(i / k)) * w + (+x + 4) * k + (i % k)) * 4 + 3);
  expect(jsQR(data, w, w)?.data).toBe(link);
});
