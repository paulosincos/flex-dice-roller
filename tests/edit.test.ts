import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEngine } from 'diceglot';
import type { Redistribute } from 'diceglot';
import { errorOf, freeText, isChanged, newRow, partsFrom, previewOf, rowsOf, step, typed, written } from '../src/edit.ts';
import type { Row } from '../src/edit.ts';
import { notationChoice } from '../src/engine.ts';
import type { NotationName } from '../src/engine.ts';

/** The rows of a roll whose dice show these faces. */
function rolled(formula: string, faces: number[], notation: NotationName = 'roll20') {
  const engine = createEngine({ notation: notationChoice(notation), resolve: (name) => (name === 'dex' ? 3 : undefined) });
  const outcome = engine.roll(formula, { rollDice: (dice) => dice.map(() => faces.shift() ?? null) });
  const parts = engine.edit(outcome);
  return { engine, parts, rows: rowsOf(parts) };
}

/** The dice of each part in short: `5`, `~5` discarded, `5>2` gone to the part 2, `5<1` from the part 1, `?` new. */
function dice(rows: Row[], redistribute: Redistribute = 'samePart', notation: NotationName = 'roll20'): string[] {
  const shown = previewOf(rows, notation, redistribute);
  if ('error' in shown) return [`${shown.row}: ${shown.error.code}`];
  return shown.chips.map((chips) =>
    chips
      .map((chip) => {
        if (chip.state === 'new') return '?';
        const face = [chip.die.rolls.join('/'), ...chip.die.explosions.map((e) => e.rolls.join('/'))].join('!');
        return chip.state === 'discarded' ? `~${face}` : chip.state === 'gone' ? `${face}>${chip.to}` : chip.state === 'moved' ? `${face}<${chip.from}` : face;
      })
      .join(' '),
  );
}

test('a bonus changes and no die is rolled', () => {
  const { engine, parts, rows } = rolled('3d6+5 Attack', [1, 4, 5]);
  assert.equal(isChanged(rows, parts), false);
  rows[1] = step(step(rows[1], 1)!, 1)!;
  assert.equal(isChanged(rows, parts), true);
  assert.deepEqual(dice(rows), ['1 4 5', '']);
  assert.equal(engine.roll(partsFrom(rows)).text, '3d6+7 = [1, 4, 5]+7 = 17');
  // The roll it came from is not touched.
  assert.equal(parts[1].text, '5');
});

test('one more die rolls one, and one less leaves the last', () => {
  const { rows } = rolled('3d6+5', [1, 4, 5]);
  assert.deepEqual(dice([step(rows[0], 1)!, rows[1]]), ['1 4 5 ?', '']);
  assert.deepEqual(dice([step(rows[0], -1)!, rows[1]]), ['1 4 ~5', '']);
});

test('a die that is taken out is rolled again in its place, or is the one that leaves', () => {
  const { rows } = rolled('3d6+5', [1, 4, 5]);
  const out = { ...rows[0], out: [1] };
  assert.deepEqual(dice([out, rows[1]]), ['1 ~4 ? 5', '']);
  assert.deepEqual(dice([step(out, -1)!, rows[1]]), ['1 ~4 5', '']);
  // With no numbers of their own, the dice of symbols are told apart by what happens to them.
  const { rows: symbols } = rolled('3g', [2, 2, 2], 'narrative');
  assert.deepEqual(dice([{ ...symbols[0], out: [1] }], 'samePart', 'narrative'), ['2 ~2 ? 2']);
});

test('a die goes to another part only when the choice says so', () => {
  const { rows } = rolled('3d6+5', [1, 4, 5]);
  const more = [{ ...rows[0], text: '2d6' }, rows[1], { ...newRow(), text: '1d6' }];
  assert.deepEqual(dice(more), ['1 4 ~5', '', '?']);
  assert.deepEqual(dice(more, 'removed'), ['1 4 5>2', '', '5<0']);
  assert.deepEqual(dice([{ ...rows[0], removed: true }, rows[1]]), ['~1 ~4 ~5', '']);
});

test('the die of an explosion becomes a die, or leaves', () => {
  const { rows } = rolled('2d6!', [6, 3, 2]);
  assert.deepEqual(dice(rows), ['6!2 3']);
  assert.deepEqual(dice([{ ...rows[0], text: '2d6' }]), ['6 3 ~2']);
  assert.deepEqual(dice([{ ...rows[0], text: '3d6' }]), ['6 3 2<0']);
});

test('a number of the note that changed keeps no die that has other faces now', () => {
  let sides = 6;
  const engine = createEngine({ notation: notationChoice('roll20'), resolve: (name) => (name === 'sides' ? sides : undefined), random: () => 0.99 });
  const again = (formula: string) => {
    sides = 6;
    const parts = engine.edit(engine.roll(formula));
    sides = 20;
    const rows = rowsOf(parts);
    rows[1] = step(rows[1], 1)!;
    return engine.roll(partsFrom(rows)).dice.map(({ max, reused }) => [max, reused]);
  };
  // The 6 of a d6 is not a face of the d20.
  assert.deepEqual(again('1d(sides)+2'), [[20, false]]);
  assert.deepEqual(again('(sides)d6+2').filter(([, reused]) => reused).length, 6);
});

test('an error is of its part', () => {
  const { engine, rows } = rolled('3d6+dex', [1, 4, 5]);
  assert.deepEqual(dice([rows[0], typed(rows[1], '3d')]), ['1: missingFaces']);
  assert.deepEqual(dice(rows.map((row) => ({ ...row, removed: true }))), ['null: empty']);
  const bad = [rows[0], typed(rows[1], '+strength')];
  const result = engine.tryRoll(partsFrom(bad));
  assert.ok(!result.ok);
  assert.equal(errorOf(result.error, bad).row, 1);
});

test('the sign is typed with the text', () => {
  const row = newRow();
  assert.deepEqual([typed(row, '-1d8'), typed(row, ' + 2 '), typed(row, '1d6*2')].map(({ op, text }) => op + text), ['-1d8', '+2', '+1d6*2']);
  assert.deepEqual([written(typed(row, '-1d8'), true), written(typed(row, '2'), true), written(typed(row, '2'), false), written(row, false)], ['-1d8', '2', '+2', '']);
  // A sign that is deleted is not a minus any more.
  assert.equal(typed({ ...row, op: '-' }, '5').op, '+');
});

test('one more and one less', () => {
  const by = (text: string, n: 1 | -1) => {
    const row = step(typed(newRow(), text), n);
    return row && written(row, false);
  };
  assert.deepEqual([by('5', 1), by('+0', -1), by('-1', 1), by('-1', -1), by('1.5', 1)], ['+6', '-1', '+0', '-2', '+2.5']);
  assert.deepEqual([by('2d20kh1', 1), by('d6', 1), by('4dF', -1), by('2d6[Fire]', 1), by('1d6', -1)], ['+3d20kh1', '+2d6', '+3dF', '+3d6[Fire]', null]);
  assert.deepEqual([by('repeat(2, 1d6)', 1), by('2d6*2', 1), by('dex', 1), by('2g1y', 1)], [null, null, null, null]);
});

test('the free text is kept', () => {
  assert.equal(freeText('1d20+5 Initiative', 'roll20'), ' Initiative');
  assert.equal(freeText('1d20+5', 'roll20'), '');
});
