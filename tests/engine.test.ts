import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tryRoll } from 'diceglot';
import { markedNotation, markerOf, notationChoice } from '../src/engine.ts';
import { readRollCode } from '../src/roll-code.ts';
import { flagFor, formulaProblem, readNotation, splitFormula } from '../src/notation.ts';
import { readTableCode } from '../src/table-code.ts';

test('|diceroller is short for |obsidiandiceroller, and the short one is what is written', () => {
  assert.equal(markedNotation('diceroller'), 'obsidiandiceroller');
  assert.equal(markedNotation('obsidiandiceroller'), 'obsidiandiceroller');
  assert.equal(markedNotation('toString'), null);
  assert.equal(markerOf('obsidiandiceroller'), '|diceroller');
  assert.equal(readNotation('diceroller'), 'obsidiandiceroller');
  assert.deepEqual(splitFormula('2d6|ObsidianDiceRoller'), { formula: '2d6', flag: 'obsidiandiceroller', coin: null });
  assert.equal(readRollCode('dice: 2d6|obsidiandiceroller')?.notation, 'obsidiandiceroller');
  assert.equal(readRollCode('dice: 2d6|diceroller|obsidiandiceroller')?.notation, 'obsidiandiceroller');
});

test('|rpgdiceroller is a notation of its own', () => {
  assert.equal(readNotation('rpgdiceroller'), 'rpgdiceroller');
  assert.equal(readRollCode('dice: 4d6!p|rpgdiceroller')?.notation, 'rpgdiceroller');
  assert.equal(readRollCode('dice: 4d6|rpgdiceroller|roll20')?.notation, 'conflict');
  assert.equal(flagFor('rpgdiceroller', 'roll20'), '|rpgdiceroller');
  assert.equal(flagFor('rpgdiceroller', 'rpgdiceroller'), '');
  assert.equal(formulaProblem('4d6min2kh3 # damage', 'rpgdiceroller'), null);
  assert.notEqual(formulaProblem('4d6min2', 'roll20'), null);
  const rolled = tryRoll('4d6r=1', { notation: notationChoice('rpgdiceroller'), random: () => 0.5 });
  assert.ok(rolled.ok);
  assert.equal(rolled.notation, 'rpgdiceroller');
});

test('|fvtt is the notation of Foundry VTT, in the same places as the others', () => {
  assert.equal(readNotation('fvtt'), 'fvtt');
  assert.equal(readRollCode('dice: 1d20 + @dex # Stealth|fvtt')?.notation, 'fvtt');
  assert.equal(readRollCode('dice: 4d6|fvtt|roll20')?.notation, 'conflict');
  assert.deepEqual(splitFormula('4d6x|FVTT'), { formula: '4d6x', flag: 'fvtt', coin: null });
  assert.deepEqual([flagFor('fvtt', 'roll20'), flagFor('roll20', 'fvtt'), flagFor('fvtt', 'fvtt')], ['|fvtt', '|roll20', '']);
  assert.equal(formulaProblem('5d10x10cs>=8', 'fvtt'), null);
  assert.equal(formulaProblem('4d6!', 'fvtt')?.includes('|roll20'), true);
  // Where it is not the one that is chosen, the error says which marker reads it.
  assert.equal(formulaProblem('5d10x10cs>=8', 'roll20')?.includes('|fvtt'), true);
  // Its names have an `@`, and are the ones of the note.
  const rolled = tryRoll('1d20+@dex', { notation: notationChoice('fvtt'), random: () => 0.5, resolve: (name) => (name === 'dex' ? 3 : undefined) });
  assert.ok(rolled.ok);
  assert.deepEqual([rolled.total, rolled.notation], [14, 'fvtt']);
});

test('only the Roll20 notation has inline rolls', () => {
  assert.equal(readRollCode('dice: [[2d6]]|rpgdiceroller'), null);
  assert.equal(readTableCode('dice: [[2d6]]|rpgdiceroller'), null);
});

test('an average counts the lowest and the highest that a die can be', () => {
  for (const [notation, formula] of [['fvtt', '1d6min5'], ['rpgdiceroller', '1d6min5'], ['avrae', '1d6mi5']] as const) {
    const rolled = tryRoll(formula, { notation: notationChoice(notation), average: true });
    assert.ok(rolled.ok);
    assert.equal(rolled.total?.toFixed(2), '5.17', notation);
  }
});

test('a saved formula with the name F still rolls in the Roll20 notation, where no die has that name', () => {
  const resolve = (name: string) => (name === 'F' ? { formula: '2d6', notation: 'roll20' } : undefined);
  const rolled = tryRoll('F+1', { notation: notationChoice('roll20'), resolve, random: () => 0.99 });
  assert.ok(rolled.ok);
  assert.equal(rolled.total, 13);
});

test('the defaults of Dice Roller go with its notation, and leave the others alone', () => {
  const choice = notationChoice('obsidiandiceroller', { count: 1, faces: 4 });
  const rolled = tryRoll('d', { notation: choice, random: () => 0.99 });
  assert.ok(rolled.ok);
  assert.equal(rolled.total, 4);
});
