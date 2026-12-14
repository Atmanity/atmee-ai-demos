import dex from '../faces/dex.jpg';
import nora from '../faces/nora.jpg';

const FACES: Record<string, string> = { dex, nora };

/** A member's picture: an avatar's face, a person's photo, or their initial. */
export function Portrait({ id, name, photo }: { id: string; name: string; photo?: string }) {
  const src = FACES[id] ?? photo;
  return src
    ? <img className="ic-face" src={src} alt="" />
    : <span className="ic-face is-letter" aria-hidden="true">{name[0]}</span>;
}
