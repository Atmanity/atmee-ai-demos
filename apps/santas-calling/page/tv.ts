// Putting Santa on the TV is the device's own screen mirroring (AirPlay, Cast): a web page cannot
// send a call to a TV by itself. This says which steps to show on the device the page is open on.

export type Mirror = 'ios' | 'android' | 'chrome' | 'mac' | 'other';

/** The device's way to mirror its screen, from its user agent and whether it has a touch screen. */
export function mirrorHow(ua: string, touch: boolean): Mirror {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  if (/Chrome\//.test(ua) && !/Edg\/|OPR\//.test(ua)) return 'chrome';
  if (/Macintosh/.test(ua)) return 'mac';
  return 'other';
}

/** In TV mode, how long after Santa stops before the microphone opens again, in ms: the TV plays a beat behind. */
export const TV_TAIL_MS = 700;
