import assert from 'node:assert/strict';
import test from 'node:test';

import { createEngine } from 'diceglot';
import { notationChoice } from '../src/engine.ts';
import { DEFAULT_COUNT, DEFAULT_FACES, defaultsOf, importedDefaults, readDefault, wholeNumber, withImportedDefaults } from '../src/defaults.ts';
import { formulaProblem } from '../src/notation.ts';
import { addDie, editFormula } from '../src/build.ts';
import { reviewNote, reviewSaved } from '../src/review.ts';
import { readRollCode } from '../src/roll-code.ts';

test('a default is a whole number from 1 up, and anything else is left out', () => {
  assert.equal(wholeNumber(20), 20);
  assert.equal(wholeNumber(1), 1);
  for (const raw of [0, -3, 2.5, NaN, Infinity, 1e10, '20', null, undefined, [], {}, true]) assert.equal(wholeNumber(raw), null, String(raw));
  assert.equal(readDefault(6, 100), 6);
  assert.equal(readDefault('6', 100), 100);
  assert.equal(readDefault(NaN, 1), 1);
  assert.equal(readDefault(undefined, 1), 1);
});

test('the defaults of Dice Roller are read from its data file, the last file winning', () => {
  assert.deepEqual(importedDefaults([{ defaultRoll: 2, defaultFace: 20, formulas: {} }]), { count: 2, faces: 20 });
  assert.deepEqual(importedDefaults([{ defaultFace: 20 }]), { faces: 20 });
  assert.deepEqual(importedDefaults([{ defaultRoll: 2, defaultFace: 20 }, { defaultFace: 6 }]), { count: 2, faces: 6 });
  // What is not a whole number from 1 up, and a file that is missing or is not an object, are ignored.
  assert.deepEqual(importedDefaults([{ defaultRoll: 0, defaultFace: 2.5 }, { defaultRoll: '3', defaultFace: -1 }, null, 'x', [], 7]), {});
  assert.deepEqual(importedDefaults([{ defaultRoll: 3 }, { defaultRoll: 0 }]), { count: 3 });
  assert.deepEqual(importedDefaults([]), {});
});

test('an import does not replace a default the user changed', () => {
  const usual = { defaultCount: DEFAULT_COUNT, defaultFaces: DEFAULT_FACES };
  assert.deepEqual(withImportedDefaults(usual, { count: 2, faces: 20 }), { defaultCount: 2, defaultFaces: 20, changed: true });
  assert.deepEqual(withImportedDefaults(usual, { faces: 20 }), { defaultCount: 1, defaultFaces: 20, changed: true });
  assert.deepEqual(withImportedDefaults(usual, {}), { ...usual, changed: false });
  assert.deepEqual(withImportedDefaults(usual, { count: 1, faces: 100 }), { ...usual, changed: false });
  assert.deepEqual(withImportedDefaults({ defaultCount: 3, defaultFaces: 100 }, { count: 2, faces: 20 }), { defaultCount: 3, defaultFaces: 20, changed: true });
  assert.deepEqual(withImportedDefaults({ defaultCount: 3, defaultFaces: 6 }, { count: 2, faces: 20 }), { defaultCount: 3, defaultFaces: 6, changed: false });
});

test('the settings are given to the engine as they are', () => {
  assert.deepEqual(defaultsOf({ defaultCount: 2, defaultFaces: 20 }), { count: 2, faces: 20 });
});

test('a formula that omits its count or faces is checked with the defaults', () => {
  const twenty = { count: 1, faces: 20 };
  assert.equal(formulaProblem('3d', 'obsidiandiceroller'), null);
  // `3d` is a die either way; a target that is a die of 0 faces only works as a default of the engine, so use a roll that depends on them.
  assert.equal(formulaProblem('d6', 'obsidiandiceroller', undefined, twenty), null);
  // With 6 faces, a 20 can only be a result when the faces are the ones of the settings.
  const highest = (faces: number) => createEngine({ notation: notationChoice('obsidiandiceroller', { count: 1, faces }) }).roll('3d', { random: () => 0.999 }).total;
  assert.deepEqual([highest(6), highest(20)], [18, 60]);
  assert.notEqual(formulaProblem('3d', 'roll20', undefined, twenty), null);
});

test('the die buttons find where a formula ends with the defaults', () => {
  assert.equal(editFormula('3d', { selected: 'obsidiandiceroller', defaults: { count: 1, faces: 20 } }, (f) => addDie(f, 6)), '3d+1d6');
});

test('the review passes the defaults to every formula', () => {
  const defaults = { count: 2, faces: 20 };
  const found = reviewSaved({ a: '3d|diceroller', b: 'd6', c: '1d6' }, defaults);
  assert.deepEqual(found.map((f) => [f.name, f.result.reason]), [['b', 'changed']]);
  assert.deepEqual(reviewSaved({ b: 'd6' }), []);
  const note = reviewNote('`dice: d6` `dice: 1d6`', (code) => readRollCode(code), defaults);
  assert.deepEqual(note.map((f) => [f.formula, f.result.reason]), [['d6', 'changed']]);
  assert.deepEqual(reviewNote('`dice: d6`', (code) => readRollCode(code)), []);
});
