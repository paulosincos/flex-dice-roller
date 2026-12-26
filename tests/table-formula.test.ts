import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEngine } from 'diceglot';
import { notationChoice } from '../src/engine.ts';
import { headerFormula } from '../src/table-formula.ts';

const ACCEPTED: Record<string, string> = {
  '2D6': '2d6',
  'd6+1': '1d6+1',
  ' 2d6 + 1 ': '2d6+1',
  '1d4+1d8': '1d4+1d8',
  '2d%': '2d100',
  '10*1d6+d6': '10*1d6+1d6',
  '(1d6-1)*10+1d10': '(1d6-1)*10+1d10',
  '7-1d6': '7-1d6',
  '-1d6+7': '-1d6+7',
};

test('dice, whole numbers, + - * and parentheses', () => {
  for (const [header, formula] of Object.entries(ACCEPTED)) assert.equal(headerFormula(header), formula, header);
});

test('every notation reads an accepted formula in the same way', () => {
  for (const formula of Object.values(ACCEPTED)) {
    const totals = (['roll20', 'fvtt', 'obsidiandiceroller', 'rpgdiceroller'] as const).map((notation) => {
      let seed = 0;
      const engine = createEngine({ notation: notationChoice(notation) });
      return Array.from({ length: 20 }, () => engine.roll(formula, { random: () => (seed = (seed + 0.377) % 1) }).total);
    });
    for (const other of totals) assert.deepEqual(other, totals[0], formula);
  }
});

test('no modifier, no function, and no text', () => {
  const refused = ['4d6kh3', '4d6dl1', '4d6k3', '2d6!', '4d6r1', '5d6>4', '1d6/2', '4dF', '1d6^2', '1d6+0.5', 'floor(1d6)', '{1d6,1d8}', '2d6[fire]', '2(1d6)', '(1d4)d6'];
  const texts = ['', '7', 'Item', 'd', '3D', 'd6 roll', '2d6 3', '2 d 6', '2d6, 1d8', '[[Arms]]+1d6'];
  const wrong = ['2d6+', '(2d6', '2d6)', '1d0+1', `1d${'9'.repeat(400)}+1`, `${'('.repeat(5000)}1d6${')'.repeat(5000)}`];
  for (const header of [...refused, ...texts, ...wrong]) assert.equal(headerFormula(header), null, header.slice(0, 40));
});
