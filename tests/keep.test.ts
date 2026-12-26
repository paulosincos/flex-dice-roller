import assert from 'node:assert/strict';
import test from 'node:test';

import { check, createEngine } from 'diceglot';
import { notationChoice } from '../src/engine.ts';
import { cellAt } from '../src/cell.ts';
import type { Coin } from '../src/coin.ts';
import { followPlace, keptText, placesOf, readKept, splitKept, withKept } from '../src/keep.ts';
import { rollData, tableData, writtenText } from '../src/text.ts';
import { inOrder, showing } from './helpers.ts';

const plain = { rounding: 'none', signed: false } as const;
const isFormula = (text: string) => check(text, { notation: notationChoice('roll20') }).ok;
const roll = (formula: string, random?: () => number) => rollData(formula, createEngine({ notation: notationChoice('roll20') }).roll(formula, { detail: 'full', random }));

test('the result is what comes after the arrow, and only dice+ keeps one', () => {
  assert.deepEqual(splitKept('dice+: 1d20+5|signed → [17]+5 = +22'), { code: 'dice+: 1d20+5|signed', kept: '[17]+5 = +22' });
  assert.deepEqual(splitKept('dice+: 1d20 -> 7'), { code: 'dice+: 1d20', kept: '7' });
  assert.deepEqual(splitKept('dice+: 1d20 →'), { code: 'dice+: 1d20', kept: null });
  assert.deepEqual(splitKept('dice+: 1d20'), { code: 'dice+: 1d20', kept: null });
  assert.deepEqual(splitKept('dice: 1d20 → 7'), { code: 'dice: 1d20 → 7', kept: null });
  assert.deepEqual(splitKept('dice+: [[A -> B#C]] → Sword'), { code: 'dice+: [[A -> B#C]]', kept: 'Sword' });
  assert.deepEqual(splitKept('dice+: 1d20|text(a → b) → 7'), { code: 'dice+: 1d20|text(a → b)', kept: '7' });
});

test('a place is the same with a result, with another one and with none', () => {
  const places = placesOf('`dice+: 1d6` `dice+: 1d6 → [3] = 3` `dice: 1d6` `dice+: 1d6 -> 4`');
  assert.deepEqual(places.map((p) => [p.code, p.nth, p.kept]), [['dice+: 1d6', 0, null], ['dice+: 1d6', 1, '[3] = 3'], ['dice: 1d6', 0, null], ['dice+: 1d6', 2, '4']]);
});

test('a code is followed when the note changes before or after it, and never taken for an equal one', () => {
  const code = 'dice-mod: 1d6';
  const note = 'A `dice-mod: 1d6`\nB `dice-mod: 1d6`\nC `dice-mod: 1d6`';
  /** The letter of the line where the code of the line `nth` is, after the note became `now`. */
  const line = (now: string, nth: number) => {
    const place = followPlace(note, now, { code, nth });
    return place && now[now.lastIndexOf('\n', place.from) + 1];
  };
  assert.equal(line(note, 1), 'B');
  // The first one was written, and its number is of the second one now.
  assert.equal(line(note.replace('`dice-mod: 1d6`', '5'), 1), 'B');
  assert.equal(line(note.replace('`dice-mod: 1d6`', '5'), 2), 'C');
  assert.equal(line(note.replace('`dice-mod: 1d6`', '5'), 0), null);
  assert.equal(line(`Typed \`dice-mod: 1d6\`\n${note}`, 1), 'B');
  assert.equal(line(`${note}\nD \`dice-mod: 1d6\``, 1), 'B');
  // Text on both sides: with as many codes as before, each one has its number.
  assert.equal(line(`x\n${note}\ny`, 1), 'B');
  // A code more on one side and text on the other: nothing says which one it is.
  assert.equal(line(`N \`dice-mod: 1d6\`\n${note}\ny`, 1), null);
  assert.equal(line(note, 3), null);
  const equal = `${'`dice-mod: 1d6`\n'.repeat(3)}`;
  assert.equal(followPlace(equal, '`dice-mod: 1d6`\n'.repeat(2), { code, nth: 1 }), null);
  // The result that a dice+ keeps is not a part of its code.
  const kept = 'A `dice+: 1d6`\nB `dice+: 1d6`';
  assert.equal(followPlace(kept, kept.replace(/(1d6)(`$)/, '$1 → 3$2'), { code: 'dice+: 1d6', nth: 1 })?.kept, '3');
});

test('withKept writes, changes and takes out the result, and keeps the code as it was', () => {
  assert.equal(withKept('`dice+: 1d6`', '[3] = 3', false), '`dice+: 1d6 → [3] = 3`');
  assert.equal(withKept('`dice+: 1d6 -> 4`', '[3] = 3', false), '`dice+: 1d6 → [3] = 3`');
  assert.equal(withKept('`dice+: 1d6 → 4`', null, false), '`dice+: 1d6`');
  assert.equal(withKept('`dice+: 1d6\\|form`', '1|2 = 3', true), '`dice+: 1d6\\|form → 1\\|2 = 3`');
  assert.equal(withKept('`` dice+: 1d6 ``', '3', false), '`` dice+: 1d6 → 3 ``');
});

test('the text keeps the dice, and the formula only when it is another one', () => {
  assert.equal(keptText(roll('1d20+5', inOrder(showing(20, 17))), '1d20+5', { ...plain, signed: true }), '[17]+5 → +22');
  assert.equal(keptText(roll('2d20kh1+5', inOrder(showing(20, 17, 4))), '1d20+5', plain), '2d20kh1+5 → [17, ~~4~~]+5 → 22');
  // As it was until 1.0.0-beta.10.
  assert.equal(keptText(roll('2d20kh1+5', inOrder(showing(20, 17, 4))), '1d20+5', plain, false), '2d20kh1+5 → [17, ~~4~~]+5 = 22');
  assert.equal(keptText(tableData('[[A]]', [{ roll: null, cells: ['a `code`'] }]), '[[A]]', plain), 'a code');
});

test('what is written is read back, for every kind of result, and what older versions wrote too', () => {
  for (const formula of ['1d20+5', '1d20[fire]+2', '10+1d20', 'floor(1d6/2)', '4dF+1', '4d6dl1', 'repeat(3, 4d6dl1)', 'each({1d20+5[Attack], 2d6+3[Damage]})', '5+3', '1d6-8', 'repeat(2, 5+3)', '3d6>4f1', '1d20cs>19', '{2d6,1d8}kh1+1', '2d6!', '(1d4)d6']) {
    for (let i = 0; i < 20; i++) {
      const data = roll(formula);
      const arrow = i % 2 === 0;
      const kept = keptText(data, formula, plain, arrow);
      const read = readKept(kept, formula, isFormula);
      assert.ok(read, `${formula}: ${kept}`);
      // The same roll in a code that has another formula.
      assert.deepEqual(readKept(keptText(data, '1d3', plain, arrow), '1d3', isFormula), read, formula);
      for (const dice of [true, false]) {
        const options = { ...plain, formula: true, dice, escape: false };
        assert.equal(writtenText(read, options), writtenText(data, options), formula);
      }
      assert.equal(read.lines.length, data.lines.length, formula);
    }
  }
});

test('another formula is read back too, and a text that is not of a roll is not', () => {
  for (const sign of ['→', '=']) {
    const read = readKept(`2d20kh1+5 → [17, ~~4~~]+5 ${sign} 22`, '1d20+5', isFormula);
    assert.equal(read?.formula, '2d20kh1+5');
    assert.deepEqual(read?.lines[0].pieces, ['[17, ', { die: '4', dropped: true }, ']+5']);
  }
  // A row of a table shows as it was written, with its die.
  assert.equal(readKept('[3] → Sword', '[[A]]', isFormula), null);
  assert.equal(readKept('a → b → c', '1d6', isFormula), null);
  // A text of a table, or a word written by hand, is one result.
  assert.deepEqual(readKept('Rope, long', '[[A]]', isFormula)?.lines.map((line) => line.value), [{ kind: 'written', text: 'Rope, long' }]);
});

test('an arrow in a label is not the one of the result', () => {
  assert.deepEqual(splitKept('dice+: 1d20|label(a → (b)) → 7'), { code: 'dice+: 1d20|label(a → (b))', kept: '7' });
  assert.equal(withKept('`dice+: 1d20\\|label(a -> b)`', '[7] = 7', true), '`dice+: 1d20\\|label(a -> b) → [7] = 7`');
});

test('a cell of a table is found by its column', () => {
  const cell = (line: string, index: number) => {
    const at = cellAt(line, index);
    return at && line.slice(at.from, at.to).trim();
  };
  assert.deepEqual([0, 1, 2].map((i) => cell('| a | b\\|c | d |', i)), ['a', 'b\\|c', 'd']);
  assert.deepEqual([0, 1].map((i) => cell('a | b', i)), ['a', 'b']);
  assert.equal(cell('| a |', 5), null);
});

test('the word of a coin is in what a roll keeps, and is read back', () => {
  const toss = (formula: string, face: number, coin: Coin) => rollData(formula, createEngine({ notation: notationChoice('roll20') }).roll(formula, { detail: 'full', rollDice: (dice) => dice.map(() => face) }), coin);
  const written = (face: number, coin: Coin) => keptText(toss('1d2', face, coin), '1d2', plain);
  assert.deepEqual([written(1, ['Yes', 'No']), written(2, ['Yes', 'No']), written(2, ['1', '2'])], ['Yes', 'No', '[2] → 2']);
  for (const word of ['No', 'Turn right (slowly)', '−', '50%', '👍']) assert.deepEqual(readKept(written(2, ['Yes', word]), '1d2', isFormula)?.lines[0].value, { kind: 'written', text: word }, word);
  // Of another formula, it is written as a formula and not as its coin, to be read back.
  const other = keptText(toss('1d2', 2, ['Yes', 'No']), '1d20', plain);
  assert.equal(other, '1d2 → No');
  assert.equal(readKept(other, '1d20', isFormula)?.formula, '1d2');
  // A word that looks like a roll shows as it was written.
  for (const word of ['a → b', 'x = y']) assert.equal(readKept(written(2, ['Yes', word]), '1d2', isFormula), null, word);
  // Neither face is a critical when it says something else, and the value is still a number.
  const [line] = toss('1d2', 1, ['Yes', 'No']).lines;
  assert.deepEqual([line.value, line.highlight, line.pieces], [{ kind: 'number', value: 1 }, null, null]);
  // The Yes is the 2, which explodes, and is said first.
  const turned: Coin = ['No', 'Yes', 'turned'];
  assert.equal(writtenText(toss('1d2', 2, turned), { ...plain, formula: true, dice: true, escape: false }), 'Coin: Yes / No → Yes');
  // One that explodes says every face, in any way of writing it, and is read back.
  const explode = (formula: string, notation: 'roll20' | 'obsidiandiceroller', faces: number[]) => {
    let i = 0;
    return rollData(formula, createEngine({ notation: notationChoice(notation) }).roll(formula, { detail: 'full', rollDice: (dice) => dice.map(() => faces[i++]) }), turned);
  };
  const said = (data: ReturnType<typeof explode>) => writtenText(data, { ...plain, formula: true, dice: true, escape: false });
  assert.equal(said(explode('1d2!', 'roll20', [2, 2, 1])), '1d2!: Yes / No → Yes, Yes, No');
  assert.equal(said(explode('1d2!!', 'roll20', [2, 2, 1])), '1d2!!: Yes / No → Yes, Yes, No');
  assert.equal(said(explode('1d2!p', 'roll20', [2, 1])), '1d2!p: Yes / No → Yes, No');
  assert.equal(said(explode('1d2!', 'obsidiandiceroller', [2, 2])), '1d2!: Yes / No → Yes, Yes');
  assert.equal(said(explode('1d2!', 'roll20', [1])), '1d2!: Yes / No → No');
  assert.equal(said(explode('1d2r1', 'roll20', [1, 2])), '1d2r1: Yes / No → Yes');
  assert.deepEqual(explode('1d2!', 'roll20', [2, 1]).lines[0].value, { kind: 'number', value: 3 });
  assert.equal(readKept(keptText(explode('1d2!', 'roll20', [2, 1]), '1d2!', plain), '1d2!', isFormula)?.lines.length, 1);
  // Two coins, a number added to one, and a count of successes are still a number.
  for (const [formula, faces] of [['2d2!', [2, 1, 1]], ['1d2!+1', [2, 1]], ['1d2>=2', [2]]] as const) assert.equal(explode(formula, 'roll20', [...faces]).lines[0].coin, undefined, formula);
  // Only one coin alone has a word: with anything else the number is another thing.
  for (const formula of ['2d2', '1d2+1', '1d6', '1d2+1d6', '1d2*2']) assert.ok(toss(formula, 1, ['Yes', 'No']).lines.every(({ coin }) => coin === undefined), formula);
  // The Markdown of a word is escaped in a note.
  assert.equal(writtenText(toss('1d2', 1, ['*a*', 'b']), { ...plain, formula: false, dice: false, escape: true }), '\\*a\\*');
  assert.equal(writtenText(toss('1d2', 1, ['Yes', 'No']), { ...plain, formula: true, dice: true, escape: false }), 'Coin: Yes / No → Yes');
});
