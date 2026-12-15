import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import { DiceError } from '../src/dice/errors.ts';
import { rollFormula } from '../src/dice/evaluate.ts';
import type { Highlight } from '../src/dice/types.ts';
import { setLocale } from '../src/i18n.ts';

setLocale('en');

/** A roll of the Roll20 reference or of its test box: the dice that came out, the total and, sometimes, the colour. */
interface Roll {
  section?: string;
  formula: string;
  dice?: [number | 'F', ...number[]][];
  value: number;
  highlight?: Highlight;
}

const parity = JSON.parse(fs.readFileSync(new URL('../docs/plans/engine-parity-roll20.json', import.meta.url), 'utf8')) as {
  documented: Roll[];
  recorded: Roll[];
};

/**
 * Which formulas the engine can roll so far. Groups come in task 3.3 and the
 * functions floor, ceil, round and abs in task 3.4; there, this widens to
 * every formula.
 */
const inScope = (formula: string): boolean => !formula.includes('{') && !/floor|ceil|round|abs/.test(formula);

/**
 * Formulas saved under the names of Roll20's own notation, so an extension
 * that captures something Roll20 reads would show up as a failure.
 */
const TRAPS = new Set(['d', 'kh1', 'floor', 'Roll']);
const resolve = (name: string): number | undefined => (TRAPS.has(name) ? 99 : undefined);

const shown = (formula: string): string => (formula.length > 60 ? `${formula.slice(0, 57)}... (${formula.length} chars)` : formula);

function check(roll: Roll): void {
  const queue: number[] = [];
  for (const [faces, ...values] of roll.dice ?? []) {
    for (const v of values) queue.push(faces === 'F' ? (v + 1.5) / 3 : (v - 0.5) / faces);
  }
  let next = 0;
  const random = (): number => {
    if (next >= queue.length) throw new Error(`the formula asked for draw ${next + 1} and the roll has only ${queue.length}`);
    return queue[next++];
  };
  const where = `${roll.formula} with ${JSON.stringify(roll.dice ?? [])}`;

  let outcome;
  try {
    outcome = rollFormula(roll.formula, { random, resolve });
  } catch (e) {
    throw new Error(`${where}: ${e instanceof DiceError ? e.message : e instanceof Error ? (e.stack ?? e.message) : String(e)}`);
  }
  assert.equal(next, queue.length, `${where}: ${queue.length - next} dice were not used`);
  assert.equal(outcome.value.kind, 'number', `${where}: the result is not a number`);
  const total = outcome.value.kind === 'number' ? outcome.value.value : NaN;
  assert.ok(Math.abs(total - roll.value) <= 1e-9, `${where}: Roll20 gave ${roll.value}, we gave ${total}`);
  if (roll.highlight !== undefined) assert.equal(outcome.highlight, roll.highlight, `${where}: wrong highlight`);
}

const documented = parity.documented.filter((r) => inScope(r.formula));
const recorded = parity.recorded.filter((r) => inScope(r.formula));

test('the lists of the file are what the plan counts', () => {
  assert.equal(parity.documented.length, 82);
  assert.equal(parity.recorded.length, 1617);
  assert.ok(documented.length >= 60);
  assert.ok(recorded.length >= 1000);
});

for (const roll of documented) {
  test(`documented (${roll.section ?? ''}): ${shown(roll.formula)} = ${roll.value}`, () => check(roll));
}

// The recorded rolls are many and often random formulas, so each one is a test of its own.
recorded.forEach((roll, i) => {
  test(`recorded ${i + 1}: ${shown(roll.formula)} = ${roll.value}`, () => check(roll));
});
