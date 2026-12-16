import assert from 'node:assert/strict';
import test from 'node:test';

import { findTable, parseTableRoll, pickRow, splitFlags } from '../src/table.ts';

const note = [
  '# Loot',
  '',
  '| d4 | Item |',
  '|---|---|',
  '| 1 | ![[sword.png]] |',
  '| 2-3 | Rope \\| coil |',
  '| 4 | ![[gem.png]] |',
  '^loot',
  '',
  '## Names',
  '',
  '| Name | Pic |',
  '| --- | --- |',
  '| Ann | ![[ann.png]] |',
  '| Bo | ![[bo.png]] |',
  '',
  '# Other',
  '',
  '| X |',
  '|---|',
  '| 1 |',
].join('\n');

test('recognises table roller codes', () => {
  assert.deepEqual(parseTableRoll('dice: [[Loot]]'), { note: 'Loot', section: null, column: null });
  assert.deepEqual(parseTableRoll('dice: [[Loot#Names]]|2'), { note: 'Loot', section: { kind: 'heading', name: 'Names' }, column: 2 });
  assert.deepEqual(parseTableRoll('dice: [[#^loot]]'), { note: '', section: { kind: 'block', name: 'loot' }, column: null });
  assert.equal(parseTableRoll('dice: 2d6'), null);
  assert.equal(parseTableRoll('dice: [[Loot]]|0'), null);
});

test('finds a table by block id, heading or first in the note', () => {
  assert.equal(findTable(note, { kind: 'block', name: 'loot' })?.header[1], 'Item');
  assert.equal(findTable(note, { kind: 'heading', name: 'names' })?.rows.length, 2);
  assert.equal(findTable(note, null)?.header[0], 'd4');
  assert.equal(findTable(note, { kind: 'heading', name: 'Other' })?.header[0], 'X');
  assert.equal(findTable(note, { kind: 'heading', name: 'Missing' }), null);
  assert.equal(findTable(note, { kind: 'block', name: 'nope' }), null);
});

test('a heading does not reach tables below the next heading of its level', () => {
  assert.equal(findTable('# A\n\ntext\n\n# B\n\n| x |\n|---|\n| 1 |', { kind: 'heading', name: 'A' }), null);
});

test('a die column picks by range and keeps escaped pipes', () => {
  const table = findTable(note, null)!;
  assert.deepEqual(pickRow(table, null, () => 0), { roll: 1, cells: ['![[sword.png]]'] });
  assert.deepEqual(pickRow(table, null, () => 0.5), { roll: 3, cells: ['Rope | coil'] });
  assert.deepEqual(pickRow(table, null, () => 0.99), { roll: 4, cells: ['![[gem.png]]'] });
});

test('without a die every row is equally likely and a column can be chosen', () => {
  const table = findTable(note, { kind: 'heading', name: 'Names' })!;
  assert.deepEqual(pickRow(table, null, () => 0.6), { roll: null, cells: ['Bo', '![[bo.png]]'] });
  assert.deepEqual(pickRow(table, 2, () => 0), { roll: null, cells: ['![[ann.png]]'] });
  assert.equal(pickRow(table, 3, () => 0), 'The table has no column 3');
});

test('a die with a gap reports the uncovered roll', () => {
  const table = findTable('| d6 | x |\n|---|---|\n| 1-3 | a |\n| 5-6 | b |', null)!;
  assert.equal(pickRow(table, null, () => 0.6), 'No row covers a roll of 4');
});

test('an inline roll is not a table roller, and a text with no dice or calculation still is', () => {
  for (const code of ['dice: [[2d6]]', 'dice: [[5+3]]', 'dice: [[1d6[fire]]]']) assert.equal(parseTableRoll(code), null, code);
  assert.deepEqual(parseTableRoll('dice: [[Note]]'), { note: 'Note', section: null, column: null });
  assert.deepEqual(parseTableRoll('dice: [[Note]]|2'), { note: 'Note', section: null, column: 2 });
  for (const note of ['5', '2026-12-16', '10/12', 'dex', 'Armas + Escudos']) assert.deepEqual(parseTableRoll(`dice: [[${note}]]`), { note, section: null, column: null }, note);
  // A column after the link means a table, as a | inside it does.
  assert.deepEqual(parseTableRoll('dice: [[2d6]]|2'), { note: '2d6', section: null, column: 2 });
  assert.equal(parseTableRoll('dice: [[2d6]]|avg'), null);
  assert.deepEqual(parseTableRoll('dice: [[1d6|1]]'), { note: '1d6', section: null, column: 1 });
  assert.deepEqual(parseTableRoll('dice: [[Note#Heading]]'), { note: 'Note', section: { kind: 'heading', name: 'Heading' }, column: null });
  assert.equal(parseTableRoll('dice: 3d[[Note]]'), null);
});

test('the flags are split at the | outside the [[...]], table or inline roll', () => {
  assert.deepEqual(splitFlags('2d6|form'), ['2d6', 'form']);
  assert.deepEqual(splitFlags('[[2d6]]'), ['[[2d6]]']);
  assert.deepEqual(splitFlags('[[2d6]]d5|form|avg'), ['[[2d6]]d5', 'form', 'avg']);
  assert.deepEqual(splitFlags('1d[[2d4]]|diceroller'), ['1d[[2d4]]', 'diceroller']);
  assert.deepEqual(splitFlags('[[ 3d6>[[1+3]] ]]|form'), ['[[ 3d6>[[1+3]] ]]', 'form']);
  assert.deepEqual(splitFlags('[[3d6>[[1+3]]]]|form'), ['[[3d6>[[1+3]]]]', 'form']);
  assert.deepEqual(splitFlags('1d6+[[Arms#Damage|2]]|form'), ['1d6+[[Arms#Damage|2]]', 'form']);
  assert.deepEqual(splitFlags('[[1d6[fire]]]|avg'), ['[[1d6[fire]]]', 'avg']);
  assert.deepEqual(splitFlags('[[Note]]|2'), ['[[Note]]', '2']);
  assert.deepEqual(splitFlags('3d[[Note]]'), ['3d[[Note]]']);
  // Not closed: the | is a flag.
  assert.deepEqual(splitFlags('[[fogo] 1d6|form'), ['[[fogo] 1d6', 'form']);
});
