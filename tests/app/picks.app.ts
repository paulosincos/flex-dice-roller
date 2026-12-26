import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

const INN = `---
tags: [place]
---
# The inn

A tavern by the road.

## Rumors

- The mayor lies
- A wolf
  - It is white
- A ghost ^ghost

## Rooms

> [!info] Cellar
> Dark and **wet**

Two lines
of one room. ^room
`;
const NOTE = `Rumor \`dice: [[Inn]]\` here

Ghost \`dice: [[Inn^ghost]]\` and wolf \`dice: [[Inn#Rumors]]|line\`

Room \`dice: [[Inn^room]]\` after

Cellar \`dice: [[Inn]]|callout|label(Cellar)\`

People \`dice: #npc\`

One \`dice: #npc|-\` and link \`dice: #npc|link\`

Crowd \`dice: #crowd\` and \`dice: #crowd|-\` and \`dice: #nobody\`

> Quote \`dice-mod: [[Inn^room]]\`

| a |
| --- |
| \`dice-mod: [[Inn^room]]\` |

Keep \`dice+: [[Inn^ghost]]\` and \`dice+: [[Inn^room]]\`
`;

const crowd = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`crowd-${i}.md`, `Someone ${i} #crowd\n`]));

let app: Obsidian;
before(async () => {
  app = await Obsidian.start({
    notes: { 'Inn.md': INN, 'picks.md': NOTE, 'Ann.md': '---\ntags: npc/elf\n---\n# Ann\n\nAnn is **an elf**.\n', 'Bo.md': 'Bo is a smith. #NPC\n', ...crowd },
  });
});
after(() => app?.close());

const READ = '.markdown-preview-view .flex-dice-roller-roll';
const LIVE = '.cm-content .flex-dice-roller-roll';
const PLUGIN = `app.plugins.plugins['flex-dice-roller']`;
const result = (selector: string, index: number) => app.eval<string>(`document.querySelectorAll(${JSON.stringify(selector)})[${index}]?.querySelector('.flex-dice-roller-result')?.textContent.trim() ?? ''`);
const rolled = async (selector: string, index: number) => {
  // On the icon: what was picked may have a link.
  await app.click(`${selector} .flex-dice-roller-button`, index);
  await app.until(`document.querySelectorAll(${JSON.stringify(selector)})[${index}].querySelector('.flex-dice-roller-result')?.textContent.trim().length > 1`);
  return result(selector, index);
};
const notice = async (text: string) => {
  await app.until(`[...document.querySelectorAll('.notice')].some((n) => n.textContent.includes(${JSON.stringify(text)}))`);
  await app.eval(`document.querySelectorAll('.notice').forEach((n) => n.click())`);
  await app.until(`document.querySelectorAll('.notice').length === 0`);
};

test('the links and the tags of a note pick from the other notes, in both modes', async () => {
  await app.until(`app.metadataCache.getFileCache(app.vault.getAbstractFileByPath('crowd-299.md')) !== null`, 15000);
  for (const [mode, selector] of [['read', READ], ['live', LIVE]] as const) {
    const started = Date.now();
    await app.note('picks.md', mode);
    await app.until(`document.querySelectorAll('${selector}').length >= 12`);
    assert.ok(Date.now() - started < 3000, 'the note does not wait for the notes of a tag');
    assert.match(await rolled(selector, 0), /The mayor lies|A wolf|A ghost/);
    assert.equal(await rolled(selector, 1), 'A ghost');
    assert.match(await rolled(selector, 2), /The mayor lies|A wolf|It is white|A ghost/);
    const room = await rolled(selector, 3);
    assert.match(room, /Two lines\s*of one room\./);
    assert.match(room, /Inn$/);
    assert.match(await rolled(selector, 4), /Cellar[\s\S]*Dark and wet/);
    assert.ok(await app.eval(`document.querySelectorAll('${selector}')[4].querySelector('.callout') !== null`));
    const people = await rolled(selector, 5);
    assert.match(people, /Ann is an elf\.[\s\S]*Bo is a smith\./);
    assert.equal(await app.eval(`document.querySelectorAll('${selector}')[5].querySelectorAll('.flex-dice-roller-box a.internal-link.flex-dice-roller-from').length`), 2);
    assert.match(await rolled(selector, 6), /Ann is an elf|Bo is a smith/);
    assert.match(await rolled(selector, 7), /^(Ann|Bo)$/);
    // Too many notes, one of them, and none.
    await app.click(selector, 8);
    await notice('300 notes have the tag #crowd');
    assert.match(await rolled(selector, 9), /Someone \d+/);
    await app.click(selector, 10);
    await notice('No other note has the tag #nobody');
    // A long result is as wide as the note, and starts in a line of its own.
    const wide = await app.eval<number>(`(() => { const r = document.querySelectorAll('${selector}')[3]; return r.getBoundingClientRect().width / r.parentElement.getBoundingClientRect().width; })()`);
    assert.ok(wide > 0.9, `${mode}: ${wide}`);
    await app.screenshot(`picks-${mode}`);
    if (mode === 'read') await app.eval(`${PLUGIN}.rolls.forget?.()`);
  }
});

test('Ctrl and a click open where the text came from', async () => {
  await app.note('picks.md');
  await app.until(`document.querySelectorAll('${READ}').length >= 12`);
  await rolled(READ, 1);
  await app.eval(`document.querySelectorAll('${READ}')[1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }))`);
  await app.until(`app.workspace.getLeavesOfType('markdown').some((leaf) => leaf.view.file?.path === 'Inn.md')`);
  // Obsidian fails when a note is closed while it opens.
  await new Promise((resolve) => setTimeout(resolve, 500));
  await app.eval(`app.workspace.getLeavesOfType('markdown').filter((leaf) => leaf.view.file?.path === 'Inn.md').forEach((leaf) => leaf.detach())`);
});

test('the card keeps the text and the link, and rolls again', async () => {
  const [entry] = await app.eval<{ table: boolean; roll: { lines: { from?: string }[] } }[]>(`${PLUGIN}.history.filter((e) => e.formula === '[[Inn^room]]').slice(0, 1)`);
  assert.equal(entry.table, true);
  assert.equal(entry.roll.lines[0].from, 'Inn#^room');
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:open-history')`);
  await app.until(`document.querySelector('.flex-dice-roller-card .flex-dice-roller-box a.flex-dice-roller-from')`);
  const count = () => app.eval<number>(`${PLUGIN}.history.length`);
  const first = await count();
  await app.click('.flex-dice-roller-card__again', 0);
  await app.until(`${PLUGIN}.history.length === ${first + 1}`);
  await app.screenshot('picks-cards');
  await app.eval(`app.workspace.rightSplit.collapse()`);
});

test('a text of several lines is written whole, but not into a cell or a code', async () => {
  await app.eval(`document.querySelectorAll('.notice').forEach((n) => n.click())`);
  await app.note('picks.md');
  await app.until(`document.querySelectorAll('${READ}').length >= 14`);
  const text = () => app.eval<string>(`app.vault.adapter.read('picks.md')`);
  // A cell stays as it is.
  await app.click(READ, 12);
  await notice('does not fit in the cell of a table');
  assert.ok((await text()).includes('| `dice-mod: [[Inn^room]]` |'));
  await app.click(READ, 14);
  await notice('cannot be kept in the code');
  assert.ok((await text()).includes('`dice+: [[Inn^room]]`'));
  await app.click(READ, 13);
  await app.until(`app.vault.adapter.read('picks.md').then((t) => t.includes('\`dice+: [[Inn^ghost]] → A ghost\`'))`);
  await app.eval(`document.querySelectorAll('.notice').forEach((n) => n.click())`);
  await app.until(`document.querySelectorAll('.notice').length === 0`);
  await app.click(READ, 11);
  await app.until(`app.vault.adapter.read('picks.md').then((t) => t.includes('> Two lines\\n> of one room.'))`);
  await app.screenshot('picks-written');
  await app.click('.flex-dice-roller-undo');
  await app.until(`app.vault.adapter.read('picks.md').then((t) => t.includes('> Quote \`dice-mod: [[Inn^room]]\`'))`);
});

test('a long text of a table starts next to its icon, and the color of the roll is behind all of its lines', async () => {
  const long = 'The ogre sees a new way to win. '.repeat(12).trim();
  await app.eval(`(async () => { await app.vault.create('Fight.md', ${JSON.stringify(`- ${long}`)}); await app.vault.create('long.md', 'Card \`dice: [[Fight]]\` here'); })()`);
  for (const [mode, roll] of [['read', READ], ['live', '.cm-content .flex-dice-roller-roll']] as const) {
    await app.rolled('long.md', mode);
    await app.until(`document.querySelector('${roll} .flex-dice-roller-table-cell p')`);
    const [icon, lines, colored] = await app.eval<[number, number[], number]>(`(() => {
      const roll = document.querySelector('${roll}');
      const range = document.createRange();
      range.selectNodeContents(roll.querySelector('.flex-dice-roller-table-cell p'));
      const middle = (box) => (box.top + box.bottom) / 2;
      const boxes = [...roll.getClientRects()];
      const lines = [...range.getClientRects()].map(middle);
      return [middle(roll.querySelector('svg').getBoundingClientRect()), lines, lines.filter((y) => boxes.some((box) => box.top < y && y < box.bottom)).length];
    })()`);
    assert.ok(lines.length > 1, mode);
    assert.ok(Math.abs(lines[0] - icon) < 8, `${mode}: ${icon}, ${lines[0]}`);
    assert.equal(colored, lines.length, mode);
  }
});

test('a phone shows a long text as wide as the note', async () => {
  await app.phone(true);
  await app.note('picks.md');
  await app.until(`document.querySelectorAll('${READ}').length >= 12`);
  await app.eval(`document.querySelectorAll('.notice').forEach((n) => n.click())`);
  for (const index of [3, 4, 5]) await app.touch(READ, index);
  await app.until(`document.querySelectorAll('${READ} .flex-dice-roller-box').length >= 4`);
  const over = await app.eval<boolean>(`document.querySelector('.markdown-preview-view').scrollWidth > document.querySelector('.markdown-preview-view').clientWidth + 1`);
  assert.equal(over, false);
  await app.screenshot('picks-phone');
  await app.phone(false);
});

test('nothing failed in the console', () => {
  assert.deepEqual(app.errors, []);
});
