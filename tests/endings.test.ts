// A note that another program wrote on Windows ends its lines with `\r\n`, and git writes them so there: it is read as any other one.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { blockPlaceAt, blockPlaces, numbersOf as linesOf } from '../src/block.ts';
import { numbersOf } from '../src/note-numbers.ts';
import { readRollCode } from '../src/roll-code.ts';
import { followPlace, placesOf } from '../src/keep.ts';
import { listRows, pickPart } from '../src/pick.ts';
import type { NoteParts } from '../src/pick.ts';
import { reviewNote } from '../src/review.ts';
import { tableIn } from '../src/table-read.ts';
import { readTableCode } from '../src/table-code.ts';

const ROOT = join(import.meta.dirname, '..');
const unix = (text: string) => text.replace(/\r\n/g, '\n');
const windows = (text: string) => unix(text).replace(/\n/g, '\r\n');
const NOTES = ['tests/vault', 'tests/session/vault'].flatMap((dir) =>
  readdirSync(join(ROOT, dir)).filter((name) => name.endsWith('.md')).map((name) => ({ name, text: unix(readFileSync(join(ROOT, dir, name), 'utf8')) })),
);
const MADE = '---\nstr: 3\ncode: "`dice: 1d4`"\n---\n`dice: 1d6 +\n2` and `dice+: 1d6 → 4`\n\n```dice\nAttack: 1d20\nAttack: 1d20\n```\n\n> [!info] One\n> ~~~dice\n> Attack: 1d20\n> ~~~\n\n```js\n`dice: 1d8`\n```\n\n`dice: 1d8`\n';

/** What was found, with the text of its place and not its offsets, which change with the endings. */
const found = <T extends { from: number; to: number }>(text: string, places: readonly T[]) => places.map(({ from, to, ...rest }) => ({ ...rest, raw: unix(text.slice(from, to)) }));

test('the rolls of a note are the same ones with the endings of Windows', () => {
  assert.ok(NOTES.length > 10);
  assert.ok(NOTES.some(({ text }) => blockPlaces(text).length > 0));
  for (const { name, text } of [...NOTES, { name: 'made', text: MADE }]) {
    const other = windows(text);
    assert.deepEqual(found(other, blockPlaces(other)), found(text, blockPlaces(text)), name);
    assert.deepEqual(found(other, placesOf(other)), found(text, placesOf(text)), name);
    assert.deepEqual([...numbersOf(other)], [...numbersOf(text)], name);
    const read = (code: string) => readRollCode(code, 'roll20');
    assert.deepEqual(reviewNote(other, read), reviewNote(text, read), name);
  }
});

test('a block and a code are found where they are, with the endings of Windows', () => {
  const text = windows(MADE);
  assert.deepEqual(placesOf(text).map(({ code }) => code), ['dice: 1d6 + 2', 'dice+: 1d6', 'dice: 1d8']);
  assert.deepEqual(blockPlaces(text).map(({ text, nth }) => [text, nth]), [['Attack: 1d20', 0], ['Attack: 1d20', 1], ['Attack: 1d20', 2]]);
  assert.deepEqual(linesOf(text, ['Attack: 1d20', 'Attack: 1d20'], text.indexOf('```dice')), [0, 1]);
  assert.equal(blockPlaceAt(text, text.indexOf('Attack') + 3)?.nth, 0);
  // The editor has the same note with the other endings.
  assert.equal(followPlace(MADE, text, { code: 'dice: 1d8', nth: 0 })?.from, text.lastIndexOf('`dice: 1d8`'));
});

test('a table and a text are picked the same, with the endings of Windows', () => {
  const table = '# Loot\n\n| d4 | Item |\n| --- | --- |\n| 1-2 | Rope |\n| 3-4 | Lamp |\n\n^loot\n';
  assert.ok(tableIn(table, null));
  for (const section of [null, { kind: 'heading', name: 'Loot' }, { kind: 'block', name: 'loot' }] as const) assert.deepEqual(tableIn(windows(table), section), tableIn(table, section));
  const made = (text: string): NoteParts => {
    const at = (type: string, start: string, end: string) => ({ type, from: text.indexOf(start), to: text.indexOf(end) + end.length });
    const [list, lines] = [at('list', '- One', 'below'), at('paragraph', 'First', '^two')];
    return { path: 'a.md', link: 'a', text, blocks: [list, { ...lines, id: 'two' }], items: [{ top: true, from: list.from, to: text.indexOf('One') + 3 }, { top: true, from: text.indexOf('- Two'), to: list.to }] };
  };
  const note = '- One\n- Two\n  - below\n\nFirst line\nof two ^two\n';
  const [a, b] = [made(note), made(windows(note))];
  assert.deepEqual(listRows(a, null), [['One'], ['Two\n- below']]);
  assert.deepEqual(listRows(b, null), listRows(a, null));
  for (const code of ['[[a^two]]', '[[a]]|line', '[[a]]|paragraph']) {
    const roll = readTableCode(`dice: ${code}`);
    assert.ok(roll);
    for (const random of [0, 0.4, 0.8]) assert.deepEqual(pickPart(b, roll, () => random, null)?.cells, pickPart(a, roll, () => random, null)?.cells, code);
  }
});
