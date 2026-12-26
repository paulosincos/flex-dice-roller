// The first opening in a vault that had Dice Roller: the notice that offers the check, and the list at its end.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

const ID = 'flex-dice-roller';
const plugin = `app.plugins.plugins['${ID}']`;
const NOTICE = '.notice .flex-dice-roller-answers';
const WINDOW = '.flex-dice-roller-review-modal';
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

let app: Obsidian;
before(async () => {
  app = await Obsidian.start({ notes: { 'old.md': 'Hits: `dice: 3d6>3`' } });
  await app.eval(`void (window.realFiles = app.vault.getMarkdownFiles)`);
});
after(() => app?.close());

/** Opens the plugin as in a vault where it has no settings; `other` is the plugin that was there. */
async function arrive(other: string | null): Promise<void> {
  await app.eval(`(async () => {
    document.querySelectorAll('.notice').forEach((n) => n.remove());
    const files = app.vault.adapter, folder = app.vault.configDir + '/plugins/';
    await app.plugins.disablePlugin('${ID}');
    if (await files.exists(folder + '${ID}/data.json')) await files.remove(folder + '${ID}/data.json');
    for (const id of ['obsidian-dice-roller', 'dice-rolls']) if (await files.exists(folder + id)) await files.rmdir(folder + id, true);
    if (${JSON.stringify(other)}) await files.mkdir(folder + ${JSON.stringify(other)});
    window.reads = 0;
    const { cachedRead } = Object.getPrototypeOf(app.vault);
    app.vault.cachedRead = function (f) { window.reads++; return cachedRead.call(this, f); };
    await app.plugins.enablePlugin('${ID}');
  })()`);
  await sleep(300);
}
const reopen = async () => {
  await app.eval(`(async () => { await app.plugins.disablePlugin('${ID}'); await app.plugins.enablePlugin('${ID}'); })()`);
  await sleep(300);
};
const asked = () => app.eval<string | null>(`document.querySelector('${NOTICE}')?.closest('.notice').textContent ?? null`);
const saved = () => app.eval<{ notation: string } | null>(`${plugin}.loadData()`);
const checked = () => app.until(`!!document.querySelector('${WINDOW}') && !document.querySelector('${WINDOW} progress')`, 20000);
const status = () => app.eval<string>(`document.querySelector('${WINDOW} .flex-dice-roller-status').textContent`);

test('nothing is asked in a vault that had no other plugin', async () => {
  await arrive(null);
  assert.equal(await asked(), null);
  assert.equal(await saved(), null);
});

test('the notice says which plugin was there, reads no note, and "Not now" is for good', async () => {
  await arrive('dice-rolls');
  assert.match((await asked()) ?? '', /^This vault has used Dice Rolls\./);
  await arrive('obsidian-dice-roller');
  assert.equal(await asked(), 'This vault has used Dice Roller. Some of its formulas can give different results in Flex Dice Roller. Check your notes?CheckNot now');
  assert.equal(await app.eval(`window.reads`), 0);
  await app.screenshot('arrival-notice');
  // Without an answer, it asks again.
  await reopen();
  assert.notEqual(await asked(), null);
  assert.equal(await app.eval(`document.querySelectorAll('${NOTICE}').length`), 1);
  await app.click(`${NOTICE} button`, 1);
  await sleep(300);
  assert.equal(await asked(), null);
  assert.equal(await app.eval(`!!document.querySelector('${WINDOW}')`), false);
  assert.equal((await saved())?.notation, 'roll20');
  await reopen();
  assert.equal(await asked(), null);
  assert.equal(await app.eval(`window.reads`), 0);
});

test('a click on the notice, out of its buttons, is a no too', async () => {
  await arrive('obsidian-dice-roller');
  await app.click(`.notice div:has(+ .flex-dice-roller-answers)`);
  await sleep(300);
  assert.equal(await asked(), null);
  assert.equal(await app.eval(`!!document.querySelector('${WINDOW}')`), false);
  await reopen();
  assert.equal(await asked(), null);
});

test('the check lists what rolls differently, says where the notation is, and changes nothing', async () => {
  await arrive('obsidian-dice-roller');
  await app.click(`${NOTICE} button`, 0);
  await checked();
  assert.match(await status(), /^To review: \d+\.$/);
  assert.equal(await app.eval(`document.querySelector('${WINDOW} .flex-dice-roller-status + .flex-dice-roller-review-note').textContent`), 'The default notation can be changed in the settings.');
  // Only the list scrolls, so the note over it does not leave the window.
  assert.equal(await app.eval(`(() => { const w = document.querySelector('${WINDOW}'), n = w.querySelector('.flex-dice-roller-review-note').getBoundingClientRect(), c = w.querySelector('.modal-content'); return n.bottom <= w.querySelector('.flex-dice-roller-review').getBoundingClientRect().top && c.scrollHeight <= c.clientHeight + 1; })()`), true);
  assert.ok((await app.eval<number>(`document.querySelectorAll('${WINDOW} .flex-dice-roller-review-item').length`)) > 0);
  // It recommends nothing: there is only the button that closes it.
  assert.equal(await app.eval(`document.querySelectorAll('${WINDOW} .modal-content button').length`), 0);
  await app.screenshot('arrival-list');
  await app.key('Escape');
  assert.equal((await saved())?.notation, 'roll20');
  await reopen();
  assert.equal(await asked(), null);
});

test('with nothing to review, it only says so', async () => {
  await arrive('obsidian-dice-roller');
  await app.eval(`void (app.vault.getMarkdownFiles = () => [])`);
  await app.click(`${NOTICE} button`, 0);
  await checked();
  assert.equal(await status(), 'No rolls to review.');
  assert.doesNotMatch(await app.eval<string>(`document.querySelector('${WINDOW}').textContent`), /notation/);
  await app.key('Escape');
  await app.eval(`void (app.vault.getMarkdownFiles = window.realFiles)`);
});

test('on a phone the two answers are easy to touch', async () => {
  await arrive('obsidian-dice-roller');
  await app.phone(true);
  await sleep(500);
  if ((await asked()) === null) await reopen();
  const tall = await app.eval<number[]>(`[...document.querySelectorAll('${NOTICE} button')].map((b) => b.getBoundingClientRect().height)`);
  assert.equal(tall.length, 2);
  assert.ok(tall.every((h) => h >= 44), String(tall));
  await app.screenshot('arrival-phone');
  await app.touch(`${NOTICE} button`, 0);
  await checked();
  await app.screenshot('arrival-phone-list');
  assert.equal(await app.eval(`document.querySelector('${WINDOW} .flex-dice-roller-review-note').getBoundingClientRect().bottom <= innerHeight`), true);
  await app.phone(false);
});

test('nothing failed in the console', () => {
  assert.deepEqual(app.errors, []);
});
