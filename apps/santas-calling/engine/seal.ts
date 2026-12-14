// Server only. An invite is sealed into its link (AES-256-GCM), so nothing
// about a child is stored here: whoever holds the link holds the details, and
// nobody can read or change them without the server's secret.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import type { Invite, Order } from './types.ts';

export const LINK_DAYS = 30;
const keyOf = (secret: string) => createHash('sha256').update(`santas-calling:${secret}`).digest();

export function sealOrder(order: Order, secret: string, now = Date.now()): string {
  const invite: Invite = { ...order, id: randomBytes(12).toString('hex'), expiresAt: now + LINK_DAYS * 86_400_000 };
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keyOf(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(invite), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

export type Opened = { ok: true; invite: Invite } | { ok: false; reason: 'bad_link' | 'link_expired' };

export function openLink(token: unknown, secret: string, now = Date.now()): Opened {
  if (typeof token !== 'string' || token.length > 6000 || !/^[\w-]+$/.test(token)) return { ok: false, reason: 'bad_link' };
  try {
    const raw = Buffer.from(token, 'base64url');
    const open = createDecipheriv('aes-256-gcm', keyOf(secret), raw.subarray(0, 12), { authTagLength: 16 });
    open.setAuthTag(raw.subarray(12, 28));
    const invite = JSON.parse(Buffer.concat([open.update(raw.subarray(28)), open.final()]).toString('utf8')) as Invite;
    return invite.expiresAt > now ? { ok: true, invite } : { ok: false, reason: 'link_expired' };
  } catch {
    return { ok: false, reason: 'bad_link' };
  }
}

/** The link's one video: the same request id every time, so the API never makes or charges a second. */
export function clipRequestId(inviteId: string): string {
  const h = createHash('sha256').update(`santas-calling:clip:${inviteId}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
