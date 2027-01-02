// What the engine says about a formula that rolled, and did not roll all that is written in it: a person sees it wherever
// the result is, and the players never do, because it has a piece of the formula.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createEngine, preview, tryRoll } from 'diceglot';
import type { Outcome, RollPart } from 'diceglot';
import { editedFormula, partsFrom, rowsOf, step } from '../src/edit.ts';
import { readEntries } from '../src/entries.ts';
import { notationChoice, partsOf } from '../src/engine.ts';
import type { NotationName } from '../src/engine.ts';
import { entryText, makeEntry } from '../src/history.ts';
import { LOCALES, setLocale } from '../src/i18n.ts';
import { keptText, readKept } from '../src/keep.ts';
import { noteTexts } from '../src/messages.ts';
import { forPlayers, rollData, writtenText } from '../src/text.ts';

after(() => setLocale('en'));

const PLAIN = { rounding: 'none' as const, signed: false };
const COMMENT = '"+ 2d6" at position 14 is in the comment, and it was not rolled.';
const NEVER = '"x10" at position 4 does nothing: these dice have no such face.';

const CASES: [notation: NotationName, formula: string, note: string][] = [
  ['avrae', '1d8 slashing + 2d6', COMMENT],
  ['rollem', '1d8 slashing + 2d6', COMMENT],
  ['roll20', '1d8 slashing + 2d6', COMMENT],
  ['fvtt', '3d6x10', NEVER],
];

function rolled(notation: NotationName, formula: string): Outcome {
  const outcome = tryRoll(formula, { notation: notationChoice(notation), random: () => 0.5, detail: 'full' });
  assert.ok(outcome.ok, formula);
  return outcome;
}

test('the note is in every text of the roll: what is shown, what is copied, and what a screen reader says', () => {
  setLocale('en');
  for (const [notation, formula, note] of CASES) {
    const data = rollData(formula, rolled(notation, formula));
    assert.deepEqual(data.notes, [note], notation);
    for (const dice of [true, false]) assert.ok(writtenText(data, { ...PLAIN, formula: true, dice, escape: false }).endsWith(` - ${note}`), notation);
  }
  // With the mark of a comment, it is on purpose.
  for (const notation of ['avrae', 'rollem', 'roll20'] as const) assert.deepEqual(rolled(notation, '1d8 \\ slashing + 2d6').notes, [], notation);
});

for (const locale of LOCALES) {
  test(`${locale}: a dice+ and the history keep the note, and read it again`, () => {
    setLocale(locale);
    for (const [notation, formula] of CASES) {
      const outcome = rolled(notation, formula);
      const data = rollData(formula, outcome);
      const kept = keptText(data, formula, PLAIN);
      assert.deepEqual(readKept(kept, formula, () => true)?.notes, data.notes, kept);
      const entry = makeEntry(data, { notation }, partsOf(outcome, notation), 5);
      const [read] = readEntries(JSON.parse(JSON.stringify([entry])));
      assert.deepEqual(read, entry);
      assert.ok(entryText(read, PLAIN).includes(data.notes[0]));
    }
  });
}

test('the players do not see a note with a piece of the formula, and see the ones of the game', () => {
  setLocale('en');
  const formula = 'hunger(1d10, 1d10) attack + 5';
  const data = rollData(formula, rolled('roll20', formula));
  const game = rollData('x', { ...rolled('roll20', 'hunger(1d10, 1d10)') }).notes;
  assert.equal(data.notes.length, game.length + 1);
  assert.deepEqual(forPlayers(data).notes, game);
  assert.equal('formulaNotes' in forPlayers(data), false);
  // The same from the history, which is read from a file.
  const [read] = readEntries(JSON.parse(JSON.stringify([makeEntry(data, {}, null, 5)])));
  assert.deepEqual(forPlayers(read.roll!).notes, game);
  // A roll of before has no such list, and all that it says is of the game.
  assert.deepEqual(forPlayers({ notes: ['Critical failure'] }).notes, ['Critical failure']);
});

test('an edited roll keeps the comment, and still says what was not rolled', () => {
  setLocale('en');
  for (const notation of ['avrae', 'rollem', 'roll20'] as const) {
    const formula = '1d8+3 slashing + 2d6';
    const rows = rowsOf(partsOf(rolled(notation, formula), notation)!);
    rows[1] = step(rows[1], 1)!;
    const edited = createEngine({ notation: notationChoice(notation) }).roll(partsFrom(rows));
    assert.deepEqual(edited.notes, []);
    assert.equal(editedFormula(edited, formula, notation), '1d8+4 slashing + 2d6');
    assert.deepEqual(noteTexts(edited), ['"+ 2d6" at position 16 is in the comment, and it was not rolled.'], notation);
  }
  // The engine sees the parts, so a note about them is there already, once.
  const same = createEngine({ notation: notationChoice('fvtt') }).roll(partsOf(rolled('fvtt', '3d6x10'), 'fvtt')!);
  assert.equal(editedFormula(same, '3d6x10 # Fire', 'fvtt'), '3d6x10 # Fire');
  assert.deepEqual(noteTexts(same), [NEVER]);
});

test('a saved roll of a formula that is refused now opens in the editor, with the error at its part', () => {
  // What the engine of before kept of `4d6min+2`.
  const parts: RollPart[] = [{ op: '+', text: '4d6min', dice: [4, 2, 3, 4].map((face, id) => ({ id, die: 'd6', rolls: [face], explosions: [], thrownIds: [id], term: 0, turn: id })) }, { op: '+', text: '2' }];
  assert.throws(() => preview(parts, { notation: notationChoice('fvtt') }), /Part 1: Write a number after "min"/);
  const fixed = tryRoll([{ ...parts[0], text: '4d6min2' }, parts[1]], { notation: notationChoice('fvtt'), random: () => assert.fail('No die is rolled.') });
  assert.ok(fixed.ok);
  assert.equal(fixed.total, 15);
});
