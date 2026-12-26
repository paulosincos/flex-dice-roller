import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

let app: Obsidian;
before(async () => {
  app = await Obsidian.start();
});
after(() => app?.close());

const ROLL = '.markdown-preview-view .flex-dice-roller-roll';
const texts = (selector: string) => app.eval<string[]>(`[...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => e.textContent)`);

test('the codes of a note become rolls, in both modes', async () => {
  await app.rolled('rolls.md');
  // The first note after the start takes longer to be drawn.
  await app.until(`document.querySelectorAll('${ROLL}').length >= 14`);
  const read = await texts(ROLL);
  assert.equal(read.length, 14);
  await app.rolled('rolls.md', 'live');
  const live = await texts('.cm-content .flex-dice-roller-roll');
  assert.ok(live.length >= 10, `${live.length} rolls in Live Preview`);
  // The same place shows the same result.
  assert.deepEqual(live.slice(0, 5), read.slice(0, 5));
});

test('nothing is rolled before a click: a roll shows its formula, or its label, and an average its value', async () => {
  const NOTE = `A \`dice: 1d1+4\` and \`dice: 1d1+4|label(⚔️ Luta | (mão))|signed\`

An average \`dice: 2d6|avg\` and a table \`dice: [[tables#Ranges]]\` and \`dice: [[tables#Ranges]]|label(Loot)\`

Wrong \`dice: 4d6 kh3\` and kept \`dice+: 1d1 → [1] = 1\`

Writes \`dice-mod: 1d1+1|label(Dano)|noform\`

| a |
| --- |
| \`dice: 1d1+6\\|label(a\\|b)\` |
`;
  await app.eval(`(async () => { await app.vault.create('label.md', ${JSON.stringify(NOTE)}); })()`);
  const plugin = `app.plugins.plugins['flex-dice-roller']`;
  await app.eval(`${plugin}.settings.showFormula = true`);
  const count = () => app.eval<number>(`${plugin}.history.length`);
  const first = await count();
  for (const [mode, selector] of [['read', ROLL], ['live', '.cm-content .flex-dice-roller-roll']] as const) {
    await app.note('label.md', mode);
    const before = ['1d1+4', '⚔️ Luta | (mão)', '2d67', '[[tables#Ranges]]', 'Loot', 'dice: 4d6 kh3', '1d11', 'Dano'];
    assert.deepEqual((await texts(selector)).slice(0, 8), before, mode);
  }
  assert.equal(await count(), first);
  await app.note('label.md');
  await app.until(`document.querySelectorAll('${ROLL}').length === 9`);
  await app.click(ROLL, 1);
  await app.click(ROLL, 8);
  assert.deepEqual([(await texts(ROLL))[1], (await texts(ROLL))[8]], ['⚔️ Luta | (mão)+5▲', 'a|b7▲']);
  assert.deepEqual(await app.eval(`${plugin}.history.slice(0, 2).map((e) => [e.label, e.formula])`), [['a|b', '1d1+6'], ['⚔️ Luta | (mão)', '1d1+4']]);
  await app.screenshot('label');
  // The label is always there, and the note opened again still has the result.
  await app.eval(`${plugin}.settings.showFormula = false`);
  await app.note('tables.md');
  await app.note('label.md');
  assert.equal((await texts(ROLL))[1], '⚔️ Luta | (mão)+5▲');
  // The command rolls all of them, but not the one that keeps its result.
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:reroll-note')`);
  await app.until(`document.querySelector('.flex-dice-roller-undo') && document.querySelector('${ROLL}').textContent.startsWith('5')`);
  await app.until(`document.querySelectorAll('${ROLL}')[4].textContent.startsWith('Loot') && document.querySelectorAll('${ROLL}')[4].textContent.length > 4`);
  await app.click('.flex-dice-roller-undo');
  await app.until(`document.querySelectorAll('${ROLL}')[4].textContent === 'Loot'`);
  // The card has the label over the formula.
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:open-history')`);
  await app.until(`document.querySelectorAll('.flex-dice-roller-card__label').length === 2`);
  assert.equal((await texts('.flex-dice-roller-card__formula'))[1], '⚔️ Luta | (mão)1d1+4');
  assert.equal(await app.eval(`app.workspace.getLeavesOfType('flex-dice-roller-history')[0].getDisplayText()`), 'Dice tray');
  await app.screenshot('label-card');
  await app.click('.markdown-preview-view .is-mod');
  await app.until(`app.vault.adapter.read('label.md').then((t) => t.includes('Writes Dano → '))`);
  await app.eval(`app.workspace.rightSplit.collapse(), document.querySelectorAll('.notice').forEach((n) => n.click())`);
});

test('a flag that does not exist shows as an error, in both modes, and a click says which one', async () => {
  const entries = () => app.eval<number>("app.plugins.plugins['flex-dice-roller'].history.length");
  await app.eval(`app.vault.create('flags.md', 'A \`dice: 1d6|noicon|noform\` and \`dice: [[rolls]]|noicon\` and \`dice: 1d6|nodice|noform\` end').then(() => null)`);
  for (const [mode, roll] of [['read', ROLL], ['live', '.cm-content .flex-dice-roller-roll']] as const) {
    await app.note('flags.md', mode);
    await app.until(`document.querySelectorAll('${roll}').length === 3`);
    assert.deepEqual(await app.eval<boolean[]>(`[...document.querySelectorAll('${roll}')].map((e) => e.classList.contains('is-error'))`), [true, true, false], mode);
    assert.deepEqual((await texts(roll)).slice(0, 2), ['dice: 1d6|noicon|noform', 'dice: [[rolls]]|noicon'], mode);
    const before = await entries();
    await app.click(roll, 0);
    await app.until("document.body.innerText.includes('There is no flag |noicon.')");
    assert.equal(await entries(), before);
    await app.eval("document.querySelectorAll('.notice').forEach((e) => e.remove())");
  }
});

test('a click rolls again and goes to the history', async () => {
  await app.rolled('rolls.md');
  const count = () => app.eval<number>(`app.plugins.plugins['flex-dice-roller'].history.length`);
  const first = await count();
  await app.click(ROLL, 0);
  assert.equal(await count(), first + 1);
});

test('a phone shows the note and rolls with a tap', async () => {
  await app.phone(true);
  await app.rolled('rolls.md');
  const count = () => app.eval<number>(`app.plugins.plugins['flex-dice-roller'].history.length`);
  const first = await count();
  await app.touch(ROLL, 0);
  assert.equal(await count(), first + 1);
  await app.screenshot('rolls-phone');
  await app.phone(false);
});

const PLUGIN = `app.plugins.plugins['flex-dice-roller']`;
const LIVE = '.cm-content .flex-dice-roller-roll';
const DOC = 'app.workspace.activeLeaf.view.editor.cm.state.doc.toString()';
const create = (path: string, text: string) => app.eval(`(async () => { await app.vault.create('${path}', ${JSON.stringify(text)}); })()`);
/** Which rolls show the 5 of `1d1+4`. */
const five = async (selector: string) => (await texts(selector)).map((text) => text.startsWith('5'));

test('in Live Preview, the rolls of the cells and of the callouts are the ones of the note', async () => {
  const NOTE = `Out \`dice: 1d1+4\` here

| a | b |
| --- | --- |
| \`dice: 1d1+4\` | \`dice: 1d1+4\` |
| \`dice+: 1d1+2\` | \`dice-mod: 1d1+1\` |

> [!info] Box
> One \`dice: 1d1+4\` and \`dice-mod: 1d1+1\`

End \`dice: 1d1+4\`
`;
  const CELL = '.cm-table-widget td .flex-dice-roller-roll';
  const BOX = '.cm-callout .flex-dice-roller-roll';
  await create('cells.md', NOTE);
  await app.eval(`${PLUGIN}.settings.showFormula = false`);
  await app.note('cells.md', 'live');
  await app.until(`document.querySelectorAll('${CELL}').length === 4 && document.querySelectorAll('${BOX}').length === 2`);
  // Out, the four cells, the two of the callout and the end: each one is a place of its own.
  await app.click(CELL, 1);
  assert.deepEqual(await five(LIVE), [false, false, true, false, false, false, false, false]);
  await app.click(BOX, 0);
  assert.deepEqual(await five(LIVE), [false, false, true, false, false, true, false, false]);
  await app.screenshot('cells');
  // What is written goes to its cell, and to its line of the callout.
  await app.click(CELL, 2);
  await app.until(`${DOC}.includes('| \`dice+: 1d1+2 → [1]+2 → 3\` |')`);
  await app.click(BOX, 1);
  await app.until(`/> One \`dice: 1d1\\+4\` and 1d1.* → .*2\\n/.test(${DOC})`);
  assert.ok((await app.eval<string>(DOC)).includes('| `dice-mod: 1d1+1` |'));
  await app.click(CELL, 3);
  await app.until(`!${DOC}.includes('dice-mod')`);
  // Reading view shows the same results.
  await app.eval('app.workspace.activeLeaf.view.save()');
  await app.note('cells.md');
  await app.until(`document.querySelectorAll('${ROLL}').length === 6`);
  assert.deepEqual(await five(ROLL), [false, false, true, false, true, false]);
  // An equal code is written before them, and the cells, which Obsidian does not draw again, look for their place.
  await app.note('cells.md', 'live');
  await app.until(`document.querySelectorAll('${CELL}').length === 3`);
  await app.eval(`${PLUGIN}.rolls.forget()`);
  await app.eval(`${PLUGIN}.refreshNotes()`);
  await app.eval(`app.workspace.activeLeaf.view.editor.replaceRange('\`dice: 1d1+4\` ', { line: 0, ch: 0 })`);
  await new Promise((resolve) => setTimeout(resolve, 600));
  await app.click(CELL, 0);
  await app.eval('app.workspace.activeLeaf.view.save()');
  await app.note('cells.md');
  await app.until(`document.querySelectorAll('${ROLL}').length === 7`);
  assert.deepEqual(await five(ROLL), [false, false, true, false, false, false, false]);
});

test('the editor of a cell shows the same rolls as the cell', async () => {
  await create('cell.md', 'Out `dice: 1d1+4`\n\n| a | b |\n| --- | --- |\n| some words `dice: 1d1+4` | x |\n');
  await app.note('cell.md', 'live');
  await app.until(`document.querySelectorAll('.cm-table-widget .flex-dice-roller-roll').length === 1`);
  await app.click('.cm-table-widget td .flex-dice-roller-roll');
  // On the words, and not on the roll.
  const [x, y] = await app.eval<[number, number]>(`(() => { const r = document.querySelector('.cm-table-widget td').getBoundingClientRect(); return [r.x + 14, r.y + r.height / 2]; })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await app.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  const inner = '.cm-table-widget td .cm-editor .flex-dice-roller-roll';
  await app.until(`document.querySelector('${inner}')?.textContent.startsWith('5')`);
  assert.deepEqual((await five(LIVE))[0], false);
});

test('a code of two lines, and one in a comment, do not get in the way', async () => {
  await create('odd.md', '%% `dice+: 1d1+7` %% A `dice+: 1d1+7`\n\nTwo `dice:\n1d1+3` lines\n');
  await app.note('odd.md', 'live');
  await app.until(`document.querySelector('.cm-content')?.textContent.includes('lines')`);
  await app.note('odd.md');
  await app.until(`document.querySelectorAll('${ROLL}').length === 2`);
  await app.click(ROLL, 0);
  await app.until(`app.vault.adapter.read('odd.md').then((t) => t.startsWith('%% \`dice+: 1d1+7\` %% A \`dice+: 1d1+7 → '))`);
});

test('a click just after the note gets another name is not lost, and its result stays', async () => {
  const plugin = `app.plugins.plugins['flex-dice-roller']`;
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const note = 'Text `dice: 1d1+1` end\n\n```dice\nAxe: 1d1+2\n```\n\n| a |\n| --- |\n| `dice: 1d1+3` |\n\nKept `dice+: 1d1+4`\n';
  for (const [mode, root] of [['read', '.markdown-preview-view'], ['live', '.cm-content']] as const) {
    await create(`${mode}-0.md`, note);
    await app.note(`${mode}-0.md`, mode);
    const rolls = `[...document.querySelectorAll('${root} .flex-dice-roller-roll')]`;
    await app.until(`${rolls}.length === 4`);
    // A slow click while a redraw would come, about 400 ms after the new name, and one before it.
    for (const [i, pause] of [330, 60, 330, 60].entries()) {
      const was = await app.eval<string>(`${plugin}.history[0]?.id ?? ''`);
      const at = await app.eval<{ x: number; y: number }>(`(() => { const r = ${rolls}[${i}].getBoundingClientRect(); return { x: r.x + 10, y: r.y + r.height / 2 }; })()`);
      const to = `${mode}-${i + 1}.md`;
      await app.eval(`app.fileManager.renameFile(app.vault.getAbstractFileByPath('${mode}-${i}.md'), '${to}')`);
      await wait(pause);
      await app.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...at, button: 'left', clickCount: 1 });
      await wait(120);
      await app.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at, button: 'left', clickCount: 1 });
      await app.until(`(${plugin}.history[0]?.id ?? '') !== '${was}'`);
      assert.equal(await app.eval(`${plugin}.history[0].source`), to);
      await wait(600);
      assert.match(await app.eval<string>(`${rolls}[${i}].querySelector('.flex-dice-roller-result')?.textContent ?? ''`), new RegExp(String(i + 2)), `${mode} ${i}`);
    }
    await app.until(`app.vault.adapter.read('${mode}-4.md').then((t) => t.includes('dice+: 1d1+4 → '))`);
  }
});

test('nothing failed in the console', () => {
  assert.deepEqual(app.errors, []);
});
