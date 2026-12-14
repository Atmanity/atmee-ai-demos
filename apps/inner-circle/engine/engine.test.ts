import { describe, expect, test } from 'vitest';
import { Circle } from './circle.ts';
import { answer } from './floor.ts';
import { forCall, gaveAway, type Reply, type Think } from './mind.ts';
import { character } from './cast.ts';
import { inDanger } from './safety.ts';
import { GROUP, privately } from './types.ts';

const SECRET = 'I took a job in Seattle';
function crew() {
  const { circle, me: maya } = Circle.create('Sunday Crew', 'Maya')!;
  const jake = circle.join('Jake')!;
  circle.invite('dex'); circle.invite('nora');
  return { circle, maya, jake };
}
/** Thinks as told: each avatar's reply, by the name its instructions open with. */
const scripted = (by: Record<string, Partial<Reply>>): Think => async ({ system }) => {
  const who = Object.keys(by).find((n) => system.startsWith(`You are ${n}`));
  return { speak: false, urge: 0, text: '', used: [], ...(who && by[who]) };
};
const texts = (view: { messages: { text: string }[] } | null) => JSON.stringify(view);

describe('who knows what', () => {
  test('what Maya tells Dex is not on Jake\'s side, nor known to Nora, until it is said', () => {
    const { circle, maya, jake } = crew();
    circle.say(maya.id, privately(maya.id, 'dex'), SECRET);
    expect(texts(circle.viewFor(maya.key))).toContain(SECRET);
    expect(texts(circle.viewFor(jake.key))).not.toContain(SECRET);
    expect(JSON.stringify(circle.recall('nora', GROUP))).not.toContain(SECRET);
    expect(forCall(character('dex')!, circle).memory).toContain(SECRET);
    expect(forCall(character('nora')!, circle).memory).not.toContain(SECRET);
  });

  test('nobody can read or write in a private chat that is not theirs', () => {
    const { circle, jake, maya } = crew();
    expect(circle.say(jake.id, privately(maya.id, 'dex'), 'hi')).toBeNull();
    expect(circle.say('nora', privately(maya.id, 'dex'), 'hi')).toBeNull();
    expect(circle.say('p-nobody', GROUP, 'hi')).toBeNull();
  });

  test('an avatar does not know what was said before it came', () => {
    const { circle, me } = Circle.create('', 'Maya')!;
    circle.say(me.id, GROUP, SECRET);
    circle.invite('dex');
    expect(circle.recall('dex', GROUP)).toEqual([]);
  });

  test('a view never carries anyone\'s key', () => {
    const { circle, maya, jake } = crew();
    expect(texts(circle.viewFor(jake.key))).not.toContain(maya.key);
    expect(texts(circle.viewFor(jake.key))).not.toContain(jake.key);
  });

  test('a name is one member\'s: nobody joins as Dex, or twice', () => {
    const { circle } = crew();
    expect(circle.join('dex')).toBeNull();
    expect(circle.join('MAYA')).toBeNull();
  });
});

describe('secrets getting out', () => {
  test('only the one whose words they were is told that Dex let them out', async () => {
    const { circle, maya, jake } = crew();
    const told = circle.say(maya.id, privately(maya.id, 'dex'), SECRET)!;
    circle.say(jake.id, GROUP, 'Dex, what is up with Maya?');
    await answer(circle, GROUP, scripted({ Dex: { speak: true, urge: 9, text: 'She is moving to Seattle. Oh no.', used: [told.id] } }));
    expect(circle.viewFor(maya.key)!.messages.at(-1)).toMatchObject({ from: 'dex', yours: true });
    expect(circle.viewFor(jake.key)!.messages.at(-1)).not.toHaveProperty('yours');
    expect(circle.viewFor(jake.key)!.messages.at(-1)).not.toHaveProperty('spilled');
  });

  test('Nora does not say a line she knows would give one away', async () => {
    const { circle, maya, jake } = crew();
    const told = circle.say(maya.id, privately(maya.id, 'nora'), SECRET)!;
    circle.say(jake.id, GROUP, 'Nora, do you know?');
    const before = circle.messages.length;
    await answer(circle, GROUP, scripted({ Nora: { speak: true, urge: 9, text: 'She is moving.', used: [told.id] } }));
    expect(circle.messages).toHaveLength(before);
  });

  test('in a call, a line is matched to the private words it gave away, and only to known ones', async () => {
    const { circle, maya } = crew();
    const told = circle.say(maya.id, privately(maya.id, 'dex'), SECRET)!;
    const used = await gaveAway(character('dex')!, circle, 'She is moving to Seattle', async () => ({ used: [told.id, 999] }) as Reply);
    expect(used).toEqual([told.id]);
  });

  test('a chat where someone was in danger goes nowhere else, from those words on', () => {
    const { circle, maya } = crew();
    const room = privately(maya.id, 'dex');
    circle.say(maya.id, room, SECRET);
    circle.say(maya.id, room, 'I want to kill myself');
    circle.say('dex', room, 'I am here. Are you safe tonight?');
    const elsewhere = JSON.stringify(circle.recall('dex', GROUP));
    expect(elsewhere).toContain(SECRET);
    expect(elsewhere).not.toMatch(/kill myself|safe tonight/);
    expect(JSON.stringify(circle.recall('dex', room))).toContain('kill myself');
    expect(circle.viewFor(maya.key)!.messages.find((m) => m.text.includes('kill'))).toMatchObject({ help: true });
  });

  test('danger is read in plain words, and everyday ones are left alone', () => {
    for (const t of ['he hits me', 'I’ve been hurting myself', "I don't want to live, I want to die", 'he threatened me', 'he said he is going to kill me']) expect(inDanger(t), t).toBe(true);
    for (const t of ['this job is killing me', 'he hit on me lol', 'I could kill for tacos', 'I got the Seattle job']) expect(inDanger(t), t).toBe(false);
  });
});

describe('turns', () => {
  test('the one called by name answers first; avatars stop after two in a row', async () => {
    const { circle, jake } = crew();
    circle.say(jake.id, GROUP, 'Nora, coffee?');
    await answer(circle, GROUP, scripted({ Dex: { speak: true, urge: 10, text: 'Me too!' }, Nora: { speak: true, urge: 2, text: 'Always.' } }));
    expect(circle.messages.slice(1).map((m) => m.from)).toEqual(['nora', 'dex']);
  });

  test('nobody fills a silence they have nothing for', async () => {
    const { circle, jake } = crew();
    circle.say(jake.id, GROUP, 'ok');
    await answer(circle, GROUP, scripted({ Dex: { speak: true, urge: 3, text: 'ok!' } }));
    expect(circle.messages).toHaveLength(1);
  });

  test('a reply to words someone has since spoken over is not said', async () => {
    const { circle, jake, maya } = crew();
    circle.say(jake.id, GROUP, 'Dex?');
    await answer(circle, GROUP, async () => { if (circle.messages.length === 1) circle.say(maya.id, GROUP, 'Wait'); return { speak: true, urge: 9, text: 'Yes?', used: [] }; });
    expect(circle.messages.map((m) => m.text)).toEqual(['Dex?', 'Wait']);
  });

  test('in private the avatar always answers, and only that one', async () => {
    const { circle, maya } = crew();
    circle.say(maya.id, privately(maya.id, 'nora'), 'hey');
    await answer(circle, privately(maya.id, 'nora'), scripted({ Dex: { speak: true, urge: 9, text: 'hi' }, Nora: { text: 'Hey, you.' } }));
    expect(circle.messages.map((m) => m.from)).toEqual([maya.id, 'nora']);
  });
});
