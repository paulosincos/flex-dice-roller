// What other plugins use: the API, its events, and the place of Dice Roller.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

let app: Obsidian;
const plugin = `app.plugins.plugins['flex-dice-roller']`;
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
interface Answer {
  ok: boolean;
  error?: string;
  total: number | null;
  results: { label: string | null; value: number | null; text: string }[];
  text: string;
  breakdown: string;
  highlight: string | null;
}
const roll = (formula: string, options = '') => app.eval<Answer>(`FlexDiceRoller.roll(${JSON.stringify(formula)}${options && `, ${options}`})`);
const size = () => app.eval<number>(`${plugin}.history.length`);

before(async () => {
  app = await Obsidian.start({
    notes: { 'hero.md': '---\nstrength: 7\n---\n\n| d2 | Prize |\n| --- | --- |\n| 1 | Gold |\n| 2 | Gold |\n^prizes\n', 'empty.md': 'x\n' },
  });
  await app.eval(`void (window.rolled = [], app.workspace.on('flex-dice-roller:rolled', (e) => window.rolled.push(e)))`);
});
after(() => app?.close());

test('a script rolls, and nothing goes to the history unless it asks', async () => {
  const { ok, total, results, text, breakdown, highlight } = await roll('2d6+3');
  assert.ok(ok);
  assert.ok(total !== null && total >= 5 && total <= 15);
  assert.deepEqual(results, [{ label: null, value: total, text: String(total) }]);
  assert.equal(text, String(total));
  assert.match(breakdown, new RegExp(`\\[\\d, \\d\\]\\+3 → ${total}`));
  assert.ok(highlight === null || ['max', 'min', 'mixed'].includes(highlight));
  assert.equal(await size(), 0);
  assert.equal((await roll('1d1+strength', `{ source: 'hero.md' }`)).total, 8);
  assert.match((await roll('[[hero#^prizes]]', `{ source: 'hero.md' }`)).text, /Gold/);
  assert.equal((await roll('2d1', `{ history: true, label: 'Two' }`)).total, 2);
  assert.equal(await size(), 1);
  assert.deepEqual(await app.eval(`window.rolled.map(({ formula, label, total, ok }) => ({ formula, label, total, ok }))`), [{ formula: '2d1', label: 'Two', total: 2, ok: true }]);
  // Dice in the air: the answer comes when they stop.
  const from = Date.now();
  await app.eval(`void (${plugin}.settings.dice3d = 'all')`);
  await roll('1d20', '{ dice3d: true }');
  assert.ok(Date.now() - from > 500);
  await app.eval(`void (${plugin}.settings.dice3d = 'off')`);
});

test('what cannot be rolled is an answer, and never an exception', async () => {
  for (const wrong of ['2d', '', 'nothing here', '1d6+[[Not there]]']) {
    const { ok, error } = await roll(wrong);
    assert.equal(ok, false, wrong);
    assert.ok(error, wrong);
  }
  assert.match((await roll('1d6', `{ notation: 'none' }`)).error ?? '', /none/);
  assert.equal((await app.eval<Answer>('FlexDiceRoller.roll(undefined)')).ok, false);
  assert.deepEqual(await app.eval(`FlexDiceRoller.check('1d20+2')`), { ok: true });
  assert.equal(await app.eval(`FlexDiceRoller.check('1d20+').ok`), false);
  assert.equal(await app.eval('Object.keys(FlexDiceRoller).join()'), 'roll,check,render');
});

test('a script draws a roll that can be clicked, until its component goes', async () => {
  await app.eval(`(async () => {
    const box = document.body.createDiv({ cls: 'drawn' });
    box.setAttribute('style', 'position: fixed; top: 100px; left: 100px; z-index: 99; background: white; padding: 10px;');
    window.owner = new (Object.getPrototypeOf(Object.getPrototypeOf(${plugin}.constructor)))();
    window.owner.load();
    await FlexDiceRoller.render(box, '2d1+strength', { source: 'hero.md', component: window.owner });
  })()`);
  await app.click('.drawn .flex-dice-roller-roll');
  await app.until(`document.querySelector('.drawn .flex-dice-roller-result')?.textContent.trim() === '9'`);
  await app.eval(`window.owner.unload()`);
});

test('it is in the place of Dice Roller only while that is not there and somebody needs it', async () => {
  const there = () => app.eval<boolean>(`(${plugin}.lookAround(), window.DiceRoller !== undefined)`);
  assert.equal(await there(), false);
  await app.eval(`void (window.told = 0, app.workspace.on('dice-roller:loaded', () => window.told++), app.plugins.enabledPlugins.add('initiative-tracker'), app.plugins.plugins['initiative-tracker'] = {})`);
  assert.equal(await there(), true);
  assert.equal(await app.eval('window.told'), 1);
  assert.equal(await app.eval(`Object.keys(DiceRoller).join()`), 'getRoller,getRollerSync,getRollerString,registerSource');
  const result = await app.eval<{ first: number; again: number; heard: number }>(`(() => { const r = DiceRoller.getRoller('1d20+-1', 'statblock'); let heard = NaN; const first = r.result; r.on('new-result', () => (heard = r.result)); const again = r.rollSync(); return { first, again, heard }; })()`);
  assert.ok(result.first >= 0 && result.first <= 19);
  assert.equal(result.again, result.heard);
  assert.equal(await app.eval(`DiceRoller.getRollerSync('3').isStatic`), true);
  assert.equal(await app.eval(`DiceRoller.getRollerSync('goblins')`), null);
  assert.equal(await app.eval(`DiceRoller.getRollerString('1d20+5', 'x')`), '1d20+5|diceroller');
  // Dice Roller is turned on, and has the place; it is turned off, and takes its own away.
  await app.eval(`void (window.theirs = {}, window.DiceRoller = window.theirs, app.plugins.enabledPlugins.add('obsidian-dice-roller'))`);
  assert.equal(await there(), true);
  assert.equal(await app.eval('window.DiceRoller === window.theirs'), true);
  await app.eval(`void (delete window.DiceRoller, app.plugins.enabledPlugins.delete('obsidian-dice-roller'))`);
  assert.equal(await there(), true);
  // Turned off in the settings.
  await app.eval(`void (${plugin}.settings.standIn = false)`);
  assert.equal(await there(), false);
  await app.eval(`void (${plugin}.settings.standIn = true)`);
  assert.equal(await there(), true);
  await app.eval(`void app.plugins.enabledPlugins.delete('initiative-tracker')`);
  assert.equal(await there(), false);
});

test('a plugin that listens and breaks does not stop a roll, and nothing stays when this one goes', async () => {
  await app.eval(`void app.workspace.on('flex-dice-roller:rolled', () => { throw new Error('A listener broke.'); })`);
  const count = await size();
  assert.equal((await roll('3d1', '{ history: true }')).total, 3);
  assert.equal(await size(), count + 1);
  await sleep(100);
  await app.eval(`app.plugins.disablePlugin('flex-dice-roller')`);
  assert.equal(await app.eval('window.FlexDiceRoller === undefined && window.DiceRoller === undefined'), true);
});
