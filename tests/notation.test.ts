/** Which notation reads a formula: the pure choice in `src/notation.ts`. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { DEFAULT_NOTATION, escapeInTable, flagFor, formulaProblem, insertRollCode, readNotation, readingNotation, splitFormula } from '../src/notation.ts';
import type { SelectableNotation } from '../src/notation.ts';
import { setLocale, t } from '../src/i18n.ts';
import { readRollCode } from '../src/roll-code.ts';

setLocale('en');

const NOTATIONS: SelectableNotation[] = ['roll20', 'obsidiandiceroller'];

// The choice of notation

test('the marker wins over the selected notation, and without a marker the selected notation reads the formula', () => {
  for (const selected of NOTATIONS) {
    assert.equal(readingNotation('1d6', 'obsidiandiceroller', selected, () => false), 'obsidiandiceroller');
    assert.equal(readingNotation('1d6', 'roll20', selected, () => false), 'roll20');
    assert.equal(readingNotation('1d6', null, selected, () => false), selected);
  }
});

test('a saved notation that is not one of the two is the default, Roll20', () => {
  assert.equal(DEFAULT_NOTATION, 'roll20');
  assert.equal(readNotation('roll20'), 'roll20');
  assert.equal(readNotation('obsidiandiceroller'), 'obsidiandiceroller');
  // The old name, other notations, other spellings and anything that is not a text.
  for (const bad of ['legacy', 'nolegacy', 'narrative', 'Roll20', 'DICEROLLER', ' roll20', '', 'both', 0, 1, true, false, null, undefined, {}, [], ['roll20'], () => 'roll20']) {
    assert.equal(readNotation(bad), 'roll20', String(bad));
  }
});

test('the marker is only written when the selected notation would read the formula differently', () => {
  assert.equal(flagFor('roll20', 'roll20'), '');
  assert.equal(flagFor('obsidiandiceroller', 'obsidiandiceroller'), '');
  assert.equal(flagFor('roll20', 'obsidiandiceroller'), '|roll20');
  assert.equal(flagFor('obsidiandiceroller', 'roll20'), '|diceroller');
});

test('splitFormula takes the notation marker off the end', () => {
  assert.deepEqual(splitFormula('2d6|diceroller'), { formula: '2d6', flag: 'obsidiandiceroller', coin: null });
  assert.deepEqual(splitFormula('2d6 | DiceRoller'), { formula: '2d6', flag: 'obsidiandiceroller', coin: null });
  assert.deepEqual(splitFormula('2d6\\|diceroller'), { formula: '2d6', flag: 'obsidiandiceroller', coin: null });
  assert.deepEqual(splitFormula('2d6|roll20'), { formula: '2d6', flag: 'roll20', coin: null });
  assert.deepEqual(splitFormula('2d6 | ROLL20 '), { formula: '2d6', flag: 'roll20', coin: null });
  assert.deepEqual(splitFormula('  2d6+3  '), { formula: '2d6+3', flag: null, coin: null });
  assert.deepEqual(splitFormula('2d6'), { formula: '2d6', flag: null, coin: null });
  assert.deepEqual(splitFormula('2d6|'), { formula: '2d6', flag: null, coin: null });
  assert.deepEqual(splitFormula('2d6|diceroller|'), { formula: '2d6', flag: 'obsidiandiceroller', coin: null });
  assert.deepEqual(splitFormula('2d6|diceroller|diceroller'), { formula: '2d6', flag: 'obsidiandiceroller', coin: null });
  assert.deepEqual(splitFormula('2d6|roll20|ROLL20'), { formula: '2d6', flag: 'roll20', coin: null });
});

test('splitFormula refuses an empty formula, another flag and the two notations together', () => {
  assert.deepEqual(splitFormula('|diceroller'), { error: t('error.empty') });
  assert.deepEqual(splitFormula(''), { error: t('error.empty') });
  assert.deepEqual(splitFormula('  | roll20'), { error: t('error.empty') });
  assert.deepEqual(splitFormula('2d6|avg'), { error: t('error.flagsHere', { flag: 'avg' }) });
  assert.deepEqual(splitFormula('2d6|diceroller|form'), { error: t('error.flagsHere', { flag: 'form' }) });
  assert.deepEqual(splitFormula('2d6|diceroller|roll20'), { error: t('error.bothNotations') });
  assert.deepEqual(splitFormula('2d6|roll20|DICEROLLER'), { error: t('error.bothNotations') });
});

test('the markers of before the notations had names are a flag that does not work, and nothing converts them', () => {
  assert.deepEqual(splitFormula('2d6|legacy'), { error: t('error.flagsHere', { flag: 'legacy' }) });
  assert.deepEqual(splitFormula('2d6|nolegacy'), { error: t('error.flagsHere', { flag: 'nolegacy' }) });
  assert.deepEqual(splitFormula('2d6|LEGACY'), { error: t('error.flagsHere', { flag: 'LEGACY' }) });
  assert.deepEqual(splitFormula('2d6|roll20|legacy'), { error: t('error.flagsHere', { flag: 'legacy' }) });
  assert.equal(formulaProblem('1d6!|legacy', 'roll20'), t('error.flagsHere', { flag: 'legacy' }));
  assert.equal(formulaProblem('1d6!|nolegacy', 'obsidiandiceroller'), t('error.flagsHere', { flag: 'nolegacy' }));
});

test('formulaProblem checks a typed or saved formula with the notation its marker or the selected notation picks', () => {
  for (const selected of NOTATIONS) {
    assert.equal(formulaProblem('2d6+3', selected), null);
    assert.equal(formulaProblem('1d6!|diceroller', selected), null);
    assert.equal(formulaProblem('3d|diceroller', selected), null);
    assert.equal(formulaProblem('floor(2d6/2)|roll20', selected), null);
    assert.notEqual(formulaProblem('3d|roll20', selected), null);
    assert.notEqual(formulaProblem('floor(2d6/2)|diceroller', selected), null);
    // Flags that are not about the notation, both notations at once, and nothing at all.
    assert.equal(formulaProblem('2d6|avg', selected), t('error.flagsHere', { flag: 'avg' }));
    assert.equal(formulaProblem('2d6|diceroller|roll20', selected), t('error.bothNotations'));
    assert.equal(formulaProblem('  ', selected), t('error.empty'));
    assert.equal(formulaProblem('|diceroller', selected), t('error.empty'));
  }
  // Without a marker the selected notation decides: `3d` only reads in the Dice Roller notation, and a function only in the Roll20 one.
  assert.equal(formulaProblem('3d', 'obsidiandiceroller'), null);
  assert.notEqual(formulaProblem('3d', 'roll20'), null);
  assert.equal(formulaProblem('floor(2d6/2)', 'roll20'), null);
  assert.notEqual(formulaProblem('floor(2d6/2)', 'obsidiandiceroller'), null);
});

test('a formula the selected notation cannot read but the other can names the marker, in both directions', () => {
  const toDiceRoller = formulaProblem('1d6u', 'roll20');
  assert.ok(toDiceRoller?.endsWith(' It works in the Dice Roller notation: add |diceroller.'), String(toDiceRoller));
  const toRoll20 = formulaProblem('floor(2d6/2)', 'obsidiandiceroller');
  assert.ok(toRoll20?.endsWith(' It works in the Roll20 notation: add |roll20.'), String(toRoll20));
  // The marker decides the notation, so the suggestion is the other one.
  assert.ok(formulaProblem('1d6u|roll20', 'obsidiandiceroller')?.endsWith('add |diceroller.'));
  assert.ok(formulaProblem('floor(2d6/2)|diceroller', 'roll20')?.endsWith('add |roll20.'));
  // Neither notation reads it: no suggestion.
  assert.ok(!formulaProblem('2d6+', 'roll20')?.includes('It works'));
  assert.ok(!formulaProblem('2d6+', 'obsidiandiceroller')?.includes('It works'));
});

test('insertRollCode writes the marker only when needed, and \\| inside a table', () => {
  const note = ['Text', '', 'Name | Roll', '--- | ---', 'Axe | x'];
  assert.equal(insertRollCode('2d6', 'roll20', 'roll20', note, 0), '`dice: 2d6`');
  assert.equal(insertRollCode('2d6', 'roll20', 'obsidiandiceroller', note, 0), '`dice: 2d6|roll20`');
  assert.equal(insertRollCode('2d6', 'obsidiandiceroller', 'roll20', note, 0), '`dice: 2d6|diceroller`');
  assert.equal(insertRollCode('2d6', 'obsidiandiceroller', 'obsidiandiceroller', note, 0), '`dice: 2d6`');
  assert.equal(insertRollCode('2d6', 'roll20', 'roll20', note, 4), '`dice: 2d6`');
  assert.equal(insertRollCode('2d6', 'obsidiandiceroller', 'roll20', note, 4), '`dice: 2d6\\|diceroller`');
  assert.equal(insertRollCode('2d6', 'roll20', 'obsidiandiceroller', note, 2), '`dice: 2d6\\|roll20`');
  assert.equal(insertRollCode('2d6', 'obsidiandiceroller', 'obsidiandiceroller', note, 4), '`dice: 2d6`');
  assert.equal(insertRollCode('1d20 Iniciativa', 'obsidiandiceroller', 'roll20', note, 1), '`dice: 1d20 Iniciativa|diceroller`');
});

test('escapeInTable escapes the pipes of code inside a table, and only there', () => {
  const table = ['Name | Roll', '--- | ---', 'Axe | `dice: 1d6|diceroller`', 'Bow | `dice: 1d8`', '', 'Out | here'];
  assert.equal(escapeInTable('dice: 1d6|diceroller', table, 2), 'dice: 1d6\\|diceroller');
  assert.equal(escapeInTable('dice: 1d6|diceroller', table, 0), 'dice: 1d6\\|diceroller');
  assert.equal(escapeInTable('dice: 1d6|diceroller', table, 1), 'dice: 1d6\\|diceroller');
  assert.equal(escapeInTable('dice: 1d8', table, 3), 'dice: 1d8');
  // After the blank line, and a line of a note without table.
  assert.equal(escapeInTable('dice: 1d6|diceroller', table, 5), 'dice: 1d6|diceroller');
  assert.equal(escapeInTable('dice: 1d6|diceroller', ['Text', 'dice: 1d6|diceroller'], 1), 'dice: 1d6|diceroller');
  assert.equal(escapeInTable('dice: 1d6|diceroller', ['a | b', 'not a separator', 'c | d'], 2), 'dice: 1d6|diceroller');
  assert.equal(escapeInTable('dice: 1d6|diceroller', table, 99), 'dice: 1d6|diceroller');
});

test('escapeInTable does not double a backslash that is already there', () => {
  const table = ['| A | B |', '|---|---|', '| x | y |'];
  assert.equal(escapeInTable('dice: 1d6\\|diceroller', table, 2), 'dice: 1d6\\|diceroller');
  assert.equal(escapeInTable('dice: 1d6|diceroller|avg', table, 2), 'dice: 1d6\\|diceroller\\|avg');
  assert.equal(escapeInTable('dice: 1d6\\|diceroller|avg', table, 2), 'dice: 1d6\\|diceroller\\|avg');
  assert.equal(escapeInTable('dice: 1d6', table, 2), 'dice: 1d6');
  // Alignment colons in the separator are still a separator.
  assert.equal(escapeInTable('a|b', ['| A | B |', '| :--- | ---: |', '| x | y |'], 2), 'a\\|b');
});

test('an inline roll is a Roll20 formula, and the Dice Roller notation says so instead of failing', () => {
  assert.equal(formulaProblem('[[2d6]]', 'roll20'), null);
  assert.equal(formulaProblem('[[2d6]]d5|form'.replace('|form', ''), 'roll20'), null);
  assert.equal(formulaProblem('[[ 3d6>[[1+3]] ]]|roll20', 'obsidiandiceroller'), null);
  for (const marker of ['', '|diceroller']) {
    const problem = formulaProblem(`[[2d6]]${marker}`, 'obsidiandiceroller');
    assert.equal(typeof problem, 'string', marker);
    assert.match(problem ?? '', /Roll20/, marker);
  }
  assert.deepEqual(splitFormula('[[ 3d6>[[1+3]] ]]|diceroller'), { formula: '[[ 3d6>[[1+3]] ]]', flag: 'obsidiandiceroller', coin: null });
});

test('a typed formula takes the faces of a coin, and gives them back in the code of a note', () => {
  const of = (text: string) => splitFormula(text);
  assert.deepEqual(of('1d2|coin(yn)'), { formula: '1d2', flag: null, coin: 'yesNo' });
  assert.deepEqual(of('1d2 | COIN(Left, Right) | roll20'), { formula: '1d2', flag: 'roll20', coin: ['Left', 'Right'] });
  assert.deepEqual(of('1d2|roll20|coin(ht)'), { formula: '1d2', flag: 'roll20', coin: 'heads' });
  // What cannot be read says how to write it.
  for (const bad of ['1d2|coin', '1d2|coin()', '1d2|coin(us)', '1d2|coin(a, b, c)', '1d2|coin(yn']) assert.deepEqual(of(bad), { error: t('error.coin') }, bad);
  // The other flags with a text are still not of here.
  for (const flag of ['label(Luck)', 'text(Luck)']) assert.deepEqual(of(`1d2|${flag}`), { error: t('error.flagsHere', { flag }) });
  assert.equal(formulaProblem('1d2|coin(yn)', 'roll20'), null);
  // The code of a note is read back as the same roll.
  for (const faces of ['numbers', 'yesNo', 'signs', 'heads', ['Left', 'Right'], ['a (b)', 'c'], ['a)', '(b']] as const) {
    const code = insertRollCode('1d2', 'roll20', 'rpgdiceroller', [''], 0, faces);
    const read = readRollCode(code.slice(1, -1));
    assert.deepEqual([read?.formula, read?.coin], ['1d2', faces === 'numbers' ? ['1', '2'] : faces], code);
  }
});
