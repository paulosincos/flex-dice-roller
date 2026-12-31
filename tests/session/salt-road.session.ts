/**
 * A long session at the table: the same window of Obsidian, for some nights of one adventure, with everything the
 * plugin does and a lot of clicks in no order between the scenes. It looks for what only shows after many of them:
 * a result that changes alone, a history that is not whole, a window that gets slower or fuller.
 *
 * It is apart from the other tests, and runs with `npm run test:session`. In the environment:
 * - `NIGHTS`: how many times the adventure is played, 3 with nothing. Growth is only measured from 3 on.
 * - `SEED`: what the clicks between the scenes and the dice follow. The same seed does the same.
 * - `CLICKS`: how many things are done between two scenes, 6 with nothing.
 * - `SCENE`: only the scenes with this in their name, such as `the bell`, to look at one that failed.
 */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { Obsidian } from '../app/obsidian.ts';
import { PANEL, Player, plugin } from './player.ts';
import type { Rest } from './player.ts';

const NIGHTS = Number(process.env.NIGHTS ?? 3);
const SEED = Number(process.env.SEED ?? 1887);
const CLICKS = Number(process.env.CLICKS ?? 6);
const SCENE = process.env.SCENE ?? '';

const HOUR = 60 * 60 * 1000;
/** The sessions before this one: the history is almost full, as in a campaign that is not new. */
const OLD = Array.from({ length: 460 }, (_, i) => ({
  id: `old-${i}`,
  formula: ['1d20+5', '2d6+3', 'wild(1d8!, 1d6!)', '4d6kh3'][i % 4],
  at: Date.now() - (30 + Math.floor(i / 60) * 100) * HOUR - i * 60_000,
  notation: 'roll20',
  old: { total: String(5 + (i % 15)), breakdown: '' },
}));
/** The notes where nothing is written. */
const STILL = ['Road.md', 'Party.md', 'Camp.md', 'Fight.md', 'Tables.md', 'Rumors.md', 'People/Marta.md', 'People/Old Piet.md', 'People/The keeper.md'];

let app: Obsidian;
let me: Player;
/** A step that failed leaves the table in any state, so the ones after it would say nothing. */
let broken = false;
const still = new Map<string, string>();
const rests: Rest[] = [];
const speeds: number[] = [];

before(async () => {
  app = await Obsidian.start({
    vault: join(import.meta.dirname, 'vault'),
    data: { dice3d: 'on', showFormula: true, version: 5, screenTime: 1, template: 'savage', history: OLD, formulas: { attack: '1d20+5' }, labels: { attack: 'Attack' } },
  });
  await app.keepFocus();
  me = new Player(app, SEED);
  await me.seedDice();
  for (const path of STILL) still.set(path, await me.noteText(path));
  // A Player Screen made here: a window with nothing but the rolls.
  await me.tray();
  await app.eval(`void (() => {
    const ItemView = Object.getPrototypeOf(app.workspace.getLeavesOfType('flex-dice-roller-history')[0].view.constructor);
    app.viewRegistry.registerView('ttrpg-tools-screen-view', (leaf) => new (class extends ItemView {
      getViewType() { return 'ttrpg-tools-screen-view'; }
      getDisplayText() { return 'Players'; }
    })(leaf));
    app.plugins.plugins['ttrpg-tools-screen'] = { openScreenWindow: () => app.workspace.openPopoutLeaf().setViewState({ type: 'ttrpg-tools-screen-view', active: true, state: {} }) };
  })()`);
});
after(() => app?.close());

/** What is done between two scenes, in an order that nobody wrote. */
const ANY: Record<string, readonly string[]> = {
  'Road.md': ['Riding', 'Strength', 'Notice', 'Listen', 'Hours', 'Miles', 'Rope', 'Pulls', 'Weather', 'Toll', 'Pool', 'Carts', 'Old', 'Aim', 'Bolts', 'Wreck', 'Omen', 'Tide'],
  'Party.md': ['Tracking', 'Shooting', 'Knife', 'Lifting', 'Hammer', 'Pocket', 'Brave', 'Prayer', 'Sneaking'],
  'Camp.md': ['Rumor', 'Guest', 'Wants', 'First watch', 'Second watch'],
  'Fight.md': ['Claw', 'Mud', 'Drag', 'Loot', 'Toll of the bell', 'Fear', 'Blow', 'Lamp oil', 'Light', 'Thirst'],
};
async function chatter(): Promise<void> {
  for (let i = 0; i < CLICKS; i++) {
    const { path, tabs } = await me.where();
    const names = ANY[path];
    const what = names ? me.pick(['roll', 'roll', 'roll', 'hurry', 'tray', 'turn', 'open', 'tab', 'close', 'other', 'pin', 'dialog']) : 'open';
    const note = me.pick(Object.keys(ANY));
    const mode = me.pick(['read', 'live'] as const);
    if (what === 'roll') await me.roll(me.pick(names), { watch: me.chance(0.2), key: me.chance(0.2) });
    else if (what === 'hurry') await me.hurry(me.pick(names.filter((n) => !['Weather', 'Toll', 'Loot', 'Pocket', 'Rumor', 'Guest', 'Wants', 'Wreck', 'Omen', 'Tide'].includes(n))), 4);
    else if (what === 'tray') await me.trayRoll(me.pick(['1d20+5', '3d6!', '2d20kl1', '1d100', '[[Tables#Loot]]', 'attack', '1d2|coin(ht)', '10d6', 'repeat(4, 4d6kh3)', 'hunger(4d10>=6, 2d10>=6)', '1d4+1[[Tables^wreck]]']));
    else if (what === 'dialog') await me.dialog([me.pick(['1d8!+2', '2d10', '1d2|coin(yn)'])]);
    else if (what === 'turn') await me.turn();
    else if (what === 'other') await me.otherTab();
    else if (what === 'pin') await me.pin(me.chance(0.5));
    else if (what === 'close' && tabs > 1) {
      await me.close();
      if (me.chance(0.5)) await me.reopen();
    } else await me.open(note, mode, tabs > 5 ? 'here' : what === 'tab' ? 'tab' : 'here');
  }
}

const SCENES: Record<string, (night: number) => Promise<void>> = {
  async 'the road: the rolls of a note, with their menu and their details'() {
    await me.open('Road.md', 'read');
    // The first one is watched until its dice land.
    await me.roll('Riding', { watch: true });
    const strength = await me.roll('Strength');
    assert.equal(strength.values.length, 1);
    await me.average('Hours');
    await me.roll('Hours');
    for (const item of ['Roll with advantage', 'Roll with disadvantage']) await me.rollWith('Notice', item);
    const { formula } = await me.rollWith('Listen', 'Roll with advantage');
    assert.equal(formula, '2d20kh1+5');
    await me.roll('Miles', { key: true });
    await me.details('Miles');
    await me.copy('Miles');
    await me.change('Pool', '6d10>=8');
    assert.equal((await me.roll('Carts')).values.length, 3);
    await me.roll('Old');
    const [toll] = (await me.roll('Toll')).values;
    assert.ok(toll !== null && toll >= 2 && toll <= 9, `The toll is ${toll}`);
    await me.roll('Weather', { watch: true });
    await me.table('Weather', 'Open the table');
    // The forms of Dice Roller, which the history keeps in shapes of their own.
    const wreck = await me.roll('Wreck', { watch: true });
    assert.ok(wreck.values.length >= 2 && wreck.values.length <= 5, `${wreck.values.length} rows`);
    assert.deepEqual(wreck.picks.map(({ by }) => by), [{ count: '1d4+1' }, 'row']);
    assert.deepEqual((await me.roll('Omen')).picks.map(({ by }) => by), ['cell']);
    await me.table('Omen', 'Open the table');
    await me.roll('Tide');
    assert.match(await me.text('Tide'), /Low|Rising|High/);
    // The ones of the bots.
    const [aim] = (await me.roll('Aim')).values;
    assert.ok(aim !== null && aim >= 6 && aim <= 18, `The aim is ${aim}`);
    assert.equal((await me.roll('Bolts')).values.length, 4);
    // The one that writes sees what the one that reads rolls.
    await me.open('Road.md', 'live', 'split');
    await me.panelsAgree('Road.md');
    await me.roll('Rope');
    assert.match(await me.text('Rope'), /(Yes|No)$/);
    const { values } = await me.roll('Pulls', { watch: true });
    assert.equal((await me.text('Pulls')).match(/Pull(?!s)|Slip/g)?.length, 1 + Math.floor(((values[0] ?? 0) - 1) / 2));
    await me.panelsAgree('Road.md');
    await me.close();
  },

  async 'the ford: three successes before three failures, with the sheet of the party pinned'() {
    await me.open('Party.md', 'read', 'tab');
    await me.pin(true);
    let [good, bad] = [0, 0];
    for (let i = 0; good < 3 && bad < 3; i++) {
      const [value] = (await me.roll(['Tracking', 'Lifting', 'Knife'][i % 3])).values;
      assert.ok(value !== null);
      if (value >= 4) good++;
      else bad++;
    }
    await me.rollAll(3);
    await me.roll('Brave');
    await me.roll('Pocket');
    await me.roll('Prayer');
    await me.rollWith('Sneaking', 'Roll without advantage or disadvantage');
    // A pinned tab stays: another note opens beside it.
    await me.open('Tables.md', 'read');
    await me.close();
    await me.goTo('Party.md');
    await me.pin(false);
    await me.turn();
    await me.roll('Shooting');
    await me.turn();
    await me.close();
    await me.reopen();
  },

  async 'the camp: lists, blocks of text and people with a tag'() {
    await me.open('Camp.md', 'live');
    for (const name of ['Rumor', 'Room', 'Guest', 'Wants', 'First watch', 'Second watch', 'Rumors']) await me.roll(name);
    await me.table('Rumor', 'Open Rumors');
    await me.turn();
    await me.roll('Guest');
    await me.roll('Room');
    await me.rerollNote();
    await me.turn();
    await me.atCursor('dice: 1d12|label(First', 'roll-here');
    await me.atCursor('dice: 1d12+1', 'details-here');
  },

  async 'the lantern: the dialog and the tray'(night) {
    await me.open('Camp.md', 'read');
    await me.dialog(['2d6+3', '1d20', '1d2!|coin(+-)']);
    await me.tray();
    await me.template('Savage Worlds');
    await me.trayBuild(['d8', 'Wild die'], /^wild\(1d8!+, 1d6!+\)$/);
    await me.trayRoll('4d6dl1', true);
    await me.save('3d8+1', `Lamp ${night}`);
    await me.cards();
    await me.filter();
    await me.sessions();
    await me.trayRoll('[[Tables#Weather]]');
  },

  async 'the bell: a fight, with rolls that are edited, taken back and shown to the players'() {
    await me.open('Fight.md', 'read');
    await me.rollAll(5);
    speeds.push(await me.hurry('Claw', 25));
    await me.roll('Toll of the bell');
    const was = await me.text('Toll of the bell');
    await me.edit('Toll of the bell', 'more');
    const more = await me.text('Toll of the bell');
    await me.edit('Toll of the bell', 'die');
    await me.undo('Toll of the bell', more);
    await me.undo('Toll of the bell', was);
    await me.roll('Blow');
    await me.roll('Lamp oil', { watch: true });
    // The Hunger dice have a color of their own. In a function only a die can be rolled again: there is no one more.
    await me.roll('Thirst', { watch: true });
    const thirst = await me.text('Thirst');
    await me.edit('Thirst', 'die');
    await me.undo('Thirst', thirst);
    await me.rollWith('Fear', 'Roll with disadvantage');
    await me.showInHistory('Fear');
    await me.turn();
    await me.players('dice: 1d100');
    await me.turn();
    await me.rerollNote();
    await me.rollAll(5);
  },

  async 'the ledger: rolls that write in the note'(night) {
    const n = `n${night}`;
    await me.open('Log.md', 'live');
    await me.write(`Night ${n}: \`dice+: 1d20+3|label(Vow ${n})\` and \`dice-mod: 2d6+1|label(Debt ${n})\` and \`dice: 1d8+1|label(Coins ${n})\` and \`dice-mod: 1d12|label(Hour ${n})\``);
    await me.roll(`Vow ${n}`);
    await me.noteHas(new RegExp(`Vow ${n}\\).*→.*and .dice-mod`));
    await me.edit(`Vow ${n}`, 'more');
    await me.roll(`Vow ${n}`);
    await me.mod(`Debt ${n}`, `dice-mod: 2d6+1|label(Debt ${n}`, true);
    await me.mod(`Debt ${n}`, `dice-mod: 2d6+1|label(Debt ${n}`, false);
    await me.roll(`Coins ${n}`);
    await me.replace(`Coins ${n}`, `dice: 1d8+1|label(Coins ${n}`);
    await me.command('write-dice-mod', new RegExp(`Night ${n}(?!.*dice-mod)`), true);
    await me.command('write-dice-mod', new RegExp(`Night ${n}(?!.*dice-mod)`));
    await me.dialog(['3d4+2'], 'Insert roll');
    // The nights before this one wrote the same, so only what is after its name counts.
    await me.noteHas(new RegExp(`Night ${n}:[^]*dice: 3d4\\+2`));
    await me.dialog(['5d4'], 'Insert result');
    await me.trayRoll('1d10+7');
    await me.command('insert-last', new RegExp(`Night ${n}:[^]*1d10\\+7`));
    await me.rename('Log.md', `Log of ${n}.md`);
    await me.turn();
    await me.roll(`Vow ${n}`);
    await me.rename(`Log of ${n}.md`, 'Log.md');
  },

  async 'the light: the buttons of the other games, and the rolls written to a note'() {
    await me.tray();
    await me.trayMenu('Write the rolls to a note');
    for (const [game, formulas] of [['D&D', ['1d20+5', '8d6']], ['Call of Cthulhu', ['1d100<=55']], ['Genesys', ['2g1y2p']]] as const) {
      await me.template(game);
      for (const formula of formulas) await me.trayRoll(formula);
    }
    await me.template('Vampire (V5)');
    await me.trayBuild(['Normal die', 'Normal die', 'Normal die', 'Hunger die', 'Difficulty', 'Difficulty'], 'hunger(2d10>=6, 1d10>=6, 2)');
    // With so many dice, it has only one end.
    assert.deepEqual((await me.trayRoll('hunger(1d10, 100d10)')).notes, ['Messy critical']);
    await me.logHas('hunger(1d10, 100d10)');
    await me.template('Basic');
    await me.trayBuild(['d6', 'd6', 'd4', 'back', '+1', '+1', '-1'], '2d6+1');
    await me.trayMenu('Write the rolls to a note');
    await me.logHas('2d6+1');
    await me.api();
  },
};

const scene = (name: string, work: () => Promise<void>): void => {
  test(name, async (t) => {
    if (broken) {
      t.skip('A step before it failed.');
      return;
    }
    broken = true;
    await work();
    broken = false;
  });
};

for (let night = 1; night <= NIGHTS; night++) {
  for (const [name, play] of Object.entries(SCENES)) {
    if (!name.includes(SCENE)) continue;
    scene(`night ${night}, ${name}`, async () => {
      await play(night);
      await chatter();
      await me.historyIsWhole();
    });
  }
  scene(`night ${night}, the end: nothing is left open, and no other note changed`, async () => {
    const rest = await me.rest();
    rests.push(rest);
    assert.deepEqual([rest.views, rest.running], [0, 0]);
    for (const [path, text] of still) assert.equal(await me.noteText(path), text, path);
  });
}

if (SCENE === '') scene('after a break: what was saved is there, and the table goes on', async () => {
  // The rolls of all the forms, whole: their dice, what they say, and how the rows of their tables were picked.
  const had = await app.eval<{ formula: string; roll?: { picks?: { by: unknown }[] } }[]>(`JSON.parse(JSON.stringify(${plugin}.history))`);
  const ways = JSON.stringify(had.map((e) => e.roll?.picks?.map(({ by }) => by)));
  for (const way of ['{"count":"1d4+1"}', '"cell"', '"row"']) assert.ok(ways.includes(way), `No roll has ${way}`);
  for (const form of ['hunger(', '|xy', 'lookup=', '4#1d20']) assert.ok(had.some(({ formula }) => formula.includes(form)), `No roll has ${form}`);
  await me.restart();
  assert.deepEqual(await app.eval(`JSON.parse(JSON.stringify(${plugin}.history))`), had);
  await me.tray();
  assert.ok((await me.texts(`${PANEL} .flex-dice-roller-roller__saved button`)).includes('Lamp 1'));
  await me.open('Log.md', 'read');
  // A `dice+:` keeps its result in the note.
  assert.match(await me.text('Vow n1'), /→ .*\d/);
  await me.roll('Vow n1');
  await me.open('Fight.md', 'live');
  await me.rollAll(5);
});

scene('on a phone, at the same table', async () => {
  await me.phone();
});

scene('the window is not slower or fuller than at the start', async () => {
  console.log(`seed ${SEED}, ${me.steps.length} steps`);
  console.table(rests.map((r, i) => ({ night: i + 1, ...r, heap: `${(r.heap / 1048576).toFixed(1)} MB`, 'ms for a click': speeds[i]?.toFixed(1) })));
  if (rests.length < 3 || SCENE !== '') return;
  // The first night has what is only loaded once.
  const [, first, ...rest] = rests;
  const last = rest[rest.length - 1];
  const nights = rest.length;
  assert.ok(last.heap < first.heap * 1.15 + nights * 1048576, 'The memory grows at each night.');
  assert.ok(last.nodes < first.nodes * 1.15 + nights * 200 + last.closed * 1500, 'What is drawn grows at each night.');
  assert.ok(last.listeners < first.listeners * 1.15 + nights * 50 + last.closed * 1000, 'What listens to the window grows at each night.');
  assert.ok(speeds[speeds.length - 1] < Math.max(50, speeds[1] * 2), 'A click gets slower.');
});
