import assert from 'node:assert/strict';
import { test } from 'node:test';
import { splitFlags } from '../src/links.ts';
import { readRollCode } from '../src/roll-code.ts';
import { readTableCode, readTarget } from '../src/table-code.ts';
import type { TableCode } from '../src/table-code.ts';

const plain = (note: string, more: Partial<TableCode> = {}): TableCode => ({ note, section: null, column: null, ...more });
const block = (name: string) => ({ kind: 'block', name }) as const;
const heading = (name: string) => ({ kind: 'heading', name }) as const;

test('the note, its heading and its block id', () => {
  assert.deepEqual(readTableCode('dice: [[Loot]]'), plain('Loot'));
  assert.deepEqual(readTableCode('dice: [[Loot#Cave]]'), plain('Loot', { section: heading('Cave') }));
  assert.deepEqual(readTableCode('dice: [[Loot#^gems]]'), plain('Loot', { section: block('gems') }));
  assert.deepEqual(readTableCode('dice: [[Loot^gems]]'), plain('Loot', { section: block('gems') }));
});

test('with no note, it is the note of the code', () => {
  assert.deepEqual(readTableCode('dice: [[#Cave]]'), plain('', { section: heading('Cave') }));
  assert.deepEqual(readTableCode('dice: [[#^gems]]'), plain('', { section: block('gems') }));
  assert.deepEqual(readTableCode('dice: [[^gems]]'), plain('', { section: block('gems') }));
});

test('a path, a nested heading, and spaces around each part', () => {
  assert.deepEqual(readTableCode('dice:[[Books/The caves#North#Level 2]]'), plain('Books/The caves', { section: heading('North#Level 2') }));
  assert.deepEqual(readTableCode('  dice:   [[ Loot # Cave ]]  '), plain('Loot', { section: heading('Cave') }));
});

test('only `dice:` in small letters, and only a whole link', () => {
  const codes = [
    '', 'dice:', 'Dice: [[Loot]]', 'DICE: [[Loot]]', 'dice+: [[Loot]]', '[[Loot]]', 'dice: Loot', 'dice: [Loot]', 'dice: [[Loot]', 'dice: [[]]',
    'dice: [[#]]', 'dice: [[|2]]', 'dice: [[Loot]] now', 'dice: [[Loot]]+1', 'dice: [[A]][[B]]', 'dice: 1d6+[[Loot]]',
  ];
  for (const code of codes) assert.equal(readTableCode(code), null, code);
});

test('inside the link, only a whole number of 1 or more is a column', () => {
  assert.equal(readTableCode('dice: [[Loot|2]]')?.column, 2);
  assert.equal(readTableCode('dice: [[Loot#Cave| 3 ]]')?.column, 3);
  for (const word of ['0', '-1', '1.5', 'the loot', 'list', '2|3', '']) assert.deepEqual(readTableCode(`dice: [[Loot|${word}]]`), plain('Loot'), word);
});

test('a column after the link wins over the one inside', () => {
  assert.equal(readTableCode('dice: [[Loot]]|2')?.column, 2);
  assert.equal(readTableCode('dice: [[Loot|2]] | 3 ')?.column, 3);
  assert.equal(readTableCode('dice: [[Loot^gems|2]]|Price')?.column, 'Price');
});

test('a word says what to pick', () => {
  assert.deepEqual(readTableCode('dice: [[Loot]]|list'), plain('Loot', { want: 'list' }));
  assert.deepEqual(readTableCode('dice: [[Loot#Cave]]|paragraph , callout'), plain('Loot', { section: heading('Cave'), want: 'paragraph,callout' }));
  assert.deepEqual(readTableCode('dice: [[Loot|2]]|table'), plain('Loot', { column: 2, want: 'table' }));
});

test('a header needs a block id', () => {
  assert.deepEqual(readTableCode('dice: [[Loot^gems]]|Price in gold (gp)'), plain('Loot', { section: block('gems'), column: 'Price in gold (gp)' }));
  assert.equal(readTableCode('dice: [[Loot]]|Price'), null);
  assert.equal(readTableCode('dice: [[Loot#Cave]]|Price'), null);
});

test('one thing only, and an empty one is none', () => {
  assert.equal(readTableCode('dice: [[Loot]]|2|3'), null);
  assert.equal(readTableCode('dice: [[Loot^gems]]|Price|list'), null);
  assert.deepEqual(readTableCode('dice: [[Loot]]|'), plain('Loot'));
  assert.equal(readTableCode('dice: [[Loot]]| |2')?.column, 2);
});

test('zero is not a column, but it can be a header', () => {
  assert.equal(readTableCode('dice: [[Loot]]|0'), null);
  assert.equal(readTableCode('dice: [[Loot^gems]]|0')?.column, '0');
});

test('with a block id, a word is a column too', () => {
  assert.deepEqual(readTableCode('dice: [[Loot^gems]]|list'), plain('Loot', { section: block('gems'), column: 'list', want: 'list' }));
  assert.deepEqual(readTableCode('dice: [[Loot#^gems]]|list, code'), plain('Loot', { section: block('gems'), column: 'list, code', want: 'list,code' }));
});

test('a flag and a marker are not headers', () => {
  const flags = [
    'nodice', 'dice', 'form', 'noform', 'rolls', 'norolls', 'avg', 'signed', 'nosigned', 'round', 'ceil', 'floor', 'noround', 'paren', 'noparen',
    'render', 'norender', 'none',
  ];
  const others = [
    'roll20', 'fvtt', 'diceroller', 'obsidiandiceroller', 'rpgdiceroller', 'label(Loot)', 'text(Loot)', 'coin(yn)', 'Label(Loot)',
    'label(Loot',
  ];
  for (const word of [...flags, ...others]) assert.equal(readTableCode(`dice: [[Loot^gems]]|${word}`), null, word);
});

test('the same words with a capital, or with more text, are headers', () => {
  for (const word of ['Dice', 'Round', 'XY', 'Text', 'text', 'dice used', 'constructor']) {
    assert.equal(readTableCode(`dice: [[Loot^gems]]|${word}`)?.column, word);
  }
});

test('how many rows', () => {
  assert.deepEqual(readTableCode('dice: 3d[[Loot]]'), plain('Loot', { rows: 3 }));
  // A note can have a number as its name, and the engine reads `d[[6]]` as a die with six faces.
  for (const [code, rows] of [['dice: 3d[[2026]]', { rows: 3 }], ['dice: 1d[[2026]]', {}], ['dice: d[[2026]]', {}]] as const) {
    assert.deepEqual(readTableCode(code), plain('2026', rows), code);
    assert.equal(readRollCode(code), null, code);
  }
  assert.deepEqual(readTableCode('dice: 3[[Loot^gems]]'), plain('Loot', { section: block('gems'), rows: 3 }));
  assert.deepEqual(readTableCode('dice: 2d[[Loot^gems]]|Price'), plain('Loot', { section: block('gems'), column: 'Price', rows: 2 }));
  // How many are too many is for who rolls.
  assert.equal(readTableCode('dice: 250d[[Loot]]')?.rows, 250);
});

test('a number with no d needs a block id, and zero is not a table', () => {
  for (const code of ['3[[Loot]]', '3[[Loot#Cave]]', '0d[[Loot]]', '0[[Loot^gems]]', '00d[[Loot]]', '-1d[[Loot]]', '1d4[[Loot]]', '3x[[Loot]]']) {
    assert.equal(readTableCode(`dice: ${code}`), null, code);
  }
});

test('dice say how many rows, only before a block id', () => {
  const gems = (rows: string) => plain('Loot', { section: block('gems'), rows });
  for (const rows of ['1d4', '1d4+1', 'd4', '2D6-1', '(1d4+1)*2', '1d4 + 1']) assert.deepEqual(readTableCode(`dice: ${rows}[[Loot^gems]]`), gems(rows), rows);
  assert.deepEqual(readTableCode('dice: 1d4+1 [[Loot#^gems]]|Price'), { ...gems('1d4+1'), column: 'Price' });
  // A sum with a table, a name, and what is not the same in every notation.
  for (const rows of ['1d4+', '1d4*', 'loot', '1d4+loot', '2+1', '4d6kh3', '1d4!', '1d4/2', '1d4 loot', 'max(1d4, 2)']) assert.equal(readTableCode(`dice: ${rows}[[Loot^gems]]`), null, rows);
  for (const link of ['[[Loot]]', '[[Loot#Cave]]', '[[2d6]]']) assert.equal(readTableCode(`dice: 1d4+1${link}`), null, link);
});

test('any cell, and another formula for the rows, need a block id', () => {
  const gems = (more: Partial<TableCode>) => plain('Loot', { section: block('gems'), ...more });
  assert.deepEqual(readTableCode('dice: [[Loot^gems]]|xy'), gems({ column: 'xy', cell: true }));
  assert.deepEqual(readTableCode('dice: 3d[[Loot^gems]]|xy'), gems({ column: 'xy', cell: true, rows: 3 }));
  assert.deepEqual(readTableCode('dice: [[Loot^gems]]|lookup=2d6'), gems({ lookup: '2d6' }));
  assert.deepEqual(readTableCode('dice: [[Loot^gems]] | lookup= 4d6kh3 '), gems({ lookup: '4d6kh3' }));
  // With a column, in any order.
  for (const words of ['Price|lookup=2d6', 'lookup=2d6|Price']) assert.deepEqual(readTableCode(`dice: [[Loot^gems]]|${words}`), gems({ column: 'Price', lookup: '2d6' }), words);
  for (const code of ['[[Loot]]|xy', '[[Loot#Cave]]|xy', '[[Loot]]|lookup=2d6', '[[Loot^gems]]|lookup=', '[[Loot^gems]]|lookup=2d6|lookup=1d6', '#npc|xy']) assert.equal(readTableCode(`dice: ${code}`), null, code);
});

test('one row is the same as none written', () => {
  for (const count of ['1d', '01d', 'd']) assert.deepEqual(readTableCode(`dice: ${count}[[Loot]]`), plain('Loot'), count);
  assert.deepEqual(readTableCode('dice: 1[[Loot^gems]]'), plain('Loot', { section: block('gems') }));
});

test('an inline roll is a table only outside the Roll20 notation', () => {
  for (const code of ['dice: [[2d6]]', 'dice: [[5+3]]', 'dice: 1d[[2d6]]']) {
    assert.equal(readTableCode(code), null, code);
    assert.equal(readTableCode(code, 'roll20'), null, code);
    for (const other of ['fvtt', 'obsidiandiceroller', 'rpgdiceroller'] as const) assert.notEqual(readTableCode(code, other), null, code);
  }
  assert.equal(readTableCode('dice: [[2d6]]', 'obsidiandiceroller')?.note, '2d6');
  assert.equal(readTableCode('dice: [[ [[1d4]]d6 ]]', 'obsidiandiceroller'), null);
});

test('anything else beside it makes it a table', () => {
  assert.deepEqual(readTableCode('dice: [[2d6]]|2'), plain('2d6', { column: 2 }));
  assert.deepEqual(readTableCode('dice: [[2d6|1]]'), plain('2d6', { column: 1 }));
  assert.deepEqual(readTableCode('dice: [[2d6]]|list'), plain('2d6', { want: 'list' }));
  assert.deepEqual(readTableCode('dice: [[2d6#Cave]]'), plain('2d6', { section: heading('Cave') }));
  assert.equal(readTableCode('dice: [[2026-12-16]]')?.note, '2026-12-16');
  assert.equal(readTableCode('dice: [[2d6]]|'), null);
});

test('a tag, alone', () => {
  for (const tag of ['npc', 'npc/elf', 'cena_2', 'ação', '1a', '2/3']) assert.deepEqual(readTableCode(`dice: #${tag}`), plain('', { tag }), tag);
  for (const tag of ['', '2026', '/', 'a.b', '^', 'npc elf', '#npc', '[[npc]]']) assert.equal(readTableCode(`dice: #${tag}`), null, tag);
  assert.deepEqual(readTableCode('dice: #npc/'), plain('', { tag: 'npc' }));
  assert.equal(readTableCode('dice: 3d#npc'), null);
});

test('the words after a tag, in any order', () => {
  assert.deepEqual(readTableCode('dice: #npc|-'), plain('', { tag: 'npc', of: 'one' }));
  assert.deepEqual(readTableCode('dice: #npc | link '), plain('', { tag: 'npc', of: 'link' }));
  assert.deepEqual(readTableCode('dice: #npc|+'), plain('', { tag: 'npc' }));
  assert.deepEqual(readTableCode('dice: #npc|line'), plain('', { tag: 'npc', want: 'line' }));
  assert.deepEqual(readTableCode('dice: #npc|-|list'), plain('', { tag: 'npc', of: 'one', want: 'list' }));
  assert.deepEqual(readTableCode('dice: #npc|list|-'), readTableCode('dice: #npc|-|list'));
  assert.deepEqual(readTableCode('dice: #npc|-|link'), readTableCode('dice: #npc|link|-'));
  for (const word of ['2', 'Name', 'Link', 'form', '--', 'label(x)']) assert.equal(readTableCode(`dice: #npc|-|${word}`), null, word);
});

test('the pipes inside a link do not split', () => {
  assert.deepEqual(splitFlags('1d6+[[Arms#Blades|2]]|form'), ['1d6+[[Arms#Blades|2]]', 'form']);
  assert.deepEqual(splitFlags('[[Arms|2|form'), ['[[Arms', '2', 'form']);
});

test('a link in a formula gives a note and a section', () => {
  assert.deepEqual(readTarget('Arms'), { note: 'Arms', section: null });
  assert.deepEqual(readTarget(' Arms#Blades '), { note: 'Arms', section: heading('Blades') });
  assert.deepEqual(readTarget('#^steel'), { note: '', section: block('steel') });
  // The `^` of a heading is not an id.
  assert.deepEqual(readTarget('Arms#2^3'), { note: 'Arms', section: heading('2^3') });
  assert.deepEqual(readTarget('Arms#'), { note: 'Arms', section: null });
});

test('with neither, it is not a link', () => {
  for (const text of ['', '  ', '#', '^', '#^', ' # # ']) assert.equal(readTarget(text), null, text);
});

test('hostile codes are read fast', () => {
  const start = performance.now();
  const n = 200_000;
  const codes = [
    '|'.repeat(n), '['.repeat(n), '[['.repeat(n / 2), `[[a${'|'.repeat(n)}]]`, `#${'a/'.repeat(n / 2)}`, `${'1'.repeat(n)}[[a]]`,
    `[[a${'#'.repeat(n)}]]`, `[[a^b]]|${' '.repeat(n)}x`, `[[a]]|${'list,'.repeat(n / 5)}`, ' '.repeat(n),
  ];
  for (const code of codes) readTableCode(`dice: ${code}`);
  assert.ok(performance.now() - start < 5000);
});
