import assert from 'node:assert/strict';
import test from 'node:test';

import { parseInline } from '../src/inline.ts';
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
  const found = reviewNote(note, (code) => parseInline(code));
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
