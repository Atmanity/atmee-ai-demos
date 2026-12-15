import type { Invite } from '../engine/types.ts';

export const API = '/api/apps/santas-calling';

export class ApiError extends Error {
  constructor(public code: string, public field?: string) { super(code); }
}

export async function post<T>(path: string, body: unknown = {}): Promise<T> {
  const res = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .catch(() => { throw new ApiError('offline'); });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.error || `http_${res.status}`, json.field);
  return json;
}

export interface OpenedCall { callId: string; invite: Invite; callsLeft: number; lineOpen: boolean }

/** The link a person is sent: the sealed order after the #, which never reaches a server's log. */
export const linkFor = (token: string) => `${location.origin}${location.pathname}#call=${token}`;
export const tokenIn = (hash: string) => /^#call=([\w-]+)$/.exec(hash)?.[1] ?? null;
/** The grown-up's own link, which the child's cannot be turned into. */
export const parentLinkFor = (token: string) => `${location.origin}${location.pathname}#parent=${token}`;
export const parentTokenIn = (hash: string) => /^#parent=([\w-]+)$/.exec(hash)?.[1] ?? null;
