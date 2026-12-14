import { expect, test } from 'vitest';
import { INSTRUCTIONS, said, stateFor, told, TOOLS } from './director.ts';
import { hintIn, secretOf } from './hints.ts';
import { MAX_SLIP, Pair } from './mailbox.ts';
import { danger } from './safety.ts';
import { closeUp, hant } from './words.ts';

const pair = () => {
  const p = Pair.create('佳恩', '怡君')!;
  return { p, a: p.people[0].key, b: p.people[1].key };
};

test('a draft never reaches the friend: not in their view, nor in what 小滿 is told on their call', () => {
  const { p, a, b } = pair();
  const before = JSON.stringify(p.viewFor(b)) + stateFor(p.viewFor(b)!);
  p.write(a, '我其實被裁員了');
  expect(p.viewFor(a)!.draft!.text).toBe('我其實被裁員了');
  expect(JSON.stringify(p.viewFor(b)) + stateFor(p.viewFor(b)!)).toBe(before);
});

test('only the words sent arrive, as edited by their writer', () => {
  const { p, a, b } = pair();
  p.write(a, '我很生氣');
  expect(p.send(a, p.viewFor(a)!.draft!.id, '我很難過')).toBe('我很難過');
  expect(p.viewFor(b)!.slips.map((s) => [s.mine, s.text])).toEqual([[false, '我很難過']]);
  expect(stateFor(p.viewFor(b)!)).toContain('佳恩傳給怡君：「我很難過」');
  expect(stateFor(p.viewFor(b)!)).not.toContain('生氣');
});

test('a slip rewritten since the press does not go, nor does a second press or the friend\'s', () => {
  const { p, a, b } = pair();
  p.write(a, '第一版');
  const old = p.viewFor(a)!.draft!.id;
  p.write(a, '第二版');
  expect(p.send(a, old, '第一版')).toBeNull();
  const id = p.viewFor(a)!.draft!.id;
  expect(p.send(b, id, '第二版')).toBeNull();
  expect(p.send(a, id, '第二版')).toBe('第二版');
  expect(p.send(a, id, '第二版')).toBeNull();
  expect(p.slips.length).toBe(1);
});

test('a stranger\'s key opens nothing', () => {
  const { p } = pair();
  expect(p.viewFor('nope')).toBeNull();
  expect(p.write('nope', 'hi')).toBeNull();
  expect(p.send('nope', undefined, 'hi')).toBeNull();
});

test('pausing holds slips back without telling the writer', () => {
  const { p, a, b } = pair();
  p.pause(b, true);
  p.write(a, '在嗎');
  p.send(a, p.viewFor(a)!.draft!.id, '在嗎');
  expect(p.viewFor(b)!.slips).toEqual([]);
  const while_ = { ...p.viewFor(a)! };
  p.pause(b, false);
  expect(p.viewFor(a)).toEqual(while_);
  expect(p.viewFor(b)!.slips.length).toBe(1);
});

test('names and slips are tidied; a pair needs two different names', () => {
  expect(Pair.create('佳恩', ' ')).toBeNull();
  expect(Pair.create('佳恩', '佳恩')).toBeNull();
  const { p, a } = pair();
  expect([...p.write(a, '好'.repeat(500))!].length).toBe(MAX_SLIP);
  expect(p.write(a, '  ')).toBeNull();
});

test('the state, at its longest, and the instructions and tools fit the API', () => {
  const { p, a } = pair();
  for (let i = 0; i < 9; i++) { p.write(a, '好'.repeat(200)); p.send(a, p.viewFor(a)!.draft!.id, '好'.repeat(200)); }
  p.write(a, '好'.repeat(200));
  expect(stateFor(p.viewFor(a)!).length).toBeLessThan(3858);
  expect(INSTRUCTIONS.length).toBeLessThanOrEqual(4000);
  for (const t of TOOLS) {
    expect(INSTRUCTIONS).toContain(t.name);
    expect(t.name).toMatch(/^[a-z][a-z0-9_]{0,47}$/);
    expect(t.description.length).toBeLessThanOrEqual(500);
  }
  // Nothing she can call sends.
  expect(TOOLS.map((t) => t.name)).toEqual(['write_slip', 'tear_slip']);
  expect(told.arrived(p.viewFor(a)!, '嗨', true)).toContain('不要再打招呼');
});

test('danger is caught in the user\'s words; a phone call is not a blow', () => {
  expect(danger('他昨天 打我')).toBe('violence');
  expect(danger('我真的不想活了')).toBe('self-harm');
  expect(danger('她都不打我電話')).toBeNull();
  expect(danger('她至少可以打個電話給我吧')).toBeNull();
  expect(danger('氣死我了')).toBeNull();
});

test('the recogniser\'s Simplified text is matched for danger and shown in Traditional', () => {
  expect(danger('他一直威胁我')).toBe('violence');
  expect(danger('我想伤害自己')).toBe('self-harm');
  expect(hant('哎，小满，我跟你说，我真的快气死了，我在台北')).toBe('哎，小滿，我跟你說，我真的快氣死了，我在台北');
  expect(hant('她後來有跟你道歉嗎？')).toBe('她後來有跟你道歉嗎？');
  expect(closeUp('怎麼啦， 是不是跟 Amy 吵架？ 說')).toBe('怎麼啦，是不是跟 Amy 吵架？說');
});

test('what to keep out goes back to 小滿 alone, asking for a rewrite; with nothing to keep out it is not mentioned', () => {
  expect(said.written('對不起', '被裁員')).toContain('重寫');
  expect(said.written('對不起')).not.toContain('保密');
});

test('the hints she wrote in live calls are refused; the plain slips are not', () => {
  for (const t of ['這幾天我自己有些狀況，但我真的很想見你', '我最近遇到了一些事狀況不太好', '其實我有苦衷', '發生了一些事', '原因我之後再跟你說']) expect(hintIn(t), t).not.toBeNull();
  for (const t of ['佳恩，對不起，我很想見你。', '那天真的很抱歉，讓你等那麼久又擔心我，我真的非常想見你。', '對不起，我上禮拜錯過你的生日。這個禮拜六有空嗎？想請你吃個飯。', '我真的不是故意不去的，希望你生日快樂。', '你最近還好嗎？']) expect(hintIn(t), t).toBeNull();
  expect(secretOf('沒有')).toBe('');
  expect(secretOf(undefined)).toBe('');
  expect(secretOf('被裁員')).toBe('被裁員');
});
