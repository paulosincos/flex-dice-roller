/**
 * Pins the legacy engine to what it did at commit 9f1cc26, recorded in
 * tests/fixtures/engine-parity-legacy.json. It stays green in every task: the
 * legacy engine is frozen.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { setLocale } from '../src/i18n.ts';
import { tryRoll } from '../src/dice/legacy/roll.ts';
import type { Outcome } from '../src/dice/legacy/roll.ts';

interface Result {
  value: number;
  breakdown: string;
  highlight: 'max' | 'min' | null;
  notes?: string[];
}

interface ParityFile {
  names: Record<string, number | string>;
  cases: { formula: string; newEngine: 'same' | 'changed' | 'invalid'; runs: (Result & { seed: number })[]; average?: Result }[];
  errors: { formula: string; error: string }[];
}

const parity = JSON.parse(readFileSync(new URL('./fixtures/engine-parity-legacy.json', import.meta.url), 'utf8')) as ParityFile;

/** The random source each recorded run was made with. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const resolve = (name: string) => parity.names[name];

function seen(outcome: Outcome): Result {
  const result: Result = {
    // `+ 0` turns a -0 total into 0, as JSON recorded it.
    value: outcome.total + 0,
    breakdown: outcome.breakdown,
    highlight: outcome.allMax ? 'max' : outcome.allMin ? 'min' : null,
  };
  if (outcome.notes.length > 0) result.notes = outcome.notes;
  return result;
}

setLocale('en');

test('the recorded file has the cases and errors it should', () => {
  assert.ok(parity.cases.length > 0);
  assert.ok(parity.errors.length > 0);
});

for (const c of parity.cases) {
  test(`legacy engine: ${c.formula}`, () => {
    for (const run of c.runs) {
      const rolled = tryRoll(c.formula, { random: seeded(run.seed), resolve });
      assert.ok('outcome' in rolled, `seed ${run.seed}: ${'error' in rolled ? rolled.error : ''}`);
      const { seed, ...expected } = run;
      assert.deepEqual(seen(rolled.outcome), expected, `seed ${seed}`);
    }
    if (c.average) {
      const rolled = tryRoll(c.formula, { random: seeded(1), resolve, average: true });
      assert.ok('outcome' in rolled, `average: ${'error' in rolled ? rolled.error : ''}`);
      assert.deepEqual(seen(rolled.outcome), c.average, 'average');
    }
  });
}

for (const c of parity.errors) {
  test(`legacy engine refuses: ${JSON.stringify(c.formula)}`, () => {
    const rolled = tryRoll(c.formula, { random: seeded(1), resolve });
    assert.deepEqual(rolled, { error: c.error });
  });
}
