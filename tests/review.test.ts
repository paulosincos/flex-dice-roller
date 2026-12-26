import assert from 'node:assert/strict';
import test from 'node:test';

import { readRollCode } from '../src/roll-code.ts';
import { reviewNote, reviewSaved } from '../src/review.ts';

test('a note lists its formulas without a notation flag', () => {
  const note = [
    '---',
    'str: 3',
    '---',
    '`dice: 1d6!` and `dice: 2d6+3|noform` and `dice: 3d6>3|avg`.',
    '`dice: 1d6!|diceroller` `dice: 1d6!|roll20` `dice: 1d6!|diceroller|roll20`',
    '`dice: [[Table]]` `dice-mod: 2d8r` `dice: 1d6!` `not dice: 1d6!`',
    '```',
    '`dice: 5d6!`',
    '```',
    '| a | b |',
    '| - | - |',
    '| `dice: 2^3\\|noform` | x |',
  ].join('\n');
  const found = reviewNote(note, (code) => readRollCode(code));
  assert.deepEqual(
    found.map((f) => [f.formula, f.result.reason]),
    [
      ['1d6!', 'changed'],
      ['3d6>3', 'changed'],
      ['2d8r', 'changed'],
      ['2^3', 'invalid'],
    ],
  );
});

test('a table link alone that the Roll20 notation rolls is listed, since Dice Roller read it as a table', () => {
  const found = reviewNote('`dice: [[d20]]` `dice: [[2d6]]` `dice: [[Table]]` `dice: [[2d6]]d5` `dice: [[2d6]]|roll20`', (code) => readRollCode(code));
  assert.deepEqual(
    found.map((f) => [f.formula, f.result.reason]),
    [
      ['[[d20]]', 'changed'],
      ['[[2d6]]', 'changed'],
    ],
  );
});

test('saved formulas are reviewed unless they carry a flag', () => {
  const found = reviewSaved({
    ataque: '1d20+5',
    explode: '1d6!',
    velho: '1d6!|diceroller',
    novo: '1d6!|roll20',
    quebrado: '2^3',
    ruim: '1d6|noform',
    vazio: '',
  });
  assert.deepEqual(
    found.map((f) => [f.name, f.formula, f.result.reason]),
    [
      ['explode', '1d6!', 'changed'],
      ['quebrado', '2^3', 'invalid'],
    ],
  );
});
