import assert from 'node:assert/strict';
import test from 'node:test';

import { addDie, addNumber, dropCoins, editFormula, hasCoin, markFor, onlyCoins, putCoin, takeDie } from '../src/build.ts';
import type { Reading } from '../src/build.ts';
import { nextCoin } from '../src/coin.ts';

const roll20: Reading = { selected: 'roll20' };
const die = (text: string, faces: number, reading = roll20) => editFormula(text, reading, (f) => addDie(f, faces));

test('takeDie takes back what the buttons added, one die at a time', () => {
  let text = '';
  for (const faces of [20, 6, 6]) text = die(text, faces);
  assert.equal(text, '1d20+2d6');
  const seen: string[] = [];
  for (let i = 0; i < 3; i++) seen.push((text = editFormula(text, roll20, takeDie)));
  assert.deepEqual(seen, ['1d20+1d6', '1d20', '']);
});

test('takeDie leaves the bonus, and takes a die with its modifiers', () => {
  for (const [from, to] of [
    ['1d20+1d6+5', '1d20+5'],
    ['1d20+5', '5'],
    ['1d20-1d4', '1d20'],
    ['2d20kh1+5', '5'],
    ['1d6 + 2d8 + 3', '1d6 + 1d8 + 3'],
    ['1d8-1', '-1'],
    ['repeat(6, 4d6dl1)', ''],
    ['3d6>-1+2', '2'],
    ['1d8!+2', '2'],
    ['3d6!+1d4-1', '3d6!-1'],
    ['5+3', '5'],
    ['5', ''],
  ]) assert.equal(takeDie(from), to, from);
});

test('addNumber changes the number at the end, or adds one', () => {
  for (const [from, by, to] of [
    ['1d20', 1, '1d20+1'],
    ['1d20+1', 1, '1d20+2'],
    ['1d20+1', -1, '1d20'],
    ['1d20', -1, '1d20-1'],
    ['1d20-1', 1, '1d20'],
    ['1d20 + 5', 1, '1d20 + 6'],
    ['1d20+5[Bonus]', -1, '1d20+4[Bonus]'],
    ['1d20+5+1d6', 1, '1d20+5+1d6+1'],
    ['2d20kh1', 1, '2d20kh1+1'],
    ['1d8!+2', 1, '1d8!+3'],
    ['1d8!-1', 1, '1d8!'],
    ['5', -1, '4'],
    ['1', -1, '0'],
    ['', 1, '1'],
  ] as const) assert.equal(addNumber(from, by), to, `${from} ${by}`);
});

test('the marker and the free text stay after the formula', () => {
  assert.equal(editFormula('1d20|diceroller', roll20, (f) => addNumber(f, 1)), '1d20+1|diceroller');
  assert.equal(editFormula('1d20+5 Attack', roll20, (f) => addNumber(f, 1)), '1d20+6 Attack');
  assert.equal(editFormula('1d20 Attack', roll20, takeDie), '');
});

test('addDie adds one to the die at the end, or puts another die there', () => {
  const after = (faces: number, formulas: Record<string, string>) => {
    for (const [before, now] of Object.entries(formulas)) assert.equal(addDie(before, faces), now, `${before} and a d${faces}`);
  };
  after(8, { '': '1d8', d8: '2d8', '3d8': '4d8', '99d8': '100d8', '2*d8': '2*2d8', 'floor(1d8': 'floor(2d8', '1d4 - 1d8': '1d4 - 2d8' });
  after(4, { '1d8': '1d8+1d4', '1d4+7': '1d4+7+1d4', '1d4+1d12': '1d4+1d12+1d4', '1d24': '1d24+1d4', '1d4kh1': '1d4kh1+1d4' });
  after(10, { '4d100': '4d100+1d10', x1d10: 'x1d10+1d10' });
  assert.equal(addDie('1d6+1d8!', 8), '1d6+2d8!');
  assert.equal(addDie('1d8!', 8, '!'), '2d8!');
  assert.equal(addDie('1d6', 8, '!'), '1d6+1d8!');
});

test('a die button reads the field: the flag and the free text stay after the die', () => {
  assert.equal(die('', 20), '1d20');
  assert.equal(die('2d6|diceroller', 8), '2d6+1d8|diceroller');
  assert.equal(die('2d6 | DICEROLLER', 6), '3d6 | DICEROLLER');
  assert.equal(die('1d20 Iniciativa', 6), '1d20+1d6 Iniciativa');
  assert.equal(die('1d20 Iniciativa', 20), '2d20 Iniciativa');
  assert.equal(die('  1d20 Iniciativa|roll20 ', 6, { selected: 'obsidiandiceroller' }), '1d20+1d6 Iniciativa|roll20');
  assert.equal(die('2d6\\|diceroller', 8), '2d6+1d8\\|diceroller');
  // The Dice Roller notation has no free text: the formula is all of it.
  assert.equal(die('1d20|diceroller', 6), '1d20+1d6|diceroller');
  assert.equal(die('1d20', 6, { selected: 'obsidiandiceroller' }), '1d20+1d6');
  assert.equal(die('1d20 Iniciativa', 6, { selected: 'obsidiandiceroller' }), '1d20 Iniciativa+1d6');
  // A formula that does not read yet still takes the die before the marker.
  assert.equal(die('2d6+(|diceroller', 8), '2d6+(+1d8|diceroller');
  // A flag that does not work here: the die goes at the end of the text.
  assert.equal(die('2d6|avg', 8), '2d6|avg+1d8');
  // The markers of before the notations had names do not work either.
  assert.equal(die('2d6|legacy', 8), '2d6|legacy+1d8');
});

test('the button of the coin goes round the coins, and never stops at the plain d2', () => {
  assert.deepEqual([nextCoin(null), nextCoin('yesNo'), nextCoin('signs'), nextCoin('heads')], ['yesNo', 'signs', 'heads', null]);
  for (const other of ['numbers', ['Left', 'Right']] as const) assert.equal(nextCoin(other), 'yesNo');
});

test('the faces of a coin are put after the formula, changed and taken out', () => {
  assert.equal(putCoin('1d2', 'yesNo'), '1d2|coin(yn)');
  assert.equal(putCoin('1d2|coin(yn)', 'signs'), '1d2|coin(+-)');
  assert.equal(putCoin('1d2|coin(a, b)|roll20', 'heads'), '1d2|roll20|coin(ht)');
  assert.equal(putCoin('1d2|coin(yn)', null), '1d2');
  for (const [formula, has, only] of [
    ['1d2', true, true],
    ['3d2', true, true],
    ['d2', true, true],
    ['2d6+1d2', true, false],
    ['1d20', false, false],
    ['1d2%', false, false],
    ['1d12', false, false],
    ['', false, false],
  ] as const) assert.deepEqual([hasCoin(formula), onlyCoins(formula)], [has, only], formula);
  assert.equal(dropCoins('2d6+1d2+3'), '2d6+3');
  assert.equal(dropCoins('1d2+1d8'), '1d8');
  assert.equal(dropCoins('1d2'), '');
});

test('the buttons keep the faces of a coin', () => {
  const selected: Reading = { selected: 'rpgdiceroller' };
  assert.equal(editFormula('1d2|coin(yn)', selected, (f) => addNumber(f, 1)), '1d2+1|coin(yn)');
  assert.equal(editFormula('1d2|coin(yn)', selected, (f) => addDie(f, 2)), '2d2|coin(yn)');
  assert.equal(markFor('1d2|coin(Left, Right)', selected, ['roll20']), '1d2|roll20|coin(Left, Right)');
});
