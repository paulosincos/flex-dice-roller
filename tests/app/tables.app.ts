// How the row of a table is picked, and where the plugin says it.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

const NOTE = `Dice \`dice: [[^reaction]]\`

Formula \`dice: 3d[[^event]]\`

Row \`dice: [[^shop]]\`

Inside \`dice: 1d4+[[^bonus]]\`

Both \`dice: 1d4+[[^bonus]]+[[^extra]]\`

| 2D6  | Result     |
| ---- | ---------- |
| 2    | **Breath** |
| 3    | Bold       |
| 4-5  | Twice      |
| 6-8  | Shaken     |
| 9-10 | Setback    |
| 11   | Vision     |
| 12   | Seize      |

^reaction

| 2d6+1 | Event |
| ----- | ----- |
| 3-13  | Any   |

^event

| 4d6kh3 | Item |
| ------ | ---- |
| 3-18   | Rope |

^shop

| 1d1+1 | Bonus |
| ----- | ----- |
| 2     | 10    |

^bonus

| Name | Extra |
| ---- | ----- |
| 5    | Any   |

^extra
`;
/** The forms of Dice Roller. Each one here has only one result. */
const FORMS = `Rows \`dice: 1d1+1[[^loot]]\`

Cell \`dice: [[^loot]]|xy\`

Lookup \`dice: [[^names]]|lookup=1d1+1\`

Column \`dice: [[^names]]|Gift|lookup=1d1+1\`

None \`dice: 1d1-1[[^loot]]\`

| Item | More |
| ---- | ---- |
| Rope | Rope |

^loot

| Roll | Who  | Gift |
| ---- | ---- | ---- |
| 1    | Ada  | Ring |
| 2    | Bram | Key  |

^names
`;
const PLUGIN = `app.plugins.plugins['flex-dice-roller']`;
const NOTES = '.flex-dice-roller-details .flex-dice-roller-details__note';
const WAYS = ['Picked with dice: 2D6', 'Picked with dice: 2d6+1', 'Picked by row', 'Picked with dice: 1d1+1 → 2 ([[^bonus]])'];
const texts = (selector: string) => app.eval<string[]>(`[...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => e.textContent)`);

let app: Obsidian;
before(async () => {
  app = await Obsidian.start({ notes: { 'reactions.md': NOTE, 'forms.md': FORMS } });
});
after(() => app?.close());

for (const [mode, selector] of [['read', '.markdown-preview-view .flex-dice-roller-roll'], ['live', '.cm-content .flex-dice-roller-roll']] as const) {
  test(`the forms of the tables of Dice Roller roll in ${mode} mode`, async () => {
    await app.rolled('forms.md', mode);
    await app.until(`document.querySelectorAll(${JSON.stringify(selector)}).length === 5`);
    const said = await texts(selector);
    for (const [i, what] of [/Rope.*Rope/, /Rope/, /Bram.*Key/, /Key/, /0/].entries()) assert.match(said[i], what);
    assert.ok(!said[3].includes('Bram'));
    await app.screenshot(`table-forms-${mode}`);
  });
}

for (const [mode, selector] of [['read', '.markdown-preview-view .flex-dice-roller-roll'], ['live', '.cm-content .flex-dice-roller-roll']] as const) {
  test(`the details say how the row was picked, in ${mode} mode`, async () => {
    await app.rolled('reactions.md', mode);
    for (const [i, way] of WAYS.entries()) {
      await app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
      await app.until(`!document.querySelector('.flex-dice-roller-details')`);
      await app.hover(selector, i);
      await app.until(`document.querySelector(${JSON.stringify(NOTES)})?.textContent === ${JSON.stringify(way)}`);
      if (i === 0) await app.screenshot(`table-details-${mode}`);
    }
  });
}

test('the total of the dice is what picks the row', async () => {
  type Row = { value: { text: string }; pieces: { die: string }[] };
  const rows = await app.eval<Row[]>(`(async () => {
    const p = ${PLUGIN};
    const from = p.history.length;
    for (let i = 0; i < 60; i++) await p.rollEntry({ id: 'x', formula: '[[reactions^reaction]]', table: true, at: 0 });
    return p.history.slice(0, p.history.length - from).map((e) => e.roll.lines[0]);
  })()`);
  assert.equal(rows.length, 60);
  const names = ['**Breath**', 'Bold', 'Twice', 'Twice', 'Shaken', 'Shaken', 'Shaken', 'Setback', 'Setback', 'Vision', 'Seize'];
  for (const { value, pieces } of rows) assert.equal(value.text, names[Number(pieces[1].die) - 2]);
});

test('a card of the history says it too, only when it is open', async () => {
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:open-history')`);
  await app.until(`document.querySelectorAll('.flex-dice-roller-card').length > 3`);
  const card = '.flex-dice-roller-card:first-child';
  const said = () => texts(`${card} .flex-dice-roller-card__body .flex-dice-roller-meta`);
  const open = async () => {
    assert.ok(!(await texts(card))[0].includes('Picked'));
    await app.click(`${card} button.flex-dice-roller-card__formula`);
    await app.until(`document.querySelector('${card}.is-open')`);
  };
  await open();
  assert.deepEqual(await said(), [WAYS[0]]);
  await app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
  await app.until(`!document.querySelector('.flex-dice-roller-details')`);
  await app.click('.markdown-preview-view .flex-dice-roller-roll, .cm-content .flex-dice-roller-roll', 4);
  await app.until(`document.querySelector('${card} .flex-dice-roller-card__formula').textContent.includes('extra')`);
  await open();
  assert.deepEqual(await said(), [WAYS[3], 'Picked by row ([[^extra]])']);
  await app.screenshot('table-history');
  assert.deepEqual(app.errors, []);
});
