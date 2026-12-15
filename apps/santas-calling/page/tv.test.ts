import { expect, test } from 'vitest';
import { mirrorHow } from './tv.ts';

test('each device gets its own way to mirror', () => {
  expect(mirrorHow('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1', true)).toBe('ios');
  // An iPad says it is a Mac; its touch screen gives it away.
  expect(mirrorHow('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', true)).toBe('ios');
  expect(mirrorHow('Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36', true)).toBe('android');
  expect(mirrorHow('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36', false)).toBe('chrome');
  expect(mirrorHow('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', false)).toBe('mac');
  expect(mirrorHow('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0', false)).toBe('other');
});
