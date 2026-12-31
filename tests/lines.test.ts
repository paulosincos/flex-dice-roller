import assert from 'node:assert/strict';
import test from 'node:test';

import { createEngine } from 'diceglot';
import type { RollOptions } from 'diceglot';
import { notationChoice } from '../src/engine.ts';
import type { NotationName } from '../src/engine.ts';
import { linesOf, plainText, resultSign } from '../src/lines.ts';
import { cutPieces, rollData, writtenText } from '../src/text.ts';
import { inOrder, showing } from './helpers.ts';

const saved: Record<string, string> = { atk: '1d20+2', six: 'repeat(2, 1d6)', five: '2+3', one: '1d8' };
const resolve: RollOptions['resolve'] = (name) => (name === 'dex' ? 2 : saved[name] ? { formula: saved[name], notation: 'roll20' } : undefined);
const roll = (formula: string, notation: NotationName = 'roll20', random?: () => number) => createEngine({ notation: notationChoice(notation) }).roll(formula, { detail: 'full', resolve, random });
const written = (formula: string, ...parts: number[][]) => writtenText(rollData(formula, roll(formula, 'roll20', inOrder(...parts))), { rounding: 'none', signed: false, formula: false, dice: true, escape: false });

test('each result has its own dice, and what is outside them is in each one', () => {
  assert.equal(written('1d20+5', showing(20, 17)), '[17]+5 → 22');
  assert.equal(written('each({1d20+5[Attack], 2d6+3[Damage]})', showing(20, 17), showing(6, 5, 3)), 'Attack: [17]+5 → 22, Damage: [5, 3]+3 → 11');
  assert.equal(written('repeat(2, 1d6)+1d4', showing(6, 3, 5), showing(4, 2)), '[3]+[2] → 5, [5]+[2] → 7');
  assert.equal(written('4d6dl1', showing(6, 5, 2, 6, 4)), '[5, ~~2~~, 6, 4] → 15');
  assert.equal(written('5+3'), '8');
});

test('each of the d100 with bonus dice has its own dice', () => {
  assert.equal(linesOf(roll('repeat(2, bonus(1))')).lines.length, 2);
  assert.match(writtenText(rollData('bonus(1)', roll('bonus(1)')), { rounding: 'none', signed: false, formula: false, dice: true, escape: false }), /^bonus\(1\)\[.*~~\d+~~.*\] → \d+$/);
});

const FORMULAS: [NotationName, string[]][] = [
  ['roll20', ['1d20+5', 'each({1d20+5[Attack], 2d6+3[Damage]})', 'repeat(2, 4d6dl1)+1d4', '{2d6,1d8}kh1+1', 'each({3d6,1d8,1d4}kh2)', 'repeat(2, each({1d6[A],1d4[B]}))', '(repeat(2,1d6)+1)*2', '[[1d6]]d4+[[2d6]]', 'repeat(2,1d6)+repeat(2,1d4)', '-repeat(2,1d6)', 'floor(repeat(2,1d7)/2)', '4d6sd', '3d6!!', '2d6!p', '4d6r1', '3d6>4f1', '{repeat(3, 1d6)}kh1', 'atk+1', 'repeat(2, atk)', 'six+1', 'five+1d6', '1d20+dex', 'max(repeat(2,1d6),3)', '4dF', 'abs(1d4-3)', '0d6', 'wild(3d8!, 1d6!)+2', 'bonus(1)', 'penalty(2)+5', 'repeat(2, bonus(1))']],
  ['obsidiandiceroller', ['2d6!+3', '1d66%', '1dS', '4dF', '2d20kl1+5']],
  ['rpgdiceroller', ['2d6+3 # hi', '{2d6,1d8}', 'floor(1d6/2)']],
  ['fvtt', ['1d20 + 5 # hi', '5d10x10cs>=8', '{1d8x,1d6x}kh+2', '4df', '3dc', '3d6df=1', '1d6ms3', '4d6r<3', '4d6min2', '2d6[fire] + 1d8[cold]', 'floor(1d10 / 3)', '(1d4)d6', '1d20+@dex', '@atk+1']],
  ['avrae', ['4d6e6mi2kh3', '2d8ra8', '(2d8, 1d12 + 1)kh1', '7/2+1d6', '2d6 [cold] + 1d8 [acid]', '1d20+4 >= 13 longbow']],
  ['rollem', ['5d6++1', '(5d6++1)>>6', '7d10!>>8', '5d8aro', 'W6!', '3dF+1', '1d20+3 >= 12 save', '3#1d20+2', '3#(3d6k2+1d4)']],
  ['basic', ['(1d6+2)*2 - d20', '7/2', 'd100']],
  ['narrative', ['2g1y1p', '3b']],
];

test('the pieces of the lines are the breakdown of the engine, for every kind of formula', () => {
  for (const [notation, formulas] of FORMULAS) {
    for (const formula of formulas) {
      for (let i = 0; i < 30; i++) {
        const outcome = roll(formula, notation);
        const { lines, whole } = linesOf(outcome);
        if (whole) assert.ok(outcome.breakdown.startsWith(plainText(whole)), `${formula}: ${outcome.breakdown}`);
        else if (lines.length === 1) assert.ok(outcome.breakdown.startsWith(plainText(lines[0].pieces ?? [])), `${formula}: ${outcome.breakdown}`);
        assert.ok(lines.length > 0, formula);
      }
    }
  }
});

test('a formula that cannot be divided shows its dice once, before the results', () => {
  const { lines, whole } = linesOf(roll('each({repeat(2,1d6),1d4})', 'roll20', inOrder(showing(6, 5, 3), showing(4, 2))));
  assert.ok(whole);
  assert.equal(plainText(whole), 'each({repeat(2,[5]; [3]),[2]})');
  assert.deepEqual(lines.map((line) => line.pieces), [null, null, null]);
});

test('the sign is on the result when one die is kept, and on the dice when there are more', () => {
  const [one] = linesOf(roll('1d20+5', 'roll20', inOrder(showing(20, 20)))).lines;
  assert.equal(resultSign(one), 'max');
  const [several] = linesOf(roll('2d6', 'roll20', inOrder(showing(6, 6, 3)))).lines;
  assert.equal(resultSign(several), null);
});

test('the dice above a limit are a number', () => {
  const dice = ['[', ...Array.from({ length: 5 }, (_, i) => [...(i ? [', '] : []), { die: String(i + 1) }]).flat(), ']+3'];
  assert.equal(plainText(cutPieces(dice, 2)), '[1, 2, +3]+3');
  assert.equal(plainText(cutPieces(dice, 5)), '[1, 2, 3, 4, 5]+3');
  assert.equal(plainText(cutPieces(dice, Infinity)), '[1, 2, 3, 4, 5]+3');
});
