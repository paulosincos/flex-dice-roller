// What a roll says that it did not roll is seen in each place of a result; and a saved formula with a name that no new one can have.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

const NOTE = `
Hit: \`dice: 1d8 slashing + 2d6\`

Kept: \`dice+: 1d8 slashing + 2d6|avrae\`

\`\`\`dice
Fire: 3d6x10|fvtt
\`\`\`
`;
const SAID = '"+ 2d6" at position 14 is in the comment, and it was not rolled.';
const NEVER = '"x10" at position 4 does nothing: these dice have no such face.';

const plugin = `app.plugins.plugins['flex-dice-roller']`;
const ROLL = { read: '.markdown-preview-view .flex-dice-roller-roll', live: '.cm-content .flex-dice-roller-roll' };
const ROW = { read: '.markdown-preview-view .flex-dice-roller-block__row', live: '.cm-content .flex-dice-roller-block__row' };
const DETAILS = '.flex-dice-roller-details';
const EDIT = '.flex-dice-roller-edit';
const CARD = '.flex-dice-roller-history .flex-dice-roller-card';

let app: Obsidian;
before(async () => {
  app = await Obsidian.start({ notes: { 'said.md': NOTE }, data: { formulas: { F: '1d6' } } });
});
after(() => app?.close());

const has = (selector: string, text: string, index = 0) => app.until(`document.querySelectorAll(${JSON.stringify(selector)})[${index}]?.textContent.includes(${JSON.stringify(text)})`);
const items = (name: string) => `[...document.querySelectorAll('.menu .menu-item')].findIndex((e) => e.textContent.startsWith(${JSON.stringify(name)}))`;
const notes = (at: number) => app.eval<string[]>(`${plugin}.history[${at}].roll.notes`);

for (const mode of ['read', 'live'] as const) {
  test(`a roll in a note and the one of a block say it, in ${mode} mode`, async () => {
    await app.eval(`(() => { ${plugin}.rolls.forget(); ${plugin}.refreshNotes(); })()`);
    await app.note('said.md', mode);
    await app.until(`document.querySelectorAll('${ROW[mode]}').length === 1`);
    await app.click(ROLL[mode], 0);
    await has(ROLL[mode], SAID);
    await has('.flex-dice-roller-speaker[aria-live]', SAID);
    await app.click(ROW[mode], 0);
    await has(ROW[mode], NEVER);
    await app.screenshot(`formula-notes-${mode}`);
    await app.hover(ROLL[mode], 0);
    await has(DETAILS, SAID);
    await app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
    await app.until(`!document.querySelector('${DETAILS}')`);
  });
}

test('a dice+ writes it, and shows it again when the note is opened', async () => {
  await app.note('said.md', 'read');
  await app.click(ROLL.read, 1);
  await app.until(`app.vault.adapter.read('said.md').then((t) => t.includes(${JSON.stringify(`- ${SAID}\``)}))`);
  await app.eval(`(() => { ${plugin}.rolls.forget(); ${plugin}.refreshNotes(); })()`);
  await app.note('said.md', 'read');
  await has(ROLL.read, SAID, 1);
});

test('an edited roll says it too, in the note and in its card', async () => {
  await app.eval(`(async () => { await app.commands.executeCommandById('flex-dice-roller:open-history'); app.workspace.rightSplit.expand(); })()`);
  await app.note('said.md', 'read');
  await app.click(ROLL.read, 0);
  await has(ROLL.read, SAID);
  await app.click(ROLL.read, 0, { button: 'right' });
  await app.until(`${items('Edit this roll')} >= 0`);
  await app.click('.menu .menu-item', await app.eval<number>(items('Edit this roll')));
  await app.until(`!!document.querySelector('${EDIT}')`);
  await app.eval(`(() => { const i = document.querySelector('${EDIT}__part input'); i.value = '2d8'; i.dispatchEvent(new Event('input')); })()`);
  await app.click(`${EDIT}__buttons .mod-cta`);
  await app.until(`!document.querySelector('${EDIT}')`);
  await has(ROLL.read, SAID);
  assert.equal(await app.eval(`${plugin}.history[0].formula`), '2d8 slashing + 2d6');
  assert.deepEqual(await notes(0), [SAID]);
  // The card says it closed, and open.
  await has(CARD, SAID);
  await app.click(`${CARD}__formula`, 0);
  await app.until(`document.querySelector('${CARD}').matches('.is-open')`);
  await has(`${CARD} .flex-dice-roller-detail`, SAID);
  await app.screenshot('formula-notes-card');
});

test('a saved formula with the name F can be changed and keep it, and a new one cannot have it', async () => {
  const tab = 'app.setting.activeTab.containerEl';
  const modal = `[...new Set([document, ${tab}.ownerDocument])].flatMap((d) => [...d.querySelectorAll('.modal')]).find((e) => [...e.querySelectorAll('button')].some((b) => b.textContent === 'Save'))`;
  const fill = (row: string, value: string) => app.eval(`(() => { const i = [...${modal}.querySelectorAll('.setting-item')].find((e) => e.querySelector('.setting-item-name').textContent === '${row}').querySelector('input'); i.value = ${JSON.stringify(value)}; i.dispatchEvent(new Event('input')); })()`);
  const save = () => app.eval(`[...${modal}.querySelectorAll('button')].find((b) => b.textContent === 'Save').click()`);
  await app.eval(`void (app.setting.open(), app.setting.openTabById('flex-dice-roller'))`);
  await app.until(`${tab}.querySelector('[aria-label="Edit"]')`);
  await app.eval(`${tab}.querySelector('[aria-label="Edit"]').click()`);
  await app.until(`!!(${modal})`);
  await fill('Formula', '2d6+1');
  await save();
  await app.until(`!(${modal}) && ${plugin}.settings.formulas.F === '2d6+1'`);
  await app.eval(`[...${tab}.querySelectorAll('button, .clickable-icon')].find((b) => b.textContent === 'New formula' || b.getAttribute('aria-label') === 'New formula').click()`);
  await app.until(`!!(${modal})`);
  await fill('Formula', '1d4');
  await fill('Name in formulas', 'F');
  await save();
  await app.until(`${modal}.querySelector('.is-error').textContent.includes('cannot be read as a die')`);
  assert.equal(await app.eval(`${plugin}.settings.formulas.F`), '2d6+1');
});

test('nothing failed in the console', () => {
  assert.deepEqual(app.errors, []);
});
