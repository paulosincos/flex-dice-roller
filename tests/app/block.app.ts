import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

const NOTE = `---
str: 3
---
Text \`dice: 1d1+1\`

\`\`\`dice
# Goblin
Attack: 1d1+4
Damage: 1d1+str
2d1
---
Loot: [[Bags^bags]]
Room: [[Bags#Room]]|block
Wrong: 1d6+(
Keep: dice+: 1d6
1d1+1
\`\`\`

> [!info] Orc
> \`\`\`dice
> Attack: 1d1+4
> Damage: 1d1+9
> \`\`\`

End
`;
const BAGS = '- Rope\n- Rope\n\n^bags\n\n## Room\n\nTwo lines\nof one room, with a text that is long enough to need the whole width of a note on a phone.\n';

let app: Obsidian;
before(async () => {
  app = await Obsidian.start({ notes: { 'block.md': NOTE, 'Bags.md': BAGS } });
});
after(() => app?.close());

const PLUGIN = `app.plugins.plugins['flex-dice-roller']`;
const ROWS = { read: '.markdown-preview-view .flex-dice-roller-block__row', live: '.cm-content .flex-dice-roller-block__row' };
const ALL = { read: '.markdown-preview-view .flex-dice-roller-block__all', live: '.cm-content .flex-dice-roller-block__all' };
const texts = (selector: string) => app.eval<string[]>(`[...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => e.textContent.trim())`);
const results = (selector: string) => app.eval<string[]>(`[...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => e.querySelector('.flex-dice-roller-result')?.textContent.trim() ?? '')`);
const count = () => app.eval<number>(`${PLUGIN}.history.length`);

test('a block draws its lines, and a wrong one does not stop the others', async () => {
  for (const mode of ['read', 'live'] as const) {
    await app.eval(`(() => { ${PLUGIN}.rolls.forget(); ${PLUGIN}.refreshNotes(); })()`);
    await app.note('block.md', mode);
    // The note can be drawn again after it opens, so the lines are counted and read in the same moment.
    let rows: string[] = [];
    for (const end = Date.now() + 6000; rows.length !== 10 && Date.now() < end; ) rows = await texts(ROWS[mode]);
    // The formula is there for a screen reader.
    assert.equal(rows[0], 'Attack1d1+4');
    assert.equal(rows[2], '2d1');
    assert.match(rows[5], /^Wrong1d6\+\(.+/);
    assert.match(rows[6], /never writes into the note/);
    assert.deepEqual(await texts(`${mode === 'read' ? '.markdown-preview-view' : '.cm-content'} .flex-dice-roller-block__title`), ['Goblin']);
    // A click on the name rolls its line, and the same line of the other block is another roll.
    await app.click(ROWS[mode], 0);
    await app.until(`document.querySelectorAll('${ROWS[mode]}')[0].querySelector('.flex-dice-roller-result')`);
    assert.deepEqual((await results(ROWS[mode])).map((text) => text !== ''), [true, false, false, false, false, false, false, false, false, false], mode);
    const first = await count();
    await app.click(ALL[mode], 0);
    await app.until(`${PLUGIN}.history.length === ${first + 6}`);
    const shown = await results(ROWS[mode]);
    assert.deepEqual([...shown.slice(0, 4), ...shown.slice(5)], ['5▲', '4▲', '2', 'Rope', '', '', '2▲', '', ''], mode);
    assert.match(shown[4], /Two lines\s+of one room/);
    // The names are the labels of the cards, and the text of the note has its own roll.
    assert.deepEqual(await app.eval(`${PLUGIN}.history.slice(0, 6).map((e) => e.label ?? null)`), [null, 'Room', 'Loot', null, 'Damage', 'Attack']);
    assert.match(await app.eval<string>(`document.querySelector('.flex-dice-roller-speaker[aria-live]').textContent`), /Attack.*5.*Damage.*4.*Rope/s);
    await app.screenshot(`block-${mode}`);
    // The callout has its button too.
    await app.click(ALL[mode], 1);
    await app.until(`document.querySelectorAll('${ROWS[mode]}')[9].querySelector('.flex-dice-roller-result')?.textContent.trim() === '10▲'`);
  }
  assert.equal(await app.eval(`app.vault.adapter.read('block.md')`), NOTE);
});

test('the dice of a block are thrown together, and a click shows the results', async () => {
  await app.eval(`(() => { ${PLUGIN}.settings.dice3d = 'on'; ${PLUGIN}.rolls.forget(); document.querySelectorAll('.notice').forEach((n) => n.click()); })()`);
  await app.eval(`(async () => { await app.vault.create('dice-block.md', '\`\`\`dice\\nAttack: 1d20+4\\nDamage: 2d6\\nBig: 30d6\\n\`\`\`\\n'); })()`);
  await app.note('dice-block.md');
  await app.until(`document.querySelectorAll('${ROWS.read}').length === 3`);
  const first = await count();
  await app.click(ALL.read, 0);
  await app.until(`${PLUGIN}.tray.flying`);
  assert.equal(await app.eval(`document.querySelectorAll('canvas.flex-dice-roller-tray').length`), 1);
  assert.equal(await count(), first);
  await app.screenshot('block-dice');
  await app.click(ALL.read, 0);
  await app.until(`${PLUGIN}.history.length === ${first + 3}`);
  assert.ok((await results(ROWS.read)).every((text) => text !== ''));
  await app.eval(`(() => { ${PLUGIN}.settings.dice3d = 'off'; })()`);
});

test('the commands work on the line with the cursor', async () => {
  await app.note('block.md', 'live');
  await app.eval(`${PLUGIN}.rolls.forget()`);
  const first = await count();
  await app.eval(`(() => { const { editor } = app.workspace.activeLeaf.view; editor.focus(); editor.setCursor({ line: 8, ch: 3 }); })()`);
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:roll-here')`);
  await app.until(`${PLUGIN}.history.length === ${first + 1}`);
  assert.equal(await app.eval(`${PLUGIN}.history[0].label`), 'Damage');
  await app.until(`document.querySelector('.flex-dice-roller-details')`);
  await app.eval(`${PLUGIN}.notes.details.close()`);
  await app.eval(`(() => { const { editor } = app.workspace.activeLeaf.view; editor.setCursor({ line: 3, ch: 2 }); })()`);
  await app.until(`document.querySelectorAll('${ROWS.live}').length === 10`);
  // The command that rolls the note rolls the lines too, with no card.
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:reroll-note')`);
  await app.until(`document.querySelectorAll('${ROWS.live}')[0]?.querySelector('.flex-dice-roller-result')?.textContent.trim() === '5▲'`);
  assert.equal(await count(), first + 1);
});

test('the menu puts the cursor in the line', async () => {
  await app.note('block.md', 'live');
  await app.until(`document.querySelectorAll('${ROWS.live}').length === 10`);
  await app.click(ROWS.live, 1, { button: 'right' });
  await app.until(`document.querySelector('.menu')`);
  await app.eval(`[...document.querySelectorAll('.menu .menu-item')].find((item) => item.textContent.includes('Edit the formula')).click()`);
  await app.until(`app.workspace.activeLeaf.view.editor.getSelection() === 'Damage: 1d1+str'`);
});

test('a line added before moves the results with their lines', async () => {
  await app.note('block.md', 'live');
  await app.eval(`(() => { ${PLUGIN}.rolls.forget(); app.workspace.activeLeaf.view.editor.setCursor({ line: 3, ch: 2 }); })()`);
  await app.until(`document.querySelectorAll('${ROWS.live}').length === 10`);
  await app.eval(`app.workspace.activeLeaf.view.editor.replaceRange('\`\`\`dice\\nDamage: 1d1+9\\n\`\`\`\\n\\n', { line: 3, ch: 0 })`);
  await app.until(`document.querySelectorAll('${ROWS.live}').length === 11`);
  await new Promise((resolve) => setTimeout(resolve, 600));
  await app.click(ROWS.live, 10);
  await app.until(`document.querySelectorAll('${ROWS.live}')[10].querySelector('.flex-dice-roller-result')?.textContent.trim() === '10▲'`);
  assert.equal((await results(ROWS.live))[0], '');
  await app.eval(`app.commands.executeCommandById('editor:undo') || app.workspace.activeLeaf.view.editor.undo()`);
});

test('on a phone, a row is a target for a finger', async () => {
  await app.phone(true);
  await app.eval(`(async () => { await app.vault.create('phone-block.md', ${JSON.stringify(NOTE)}); })()`);
  await app.note('phone-block.md');
  await app.until(`document.querySelectorAll('${ROWS.read}').length === 10`);
  const small = await app.eval<number>(`Math.min(...[...document.querySelectorAll('${ROWS.read}, ${ALL.read}')].map((e) => e.getBoundingClientRect().height))`);
  assert.ok(small >= 43.5, `${small} px`);
  await app.touch(ALL.read, 0);
  await app.until(`document.querySelectorAll('${ROWS.read}')[4].querySelector('.flex-dice-roller-box')`);
  assert.equal(await app.eval(`document.querySelector('.markdown-preview-view').scrollWidth > document.querySelector('.markdown-preview-view').clientWidth + 1`), false);
  await app.eval(`document.querySelector('.flex-dice-roller-block').scrollIntoView()`);
  await app.screenshot('block-phone');
  await app.phone(false);
});

test('in a note with the endings of Windows, the results of a block stay when it is opened again', async (t) => {
  const file = `app.vault.getAbstractFileByPath('windows.md')`;
  await app.eval(`(async () => { await app.vault.create('windows.md', '---\\r\\nstr: 3\\r\\n---\\r\\n\`\`\`dice\\r\\nAttack: 1d1+4\\r\\nDamage: 1d1+str\\r\\n\`\`\`\\r\\n\\r\\nText \`dice: 1d1+1\`\\r\\n'); })()`);
  t.after(() => app.eval(`app.vault.delete(${file})`));
  const seen = (count: number, mode: keyof typeof ROWS = 'read') => app.until(`[...document.querySelectorAll('${ROWS[mode]}')].filter((e) => e.getClientRects().length && e.querySelector('.flex-dice-roller-result')).length === ${count}`);
  const open = () => app.eval(`(async () => { const leaf = app.workspace.getLeaf('tab'); await leaf.openFile(${file}, { active: true, state: { mode: 'preview' } }); })()`);
  await open();
  // Obsidian draws a note that it opens more than once, and between two times there are no rows.
  await app.until(`(() => { const rows = [...document.querySelectorAll('${ROWS.read}')].filter((e) => e.getClientRects().length); if (rows.length === 2) rows.forEach((e) => e.click()); return rows.length === 2; })()`);
  await seen(2);
  // The same places in the editor, and in the note that is closed and opened again.
  await app.eval(`app.commands.executeCommandById('markdown:toggle-preview')`);
  await seen(2, 'live');
  await app.eval(`app.workspace.getMostRecentLeaf().detach()`);
  await open();
  await seen(2);
  assert.deepEqual(await app.eval(`[...${PLUGIN}.rolls.results.keys()].filter((k) => k.startsWith('windows.md')).filter((k) => /-\\d+$/.test(k))`), []);
  await app.eval(`app.workspace.getMostRecentLeaf().detach()`);
});

test('nothing failed in the console', () => {
  assert.deepEqual(app.errors, []);
});
