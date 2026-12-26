// What 0.6 brought: a roll that was made is edited, and only the missing dice are rolled.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

let app: Obsidian;
before(async () => {
  app = await Obsidian.start();
});
after(() => app?.close());

const plugin = `app.plugins.plugins['flex-dice-roller']`;
const ROLL = '.markdown-preview-view .flex-dice-roller-roll';
const EDIT = '.flex-dice-roller-edit';
const PANEL = '.flex-dice-roller-history';
const CARD = `${PANEL} .flex-dice-roller-card`;
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const texts = (selector: string) => app.eval<string[]>(`[...document.querySelectorAll(${JSON.stringify(selector)})].filter((e) => e.getClientRects().length).map((e) => e.textContent)`);
const press = async (selector: string, text: string, options = {}) => {
  const all = await texts(selector);
  const at = all.findIndex((t) => t.includes(text));
  assert.ok(at >= 0, `${text} in ${all.join(' | ')}`);
  await app.click(selector, at, options);
};
/** The next dice show their face number `n` of a d6. */
const next = (n: number) => app.eval(`Math.random = () => ${(n - 0.5) / 6}`);
const type = (part: number, value: string) => app.eval(`(() => { const i = document.querySelectorAll('${EDIT}__part')[${part}].querySelector('input'); i.value = ${JSON.stringify(value)}; i.dispatchEvent(new Event('input')); })()`);
/** The dice of a part, as a person reads them. */
const dice = (part: number) => app.eval<string[]>(`[...document.querySelectorAll('${EDIT}__part')[${part}].querySelectorAll('${EDIT}__die')].map((e) => (e.matches('.is-discarded') ? '~' : '') + e.textContent)`);
/** The button, which never changes its name, and what the line above it says. */
const go = async () => {
  assert.equal((await texts(`${EDIT}__buttons .mod-cta`))[0], 'Apply');
  return (await texts(`${EDIT}__summary`))[0];
};
const history = () => app.eval<{ formula: string; text: string; from?: { text: string }; edited?: string; id: string }[]>(`${plugin}.history.map((e) => ({ id: e.id, formula: e.formula, text: e.roll.lines.map((l) => l.pieces?.map((p) => p.die ?? p).join('') + '=' + (l.value.value ?? l.value.text)).join(), from: e.from, edited: e.edited }))`);
const shut = () => app.until(`!document.querySelector('${EDIT}')`);

test('from a note: a +5 is a +7 and no die is rolled, and a 3d6 is a 4d6 with one', async () => {
  await app.rolled('edit.md', 'read');
  await app.eval(`${plugin}.settings.showFormula = false, ${plugin}.settings.showRolls = false`);
  await next(4);
  await app.click(ROLL, 0);
  await app.until(`document.querySelector('${ROLL}').textContent === '17'`);
  await app.click(ROLL, 0, { button: 'right' });
  await press('.menu .menu-item', 'Edit this roll');
  await app.until(`!!document.querySelector('${EDIT}')`);
  assert.equal(await go(), 'Select a die to take it out.');
  assert.equal(await app.eval(`document.querySelector('${EDIT}__buttons .mod-cta').disabled`), true);
  await app.click(`${EDIT}__part button[aria-label="One more"]`, 1);
  await app.click(`${EDIT}__part button[aria-label="One more"]`, 1);
  assert.equal(await go(), 'Stay: 3');
  await next(2);
  await app.click(`${EDIT}__buttons .mod-cta`);
  await shut();
  assert.equal((await texts(ROLL))[0], '19');
  const why = () => app.eval<string | null>(`document.querySelector('${ROLL}').querySelector('.flex-dice-roller-changed')?.getAttribute('aria-label') ?? null`);
  assert.equal(await why(), 'This roll was edited: it is not a result of 3d6+5, the formula in the note.');
  let [made, first] = await history();
  assert.deepEqual([made.formula, made.text, made.from?.text, first.edited === made.id], ['3d6+7', '[4, 4, 4]+7=19', '17', true]);

  await app.click(ROLL, 0, { button: 'right' });
  await press('.menu .menu-item', 'Edit this roll');
  await app.until(`!!document.querySelector('${EDIT}')`);
  await type(0, '4d6');
  assert.equal(await go(), 'Stay: 3 · new: 1');
  await app.screenshot('edit');
  await app.click(`${EDIT}__buttons .mod-cta`);
  await shut();
  [made, first] = await history();
  assert.deepEqual([made.formula, made.text, made.from?.text], ['4d6+7', '[4, 4, 4, 2]+7=21', '19']);
  // The formula of the note is the same, and Undo goes back.
  assert.match(await app.eval<string>(`app.vault.adapter.read('edit.md')`), /`dice: 3d6\+5`/);
  await app.click(ROLL, 0, { button: 'right' });
  await press('.menu .menu-item', 'Undo: back to 19');
  await app.until(`document.querySelector('${ROLL}').textContent === '19'`);
  // Going back to the first roll takes the sign away.
  assert.notEqual(await why(), null);
  await app.click(ROLL, 0, { button: 'right' });
  await press('.menu .menu-item', 'Undo: back to 17');
  await app.until(`document.querySelector('${ROLL}').textContent === '17'`);
  assert.equal(await why(), null);
});

test('a roll of the command for the whole note goes to the history first, and a dice+ writes the edit', async () => {
  const before = (await history()).length;
  await app.click(ROLL, 1, { button: 'right' });
  await press('.menu .menu-item', 'Edit this roll');
  await app.until(`!!document.querySelector('${EDIT}')`);
  await type(1, '+3');
  await app.click(`${EDIT}__buttons .mod-cta`);
  await shut();
  await app.until(`app.vault.adapter.read('edit.md').then((t) => /\`dice\\+: 2d6\\+1 → /.test(t))`);
  const [made, first] = await history();
  assert.equal((await history()).length, before + 2);
  assert.deepEqual([made.formula, first.formula, first.edited], ['2d6+3', '2d6+1', made.id]);
  await app.click('.flex-dice-roller-undo');
  await app.until(`app.vault.adapter.read('edit.md').then((t) => t.includes('\`dice+: 2d6+1\`'))`);
});

test('what cannot be edited says why', async () => {
  await app.eval(`document.querySelectorAll('.notice').forEach((n) => n.click())`);
  for (const [roll, why] of [[2, 'An average has no dice'], [3, 'a table cannot be edited'], [4, 'not in the history any more']] as const) {
    await app.click(ROLL, roll, { button: 'right' });
    await press('.menu .menu-item', 'Edit this roll');
    await app.until(`[...document.querySelectorAll('.notice')].some((n) => n.textContent.includes(${JSON.stringify(why)}))`);
    assert.equal(await app.eval(`!!document.querySelector('${EDIT}')`), false);
  }
});

test('from a card, after the plugin starts again: dice taken out, a new part and the choice of where they go', async () => {
  await app.eval(`(async () => { await app.plugins.disablePlugin('flex-dice-roller'); await app.plugins.enablePlugin('flex-dice-roller'); await app.commands.executeCommandById('flex-dice-roller:open-history'); app.workspace.rightSplit.expand(); app.workspace.rightSplit.setSize?.(300); })()`);
  await app.until(`document.querySelector('${PANEL}')?.getBoundingClientRect().width > 200`);
  await sleep(300);
  const at = (await texts(`${CARD}__formula`)).indexOf('4d6+7');
  await app.click(`${CARD}__formula`, at);
  await press(`${CARD} button`, 'Edit this roll');
  await app.until(`!!document.querySelector('${EDIT}')`);
  // A die that is taken out has a new one in its place.
  await app.click(`${EDIT}__die`, 3);
  assert.deepEqual(await dice(0), ['4', '4', '4', '~2', '?']);
  assert.equal(await app.eval(`document.activeElement.matches('${EDIT}__die[aria-pressed="true"]')`), true);
  await app.click(`${EDIT}__die`, 3);
  assert.deepEqual(await dice(0), ['4', '4', '4', '2']);
  // Fewer dice, and a new part that takes the one that is left.
  await app.click(`${EDIT}__part button[aria-label="One less"]`);
  assert.deepEqual(await dice(0), ['4', '4', '4', '~2']);
  await app.click(`${EDIT} button[aria-label="Add a part"]`);
  await type(2, '-1d6');
  assert.deepEqual([await dice(2), await go()], [['?'], 'Stay: 3 · new: 1 · discarded: 1']);
  await app.eval(`(() => { const s = document.querySelector('${EDIT} select'); s.value = 'removed'; s.dispatchEvent(new Event('change')); })()`);
  assert.deepEqual([await dice(0), await dice(2), await go()], [['4', '4', '4', '2 to 1d6'], ['2 from 3d6'], 'Stay: 3 · move: 1']);
  await app.screenshot('edit-moved');
  // An error shows at its part, also one that only the roll finds.
  await type(1, 'strength');
  await app.click(`${EDIT}__buttons .mod-cta`);
  await app.until(`document.querySelectorAll('${EDIT}__part')[1].querySelector('.is-error').textContent.includes('strength')`);
  await type(1, 'dex');
  // A part that is removed comes back.
  await app.click(`${EDIT}__part button[aria-label="Remove"]`, 1);
  assert.equal(await app.eval(`document.activeElement.getAttribute('aria-label')`), 'Bring back');
  await app.screenshot('edit-parts');
  await app.click(`${EDIT} button[aria-label="Bring back"]`);
  // Between the parts, each line has a button that puts a part there, and a new part that is removed is gone.
  const values = () => app.eval<string[]>(`[...document.querySelectorAll('${EDIT}__part input')].map((i) => i.value)`);
  const parts = await values();
  assert.equal((await texts(`${EDIT}__insert`)).length, parts.length + 1);
  // Each one is a circle with its icon in the middle, all in the middle of the window.
  const off = await app.eval<number[]>(`(() => {
    const middle = (e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
    return [...document.querySelectorAll('${EDIT}__insert')].flatMap((b) => {
      const [x, y] = middle(b);
      const [[ix, iy], [gx, gy]] = [middle(b.querySelector('svg')), middle(b.parentElement)];
      return [ix - x, iy - y, gx - x, gy - y, b.offsetWidth - b.offsetHeight];
    });
  })()`);
  assert.ok(off.every((by) => Math.abs(by) < 0.6), off.join());
  // The line of the footer is not one of these: it goes from one side of the window to the other.
  const lines = await app.eval<{ foot: number[]; window: number[]; styles: string[]; wide: number }>(`(() => {
    const sides = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.right]; };
    const foot = document.querySelector('${EDIT}__foot');
    const modal = foot.closest('.modal');
    const [left, right] = sides(modal);
    return { foot: sides(foot), window: [left + modal.clientLeft, left + modal.clientLeft + modal.clientWidth], styles: [getComputedStyle(foot).borderTopStyle, getComputedStyle(document.querySelector('${EDIT}__gap'), '::before').borderTopStyle], wide: Math.max(modal.scrollWidth - modal.clientWidth, right - left - modal.offsetWidth) };
  })()`);
  assert.deepEqual([lines.styles, lines.wide], [['solid', 'dashed'], 0]);
  assert.ok(lines.foot.every((at, i) => Math.abs(at - lines.window[i]) < 1), JSON.stringify(lines));
  await app.click(`${EDIT} button[aria-label="Insert a part here"]`, 1);
  assert.deepEqual(await values(), [parts[0], '', ...parts.slice(1)]);
  assert.equal(await app.eval(`document.activeElement === document.querySelectorAll('${EDIT}__part input')[1]`), true);
  await app.click(`${EDIT}__part button[aria-label="Remove"]`, 1);
  assert.deepEqual(await values(), parts);
  await app.click(`${EDIT} button[aria-label="Insert a part here"]`, 0);
  assert.deepEqual((await values()).length, parts.length + 1);
  await app.click(`${EDIT}__part button[aria-label="Remove"]`, 0);
  assert.deepEqual(await values(), parts);
  await app.click(`${EDIT}__buttons .mod-cta`);
  await shut();
  const [made] = await history();
  assert.deepEqual([made.formula, made.text, made.from?.text], ['3d6+dex-1d6', '[4, 4, 4]+3-[2]=13', '21']);
  // The new card is open, and each one has a link to the other.
  await app.until(`document.querySelector('${CARD}.is-open')?.textContent.includes('edited from 21')`);
  await app.screenshot('edit-cards');
  await press(`${CARD}.is-open a`, 'edited from 21');
  await app.until(`[...document.querySelectorAll('${CARD}.is-open')].some((c) => c.textContent.startsWith('4d6+7'))`);
  assert.equal(await app.eval(`${plugin}.settings.redistribute`), 'removed');
});

test('on a phone the editor fits, with targets of 44 px and no keyboard', async (t) => {
  await app.phone(true);
  t.after(() => app.phone(false));
  await app.rolled('edit.md', 'read');
  await app.eval(`${plugin}.editEntry(${plugin}.history[0])`);
  await sleep(900);
  await app.screenshot('edit-phone');
  const found = await app.eval<{ small: string[]; wide: number; focus: boolean }>(`(() => {
    const el = document.querySelector('${EDIT}');
    return {
      small: [...el.querySelectorAll('button, input, select')].filter((b) => b.getBoundingClientRect().height < 43).map((b) => b.className + b.textContent),
      wide: el.scrollWidth - el.clientWidth,
      focus: document.activeElement?.tagName === 'INPUT',
    };
  })()`);
  assert.deepEqual(found, { small: [], wide: 0, focus: false });
  // One line for a new part, at the end; the menu of a part puts another before it.
  assert.equal(await app.eval(`[...document.querySelectorAll('${EDIT}__insert')].map((b) => b.getAttribute('aria-label')).join()`), 'Add a part');
  const parts = await app.eval<number>(`document.querySelectorAll('${EDIT}__part').length`);
  await app.touch(`${EDIT}__part button[aria-label="More actions"]`, 1);
  await sleep(400);
  await app.screenshot('edit-phone-menu');
  await app.eval(`[...document.querySelectorAll('.menu .menu-item')].find((e) => e.textContent.includes('Insert a part before')).click()`);
  assert.equal(await app.eval(`document.querySelectorAll('${EDIT}__part').length`), parts + 1);
  await app.key('Escape');
  await shut();
});

test('nothing failed in the console', () => {
  assert.deepEqual(app.errors, []);
});
