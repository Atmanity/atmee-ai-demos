import type { Words } from './words.ts';

/** Text cut into lines that fit: at spaces, or between characters where a script has none. */
export function wrap(text: string, fits: (s: string) => boolean, maxLines: number): string[] {
  const parts = text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+|\s+/gu) ?? [];
  const lines: string[] = [];
  let line = '';
  for (const part of parts) {
    if (!line || fits((line + part).trimEnd())) { line += line ? part : part.trimStart(); continue; }
    lines.push(line.trimEnd());
    line = part.trimStart();
  }
  if (line.trim()) lines.push(line.trimEnd());
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[\s.,]+$/, '')}…`;
  }
  return lines;
}

/** The Nice List certificate as a picture, 1080 by 1350. */
export async function drawCertificate(canvas: HTMLCanvasElement, name: string, proudOf: string, w: Words) {
  await document.fonts?.load('64px "Young Serif"').catch(() => {});
  canvas.width = 1080;
  canvas.height = 1350;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.fillStyle = '#f6ecd6'; g.fillRect(0, 0, 1080, 1350);
  g.strokeStyle = '#8f1d1a'; g.lineWidth = 10; g.strokeRect(48, 48, 984, 1254);
  g.lineWidth = 2; g.strokeRect(68, 68, 944, 1214);
  g.textAlign = 'center';
  const put = (text: string, y: number, size: number, color: string, maxLines = 1, family = '"Young Serif", "Noto Serif TC", "Hiragino Mincho ProN", serif') => {
    g.font = `${size}px ${family}`;
    g.fillStyle = color;
    const lines = wrap(text, (s) => g.measureText(s).width <= 820, maxLines);
    lines.forEach((l, i) => g.fillText(l, 540, y + i * size * 1.35, 860));
  };
  put(w.niceList, 210, 54, '#8f1d1a');
  put(name, 430, 112, '#17302a');
  put(w.certLine, 530, 46, '#17302a');
  put(w.certFor, 690, 34, '#6d5b3e');
  put(proudOf, 770, 46, '#17302a', 4);
  // The wax seal, over the signature.
  g.fillStyle = '#a3211d';
  g.beginPath();
  for (let i = 0; i <= 60; i++) { const a = (i / 60) * 6.2832, r = 74 + Math.sin(i * 1.9) * 5; g.lineTo(540 + Math.cos(a) * r, 1100 + Math.sin(a) * r); }
  g.fill();
  g.strokeStyle = '#d98a7c'; g.lineWidth = 5; g.lineCap = 'round';
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832; g.beginPath(); g.moveTo(540, 1100); g.lineTo(540 + Math.cos(a) * 46, 1100 + Math.sin(a) * 46); g.stroke(); }
  put(`${w.certSigned} · ${new Date().getFullYear()}`, 1240, 32, '#17302a');
}
