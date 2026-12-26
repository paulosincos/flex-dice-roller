// What 0.3 brought: results that fit, the history in a file of its own, table ranges, and undo.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

let app: Obsidian;
const OLD = [
  { formula: '1d20+5', total: '22', breakdown: '[17]+5', at: 1760000000000, notation: 'roll20', source: 'rolls.md' },
  { formula: 'repeat(6, 4d6dl1)', total: '12, 13, 9, 15, 8, 11', breakdown: '[1d, 4, 4, 4], [5, 5, 3, 2d], [3, 3, 3, 1d], [5, 5, 5, 5d], [2, 2, 4, 1d], [6, 3, 2, 1d]', at: 1750000000000 },
];
before(async () => {
  app = await Obsidian.start({ data: { showFormula: true, modFormula: false, history: OLD } });
});
after(() => app?.close());

const plugin = `app.plugins.plugins['flex-dice-roller']`;
const READ = '.markdown-preview-view .flex-dice-roller-roll';
const LIVE = '.cm-content .flex-dice-roller-roll';
const CARD = '.flex-dice-roller-card';
const file = (name: string) => join(app.pluginFolder, name);
const rolls = () => app.eval<number>(`${plugin}.history.length`);
/** The place of the roll whose text starts with `text` in the page. */
const at = async (selector: string, text: string): Promise<number> => {
  const texts = await app.eval<string[]>(`[...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => e.textContent)`);
  const found = texts.findIndex((t) => t.startsWith(text));
  assert.ok(found >= 0, `${text} in ${texts.join(' | ')}`);
  return found;
};
const noteText = () => app.eval<string>(`app.vault.adapter.read('results.md')`);
/** The elements that are wider than what holds them, by more than the padding of a line. */
const overflowing = (inside: string, holder: string) =>
  app.eval<string[]>(`(() => {
    const box = document.querySelector(${JSON.stringify(holder)}).getBoundingClientRect();
    return [...document.querySelectorAll(${JSON.stringify(inside)})].filter((e) => e.getBoundingClientRect().right > box.right + parseFloat(getComputedStyle(e).paddingRight) + 1.5).map((e) => e.textContent.slice(0, 60) + ' by ' + (e.getBoundingClientRect().right - box.right) + ', padding ' + getComputedStyle(e).paddingRight);
  })()`);

test('the history of 0.2.0 goes to its own file, and the settings are read', async () => {
  const stored = JSON.parse(readFileSync(file('history.json'), 'utf8')) as { entries: { formula: string }[] };
  assert.deepEqual(stored.entries.map((e) => e.formula), OLD.map((e) => e.formula));
  assert.equal('history' in (JSON.parse(readFileSync(file('data.json'), 'utf8')) as object), false);
  const { showRolls, modRolls } = await app.eval<Record<string, boolean>>(`${plugin}.settings`);
  assert.deepEqual([showRolls, modRolls], [true, false]);
  await app.eval(`Object.assign(${plugin}.settings, { showFormula: false, showRolls: false, modFormula: true, modRolls: true }), ${plugin}.saveSettings()`);
});

test('rolls stay inside the page, in both modes, on a computer and on a phone', async () => {
  // The phone first: a check that fails leaves the computer for the tests after it.
  const wide: string[][] = [];
  for (const phone of [true, false]) {
    await app.phone(phone);
    for (const mode of ['read', 'live'] as const) {
      await app.rolled('results.md', mode);
      const selector = mode === 'read' ? READ : LIVE;
      wide.push(await overflowing(selector, mode === 'read' ? '.markdown-preview-sizer' : '.cm-content'));
      await app.screenshot(`results-${mode}${phone ? '-phone' : ''}`);
    }
  }
  assert.deepEqual(wide, [[], [], [], []]);
});

test('in Live Preview the cursor gets before and after a roll of several lines', async () => {
  await app.rolled('results.md', 'live');
  const { rows, start, end, before, after } = await app.eval<Record<string, number>>(`(() => {
    const { cm } = app.workspace.activeEditor.editor;
    const text = cm.state.doc.toString();
    const code = 'dice: each({1d20+5[Attack], 2d6+3[Damage]})|form';
    const start = text.indexOf(code) - 1;
    const end = start + code.length + 2;
    const el = [...document.querySelectorAll('${LIVE}')].find((e) => e.textContent.startsWith('each('));
    const rects = [...el.getClientRects()];
    const last = rects[rects.length - 1];
    const first = rects[0];
    return {
      rows: rects.length, start, end,
      before: cm.posAtCoords({ x: first.left - 2, y: first.top + first.height / 2 }, false),
      after: cm.posAtCoords({ x: last.right + 30, y: last.top + last.height / 2 }, false),
    };
  })()`);
  assert.ok(rows > 1, 'the roll is in more than one line');
  assert.deepEqual([before, after], [start, end]);
});

test('a row, a gap and a wrong table: shown, warned about and kept in the history', async () => {
  await app.rolled('results.md');
  await app.click(READ, await at(READ, '1 → no row'));
  await app.until(`${plugin}.history[0].formula === '[[#Gap]]'`);
  const wrong = await app.eval<number>(`[...document.querySelectorAll('${READ}')].findIndex((e) => e.querySelector('.flex-dice-roller-warning'))`);
  assert.ok(wrong >= 0);
  await app.click(READ, wrong);
  await app.until(`[...document.querySelectorAll('.notice')].some((n) => n.textContent.includes('Two rows include 2'))`);
  await app.until(`${plugin}.history[0].formula === '[[#Wrong]]'`);
});

for (const mode of ['read', 'live'] as const) {
  test(`dice-mod writes the roll and Undo takes it back, in ${mode} mode`, async () => {
    await app.rolled('results.md', mode);
    const before = await noteText();
    const selector = mode === 'read' ? READ : LIVE;
    await app.click(selector, await at(selector, '2d1'));
    await app.until(`!!document.querySelector('.flex-dice-roller-undo')`);
    await app.until(`app.vault.adapter.read('results.md').then((t) => t.includes(${JSON.stringify('2d1 → \\[1, 1\\] → 2')}))`);
    await app.screenshot(`undo-${mode}`);
    await app.click('.flex-dice-roller-undo');
    await app.until(`app.vault.adapter.read('results.md').then((t) => t === ${JSON.stringify(before)})`);
    await app.until(`${plugin}.history[0].formula === '2d1' && ${plugin}.history[0].undone === true`);
    await app.eval(`document.querySelectorAll('.notice').forEach((n) => n.click())`);
  });
}

test('on a phone the button of Undo is not under an older notice', async () => {
  await app.phone(true);
  await app.rolled('results.md');
  const wrong = await app.eval<number>(`[...document.querySelectorAll('${READ}')].findIndex((e) => e.querySelector('.flex-dice-roller-warning'))`);
  await app.eval(`${plugin}.warned.clear()`);
  await app.click(READ, wrong);
  await app.click(READ, await at(READ, '3d1+1'));
  await app.until(`!!document.querySelector('.flex-dice-roller-undo')`);
  await app.click('.flex-dice-roller-undo');
  await app.until(`${plugin}.history[0].formula === '3d1+1' && ${plugin}.history[0].undone === true`);
  await app.phone(false);
});

test('the cards fit in a sidebar of 300 px, open and close, and never roll by themselves', async () => {
  await app.eval(`(async () => {
    for (const [f, n] of [['repeat(50, 1d20)', 'roll20'], ['2g1y1p', 'narrative'], ['60d6', 'roll20'], ['each({1d20+5[Attack], 2d6+3[Damage]})', 'roll20'], ['repeat(6, 4d6dl1)', 'roll20']]) await ${plugin}.rollEntry({ id: 'x', formula: f, notation: n, at: 0 });
    await app.commands.executeCommandById('flex-dice-roller:open-history');
    app.workspace.rightSplit.expand();
    app.workspace.rightSplit.setSize(300);
  })()`);
  await app.until(`document.querySelectorAll('${CARD}').length > 5 && document.querySelector('.flex-dice-roller-history').getBoundingClientRect().width > 200`);
  const count = await rolls();
  assert.deepEqual(await overflowing(`${CARD} *`, '.flex-dice-roller-list'), []);
  await app.screenshot('history');
  for (const card of [0, 1, 2]) await app.click(`${CARD} .flex-dice-roller-card__formula`, card);
  assert.equal(await app.eval(`document.querySelectorAll('${CARD}.is-open').length`), 3);
  assert.deepEqual(await overflowing(`${CARD} *`, '.flex-dice-roller-list'), []);
  await app.screenshot('history-open');
  // The focus stays on the card, so the keyboard closes it.
  await app.key('Enter', { text: '\r' });
  assert.equal(await app.eval(`document.querySelectorAll('${CARD}.is-open').length`), 2);
  assert.equal(await rolls(), count);
  await app.click(`${CARD}__again`, 0);
  await app.until(`${plugin}.history.length === ${count + 1}`);
  await app.eval(`document.body.classList.contains('theme-light') ? document.body.classList.replace('theme-light', 'theme-dark') : document.body.classList.replace('theme-dark', 'theme-light')`);
  await app.screenshot('history-other-theme');
});

test('the dialog shows each result with its dice', async () => {
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:roll')`);
  await app.until(`!!document.querySelector('.flex-dice-roller-modal')`);
  await app.key('Enter', { text: '\r' });
  await app.until(`!!document.querySelector('.flex-dice-roller-modal .flex-dice-roller-detail')`);
  await app.screenshot('dialog');
  await app.key('Escape');
});

test('what another device writes is joined', async () => {
  const stored = JSON.parse(readFileSync(file('history.json'), 'utf8')) as { entries: object[] };
  const other = { id: 'other', formula: '1d4', at: Date.now() + 1000, old: { total: '3', breakdown: '' } };
  writeFileSync(file('history.json'), JSON.stringify({ ...stored, entries: [other, ...stored.entries] }));
  await app.eval(`${plugin}.rollEntry({ id: 'x', formula: '1d8', notation: 'roll20', at: 0 })`);
  await app.until(`${plugin}.history.some((e) => e.id === 'other') && ${plugin}.history.some((e) => e.formula === '1d8')`);
});

test('nothing failed in the console', () => {
  assert.deepEqual(app.errors, []);
});
