/**
 * The two engines roll the same total from the same dice, for every formula
 * the recorded legacy file marks `same`. Only the total is compared: the
 * highlight follows another rule, and on a tie the mark goes to another die.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { DiceError } from '../src/dice/errors.ts';
import { roll } from '../src/dice/index.ts';
import { setLocale, t } from '../src/i18n.ts';
import { resolver, rollFormula } from './helpers.ts';

setLocale('en');

interface ParityFile {
  names: Record<string, number | string>;
  cases: { formula: string; newEngine: 'same' | 'changed' | 'invalid'; average?: unknown }[];
}

const parity = JSON.parse(readFileSync(new URL('./fixtures/engine-parity-legacy.json', import.meta.url), 'utf8')) as ParityFile;
const same = parity.cases.filter((c) => c.newEngine === 'same');

/** The random source of each recorded run: the same one is given to both engines. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** For the Dice Roller engine a text is a saved formula of its own engine. */
const resolve = (name: string) => {
  const found = parity.names[name];
  return typeof found === 'string' ? { formula: found, engine: 'legacy' as const } : found;
};
const resolveNew = resolver(parity.names);

function totals(formula: string, seed: number, average: boolean): { legacy: number; roll20: number } {
  const old = roll(formula, { engine: 'legacy', random: seeded(seed), resolve, average });
  assert.ok('outcome' in old, `legacy, seed ${seed}: ${'error' in old ? old.error : ''}`);
  assert.equal(old.outcome.value.kind, 'number');
  const value = rollFormula(formula, { random: seeded(seed), resolve: resolveNew, average }).value;
  assert.equal(value.kind, 'number', `${formula}: the new engine gave ${value.kind}`);
  return { legacy: old.outcome.value.kind === 'number' ? old.outcome.value.value : NaN, roll20: value.kind === 'number' ? value.value : NaN };
}

test('the file has the formulas the plan counts', () => {
  assert.equal(parity.cases.length, 94);
  assert.equal(same.length, 45);
});

for (const c of same) {
  test(`both engines roll ${c.formula} to the same total, with seeds 1 to 200`, () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { legacy, roll20 } = totals(c.formula, seed, false);
      assert.ok(Math.abs(legacy - roll20) <= 1e-9, `${c.formula}, seed ${seed}: legacy ${legacy}, new ${roll20}`);
    }
  });
}

for (const c of same.filter((c) => c.average !== undefined)) {
  // A calculated quantity of dice is cut by the legacy engine and rounded by the new one: (1d4)d6 is 2 dice or 3.
  if (c.formula === '(1d4)d6') {
    test('the average of (1d4)d6: the legacy engine cuts 2.5 dice to 2, the new one rounds to 3', () => {
      const { legacy, roll20 } = totals(c.formula, 1, true);
      assert.deepEqual([legacy, roll20], [7, 10.5]);
    });
    continue;
  }
  // A count has no average in the new engine (error.noAverage, as the spec and the "média" cases say); the legacy engine averages the dice.
  if (/[<>=]/.test(c.formula)) {
    test(`the new engine has no average for the count ${c.formula}`, () => {
      assert.throws(() => rollFormula(c.formula, { average: true, resolve: resolveNew }), (e) => e instanceof DiceError && e.message === t('error.noAverage'));
    });
    continue;
  }
  test(`both engines give the same average for ${c.formula}`, () => {
    const { legacy, roll20 } = totals(c.formula, 1, true);
    assert.ok(Math.abs(legacy - roll20) <= 1e-9, `${c.formula}: legacy ${legacy}, new ${roll20}`);
  });
}
