import assert from 'node:assert/strict';
import test from 'node:test';

import { findTable, parseTableRoll, parseTarget, pickRow, splitFlags } from '../src/table.ts';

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
  // With the Dice Roller notation, there are no inline rolls: `[[2d6]]` is the table of the note `2d6`.
  for (const note of ['2d6', 'd20', '5+3']) assert.deepEqual(parseTableRoll(`dice: [[${note}]]`, 'diceroller'), { note, section: null, column: null }, note);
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

// The table rollers of Dice Roller

const block = (name: string) => ({ kind: 'block' as const, name });

test('a block id can be written without the #, as Dice Roller documents it', () => {
  assert.deepEqual(parseTableRoll('dice: [[Note^block-id]]'), { note: 'Note', section: block('block-id'), column: null });
  assert.deepEqual(parseTableRoll('dice: [[^block-id]]'), { note: '', section: block('block-id'), column: null });
  assert.deepEqual(parseTableRoll('dice: [[Note^id|2]]'), parseTableRoll('dice: [[Note#^id|2]]'));
  assert.deepEqual(parseTarget('Note^id'), { note: 'Note', section: block('id') });
  assert.deepEqual(parseTarget('^id'), { note: '', section: block('id') });
  // Obsidian does not tell the case of an id.
  assert.equal(findTable(note, block('LOOT'))?.header[1], 'Item');
  // A ^ after a # is part of the heading.
  assert.deepEqual(parseTableRoll('dice: [[Note#A^b]]')?.section, { kind: 'heading', name: 'A^b' });
});

test('a column can be asked for by its header, after a link with a block id', () => {
  assert.deepEqual(parseTableRoll('dice: [[Note^id]]|Header 2'), { note: 'Note', section: block('id'), column: 'Header 2' });
  assert.deepEqual(parseTableRoll('dice: [[Note#^id]]|Dice'), { note: 'Note', section: block('id'), column: 'Dice' });
  assert.equal(parseTableRoll('dice: [[Note^id]]|2')?.column, 2);
  // Flags, the rollers that are not read here, and the types of block of Dice Roller are not columns.
  for (const code of ['[[Note^id]]|form', '[[Note^id]]|nodice', '[[Note^id]]|xy', '[[Note^id]]|lookup=2d20', '[[Note^id]]|', '[[Note^id]]|0', '[[Note^id]]|A|B', '[[Note]]|line', '[[Note#H]]|heading-2']) {
    assert.equal(parseTableRoll(`dice: ${code}`), null, code);
  }
});

test('a column by its header picks among its filled cells', () => {
  const table = findTable('| A | B b |\n|---|---|\n| 1 | x |\n| 2 | |\n| 3 | y |', null)!;
  assert.deepEqual(pickRow(table, 'B b', () => 0), { roll: null, cells: ['x'] });
  assert.deepEqual(pickRow(table, 'B b', () => 0.5), { roll: null, cells: ['y'] });
  assert.deepEqual(pickRow(table, 'b B', () => 0), { roll: null, cells: ['x'] });
  assert.equal(pickRow(table, 'C', () => 0), 'The table has no column C');
  // With a die, the die still picks the row.
  const loot = findTable(note, null)!;
  assert.deepEqual(pickRow(loot, 'Item', () => 0.5), { roll: 3, cells: ['Rope | coil'] });
  assert.equal(pickRow(loot, 'd4', () => 0.5), 'The table has no column d4');
});

test('a number before the link asks for that many rows', () => {
  assert.deepEqual(parseTableRoll('dice: 3d[[Note^id]]'), { note: 'Note', section: block('id'), column: null, rows: 3 });
  assert.deepEqual(parseTableRoll('dice: 3[[Note^id]]|Name'), { note: 'Note', section: block('id'), column: 'Name', rows: 3 });
  assert.deepEqual(parseTableRoll('dice: 2D [[Note#^id]]'), { note: 'Note', section: block('id'), column: null, rows: 2 });
  // The `d` is worth 1 here.
  assert.deepEqual(parseTableRoll('dice: d[[Note^id]]'), { note: 'Note', section: block('id'), column: null });
  for (const code of ['0d[[Note^id]]', '3d[[Note#H]]', '3[[Note]]', '1d4+1[[Note^id]]', '3d[[2d4]]']) assert.equal(parseTableRoll(`dice: ${code}`), null, code);
});

test('a lookup table rolls the formula of its first header', () => {
  const rows = '\n|---|---|\n| 1-2 | a |\n| 3,4 | b |\n| 05–11 | c |\n| 12 | d |';
  for (const header of ['dice: 2d6', 'dice:2d6', '`dice: 2d6`']) {
    const table = findTable(`| ${header} | Heading |${rows}`, null)!;
    assert.deepEqual(pickRow(table, null, () => 0), { roll: 2, cells: ['a'] }, header);
    assert.deepEqual(pickRow(table, null, () => 0.2), { roll: 4, cells: ['b'] }, header);
    assert.deepEqual(pickRow(table, 'Heading', () => 0.5), { roll: 8, cells: ['c'] }, header);
    assert.deepEqual(pickRow(table, 1, () => 0.99), { roll: 12, cells: ['d'] }, header);
  }
  const percent = findTable('| dice:1d% | Result |\n|---|---|\n| 01–50 | x |\n| 51–100 | y |', null)!;
  assert.deepEqual(pickRow(percent, null, () => 0.99), { roll: 100, cells: ['y'] });
  assert.equal(pickRow(findTable('| dice: 1d6 | x |\n|---|---|\n| none | a |', null)!, null, () => 0), 'No row covers a roll of 1');
  assert.match(pickRow(findTable('| dice: 1d6+ | x |\n|---|---|\n| 1 | a |', null)!, null, () => 0) as string, /./);
});

test('the formula of a lookup table takes the default faces of a die that leaves them out', () => {
  const table = findTable('| dice: d | x |\n|---|---|\n| 1-10 | low |\n| 11-20 | high |\n| 21-100 | out |', null)!;
  assert.deepEqual(pickRow(table, null, () => 0.99, { count: 1, faces: 20 }), { roll: 20, cells: ['high'] });
  assert.deepEqual(pickRow(table, null, () => 0.99), { roll: 100, cells: ['out'] });
});
