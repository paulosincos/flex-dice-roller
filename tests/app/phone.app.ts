// What a phone does with the dice: where they stop, where they are too slow, and how a roll gets into a note without a backtick.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

const plugin = `app.plugins.plugins['flex-dice-roller']`;
const PANEL = '.flex-dice-roller-history';
const ROLL = '.workspace-leaf.mod-active .markdown-preview-view .flex-dice-roller-roll';
const LINES = Array.from({ length: 40 }, (_, i) => `Line ${i}: \`dice: 4d6+1d20\``).join('\n\n');
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

let app: Obsidian;
before(async () => {
  app = await Obsidian.start({ data: { dice3d: 'on', showFormula: true, version: 4 }, notes: { 'long.md': `${LINES}\n`, 'first.md': 'A `dice: 2d6+3`\n\nB `dice: 2d6+3|label(Attack)`\n\nC `dice: 2d6+3|paren`\n\nD `dice: 2d6+3|noform`\n', 'write.md': 'Before\n', 'capital.md': '`Dice: 7d1`\n\n`Dice+: 5d1`\n\n`DICE: 1d1`\n' } });
  await app.phone(true);
});
after(() => app?.close());

const landed = () => app.until(`!${plugin}.tray.flying`);
/** The roller and the note beside the tray, of which an iPhone leaves a part in sight. */
const sides = () => app.eval<{ from: number; to: number; left: number; right: number }>(`(() => { const c = document.querySelector('.flex-dice-roller-tray'); const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height); let from = c.width, to = -1; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (data[(y * c.width + x) * 4 + 3] > 200) { from = Math.min(from, x); to = Math.max(to, x); } const k = c.getBoundingClientRect().width / c.width; const { left, right } = document.querySelector('${PANEL} .flex-dice-roller-roller').getBoundingClientRect(); return { from: from * k, to: to * k, left, right }; })()`);
/** From where to where the dice at rest go, down the window. */
const dice = () => app.eval<{ top: number; bottom: number }>(`(() => { const c = document.querySelector('.flex-dice-roller-tray'); const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height); let top = -1, bottom = -1; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (data[(y * c.width + x) * 4 + 3] > 200) { if (top < 0) top = y; bottom = y; break; } const k = c.getBoundingClientRect().height / c.height; return { top: top * k, bottom: bottom * k }; })()`);
const box = (selector: string) => app.eval<{ top: number; bottom: number }>(`(() => { const { top, bottom } = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { top, bottom }; })()`);
const openTray = async () => {
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:open-history')`);
  await app.until(`(() => { const r = document.querySelector('${PANEL}')?.getBoundingClientRect(); return !!r && r.width > 0 && r.right <= innerWidth + 1; })()`);
  await sleep(500);
};
const shutTray = async () => {
  await app.eval(`app.workspace.rightSplit.collapse()`);
  await sleep(500);
};

beforeEach(async () => {
  await app.eval(`(${plugin}.tray.stop(), document.querySelectorAll('.notice').forEach((n) => n.click()))`);
});

test('a roll of the history stops its dice above the roller, as one of the roller does', async () => {
  await app.note('write.md');
  await openTray();
  // One line of dice, and two.
  for (const [formula, name] of [['1d6+1d8', 'one'], ['1d8+1d20+1d6+1d4+1d100+4d6', 'two']]) {
    await app.eval(`${plugin}.rollEntry({ id: 'x', formula: '${formula}', notation: 'roll20', at: 0 })`);
    await app.eval(`${plugin}.tray.stop()`);
    await app.click(`${PANEL} .flex-dice-roller-card__again`);
    await app.until(`${plugin}.tray.flying`);
    await landed();
    await sleep(250);
    await app.screenshot(`phone-again-${name}`);
    const [at, roller] = [await dice(), await box(`${PANEL} .flex-dice-roller-roller`)];
    assert.ok(at.top > 0 && at.bottom <= roller.top, `${name}: ${JSON.stringify([at, roller])}`);
    const { from, to, left, right } = await sides();
    assert.ok(from >= left && to <= right, `${name}: ${JSON.stringify([from, to, left, right])}`);
    await app.eval(`${plugin}.tray.stop()`);
  }
  await shutTray();
});

test('a roll at the bottom of a note throws its dice above the bar of Obsidian', async () => {
  await app.note('long.md');
  const bar = await box('.mobile-navbar');
  const tops = await app.eval<number[]>(`[...document.querySelectorAll('${ROLL}')].map((e) => e.getBoundingClientRect().top)`);
  // Over the bar with no room for the dice under it, and the middle of the note.
  for (const [name, want] of [['low', bar.top - 45], ['middle', 420]] as const) {
    const i = tops.reduce((best, top, at) => (Math.abs(top - want) < Math.abs(tops[best] - want) ? at : best), 0);
    await app.eval(`void document.querySelectorAll('${ROLL}')[${i}].click()`);
    await app.until(`${plugin}.tray.flying`);
    await landed();
    await sleep(250);
    await app.screenshot(`phone-note-${name}`);
    const at = await dice();
    // Its first line, where it was at the click: a result with many signs goes on to a second one, after the dice know where to stop.
    const roll = await app.eval<{ top: number; bottom: number }>(`(() => { const { top, bottom } = document.querySelectorAll('${ROLL}')[${i}].getClientRects()[0]; return { top, bottom }; })()`);
    assert.ok(at.bottom <= bar.top, `${name}: ${JSON.stringify([at, bar])}`);
    assert.ok(at.bottom <= roll.top || at.top >= roll.bottom, `${name}: ${JSON.stringify([at, roll])}`);
    await app.eval(`${plugin}.tray.stop()`);
  }
});

test('the formula stays while the dice of the first roll are in the air', async () => {
  await app.note('first.md');
  const during = async (i: number) => {
    await app.eval(`(${plugin}.tray.stop(), document.querySelectorAll('${ROLL}')[${i}].click())`);
    await app.until(`${plugin}.tray.flying`);
    if (i === 0) await app.screenshot('phone-first');
    return app.eval<string>(`document.querySelectorAll('${ROLL}')[${i}].textContent`);
  };
  const seen: string[] = [];
  for (const i of [0, 1, 2, 3]) seen.push((await during(i)).trim());
  assert.deepEqual(seen, ['2d6+3…', 'Attack…', '… (2d6+3)', '…']);
  // The next one has what was there.
  assert.match(await during(0), /^2d6\+3.*→ \d+$/);
});

test('a formula of the dice tray goes into the note, with the backticks', async () => {
  await app.note('write.md', 'live');
  await app.eval(`(() => { const { editor } = app.workspace.activeEditor; editor.setCursor({ line: 0, ch: 6 }); })()`);
  await openTray();
  const item = `[...document.querySelectorAll('.menu .menu-item')].find((e) => e.textContent.includes('Insert this formula in the note'))`;
  const more = async () => {
    await app.click(`${PANEL} .flex-dice-roller-head__row > .clickable-icon`);
    await app.until(`!!${item}`);
    await sleep(300);
    return app.eval<boolean>(`${item}.classList.contains('is-disabled')`);
  };
  const type = (text: string) => app.eval(`(() => { const i = document.querySelector('${PANEL} .flex-dice-roller-input'); i.value = '${text}'; i.dispatchEvent(new Event('input')); })()`);
  const shut = () => app.eval(`(document.querySelector('.menu')?.remove(), void document.querySelector('.suggestion-bg, .menu-bg')?.remove())`);
  await type('');
  assert.equal(await more(), true);
  await shut();
  await type('2d6+3');
  assert.equal(await more(), false);
  await app.screenshot('phone-insert');
  await app.eval(`${item}.click()`);
  await app.until(`app.workspace.getMostRecentLeaf().view.editor.getValue().startsWith('Before\`dice: 2d6+3\` ')`);
  // The tray went away, and the code is already a roll.
  await app.until(`!!document.querySelector('.cm-content .flex-dice-roller-roll')`);
  await sleep(500);
  await app.screenshot('phone-inserted');
  assert.equal(await app.eval(`app.workspace.rightSplit.collapsed`), true);
});

test('the docs open from the menu of the dice tray, which stays inside the screen', async () => {
  await openTray();
  // The line on top of the cards has only the two buttons that it had.
  assert.equal(await app.eval(`document.querySelectorAll('${PANEL} .flex-dice-roller-head__row > *').length`), 2);
  await app.click(`${PANEL} .flex-dice-roller-head__row > .clickable-icon`);
  const item = `[...document.querySelectorAll('.menu .menu-item')].find((e) => e.textContent === 'Documentation')`;
  await app.until(`!!${item}`);
  await sleep(500);
  await app.screenshot('phone-docs');
  const out = await app.eval<string[]>(`[...document.querySelectorAll('.menu .menu-item')].filter((e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return left < 0 || right > innerWidth || top < 0 || bottom > innerHeight; }).map((e) => e.textContent)`);
  assert.deepEqual(out, []);
  await app.eval(`(window.realOpen = window.open, window.open = (url) => { window.went = url; return null; }, ${item}.click(), void (window.open = window.realOpen))`);
  assert.equal(await app.eval(`window.went`), 'https://paulosincos.github.io/flex-dice-roller/');
  await shutTray();
});

test('a roll of a note shows as new when the dice tray opens after it', async () => {
  await app.note('first.md');
  await app.eval(`document.querySelectorAll('${ROLL}')[0].click()`);
  await landed();
  await sleep(1500);
  await openTray();
  assert.deepEqual(await app.eval(`[...document.querySelectorAll('${PANEL} .flex-dice-roller-card')].flatMap((e, i) => (e.matches('.is-entering') ? [i] : []))`), [0]);
  await app.screenshot('phone-entering');
  await sleep(1200);
  await shutTray();
  await openTray();
  assert.equal(await app.eval(`document.querySelectorAll('${PANEL} .is-entering').length`), 0);
  await shutTray();
});

test('a capital at the start, as the keyboard of a phone writes it, is a roll too', async () => {
  await app.note('capital.md');
  assert.equal(await app.eval(`document.querySelectorAll('${ROLL}').length`), 2);
  await app.eval(`document.querySelectorAll('${ROLL}')[1].click()`);
  await landed();
  await app.until(`app.vault.adapter.read('capital.md').then((t) => t.includes('\`Dice+: 5d1 → '))`);
});

test('dice that are too slow twice in a row stop on this device, and a person can have them back', async () => {
  await app.note('write.md');
  const stopped = () => app.eval<boolean>(`${plugin}.diceStopped()`);
  /** Rolls with pictures that come only each `ms`. */
  const roll = async (ms: number) => {
    await app.eval(`void (window.realFrame ??= window.requestAnimationFrame, window.requestAnimationFrame = ${ms} ? (f) => setTimeout(() => f(performance.now()), ${ms}) : window.realFrame)`);
    await app.eval(`void ${plugin}.rollEntry({ id: 'x', formula: '2d6', notation: 'roll20', at: 0 })`);
    await app.until(`${plugin}.tray.flying`);
    await landed();
    await app.eval(`${plugin}.tray.stop()`);
  };
  // One slow throw alone does not count.
  for (const ms of [200, 0, 200]) await roll(ms);
  assert.equal(await stopped(), false);
  await roll(200);
  assert.equal(await stopped(), true);
  await app.eval(`void (window.requestAnimationFrame = window.realFrame)`);
  await sleep(300);
  await app.screenshot('phone-slow');
  // The result only shows, and the choice in the settings is the same: other devices follow it.
  const count = await app.eval<number>(`${plugin}.history.length`);
  await app.eval(`${plugin}.rollEntry({ id: 'x', formula: '2d6', notation: 'roll20', at: 0 })`);
  assert.deepEqual(await app.eval(`[${plugin}.tray.flying, ${plugin}.history.length, ${plugin}.settings.dice3d]`), [false, count + 1, 'on']);
  // The settings say so, with the way back.
  await app.eval(`void (app.setting.open(), app.setting.openTabById('flex-dice-roller'))`);
  const row = `[...app.setting.activeTab.containerEl.querySelectorAll('.setting-item')].find((e) => e.querySelector('.setting-item-name')?.textContent === 'Throw 3D dice')`;
  await app.until(`!!${row}`);
  await app.eval(`${row}.scrollIntoView({ block: 'center' })`);
  await sleep(300);
  await app.screenshot('phone-stopped');
  await app.eval(`${row}.querySelector('button').click()`);
  assert.deepEqual(await app.eval(`[${plugin}.diceStopped(), !!${row}.querySelector('.flex-dice-roller-stopped, button')]`), [false, false]);
  await app.eval(`app.setting.close()`);
  // The answer of a person stays.
  for (const ms of [200, 200, 200]) await roll(ms);
  assert.equal(await stopped(), false);
  await app.eval(`void (window.requestAnimationFrame = window.realFrame)`);
});

test('nothing failed in the console', () => assert.deepEqual(app.errors, []));
