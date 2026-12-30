import assert from 'node:assert/strict';
import { test } from 'node:test';
import { t } from '../src/i18n.ts';
import { drawRow, rollCount } from '../src/table-pick.ts';
import type { Drawn } from '../src/table-pick.ts';
import { tableIn } from '../src/table-read.ts';
import type { NoteTable } from '../src/table-read.ts';

function table(...lines: string[]): NoteTable {
  const found = tableIn(lines.join('\n'), null);
  assert.ok(found);
  return found;
}

/** Random numbers in this order; asking for one more than these is a mistake. */
function inOrder(...numbers: number[]): () => number {
  let at = 0;
  return () => {
    assert.ok(at < numbers.length, 'too many random numbers');
    return numbers[at++];
  };
}

/** The random number that gives this face. */
const face = (value: number, faces: number): number => (value - 0.5) / faces;

function drawn(result: Drawn | string): Drawn {
  if (typeof result === 'string') assert.fail(result);
  return result;
}

const weather = table('| d6 | Sky | Wind |', '|-|-|-|', '| 1-3 | Clear | Calm |', '| 4 | Rain | Strong |', '| 4-5 | Snow | |');
const shop = table('Item | Cost | Note', '-|-|-', 'Rope | 1 |', 'Lamp | | old', 'Tent | 9 |');
const travel = table('`dice: 2d6` | Event', '-|-', '2-6 | Quiet', '7 to 11 | Storm');

test('the die is rolled once, and the first row that covers it wins', () => {
  assert.deepEqual(drawn(drawRow(weather, null, inOrder(face(2, 6)))).cells, ['Clear', 'Calm']);
  const both = drawn(drawRow(weather, null, inOrder(face(4, 6))));
  assert.deepEqual([both.roll, both.cells, both.none], [4, ['Rain', 'Strong'], undefined]);
  assert.equal(drawn(drawRow(weather, null, () => 0)).roll, 1);
});

test('a number with no row is a result that keeps the number', () => {
  const result = drawRow(table('d6 | a', '-|-', '1 | x'), 1, () => 0.999999);
  assert.deepEqual(result, { roll: 6, by: { formula: 'd6' }, cells: [t('table.noRow')], none: true });
});

test('a formula of a lookup table picks by its total', () => {
  assert.deepEqual(drawRow(travel, null, inOrder(face(1, 6), face(2, 6))), { roll: 3, by: { formula: '2d6' }, cells: ['Quiet'] });
  assert.deepEqual(drawRow(travel, null, inOrder(face(6, 6), face(5, 6))), { roll: 11, by: { formula: '2d6' }, cells: ['Storm'] });
  assert.deepEqual(drawRow(travel, null, inOrder(face(6, 6), face(6, 6))), { roll: 12, by: { formula: '2d6' }, cells: [t('table.noRow')], none: true });
});

test('a formula in the header picks by its total, and says how it is written', () => {
  const reaction = table('| 2D6 | Result |', '|-|-|', '| 2 | Breath |', '| 3-11 | Shaken |', '| 12 | Seize |');
  assert.deepEqual(drawRow(reaction, null, inOrder(face(1, 6), face(1, 6))), { roll: 2, by: { formula: '2D6' }, cells: ['Breath'] });
  assert.deepEqual(drawRow(reaction, 'Result', inOrder(face(6, 6), face(6, 6))), { roll: 12, by: { formula: '2D6' }, cells: ['Seize'] });
  // The default count of the settings is of the Dice Roller notation, and not of a header.
  assert.equal(drawn(drawRow(table('d6+1 | a', '-|-', '2-7 | x'), null, inOrder(face(4, 6)), { count: 3, faces: 8 })).roll, 5);
  assert.deepEqual(drawn(drawRow(table('1d6-3 | a', '-|-', '-2 | x', '-1+ | y'), null, inOrder(face(1, 6)))).cells, ['x']);
});

test('the notation is the one of Dice Roller, with its defaults', () => {
  // Only that notation reads `1d66%`.
  assert.equal(drawn(drawRow(table('dice: 1d66% | a', '-|-', '1+ | x'), null, () => 0)).roll, 11);
  const short = table('dice: d | a', '-|-', '1+ | x');
  assert.equal(drawn(drawRow(short, null, () => 0.999, { count: 2, faces: 8 })).roll, 16);
});

test('a formula that fails gives its error', () => {
  assert.equal(drawRow(table('dice: 2d6+ | a', '-|-', '1 | x'), null, () => 0), t('error.endsEarly'));
  assert.match(String(drawRow(table('dice: {1d6,2d6} | a', '-|-', '1 | x'), null, () => 0)), /\|roll20/);
});

test('with no die, each row has the same chance, with one random number', () => {
  const seen = [0, 0.34, 0.67, 0.999].map((n) => drawn(drawRow(shop, 1, inOrder(n))).cells[0]);
  assert.deepEqual(seen, ['Rope', 'Lamp', 'Tent', 'Tent']);
  assert.deepEqual(drawRow(shop, null, inOrder(0)), { roll: null, by: 'row', cells: ['Rope', '1', ''] });
});

test('a row with fewer cells has empty ones', () => {
  assert.deepEqual(drawn(drawRow(table('a | b | c', '-|-|-', 'x |'), null, () => 0)).cells, ['x', '', '']);
});

test('the die is not counted as a column', () => {
  assert.deepEqual(drawn(drawRow(weather, 1, () => 0)).cells, ['Clear']);
  assert.deepEqual(drawn(drawRow(weather, 2, () => 0)).cells, ['Calm']);
  assert.equal(drawRow(weather, 'd6', () => 0), t('table.noColumn', { column: 'd6' }));
});

test('a column that is not there is an error, and nothing is rolled', () => {
  assert.equal(drawRow(weather, 3, inOrder()), t('table.noColumn', { column: 3 }));
  assert.equal(drawRow(travel, 'Loot', inOrder()), t('table.noColumn', { column: 'Loot' }));
  assert.equal(drawRow(shop, 0, inOrder()), t('table.noColumn', { column: 0 }));
});

test('by a header, empty cells are not in the draw', () => {
  assert.deepEqual([0, 0.49, 0.5, 0.99].map((n) => drawn(drawRow(shop, 'cost', () => n)).cells[0]), ['1', '1', '9', '9']);
  // By a number, they are.
  assert.deepEqual(drawn(drawRow(shop, 2, () => 0.5)).cells, ['']);
});

test('a die picks an empty cell too', () => {
  const result = drawn(drawRow(weather, 'Wind', () => face(5, 6)));
  assert.deepEqual([result.roll, result.cells], [5, ['']]);
});

test('it is an error when all are empty', () => {
  assert.equal(drawRow(table('a | b', '-|-', 'x |', 'y |'), 'b', inOrder()), t('table.noColumn', { column: 'b' }));
});

test('any cell, but not of the first column', () => {
  const places = table('| Place | Common | Rare |', '|-|-|-|', '| Wood | Rope | Bow |', '| City | Coin | |');
  const cell = (of: NoteTable, number: number) => drawRow(of, 'xy', inOrder(number), undefined, true);
  assert.deepEqual([0, 0.34, 0.67, 0.999].map((n) => drawn(cell(places, n)).cells), [['Rope'], ['Bow'], ['Coin'], ['Coin']]);
  assert.deepEqual(cell(places, 0), { roll: null, by: 'cell', cells: ['Rope'] });
  // The column of the die is the first one, and is already out.
  assert.deepEqual([0, 0.999].map((n) => drawn(cell(weather, n)).cells), [['Clear'], ['Snow']]);
  assert.equal(drawRow(table('a | b', '-|-', 'x |'), 'xy', inOrder(), undefined, true), t('table.noCells'));
});

test('a column with the name comes before any cell, and so does a lookup table', () => {
  assert.deepEqual(drawn(drawRow(table('a | b | xy', '-|-|-', '1 | 2 | 3'), 'xy', () => 0, undefined, true)), { roll: null, by: 'row', cells: ['3'] });
  assert.deepEqual(drawRow(travel, 'xy', inOrder(face(1, 6), face(2, 6)), undefined, true), { roll: 3, by: { formula: '2d6' }, cells: ['Quiet'] });
});

test('how many rows', () => {
  assert.equal(rollCount('1d4+1', inOrder(face(3, 4))), 4);
  assert.equal(rollCount('D4 + 1', inOrder(face(3, 4))), 4);
  assert.equal(rollCount('1d4-3', inOrder(face(1, 4))), -2);
});

test('the warning goes with the result, also with no row', () => {
  assert.equal(drawn(drawRow(weather, null, () => 0)).warning, t('table.overlap', { value: 4 }));
  const gap = drawn(drawRow(weather, null, () => 0.999));
  assert.deepEqual([gap.none, gap.warning], [true, t('table.overlap', { value: 4 })]);
  assert.equal(drawn(drawRow(table('d4 | a', '-|-', '1 | x', 'two | y'), null, () => 0)).warning, t('table.badCell', { cell: 'two' }));
  assert.equal('warning' in drawn(drawRow(shop, null, () => 0)), false);
});
