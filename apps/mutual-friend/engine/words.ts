// The recogniser writes Mandarin in Simplified characters even on a zh-TW call:
// what the user said is turned to Traditional before it is shown or matched.
import { Converter } from 'opencc-js/cn2t';

const toTaiwan = Converter({ from: 'cn', to: 'tw' });

export const hant = (text: string) => toTaiwan(text).replace(/臺/g, '台');

/** Finished captions come joined with spaces: none between Chinese characters. */
export const closeUp = (text: string) => text.replace(/(?<=[\p{Script=Han}，。！？、：；」])\s+(?=[\p{Script=Han}「])/gu, '');
