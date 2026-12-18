import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clickAverage,
  findInlineCode,
  modReplacement,
  noteFields,
  occurrence,
  parseInline,
  resultText,
  rollKey,
  tooltipText,
  unescapeCode,
} from '../src/inline.ts';
import { parseTableRoll } from '../src/table.ts';
import { isName, roll } from 'dice-parsers';
import type { RollRequest } from 'dice-parsers';
import { faces, script } from './helpers.ts';

const defaults = { rounding: 'none' as const, signed: false, showFormula: false };

/** The outcome of a formula that must roll, in the Dice Roller notation these tests were written for. */
function rolled(formula: string, request: Omit<RollRequest, 'notation'> = {}) {
  const result = roll(formula, { ...request, notation: 'diceroller' });
  assert.ok('outcome' in result, 'error' in result ? result.error.text : '');
  return result.outcome;
}

test('recognises dice, dice+, dice- and dice-mod codes', () => {
  assert.equal(parseInline('dice: 2d6+3')?.formula, '2d6+3');
  assert.equal(parseInline('dice:1d20')?.formula, '1d20');
  assert.equal(parseInline('dice+: 1d4')?.formula, '1d4');
  assert.equal(parseInline('dice-: 1d4')?.formula, '1d4');
  assert.equal(parseInline('dice-mod: 3d100 + 12')?.mod, true);
  assert.equal(parseInline('dice: 1d4')?.mod, false);
});

test('ignores other code', () => {
  assert.equal(parseInline('const dice = 3'), null);
  assert.equal(parseInline('dice 1d6'), null);
  assert.equal(parseInline('Dice: 1d6'), null);
  assert.equal(parseInline('dice:'), null);
  assert.equal(parseInline('dice:   '), null);
  assert.equal(parseInline(' dice: 1d6'), null);
});

test('leaves Dice Roller link, table, tag and Dataview rollers alone', () => {
  assert.equal(parseInline('dice: [[Note]]'), null);
  assert.equal(parseInline('dice: 3d[[Note]]'), null);
  assert.equal(parseInline('dice: [[Note^table]]|Header 2'), null);
  assert.equal(parseInline('dice: [[Note]]|line'), null);
  assert.equal(parseInline('dice: [link](Note.md)'), null);
  assert.equal(parseInline('dice: #tag'), null);
  assert.equal(parseInline('dice: #tag|-'), null);
  assert.equal(parseInline('dice: dv(#tag)'), null);
  assert.equal(parseInline('dice: 1d20|xy'), null);
});

test('with the Dice Roller notation, a link alone is a table, as in Dice Roller', () => {
  for (const code of ['dice: [[2d6]]', 'dice: [[d20]]', 'dice: [[5+3]]', 'dice: 3d[[2d6]]', 'dice: [[2d6]]|diceroller']) {
    assert.equal(parseInline(code, 'diceroller'), null, code);
  }
  assert.equal(parseInline('dice: [[2d6]]|diceroller'), null);
  // A marker wins over the selected notation, and a link inside a formula is still a roll.
  assert.equal(parseInline('dice: [[2d6]]|roll20', 'diceroller')?.formula, '[[2d6]]');
  assert.equal(parseInline('dice: [[2d6]]d5', 'diceroller')?.formula, '[[2d6]]d5');
  assert.equal(parseInline('dice: 2d6', 'diceroller')?.formula, '2d6');
});

test('an inline roll of the Roll20 notation is a roll, and a table link alone or after the faces is not', () => {
  assert.equal(parseInline('dice: [[2d6]]')?.formula, '[[2d6]]');
  assert.equal(parseInline('dice: [[5+3]]')?.formula, '[[5+3]]');
  assert.equal(parseInline('dice: [[2d6]]|avg')?.average, true);
  // A column after the link is a table, which `parseTableRoll` reads.
  assert.equal(parseInline('dice: [[2d6]]|2'), null);
  assert.equal(parseInline('dice: [[2d6]]d5')?.formula, '[[2d6]]d5');
  assert.equal(parseInline('dice: 1d[[2d4]]')?.formula, '1d[[2d4]]');
  assert.equal(parseInline('dice: 3d6>[[1+3]]')?.formula, '3d6>[[1+3]]');
  const spaced = parseInline('dice: [[ 3d6>[[1+3]] ]]|form');
  assert.equal(spaced?.formula, '[[ 3d6>[[1+3]] ]]');
  assert.equal(spaced?.showFormula, true);
  const table = parseInline('dice: 1d6+[[Arms#Damage|2]]|form');
  assert.equal(table?.formula, '1d6+[[Arms#Damage|2]]');
  assert.equal(table?.showFormula, true);
  assert.equal(parseInline('dice: [[1d6[fire]]]|avg')?.average, true);
  // A `#` or a `|` inside an inline roll is not a tag or a flag.
  assert.equal(parseInline('dice: [[ 1d6 + [[Arms#Damage]] ]]')?.formula, '[[ 1d6 + [[Arms#Damage]] ]]');
  // Still table rollers and codes, as before.
  for (const code of ['dice: [[Note]]', 'dice: [[Note]]|2', 'dice: 3d[[Note]]', 'dice: [[5]]', 'dice: [[2026-12-16]]', 'dice: [[Note#Heading]]', 'dice: [[1d6|1]]', 'dice: 3d[[Note|2]]']) {
    assert.equal(parseInline(code), null, code);
  }
});

test('narrative dice are rolls now: the notation that reads them is not for parseInline to say', () => {
  assert.equal(parseInline('dice: 2g1y')?.formula, '2g1y');
  assert.equal(parseInline('dice: GgPpYy')?.formula, 'GgPpYy');
  assert.equal(parseInline('dice: 3pro boo')?.formula, '3pro boo');
});

test('narrative look-alikes that are real dice still roll', () => {
  assert.equal(parseInline('dice: 1dS')?.formula, '1dS');
  assert.equal(parseInline('dice: 4dF')?.formula, '4dF');
  assert.equal(parseInline('dice: d')?.formula, 'd');
});

test('reads every display flag', () => {
  const r = parseInline('dice: 1d20 + 2|nodice|noform|avg|signed|round|paren|render')!;
  assert.equal(r.formula, '1d20 + 2');
  assert.equal(r.showButton, false);
  assert.equal(r.showFormula, false);
  assert.equal(r.average, true);
  assert.equal(r.signed, true);
  assert.equal(r.rounding, 'round');
  assert.equal(r.paren, true);
  const d = parseInline('dice: 1d4|dice|form|none|ceil|nosigned')!;
  assert.equal(d.showButton, true);
  assert.equal(d.showFormula, true);
  assert.equal(d.none, true);
  assert.equal(d.rounding, 'up');
  assert.equal(d.signed, false);
  assert.equal(parseInline('dice: 1d4|floor')!.rounding, 'down');
  assert.equal(parseInline('dice: 1d4|noround')!.rounding, 'none');
  assert.equal(parseInline('dice: 1d4|NoDice')!.showButton, false);
  const plain = parseInline('dice: 1d4')!;
  assert.deepEqual(
    [plain.showButton, plain.showFormula, plain.average, plain.none, plain.text, plain.rounding, plain.signed, plain.paren],
    [null, null, false, false, null, null, null, false],
  );
});

test('text(...) can hold spaces, signs and pipes-free text', () => {
  const r = parseInline('dice: 1d20 + 2|nodice|text(Dexterity +2)')!;
  assert.equal(r.text, 'Dexterity +2');
  assert.equal(r.formula, '1d20 + 2');
  assert.equal(r.showButton, false);
  assert.equal(parseInline('dice: 1d6|text()')!.text, '');
});

test('the result text follows flags first, then settings', () => {
  const outcome = rolled('2d6+3', { random: script(faces(6, 3, 4)) });
  const r = parseInline('dice: 2d6+3')!;
  assert.equal(resultText(r, outcome, defaults), '10');
  assert.equal(resultText(r, outcome, { ...defaults, showFormula: true }), '2d6+3 → [3, 4]+3 → 10');
  assert.equal(resultText(parseInline('dice: 2d6+3|noform')!, outcome, { ...defaults, showFormula: true }), '10');
  assert.equal(resultText(parseInline('dice: 2d6+3|signed')!, outcome, defaults), '+10');
  assert.equal(resultText(r, outcome, { ...defaults, signed: true }), '+10');
});

test('rounding of divided results', () => {
  const outcome = rolled('1d6/4', { random: script(faces(6, 5)) });
  const r = parseInline('dice: 1d6/4')!;
  assert.equal(resultText(r, outcome, defaults), '1.25');
  assert.equal(resultText(r, outcome, { ...defaults, rounding: 'round' }), '1');
  assert.equal(resultText(parseInline('dice: 1d6/4|ceil')!, outcome, defaults), '2');
});

test('average results are floored, as in Dice Roller', () => {
  const outcome = rolled('2d6+3', { average: true });
  assert.equal(resultText(parseInline('dice: 2d6+3|avg')!, outcome, defaults), '10');
  const odd = rolled('1d20', { average: true });
  assert.equal(resultText(parseInline('dice: 1d20|avg')!, odd, defaults), '10');
  assert.equal(tooltipText(parseInline('dice: 1d20|avg')!, odd, defaults), '1d20\naverage: [10.5]');
});

test('a click rolls the dice after an average, and Alt gives the average of any roll, as in Dice Roller', () => {
  const plain = parseInline('dice: 2d6')!;
  const average = parseInline('dice: 2d6|avg')!;
  // Without Alt, only a roll with the flag and no result yet gives the average.
  assert.equal(clickAverage(plain, false, false), false);
  assert.equal(clickAverage(plain, false, true), false);
  assert.equal(clickAverage(average, false, false), true);
  assert.equal(clickAverage(average, false, true), false);
  for (const roll of [plain, average]) for (const shown of [false, true]) assert.equal(clickAverage(roll, true, shown), true);
});

test('stunt points follow the total', () => {
  const outcome = rolled('1dS', { random: script(faces(6, 4, 2, 4)) });
  assert.equal(resultText(parseInline('dice: 1dS')!, outcome, defaults), '10 - 4 Stunt Points');
});

test('tooltips show the formula and how it rolled', () => {
  const outcome = rolled('2d6+3', { random: script(faces(6, 3, 4)) });
  assert.equal(tooltipText(parseInline('dice: 2d6+3')!, outcome, defaults), '2d6+3\n[3, 4]+3');
  assert.equal(tooltipText(parseInline('dice: 2d6+3|text(Hit)')!, outcome, defaults), '2d6+3\n10 = [3, 4]+3');
  assert.equal(tooltipText(parseInline('dice: 2d6+3|none')!, null, defaults), '2d6+3\nClick to roll');
});

test('dice-mod text matches Dice Roller, escaped by default', () => {
  const outcome = rolled('3d100 + 12', { random: script(faces(100, 75, 20, 75)) });
  const r = parseInline('dice-mod: 3d100 + 12')!;
  const opts = { ...defaults, showFormula: true, escape: false };
  assert.equal(modReplacement(r, outcome, opts), '3d100 + 12 -> [75, 20, 75] + 12 -> 182');
  assert.equal(modReplacement(r, outcome, { ...opts, escape: true }), '3d100 + 12 -> \\[75, 20, 75\\] + 12 -> 182');
  assert.equal(modReplacement(parseInline('dice-mod: 3d100 + 12|noform')!, outcome, opts), '182');
  assert.equal(modReplacement(r, outcome, { ...opts, showFormula: false }), '182');
  const star = rolled('2*3', {});
  assert.equal(modReplacement(parseInline('dice-mod: 2*3')!, star, { ...opts, escape: true }), '2\\*3 -> 2\\*3 -> 6');
});

test('findInlineCode: spans, double backticks and escapes', () => {
  const text = 'Roll `dice: 1d6` and ``dice: 2d6`` but not \\`dice: 3d6\\`.';
  const spans = findInlineCode(text);
  assert.deepEqual(
    spans.map((s) => s.content),
    ['dice: 1d6', 'dice: 2d6'],
  );
  assert.equal(text.slice(spans[0].from, spans[0].to), '`dice: 1d6`');
  assert.equal(text.slice(spans[1].from, spans[1].to), '``dice: 2d6``');
});

test('a table cell: `\\|` becomes the flag separator', () => {
  const text = '| Arma | Dano |\n| --- | --- |\n| Colt | `dice: 2d6+1\\|form` |';
  const spans = findInlineCode(text);
  assert.equal(spans.length, 1);
  assert.equal(spans[0].content, 'dice: 2d6+1|form');
  const roll = parseInline(spans[0].content)!;
  assert.equal(roll.formula, '2d6+1');
  assert.equal(roll.showFormula, true);
});

test('`\\|` inside |text(...)', () => {
  const [span] = findInlineCode('| a |\n| --- |\n| `dice: 1d6\\|text(a\\|b)` |');
  const roll = parseInline(span.content)!;
  assert.equal(roll.formula, '1d6');
  assert.equal(roll.text, 'a|b');
});

test('`\\|` outside a table is unescaped too', () => {
  const [span] = findInlineCode('Roll `dice: 1d20\\|noform` here.');
  assert.equal(span.content, 'dice: 1d20|noform');
  assert.equal(parseInline(span.content)?.showFormula, false);
});

test('unescapeCode only touches `\\|`: `\\\\` and `\\*` stay', () => {
  assert.equal(unescapeCode('dice: 2\\*3'), 'dice: 2\\*3');
  assert.equal(unescapeCode('a\\\\b'), 'a\\\\b');
  assert.equal(unescapeCode('1d6\\|form\\|avg'), '1d6|form|avg');
  assert.equal(unescapeCode('plain'), 'plain');
  const [span] = findInlineCode('`dice: 2\\*3` `dice: 1d6 \\\\ 2`');
  assert.equal(span.content, 'dice: 2\\*3');
});

test('findInlineCode: from and to stay on the raw text, only content is clean', () => {
  const text = 'a `dice-mod: 1d6\\|form` b';
  const [span] = findInlineCode(text);
  assert.equal(text.slice(span.from, span.to), '`dice-mod: 1d6\\|form`');
  assert.equal(span.content, 'dice-mod: 1d6|form');
});

test('identical twins with `\\|` are numbered and keyed alike', () => {
  const spans = findInlineCode('`dice: 1d6\\|form` `dice: 1d6\\|form`');
  assert.equal(occurrence(spans, 1), 1);
  assert.equal(rollKey('n.md', spans[0].content, 0), rollKey('n.md', unescapeCode('dice: 1d6\\|form'), 0));
});

test('a table roller with `\\|` in a cell', () => {
  const [span] = findInlineCode('| x |\n| --- |\n| `dice: [[Nota\\|apelido]]\\|2` |');
  assert.deepEqual(parseTableRoll(span.content), { note: 'Nota', section: null, column: 2 });
});

test('dice-mod escapes `|` with escape on and off', () => {
  const outcome = rolled('2d66%', { random: script(faces(10, 1, 3, 6, 2)) });
  const r = parseInline('dice-mod: 2d66%')!;
  const opts = { ...defaults, showFormula: true, escape: false };
  assert.ok(outcome.breakdown.includes('|'));
  for (const escape of [false, true]) {
    const text = modReplacement(r, outcome, { ...opts, escape });
    assert.ok(!/(^|[^\\])\|/.test(text), text);
    assert.ok(text.includes('\\|'));
  }
});

test('findInlineCode: one space of padding is stripped, as in Markdown', () => {
  assert.equal(findInlineCode('`` `dice: 1d2` ``')[0].content, '`dice: 1d2`');
  assert.equal(findInlineCode('` dice: 1d2 `')[0].content, 'dice: 1d2');
  assert.equal(findInlineCode('` `')[0].content, ' ');
});

test('findInlineCode: skips fenced blocks and front matter, keeps line offsets right', () => {
  const text = [
    '---',
    'note: `dice: 1d1`',
    '---',
    'a `dice: 1d4`',
    '```',
    '`dice: 1d6`',
    '```',
    '~~~md',
    '`dice: 1d8`',
    '~~~',
    'b `dice: 1d10`',
  ].join('\n');
  const spans = findInlineCode(text);
  assert.deepEqual(
    spans.map((s) => s.content),
    ['dice: 1d4', 'dice: 1d10'],
  );
  for (const s of spans) assert.equal(text.slice(s.from, s.to), `\`${s.content}\``);
});

test('findInlineCode: an unclosed backtick is literal, and code does not cross paragraphs', () => {
  // The first two backticks pair up, as in Markdown; the last one is literal.
  assert.deepEqual(findInlineCode('a ` b `dice: 1d4`'), [{ from: 2, to: 7, content: 'b' }]);
  assert.deepEqual(findInlineCode('a `one\n\ntwo` b'), []);
  const wrapped = findInlineCode('a `dice:\n1d4` b');
  assert.equal(wrapped[0].content, 'dice: 1d4');
  assert.deepEqual(findInlineCode('a ``b` c'), []);
});

test('an inline fence-looking line stays a paragraph', () => {
  const spans = findInlineCode('```dice: 1d4``` after');
  assert.deepEqual(
    spans.map((s) => s.content),
    ['dice: 1d4'],
  );
});

test('occurrence numbers twins in order, and keys keep them apart', () => {
  const spans = findInlineCode('`dice: 1d6` `dice: 1d4` `dice: 1d6`');
  assert.deepEqual(
    spans.map((_, i) => occurrence(spans, i)),
    [0, 0, 1],
  );
  assert.notEqual(rollKey('a.md', 'dice: 1d6', 0), rollKey('a.md', 'dice: 1d6', 1));
  assert.notEqual(rollKey('a.md', 'dice: 1d6', 0), rollKey('b.md', 'dice: 1d6', 0));
});

test('noteFields: front matter numbers and inline fields', () => {
  const text = ['---', 'str: 3', 'name: Ana', 'dex: -1', 'speed: 7.5', '---', 'field:: 4', 'Text [field2:: 5] and (hidden:: 6).', 'notnum:: x', 'str:: 5'].join('\n');
  const fields = noteFields(text);
  assert.equal(fields.get('str'), 5);
  assert.equal(fields.get('dex'), -1);
  assert.equal(fields.get('speed'), 7.5);
  assert.equal(fields.get('field'), 4);
  assert.equal(fields.get('field2'), 5);
  assert.equal(fields.get('hidden'), 6);
  assert.equal(fields.has('name'), false);
  assert.equal(fields.has('notnum'), false);
  assert.equal(noteFields('no fields here').size, 0);
});

test('isName refuses names that read as dice', () => {
  assert.equal(isName('attack'), true);
  assert.equal(isName('fireball_3'), true);
  assert.equal(isName('d20'), false);
  assert.equal(isName('d'), false);
  assert.equal(isName('dF'), false);
  assert.equal(isName('dex'), true);
  assert.equal(isName('2d6'), false);
  assert.equal(isName('my roll'), false);
  assert.equal(isName(''), false);
});

test('isName refuses every name either notation reads as a die', () => {
  for (const name of ['d', 'D', 'df', 'dF', 'DF', 'dS', 'd20', 'd20x', 'd6fogo', 'D100', 'd2d']) assert.equal(isName(name), false, name);
  for (const name of ['ds', 'dex', 'dd', 'dano', 'da', 'x2', 'cab']) assert.equal(isName(name), true, name);
});

test('|roll20 and |diceroller set the notation, and the two together are both', () => {
  assert.equal(parseInline('dice: 1d6!')?.notation, null);
  assert.equal(parseInline('dice: 1d6!|diceroller')?.notation, 'diceroller');
  assert.equal(parseInline('dice: 1d6!|DiceRoller')?.notation, 'diceroller');
  assert.equal(parseInline('dice: 1d6|roll20')?.notation, 'roll20');
  assert.equal(parseInline('dice: 1d6|ROLL20')?.notation, 'roll20');
  assert.equal(parseInline('dice: 1d6|diceroller|roll20')?.notation, 'both');
  assert.equal(parseInline('dice: 1d6|roll20|diceroller')?.notation, 'both');
  assert.equal(parseInline('dice: 1d6|diceroller|diceroller')?.notation, 'diceroller');
  assert.equal(parseInline('dice-mod: 1d6|roll20')?.notation, 'roll20');
  const mixed = parseInline('dice: 2d6|diceroller|avg|noform')!;
  assert.deepEqual([mixed.formula, mixed.notation, mixed.average, mixed.showFormula], ['2d6', 'diceroller', true, false]);
});

test('|legacy and |nolegacy are flags no version reads: the code stays code', () => {
  for (const flag of ['legacy', 'nolegacy', 'LEGACY', 'Nolegacy']) {
    assert.equal(parseInline(`dice: 1d6!|${flag}`), null, flag);
    assert.equal(parseInline(`dice: 1d6|${flag}|avg`), null, flag);
    assert.equal(parseInline(`dice: 1d6|roll20|${flag}`), null, flag);
    assert.equal(parseInline(`dice-mod: 1d6|${flag}`), null, flag);
  }
});

test('a word that looks like narrative dice is a roll, and so is the name it may be', () => {
  // A name wins over the dice where the formula is read (see `readingNotation`), not here.
  assert.equal(parseInline('dice: cab')?.formula, 'cab');
  assert.equal(parseInline('dice: cab|diceroller')?.notation, 'diceroller');
  assert.equal(parseInline('dice: 2g1y')?.formula, '2g1y');
});

test('dice-mod writes the notes after the result, as the inline roll does', () => {
  const outcome = rolled('1dS', { random: script(faces(6, 4, 2, 4)) });
  const r = parseInline('dice-mod: 1dS')!;
  const opts = { ...defaults, showFormula: false, escape: false };
  assert.equal(modReplacement(r, outcome, opts), '10 - 4 Stunt Points');
  assert.equal(modReplacement(r, outcome, { ...opts, showFormula: true }), '1dS -> [4, 2], 4S -> 10 - 4 Stunt Points');
  assert.equal(modReplacement(r, rolled('1d6', { random: script(faces(6, 4)) }), opts), '4');
});
