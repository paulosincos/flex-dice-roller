import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { reviewFormula } from '../src/dice/index.ts';
import { setLocale } from '../src/i18n.ts';
import { parseInline } from '../src/inline.ts';
import { reviewNote, reviewSaved } from '../src/review.ts';

interface ParityFile {
  cases: { formula: string; newEngine: 'same' | 'changed' | 'invalid' }[];
  errors: { formula: string; error: string }[];
}

const parity = JSON.parse(readFileSync(new URL('../docs/plans/engine-parity-legacy.json', import.meta.url), 'utf8')) as ParityFile;

setLocale('en');

test('every recorded legacy formula is reviewed as its newEngine says', () => {
  const counts = { same: 0, changed: 0, invalid: 0 };
  for (const c of parity.cases) {
    const got = reviewFormula(c.formula);
    counts[c.newEngine]++;
    if (c.newEngine === 'same') assert.equal(got, null, c.formula);
    else if (c.newEngine === 'changed') assert.deepEqual(got, { reason: 'changed' }, c.formula);
    else {
      assert.equal(got?.reason, 'invalid', c.formula);
      assert.ok(got && 'error' in got && got.error !== '', c.formula);
    }
  }
  assert.equal(counts.same + counts.changed + counts.invalid, parity.cases.length);
});

test('a formula the legacy engine refuses is not reviewed: it never worked', () => {
  // `1d1!i!i` is read and only fails when rolled (too many dice), and the new engine has no `!i`.
  const onlyWhenRolled = '1d1!i!i';
  for (const { formula } of parity.errors) {
    if (formula !== onlyWhenRolled) assert.equal(reviewFormula(formula), null, formula);
  }
  assert.equal(reviewFormula(onlyWhenRolled)?.reason, 'invalid');
});

test('the formulas that look the same and mean something else are changed', () => {
  const table = [
    '1d6!', '1d6!3', '2d6!!', '2d6!!3', '2d8r', '2d8r2', '3d6>3', '1d6!>5', '1d20r<2',
    '(5/2)d6', '(1-3)d6', '3d6>1d6', '4d6dl1kh2', '2d6 r', '3d6 u',
  ];
  for (const formula of table) assert.deepEqual(reviewFormula(formula), { reason: 'changed' }, formula);
});

test('braces, a signed count, a % die and a rolled target are changed', () => {
  for (const formula of ['{4d6+3d8}k4', '{5d6!!}>8', '(-2)d6', '2d66%+1', 'dS', 'dS+2', '3d6=1d6', '3d6<=1d6', '2d6+1d6!', '(1d4+(1d6/2))d6']) {
    assert.deepEqual(reviewFormula(formula), { reason: 'changed' }, formula);
  }
});

test('formulas that read the same are left alone', () => {
  for (const formula of ['2d6+3', '4d6kh3', '3d6>=3', '3d6<=3', '3d6=3', '4d6dl1', '4d6kh2', '(2*3)d6', '(1d4)d6', 'ataque+dex', '1d20+5', 'd%', '2dF']) {
    assert.equal(reviewFormula(formula), null, formula);
  }
});

test('a formula the new engine does not read is invalid, with its error', () => {
  const got = reviewFormula('2^3');
  assert.equal(got?.reason, 'invalid');
  assert.ok(got && 'error' in got && got.error.includes('**'));
});

test('a note lists its formulas without an engine flag', () => {
  const note = [
    '---',
    'str: 3',
    '---',
    '`dice: 1d6!` and `dice: 2d6+3|noform` and `dice: 3d6>3|avg`.',
    '`dice: 1d6!|legacy` `dice: 1d6!|nolegacy` `dice: 1d6!|legacy|nolegacy`',
    '`dice: [[Table]]` `dice-mod: 2d8r` `dice: 1d6!` `not dice: 1d6!`',
    '```',
    '`dice: 5d6!`',
    '```',
    '| a | b |',
    '| - | - |',
    '| `dice: 2^3\\|noform` | x |',
  ].join('\n');
  const found = reviewNote(note, (code) => parseInline(code));
  assert.deepEqual(
    found.map((f) => [f.formula, f.result.reason]),
    [
      ['1d6!', 'changed'],
      ['3d6>3', 'changed'],
      ['2d8r', 'changed'],
      ['2^3', 'invalid'],
    ],
  );
});

test('saved formulas are reviewed unless they carry a flag', () => {
  const found = reviewSaved({
    ataque: '1d20+5',
    explode: '1d6!',
    velho: '1d6!|legacy',
    novo: '1d6!|nolegacy',
    quebrado: '2^3',
    ruim: '1d6|noform',
    vazio: '',
  });
  assert.deepEqual(
    found.map((f) => [f.name, f.formula, f.result.reason]),
    [
      ['explode', '1d6!', 'changed'],
      ['quebrado', '2^3', 'invalid'],
    ],
  );
});
