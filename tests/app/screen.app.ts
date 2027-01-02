// The second screen, with a Player Screen made here that can fail in each call.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

let app: Obsidian;
const VIEW = 'ttrpg-tools-screen-view';
const PANEL = '.flex-dice-roller-history';
const BUTTON = `document.querySelector('${PANEL} .flex-dice-roller-roller__screen')`;
const plugin = `app.plugins.plugins['flex-dice-roller']`;
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const run = (id: string) => app.eval<boolean>(`app.commands.executeCommandById('flex-dice-roller:${id}')`);
/** What is over the window of the players. */
const stage = `[...(app.workspace.getLeavesOfType('${VIEW}')[0]?.view.containerEl.querySelectorAll('.flex-dice-roller-stage') ?? [])]`;
const shown = () => app.eval<string[]>(`${stage}.map((e) => e.querySelector('.flex-dice-roller-stage__text').textContent)`);
const landed = () => app.until(`${stage}.some((e) => e.classList.contains('is-landed'))`, 8000);
const closed = async () => {
  await sleep(500);
  await app.eval(`(() => { for (const leaf of app.workspace.getLeavesOfType('${VIEW}')) leaf.detach(); })()`);
  await sleep(500);
};
const notices = () => app.eval<string[]>(`[...document.querySelectorAll('.notice')].map((n) => n.textContent)`);
const noNotice = () => app.eval(`document.querySelectorAll('.notice').forEach((n) => n.remove())`);
const fails = (how: string | null) => app.eval(`void (window.failing = ${JSON.stringify(how)}, window.opened = 0)`);
const last = (what: string) => app.eval<unknown>(`${plugin}.history[0]${what}`);
const size = () => app.eval<number>(`${plugin}.history.length`);
/** Rolls in the panel, with the button of the second screen or with the one of any roll, and waits for its card. */
const roll = async (formula: string, screen = true) => {
  const count = await size();
  await app.eval(`(() => { const i = document.querySelector('${PANEL} .flex-dice-roller-input'); i.value = ${JSON.stringify(formula)}; i.dispatchEvent(new Event('input')); document.querySelector('${PANEL} .flex-dice-roller-roller__${screen ? 'screen' : 'go'}').click(); })()`);
  await app.until(`${plugin}.history.length === ${count + 1}`);
};

before(async () => {
  app = await Obsidian.start({ data: { screenTime: 3 }, notes: { 'screen.md': '`dice: 1d20+5|label(Attack)`\n\n`dice: 1d6|avg`\n\n`dice-mod: 1d6`\n\nend\n' } });
  await app.eval(`(async () => { await app.commands.executeCommandById('flex-dice-roller:open-history'); app.workspace.rightSplit.expand(); })()`);
  await app.until(`document.querySelector('${PANEL} .flex-dice-roller-input')`);
  await app.eval(`void (() => {
    // The panel is an ItemView, as the window of Player Screen is.
    const ItemView = Object.getPrototypeOf(app.workspace.getLeavesOfType('flex-dice-roller-history')[0].view.constructor);
    app.viewRegistry.registerView('${VIEW}', (leaf) => new (class extends ItemView {
      getViewType() { return '${VIEW}'; }
      getDisplayText() { return 'Players'; }
    })(leaf));
  })()`);
});
after(() => app?.close());
beforeEach(() => fails(null));

test('with no Player Screen there is no button, and no command', async () => {
  assert.equal(await app.eval(`${BUTTON}.getClientRects().length`), 0);
  await roll('1d20', false);
  assert.equal(await app.eval(`app.commands.findCommand('flex-dice-roller:show-last-screen').checkCallback(true)`), false);
  // From here on it is there.
  await app.eval(`void (app.plugins.plugins['ttrpg-tools-screen'] = { openScreenWindow() {
    window.opened++;
    if (window.failing === 'throw') throw new Error('It broke.');
    if (window.failing === 'reject') return Promise.reject(new Error('It was refused.'));
    if (window.failing === 'never') return new Promise(() => undefined);
    if (window.failing === 'nothing') return Promise.resolve();
    return app.workspace.openPopoutLeaf().setViewState({ type: '${VIEW}', active: true, state: {} });
  } })`);
  await app.until(`${BUTTON}.getClientRects().length === 1`);
});

test('a live roll opens the window, goes there with its label and total, and the keyboard comes back', async () => {
  await app.note('screen.md', 'live');
  await app.eval(`void app.workspace.activeEditor.editor.setCursor(0, 5)`);
  const before = await last('.id');
  assert.equal(await run('roll-here-screen'), true);
  await landed();
  await app.otherWindow('screen-attack');
  await sleep(500);
  assert.ok((await app.eval<number>(`${stage}[0].querySelector('canvas').getBoundingClientRect().height`)) > 300);
  assert.ok((await app.eval<number>(`${stage}[0].querySelector('.flex-dice-roller-stage__dice').offsetHeight`)) > 60);
  const [text] = await shown();
  assert.match(text, new RegExp(`^Attack.*${String(await last('.roll.lines[0].value.value'))}`));
  assert.ok(!text.includes('1d20'));
  assert.notEqual(await last('.id'), before);
  assert.equal(await app.eval('window.opened'), 1);
  assert.equal(await app.eval('app.workspace.activeEditor?.file?.path'), 'screen.md');
  // An open window is not opened again, and the new roll takes the place of the other.
  await roll('4d6kh3');
  await landed();
  assert.equal(await app.eval('window.opened'), 1);
  assert.equal((await shown()).length, 1);
  await app.until(`${stage}.length === 0`, 8000);
});

test('two rolls in a row with the window closed open only one', async () => {
  await closed();
  await fails(null);
  await roll('1d6');
  await roll('1d4+100');
  await landed();
  assert.equal(await app.eval('window.opened'), 1);
  assert.match((await shown()).join(), /^10[1-4]/);
});

test('a roll has the action in its menu; an average and a dice-mod do not', async () => {
  await app.note('screen.md', 'read');
  await sleep(300);
  for (const [at, has] of [true, false, false].entries()) {
    await app.click('.workspace-leaf.mod-active .flex-dice-roller-roll', at, { button: 'right' });
    await app.until(`document.querySelector('.menu')`);
    const items = await app.eval<string[]>(`[...document.querySelectorAll('.menu .menu-item-title')].map((i) => i.textContent)`);
    assert.equal(items.includes('Roll on the second screen'), has, items.join(' | '));
    await app.key('Escape');
    await sleep(200);
  }
});

test('"Change and roll" sends the changed roll to the players', async () => {
  const button = '.modal .flex-dice-roller-roller__screen';
  const change = async (at: number) => {
    await app.click('.workspace-leaf.mod-active .flex-dice-roller-roll', at, { button: 'right' });
    await app.until(`document.querySelector('.menu')`);
    const items = await app.eval<string[]>(`[...document.querySelectorAll('.menu .menu-item')].map((i) => i.textContent)`);
    await app.click('.menu .menu-item', items.findIndex((text) => text.includes('Change and roll')));
    await app.until(`document.querySelector('.modal .flex-dice-roller-input')`);
  };
  // What is written in the note is not for them.
  await change(2);
  assert.equal(await app.eval(`document.querySelectorAll('${button}').length`), 0);
  await app.key('Escape');
  await change(0);
  await app.screenshot('screen-change');
  await app.eval(`(() => { const i = document.querySelector('.modal .flex-dice-roller-input'); i.value = '1d1+40'; i.dispatchEvent(new Event('input')); })()`);
  await app.click(button);
  await app.until(`${stage}.some((e) => e.classList.contains('is-landed') && e.textContent.includes('41'))`, 8000);
  assert.match((await shown())[0], /^Attack.*41/);
  assert.equal(await last('.formula'), '1d1+40');
  assert.equal(await app.eval(`document.querySelectorAll('.modal').length`), 0);
});

test('several results are as large as a single one, and all of many are in the window', async () => {
  const sizes = () => app.eval<number[]>(`${stage}.flatMap((e) => [...e.querySelectorAll('.flex-dice-roller-total, .flex-dice-roller-chip')]).map((e) => parseFloat(getComputedStyle(e).fontSize))`);
  const see = async (formula: string, name: string) => {
    await roll(formula);
    await sleep(300);
    await landed();
    await sleep(700);
    await app.otherWindow(name);
    const inside = await app.eval<boolean>(`${stage}.every((s) => { const all = s.getBoundingClientRect(); return [...s.querySelectorAll('.flex-dice-roller-stage__text')].every((e) => { const r = e.getBoundingClientRect(); return r.top >= all.top && r.bottom <= all.bottom && r.left >= all.left && r.right <= all.right; }); })`);
    assert.ok(inside, name);
    const all = await sizes();
    await app.until(`${stage}.length === 0`, 8000);
    return all;
  };
  const [one] = await see('1d6', 'screen-one');
  assert.deepEqual(await see('each({1d8, 1d6})', 'screen-two'), [one, one]);
  const many = await see('repeat(12, 1d20)', 'screen-many');
  assert.equal(many.length, 12);
  assert.ok(many.every((size) => size < one && size > one / 2), many.join());
});

test('the players do not see what the roll says about its formula, live or from the history', async () => {
  await app.until(`${stage}.length === 0`, 8000);
  await roll('1d20 attack + 5');
  await landed();
  assert.deepEqual(await last('.roll.notes'), ['"+ 5" at position 13 is in the comment, and it was not rolled.']);
  const seen = async () => assert.match((await shown()).at(-1)!, /^\d+[▲▼]?$/);
  await seen();
  await app.until(`${stage}.length === 0`, 8000);
  await run('show-last-screen');
  await landed();
  await seen();
  await app.until(`${stage}.length === 0`, 8000);
});

test('a roll of the history falls on the same faces, and nothing is rolled', async () => {
  await roll('2d6+1d20', false);
  const count = await size();
  assert.equal(await run('show-last-screen'), true);
  await landed();
  await app.otherWindow('screen-history');
  assert.match((await shown())[0], new RegExp(`^${String(await last('.roll.lines[0].value.value'))}`));
  assert.equal(await size(), count);
  // More dice than a throw has: only the result.
  await roll('30d6', false);
  await run('show-last-screen');
  await app.until(`${stage}.some((e) => e.classList.contains('is-landed') && !e.querySelector('canvas'))`);
  // With no dice to throw again, it says why.
  await roll('1d8', false);
  await app.eval(`void delete ${plugin}.history[0].parts`);
  await app.eval(`void (${plugin}.last = null)`);
  await run('show-last-screen');
  await app.until(`[...document.querySelectorAll('.notice')].some((n) => n.textContent.includes('were not kept'))`);
});

test('each failure is a notice and the roll goes on; three in a row turn it off, and it can be turned on', async () => {
  await closed();
  const errors = app.errors.length;
  for (const [i, how] of ['throw', 'reject', 'nothing'].entries()) {
    await noNotice();
    await fails(how);
    await roll('1d20+1');
    await app.until(`document.querySelectorAll('.notice').length > 0`, 8000);
    assert.match((await notices()).join(), i < 2 ? /did not work: Second screen/ : /turned off: Second screen/);
    assert.equal(await app.eval(`${plugin}.settings.playerScreen`), i < 2);
  }
  assert.equal(app.errors.length, errors + 3);
  assert.equal(await app.eval(`${BUTTON}.getClientRects().length`), 0);
  await app.screenshot('screen-off');
  await app.eval(`document.querySelector('.notice button').click()`);
  assert.equal(await app.eval(`${plugin}.settings.playerScreen`), true);
  // One that works starts the count again.
  await fails('throw');
  await roll('1d4');
  await roll('1d4');
  await fails(null);
  await roll('1d4');
  await landed();
  await closed();
  await fails('throw');
  await roll('1d4');
  await sleep(300);
  assert.equal(await app.eval(`${plugin}.settings.playerScreen`), true);
});

test('a window that never answers waits 5 seconds, and one closed in the middle of a throw is no error', async () => {
  await fails(null);
  await roll('1d4');
  await landed();
  await closed();
  await noNotice();
  await fails('never');
  await roll('1d4');
  await sleep(300);
  assert.deepEqual(await notices(), []);
  await app.until(`document.querySelectorAll('.notice').length > 0`, 7000);
  await noNotice();
  await fails(null);
  await roll('3d6');
  await app.until(`${stage}.length === 1`);
  await app.eval(`(() => { for (const leaf of app.workspace.getLeavesOfType('${VIEW}')) leaf.detach(); })()`);
  await sleep(500);
  assert.deepEqual(await notices(), []);
});
