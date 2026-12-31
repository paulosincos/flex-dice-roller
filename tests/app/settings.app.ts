// The tab of the settings: the button that goes back to the original value and the color of the icon; and the check of the vault.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

const plugin = `app.plugins.plugins['flex-dice-roller']`;
const NOTES = 1500;
const LIST = '.flex-dice-roller-review-item';
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

let app: Obsidian;
before(async () => {
  // One in ten needs a look.
  const notes = Object.fromEntries(Array.from({ length: NOTES }, (_, i) => [`many-${String(i).padStart(4, '0')}.md`, `\`dice: ${i % 10 === 0 ? '1d6!' : '1d6'}\` ${'text '.repeat(400)}`]));
  app = await Obsidian.start({ notes });
});
after(() => app?.close());

// The settings may have a window of their own, so they are found by their tab.
const tab = 'app.setting.activeTab.containerEl';
const docs = `[...new Set([document, ${tab}?.ownerDocument].filter(Boolean))]`;
const row = (name: string) => `[...${tab}.querySelectorAll('.setting-item')].find((e) => e.querySelector('.setting-item-name')?.textContent === ${JSON.stringify(name)})`;
const field = (name: string) => `${row(name)}.querySelector('.setting-item-control input:not([type=checkbox])')`;
const write = (name: string, value: string) => app.eval(`(() => { const i = ${field(name)}; i.focus(); i.value = ${JSON.stringify(value)}; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); })()`);
const shown = (name: string) => app.eval<string>(`${field(name)}.value`);
/** What the button to go back says; null when it is not seen. */
const reset = (name: string) => app.eval<string | null>(`(() => { const b = ${row(name)}.querySelector('.flex-dice-roller-reset'); return b && b.getClientRects().length ? b.getAttribute('aria-label') : null; })()`);
const isReset = (name: string, seen: boolean) => `(${row(name)}.querySelector('.flex-dice-roller-reset').getClientRects().length > 0) === ${seen}`;
const goBack = (name: string) => app.eval(`${row(name)}.querySelector('.flex-dice-roller-reset').click()`);
const setting = (key: string) => app.eval(`${plugin}.settings[${JSON.stringify(key)}]`);
const open = async () => {
  await app.eval(`void (app.setting.open(), app.setting.openTabById('flex-dice-roller'))`);
  await app.until(row('Size of the history'));
};

test('what is typed has a button for its original value, only when it is another one', async () => {
  await open();
  const all: [name: string, key: string, other: string, original: string | number][] = [
    ['Seconds on the second screen', 'screenTime', '12', 8],
    ['Default number of dice', 'defaultCount', '3', 1],
    ['Default number of faces', 'defaultFaces', '20', 100],
    ['Size of the history', 'historySize', '900', 500],
    ['Folder for the roll logs', 'logFolder', 'Table', 'Dice rolls'],
    ['Name of each roll log', 'logName', 'Day {date}', 'Rolls {date}'],
  ];
  for (const [name, key, other, original] of all) {
    assert.equal(await reset(name), null, name);
    await write(name, other);
    await app.until(`String(${plugin}.settings.${key}) === ${JSON.stringify(other)}`);
    await app.until(isReset(name, true));
    assert.equal(await reset(name), `Go back to ${original}`);
    if (key === 'historySize') {
      await app.eval(`${row(name)}.scrollIntoView({ block: 'center' })`);
      await app.otherWindow('settings-reset').catch(() => app.screenshot('settings-reset'));
    }
    await goBack(name);
    await app.until(`${plugin}.settings.${key} === ${JSON.stringify(original)} && ${isReset(name, false)}`);
    assert.deepEqual([await shown(name), await reset(name)], [String(original), null]);
  }
  // What cannot be is not saved.
  const TIME = 'Seconds on the second screen';
  await write(TIME, '99');
  assert.equal(await setting('screenTime'), 8);
  assert.equal(await app.eval(`${field(TIME)}.getAttribute('aria-invalid')`), 'true');
  await write(TIME, '8');
  assert.equal(await app.eval(`${field(TIME)}.getAttribute('aria-invalid')`), 'false');
});

test('the docs open from the first row', async () => {
  await open();
  assert.equal(await app.eval(`${tab}.querySelector('.setting-item-name').textContent`), 'Documentation');
  await app.eval(`(window.realOpen = window.open, window.open = (url) => { window.went = url; return null; }, ${row('Documentation')}.scrollIntoView({ block: 'center' }))`);
  await app.otherWindow('settings-docs').catch(() => app.screenshot('settings-docs'));
  await app.eval(`${row('Documentation')}.querySelector('button').click()`);
  await app.eval(`void (window.open = window.realOpen)`);
  assert.equal(await app.eval(`window.went`), 'https://paulosincos.github.io/flex-dice-roller/');
});

test('the notations are in alphabetical order, with no basic one', async () => {
  await open();
  const options = await app.eval<string[]>(`[...${row('Dice notation')}.querySelector('select').options].map((o) => o.text)`);
  assert.deepEqual(options, ['Avrae (Discord bot)', 'Dice Roller (Obsidian plugin)', 'Foundry VTT (compatible)', 'Roll20 (compatible)', 'Rollem (Discord bot)', 'RPG Dice Roller (JavaScript library)']);
});

test('fewer rolls to keep asks before any roll is deleted', async () => {
  await app.eval(`(async () => { for (let i = 0; i < 5; i++) await FlexDiceRoller.roll('1d6', { history: true }); ${plugin}.pinEntry(${plugin}.history[0].id, true); })()`);
  await app.until(`${plugin}.history.length === 5`);
  const ask = `${docs}.flatMap((d) => [...d.querySelectorAll('.modal')]).find((m) => m.textContent.includes('Rolls to delete: 2,'))`;
  const push = (text: string) => app.eval(`[...(${ask}).querySelectorAll('button')].find((b) => b.textContent === '${text}').click()`);
  await write('Size of the history', '2');
  await app.until(ask);
  await push('Cancel');
  await app.until(`!(${ask})`);
  assert.deepEqual([await setting('historySize'), await shown('Size of the history'), await app.eval(`${plugin}.history.length`)], [500, '500', 5]);
  await write('Size of the history', '2');
  await app.until(ask);
  await push('Delete');
  await app.until(`${plugin}.settings.historySize === 2 && ${plugin}.history.length === 3`);
  // More rolls to keep lose nothing, so nothing is asked.
  await goBack('Size of the history');
  await app.until(`${plugin}.settings.historySize === 500`);
  assert.equal(await app.eval(`${plugin}.history.length`), 3);
});

test('the icon has the color of the 3D dice, or the one that was chosen beside its switch', async () => {
  const NAME = 'Show the dice icon';
  await app.eval(`app.setting.close()`);
  await app.note('dice.md');
  const icon = () => app.eval<string>(`getComputedStyle(document.querySelector('.markdown-preview-view .flex-dice-roller-roll .flex-dice-roller-button')).color`);
  const accent = await app.eval<string>(`(() => { const e = document.body.createSpan(); e.style.color = 'var(--text-accent)'; const c = getComputedStyle(e).color; e.remove(); return c; })()`);
  assert.equal(await icon(), accent);
  await open();
  assert.equal(await reset(NAME), null);
  await write(NAME, '#12ab34');
  await app.until(`${plugin}.settings.iconColor === '#12ab34'`);
  assert.equal(await reset(NAME), 'Use the automatic color');
  await app.eval(`${row(NAME)}.scrollIntoView({ block: 'center' })`);
  await app.otherWindow('settings-icon').catch(() => app.screenshot('settings-icon'));
  await sleep(900);
  assert.equal(await icon(), 'rgb(18, 171, 52)');
  await goBack(NAME);
  await app.until(`${plugin}.settings.iconColor === ''`);
  // It follows the color of the dice, closer to the text.
  await app.eval(`(${plugin}.settings.diceColor = '#ff0000', ${plugin}.saveSettings())`);
  await sleep(900);
  const near = await icon();
  assert.notEqual(near, accent);
  assert.match(near, /^color\(srgb 0\.\d+ 0\.\d+ 0\.\d+\)$/);
  // With no icon there is no color to choose.
  const seen = () => app.eval<number>(`${row(NAME)}.querySelector('input[type=color]').getClientRects().length`);
  assert.equal(await seen(), 1);
  await app.eval(`${row(NAME)}.querySelector('.checkbox-container').click()`);
  await app.until(`${plugin}.settings.showButton === false`);
  assert.equal(await seen(), 0);
  await app.eval(`${row(NAME)}.querySelector('.checkbox-container').click()`);
  await app.eval(`(${plugin}.settings.diceColor = '', ${plugin}.saveSettings(), app.setting.close())`);
});

const WINDOW = '.flex-dice-roller-review-modal';
const status = () => app.eval<string>(`document.querySelector('${WINDOW} .flex-dice-roller-status').textContent`);
const check = () => app.eval(`void app.commands.executeCommandById('flex-dice-roller:review-rolls')`);
const count = () => app.eval<number>(`document.querySelectorAll('${LIST}').length`);

test('the check of the vault opens its window at once, shows how far it is and can be cancelled', async () => {
  // The reading is slow enough to be seen.
  await app.eval(`void (() => { const v = app.vault; window.oldRead = v.cachedRead; window.reads = 0; v.cachedRead = async function (f) { window.reads++; await sleep(4); return window.oldRead.call(v, f); }; })()`);
  // The window is there before any note is read.
  assert.equal(await app.eval(`(app.commands.executeCommandById('flex-dice-roller:review-rolls'), !!document.querySelector('${WINDOW} progress'))`), true);
  await app.until(`document.querySelectorAll('${LIST}').length > 2`);
  await app.screenshot('review-progress');
  const top = () => app.eval<number>(`document.querySelector('.flex-dice-roller-review-progress button').getBoundingClientRect().top`);
  const value = () => app.eval<number>(`document.querySelector('${WINDOW} progress').value`);
  const [at, before] = [await top(), await value()];
  await sleep(500);
  assert.ok((await value()) > before);
  // The button is where it was, however many rolls came.
  assert.equal(await top(), at);
  assert.match(await app.eval<string>(`document.querySelector('.flex-dice-roller-review-progress').textContent`), /^Checking the notes: \d+ of 15\d\dCancel$/);
  await app.click('.flex-dice-roller-review-progress button');
  assert.match(await status(), /^Stopped at \d+ of 15\d\d\. To review: \d+\.$/);
  const [found, reads] = [await count(), await app.eval<number>(`window.reads`)];
  await app.screenshot('review-stopped');
  await sleep(300);
  assert.deepEqual([await count(), await app.eval(`window.reads`)], [found, reads]);
  assert.ok(reads < NOTES);
  await app.key('Escape');
  // Closing the window stops it too.
  await check();
  await sleep(300);
  await app.key('Escape');
  const then = await app.eval<number>(`window.reads`);
  await sleep(300);
  assert.ok((await app.eval<number>(`window.reads`)) <= then + 1);
  await app.eval(`void (app.vault.cachedRead = window.oldRead)`);
});

test('the check ends with every roll in the list, or says that there is none', async () => {
  await check();
  await app.until(`!!document.querySelector('${WINDOW}') && !document.querySelector('${WINDOW} progress')`, 20000);
  const found = await count();
  assert.ok(found >= NOTES / 10, String(found));
  assert.equal(await status(), `To review: ${found}.`);
  await app.screenshot('review-done');
  await app.key('Escape');
  await app.eval(`void (window.oldFiles = app.vault.getMarkdownFiles, app.vault.getMarkdownFiles = () => [])`);
  await check();
  await sleep(200);
  assert.equal(await status(), 'No rolls to review.');
  await app.screenshot('review-none');
  await app.key('Escape');
  await app.eval(`void (app.vault.getMarkdownFiles = window.oldFiles)`);
});

test('nothing failed in the console', () => {
  assert.deepEqual(app.errors, []);
});
