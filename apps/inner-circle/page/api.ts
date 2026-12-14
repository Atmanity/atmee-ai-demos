import type { Face, View } from '../engine/types.ts';

const BASE = '/api/apps/inner-circle';

async function ask<T>(path: string, key = '', body?: unknown): Promise<T> {
  const res = await fetch(BASE + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...(key && { 'X-Circle-Key': key }), ...(body !== undefined && { 'Content-Type': 'application/json' }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `http_${res.status}`);
  return json as T;
}

export interface Invite { name: string; people: string[]; avatars: Face[] }
export interface Seat { url: string; token: string; identity: string }

export const api = {
  cast: () => ask<{ cast: Face[]; talks: boolean; calls: boolean }>('/cast'),
  create: (b: { name: string; me: string; photo?: string; avatars: string[] }) => ask<{ key: string }>('/circles', '', b),
  invite: (code: string) => ask<Invite>(`/invites/${code}`),
  join: (code: string, b: { me: string; photo?: string }) => ask<{ key: string }>(`/invites/${code}`, '', b),
  view: (key: string) => ask<View>('/view', key),
  say: (key: string, room: string, text: string) => ask<View>('/say', key, { room, text }),
  bring: (key: string, id: string) => ask<View>('/avatars', key, { id }),
  call: (key: string) => ask<View>('/call', key, {}),
  seat: (key: string, watch: boolean) => ask<Seat>('/call/seat', key, { watch }),
  endCall: (key: string) => ask('/call/end', key, {}),
};

/** A photo, as a small square JPEG that travels with the person's name. */
export async function smallPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 320 });
  canvas.getContext('2d')!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 320, 320);
  return canvas.toDataURL('image/jpeg', 0.82);
}
