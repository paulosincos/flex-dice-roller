/**
 * Narrative dice in the plugin: which notation reads a formula (one rule for the
 * notes, the dialog, the history, the saved formulas and the checks), how the
 * result is written in each language, and what the history keeps.
 */
import assert from 'node:assert/strict';
import test, { after, beforeEach } from 'node:test';

import { isNarrative, roll } from 'dice-parsers';
import type { Notation, Outcome, Resolved, SelectableNotation } from 'dice-parsers';
import { NO_NAMES, flagFor, formulaProblem, insertRollCode, readingNotation, splitFormula } from '../src/notation.ts';
import { itemText, listSeparator, valueText } from '../src/format.ts';
import { addEntry, dieButton, notationLabel, entryNotation, historyFormula, importedFormulas, readHistory, recentFormulas } from '../src/history.ts';
import type { HistoryEntry } from '../src/history.ts';
import { LOCALES, catalogOf, setLocale } from '../src/i18n.ts';
import { modReplacement, noteFields, parseInline, resultText, tooltipText, totalText } from '../src/inline.ts';
import { SYMBOLS, failureText, rollText, symbolText } from '../src/messages.ts';
import { reviewNote, reviewSaved } from '../src/review.ts';
import { faces, script } from './helpers.ts';

beforeEach(() => setLocale('en'));
after(() => setLocale('en'));

const NOTATIONS: SelectableNotation[] = ['roll20', 'diceroller'];
const display = { rounding: 'none' as const, signed: false, showFormula: false };
const plain = { rounding: 'none' as const, signed: false };

interface Names {
  saved?: Record<string, string>;
  fields?: Record<string, number>;
  marker?: SelectableNotation | null;
  random?: () => number;
  average?: boolean;
}

/** The way the plugin rolls a formula: the notation that reads it, and the symbols named in the language of the user. */
function rollFor(formula: string, selected: SelectableNotation, names: Names = {}): { outcome: Outcome; notation: Notation } | { error: string } {
  const saved = names.saved ?? {};
  const fields = names.fields ?? {};
  const has = (object: object, name: string): boolean => Object.prototype.hasOwnProperty.call(object, name);
  const known = (name: string): boolean => has(saved, name) || has(fields, name);
  const notation = readingNotation(formula, names.marker ?? null, selected, known);
  const resolve = (name: string): Resolved | undefined => {
    if (has(saved, name)) {
      const split = splitFormula(saved[name]);
      if ('error' in split) return { error: split.error };
      return { formula: split.formula, notation: readingNotation(split.formula, split.flag, selected, known) };
    }
    return has(fields, name) ? fields[name] : undefined;
  };
  const rolled = rollText(roll(formula, { notation, resolve, symbolName: symbolText, random: names.random, average: names.average }));
  return 'error' in rolled ? rolled : { outcome: rolled.outcome, notation };
}

function outcomeOf(result: ReturnType<typeof rollFor>): Outcome {
  assert.ok('outcome' in result, 'error' in result ? result.error : '');
  return result.outcome;
}

function entry(formula: string, notation?: Notation): HistoryEntry {
  return { formula, ...(notation ? { notation } : {}), total: '1', breakdown: '', at: 1 };
}

/**
 * The dice of `2g1y1p`: two ability dice (a double success, then a success with an advantage),
 * a proficiency die (a triumph) and, as there is no a, c or d in the formula, a difficulty die (two threats).
 */
const SCRIPT = (): (() => number) => script(faces(8, 4), faces(8, 7), faces(12, 12), faces(8, 7));

// Which notation reads a formula

test('a formula of narrative dice is read as narrative dice, whatever notation is selected', () => {
  for (const selected of NOTATIONS) {
    for (const formula of ['2g1y1p', 'GgPp', '3pro boo', '2g 1d', '3p', '1a2p', '1diff1p', '1sb', '1w', '10001g', '0g']) {
      assert.equal(readingNotation(formula, null, selected, NO_NAMES), 'narrative', `${selected} ${formula}`);
    }
  }
});

test('a formula that is not narrative dice is read by the selected notation, and a marker wins over both', () => {
  for (const selected of NOTATIONS) {
    for (const formula of ['3d', 'w', '1dS', '4dF', 'd', '2d1g', '2g1y+1', 'Gg Boo', '2d6+3', 'ataque', '']) {
      assert.equal(readingNotation(formula, null, selected, NO_NAMES), selected, `${selected} ${formula}`);
    }
    for (const formula of ['2g1y', '2d6', 'cab', 'w']) {
      assert.equal(readingNotation(formula, 'roll20', selected, () => true), 'roll20');
      assert.equal(readingNotation(formula, 'diceroller', selected, () => true), 'diceroller');
    }
  }
});

test('a name wins over narrative dice, but only when the whole formula is that one word', () => {
  const saved = (name: string): boolean => name === 'cab';
  for (const selected of NOTATIONS) {
    assert.equal(readingNotation('cab', null, selected, saved), selected);
    assert.equal(readingNotation('cab', null, selected, NO_NAMES), 'narrative');
    assert.equal(readingNotation('gd', null, selected, saved), 'narrative');
    // Not a word: a name is never asked about.
    assert.equal(readingNotation('2g1y', null, selected, () => true), 'narrative');
    assert.equal(readingNotation('3pro boo', null, selected, () => true), 'narrative');
    assert.equal(readingNotation('1w', null, selected, () => true), 'narrative');
    assert.equal(readingNotation('GgPp', null, selected, (name) => name === 'GgPp'), selected);
  }
});

test('the names are only asked about when the formula is one word that looks like narrative dice', () => {
  const asked: string[] = [];
  const known = (name: string): boolean => {
    asked.push(name);
    return false;
  };
  for (const formula of ['2g1y', '2d6+3', 'ataque', '1w', '3pro boo', 'x+1', '', 'dex+gg', 'w', '1dS']) readingNotation(formula, null, 'roll20', known);
  assert.deepEqual(asked, []);
  readingNotation('cab', null, 'roll20', known);
  readingNotation('diff1p', null, 'diceroller', known);
  assert.deepEqual(asked, ['cab', 'diff1p']);
  // A marker decides before anything is asked.
  readingNotation('cab', 'roll20', 'diceroller', known);
  assert.deepEqual(asked, ['cab', 'diff1p']);
});

test('the same word as a saved formula, as a number field of the note, and as neither', () => {
  assert.deepEqual([...noteFields('---\ncab: 3\n---\n')], [['cab', 3]]);
  for (const selected of NOTATIONS) {
    assert.deepEqual(outcomeOf(rollFor('cab', selected, { saved: { cab: '4' } })).value, { kind: 'number', value: 4 });
    assert.deepEqual(outcomeOf(rollFor('cab', selected, { fields: { cab: 3 } })).value, { kind: 'number', value: 3 });
    const neither = rollFor('cab', selected, { random: () => 0 });
    assert.ok('outcome' in neither);
    assert.equal(neither.notation, 'narrative');
    assert.equal(neither.outcome.value.kind, 'tally');
  }
});

test('no text of the dice alphabet that is narrative rolls with the notation that was selected, even by name', () => {
  // The package tries every text against its parsers. This is the same check through the door, with the names unknown.
  const alphabet = [...'gypdbswfAc1 0o'];
  const rolled: string[] = [];
  const walk = (prefix: string, left: number): void => {
    if (prefix !== '' && isNarrative(prefix)) {
      for (const notation of NOTATIONS) {
        const result = roll(prefix, { notation, resolve: () => undefined, random: () => 0 });
        if ('outcome' in result) rolled.push(`${notation}: ${prefix}`);
      }
    }
    if (left > 0) for (const c of alphabet) walk(prefix + c, left - 1);
  };
  walk('', 4);
  assert.deepEqual(rolled, []);
});

// The markers

test('a marker makes the notation read narrative dice, and it is an error there', () => {
  for (const selected of NOTATIONS) {
    for (const marker of NOTATIONS) {
      const rolled = rollFor('2g1y', selected, { marker });
      assert.deepEqual(rolled, { error: 'Unexpected "g" at position 2.' }, `${selected} ${marker}`);
      assert.equal(formulaProblem(`2g1y|${marker}`, selected), 'Unexpected "g" at position 2.');
    }
    assert.equal(formulaProblem('2g1y', selected), null);
    assert.equal(formulaProblem('3pro boo', selected), null);
    assert.equal(formulaProblem('2g1y|avg', selected), 'Only |roll20 and |diceroller work here, not |avg.');
    assert.equal(formulaProblem('2g1y|roll20|diceroller', selected), 'Use |roll20 or |diceroller, not both.');
  }
});

test('the inline code `dice: 2g1y` is a roll, with a marker or without one', () => {
  assert.equal(parseInline('dice: 2g1y|roll20')?.notation, 'roll20');
  assert.equal(parseInline('dice: 2g1y|diceroller')?.notation, 'diceroller');
  assert.equal(parseInline('dice: 2g1y')?.notation, null);
  assert.equal(parseInline('dice-mod: 2g1y')?.mod, true);
  assert.equal(parseInline('dice-mod: 2g1y|avg')?.average, true);
});

test('narrative dice never need a marker: none is written, in any place', () => {
  for (const selected of NOTATIONS) {
    assert.equal(flagFor('narrative', selected), '');
    assert.equal(insertRollCode('2g1y', 'narrative', selected, [], 0), '`dice: 2g1y`');
    assert.equal(historyFormula(entry('2g1y', 'narrative'), selected), '2g1y');
  }
  assert.equal(insertRollCode('2g1y', 'narrative', 'roll20', ['a | b', '- | -', 'c | d'], 2), '`dice: 2g1y`');
  // The markers of the other notations are still written when they are needed.
  assert.equal(flagFor('diceroller', 'roll20'), '|diceroller');
});

// The history

test('the history keeps narrative dice, never names them, and writes them back without a marker', () => {
  const kept = readHistory([entry('2g1y', 'narrative'), entry('2d6', 'roll20')], 10);
  assert.deepEqual(kept.map((e) => e.notation), ['narrative', 'roll20']);
  assert.equal(entryNotation(kept[0]), 'narrative');
  for (const selected of NOTATIONS) {
    assert.equal(notationLabel(kept[0], selected), null);
    assert.equal(historyFormula(kept[0], selected), '2g1y');
  }
  assert.equal(addEntry([], entry('2g1y', 'narrative'), 5)[0].notation, 'narrative');
});

test('the recent formulas give narrative dice without a marker, once', () => {
  const history = [entry('2g1y', 'narrative'), entry('2d6', 'roll20'), entry('2g1y', 'narrative'), entry('2d6', 'diceroller')];
  assert.deepEqual(recentFormulas(history, 8, 'roll20'), ['2g1y', '2d6', '2d6|diceroller']);
  assert.deepEqual(recentFormulas(history, 8, 'diceroller'), ['2g1y', '2d6|roll20', '2d6']);
});

test('a die button adds a die after narrative dice, and keeps the marker of the formula', () => {
  for (const selected of NOTATIONS) {
    assert.equal(dieButton('2g1y', 20, selected), '2g1y+1d20');
    assert.equal(dieButton('3pro boo', 6, selected), '3pro boo+1d6');
    assert.equal(dieButton('2g1y|roll20', 6, selected), '2g1y+1d6|roll20');
  }
});

test('an imported formula of narrative dice has no marker, and the others get theirs', () => {
  const imported = importedFormulas([{ formulas: { pericia: '2g1y', dificil: '3pro boo', um: '1w', comum: '1d6!', ataque: '1d20+5', marcada: '2d6|roll20', cab: 'cab' } }]);
  assert.deepEqual(imported, {
    pericia: '2g1y',
    dificil: '3pro boo',
    um: '1w',
    comum: '1d6!|diceroller',
    ataque: '1d20+5|diceroller',
    marcada: '2d6|roll20',
    cab: 'cab',
  });
  for (const selected of NOTATIONS) {
    for (const name of ['pericia', 'dificil', 'um']) assert.equal(formulaProblem(imported[name], selected), null, name);
  }
});

// The review command

test('the review command does not list narrative dice', () => {
  const note = '`dice: 2g1y1p` `dice: 3pro boo` `dice: 1w` `dice: GgPp` `dice: 1d6!` `dice-mod: 2g1y`';
  const found = reviewNote(note, (code) => parseInline(code));
  assert.deepEqual(found.map((f) => f.formula), ['1d6!']);
  assert.deepEqual(reviewSaved({ pericia: '2g1y', dificil: '3pro boo', um: '1w', velho: '1d6!', cab: 'gd' }).map((f) => f.name), ['velho']);
});

// What the user sees

test('the result of narrative dice in English: the total, the breakdown and the highlight', () => {
  const rolled = outcomeOf(rollFor('2g1y1p', 'roll20', { random: SCRIPT() }));
  assert.equal(valueText(rolled, plain), '4 Success, 1 Threat, 1 Triumph');
  assert.equal(rolled.breakdown, '[2 Success, Success + Advantage][Triumph][2 Threat]');
  assert.equal(rolled.highlight, 'max');
  assert.deepEqual(rolled.notes, []);
});

test('the result of narrative dice in Portuguese', () => {
  setLocale('pt-BR');
  const rolled = outcomeOf(rollFor('2g1y1p', 'diceroller', { random: SCRIPT() }));
  assert.equal(valueText(rolled, plain), '4 Sucesso, 1 Ameaça, 1 Triunfo');
  assert.equal(rolled.breakdown, '[2 Sucesso, Sucesso + Vantagem][Triunfo][2 Ameaça]');
});

test('the symbols of every language have a text of their own', () => {
  for (const locale of LOCALES) {
    setLocale(locale);
    const names = SYMBOLS.map((symbol) => symbolText(symbol));
    for (const name of names) assert.ok(name.trim() !== '' && !SYMBOLS.includes(name as never), `${locale}: ${name}`);
    assert.equal(new Set(names).size, names.length, locale);
    assert.ok(catalogOf(locale)['symbol.none'].trim() !== '', locale);
  }
  setLocale('en');
  assert.deepEqual(SYMBOLS.map((symbol) => symbolText(symbol)), ['Success', 'Failure', 'Advantage', 'Threat', 'Triumph', 'Despair', 'Light', 'Dark']);
  setLocale('pt-BR');
  assert.deepEqual(SYMBOLS.map((symbol) => symbolText(symbol)), ['Sucesso', 'Falha', 'Vantagem', 'Ameaça', 'Triunfo', 'Desespero', 'Luz', 'Escuridão']);
});

test('a symbol the plugin does not know shows as it came, even one that is a property of every object', () => {
  assert.equal(symbolText('Mana'), 'Mana');
  assert.equal(symbolText('constructor'), 'constructor');
  assert.equal(symbolText('toString'), 'toString');
  assert.equal(symbolText('__proto__'), '__proto__');
});

test('an empty tally is "Nothing", and rounding, the sign and the average do not touch a count', () => {
  assert.equal(itemText({ kind: 'tally', items: [] }, false, plain), 'Nothing');
  setLocale('pt-BR');
  assert.equal(itemText({ kind: 'tally', items: [] }, false, plain), 'Nada');
  assert.equal(itemText({ kind: 'tally', items: [{ symbol: 'success', count: 2 }, { symbol: 'threat', count: 1 }] }, false, plain), '2 Sucesso, 1 Ameaça');
  assert.equal(itemText({ kind: 'tally', items: [{ symbol: 'mana', count: 3 }] }, false, plain), '3 mana');
  assert.equal(itemText({ kind: 'tally', items: [{ symbol: 'success', count: 2 }] }, true, { rounding: 'up', signed: true }), '2 Sucesso');
});

test('every language writes the result and the breakdown with its own words', () => {
  for (const locale of LOCALES) {
    setLocale(locale);
    const success = symbolText('success');
    const advantage = symbolText('advantage');
    // A success with an advantage, then an advantage.
    const rolled = outcomeOf(rollFor('2g', 'roll20', { random: script(faces(8, 7), faces(8, 5)) }));
    assert.equal(rolled.breakdown, `[${success} + ${advantage}, ${advantage}]`, locale);
    assert.equal(valueText(rolled, plain), `1 ${success}, 2 ${advantage}`, locale);
    assert.equal(itemText({ kind: 'tally', items: [] }, false, plain), catalogOf(locale)['symbol.none'], locale);
  }
});

test('the errors of narrative dice are in the language of the user', () => {
  setLocale('pt-BR');
  assert.deepEqual(rollFor('2g1y', 'roll20', { average: true }), { error: 'A média não está disponível para dados narrativos.' });
  assert.deepEqual(rollFor('10001g', 'roll20'), { error: 'São mais de 10000 dados.' });
  assert.deepEqual(rollFor('2g1y', 'roll20', { marker: 'roll20' }), { error: '"g" inesperado na posição 2.' });
  setLocale('en');
  assert.deepEqual(rollFor('2g1y', 'diceroller', { average: true }), { error: 'The average is not available for narrative dice.' });
  assert.deepEqual(rollFor('10001g', 'diceroller'), { error: 'That is more than 10000 dice.' });
  // There is no other notation to suggest for narrative dice.
  const failed = roll('3d', { notation: 'narrative' });
  assert.ok('error' in failed);
  assert.equal(failureText(failed), 'Unexpected "d" at position 2.');
});

test('the inline roll shows the total, the formula with the breakdown, the tooltip and the dice-mod text', () => {
  setLocale('pt-BR');
  const inline = parseInline('dice: 2g1y1p')!;
  const rolled = outcomeOf(rollFor('2g1y1p', 'roll20', { random: SCRIPT() }));
  const breakdown = '[2 Sucesso, Sucesso + Vantagem][Triunfo][2 Ameaça]';
  assert.equal(totalText(inline, rolled, display), '4 Sucesso, 1 Ameaça, 1 Triunfo');
  assert.equal(resultText(inline, rolled, { ...display, showFormula: true }), `2g1y1p → ${breakdown} → 4 Sucesso, 1 Ameaça, 1 Triunfo`);
  assert.equal(resultText(inline, rolled, display), '4 Sucesso, 1 Ameaça, 1 Triunfo');
  assert.equal(tooltipText(inline, rolled, display), `2g1y1p\n${breakdown}`);
  const mod = parseInline('dice-mod: 2g1y1p')!;
  assert.equal(
    modReplacement(mod, rolled, { ...display, showFormula: true, escape: true }),
    '2g1y1p -> \\[2 Sucesso, Sucesso + Vantagem\\]\\[Triunfo\\]\\[2 Ameaça\\] -> 4 Sucesso, 1 Ameaça, 1 Triunfo',
  );
  assert.equal(modReplacement(parseInline('dice-mod: 2g1y1p|noform')!, rolled, { ...display, showFormula: true, escape: true }), '4 Sucesso, 1 Ameaça, 1 Triunfo');
});

test('the formula is shown with nothing rolled, and nothing at all, as "Nada"', () => {
  setLocale('pt-BR');
  const none = outcomeOf(rollFor('0g', 'roll20'));
  assert.equal(none.breakdown, '[]');
  assert.equal(valueText(none, plain), 'Nada');
  assert.equal(none.highlight, null);
  const cancelled = outcomeOf(rollFor('1g1d', 'roll20', { random: script(faces(8, 2), faces(8, 2)) }));
  assert.equal(valueText(cancelled, plain), 'Nada');
  assert.equal(cancelled.breakdown, '[Sucesso][Falha]');
});

test('a mixed highlight, and a triumph or a despair alone, come out as the plan says', () => {
  const highlightOf = (formula: string, ...parts: number[][]): string | null => outcomeOf(rollFor(formula, 'roll20', { random: script(...parts) })).highlight;
  assert.equal(highlightOf('1y', faces(12, 12)), 'max');
  assert.equal(highlightOf('1r', faces(12, 12)), 'min');
  assert.equal(highlightOf('1y1r', faces(12, 12), faces(12, 12)), 'mixed');
  assert.equal(highlightOf('1y', faces(12, 2)), null);
});

// Saved formulas

test('a narrative saved formula alone, in repeat, and in a sum', () => {
  setLocale('pt-BR');
  const saved = { pericia: '2g1y' };
  const alone = outcomeOf(rollFor('pericia', 'roll20', { saved, random: script(faces(8, 4), faces(8, 4), faces(12, 12)) }));
  assert.equal(valueText(alone, plain), '5 Sucesso, 1 Triunfo');
  assert.equal(alone.breakdown, '[2 Sucesso, 2 Sucesso][Triunfo]');
  assert.equal(alone.highlight, 'max');

  // Three rolls: a triumph; only blank faces; and two successes with advantages.
  const three = script(faces(8, 4), faces(8, 4), faces(12, 12), faces(8, 1), faces(8, 1), faces(12, 1), faces(8, 7), faces(8, 7), faces(12, 5));
  const many = outcomeOf(rollFor('repeat(3, pericia)', 'roll20', { saved, random: three }));
  assert.ok(many.value.kind === 'list');
  assert.deepEqual(many.value.items.map((item) => item.highlight), ['max', null, null]);
  assert.equal(valueText(many, plain), '5 Sucesso, 1 Triunfo; Nada; 4 Sucesso, 2 Vantagem');
  assert.equal(many.highlight, null);

  assert.deepEqual(rollFor('pericia+1', 'roll20', { saved, random: () => 0 }), { error: 'Este resultado não é um número e não pode ser usado aqui.' });
  // A marker of its own makes another notation read it, and it fails there.
  assert.deepEqual(rollFor('pericia', 'roll20', { saved: { pericia: '2g1y|roll20' } }), { error: 'Fórmula salva "pericia": "g" inesperado na posição 2.' });
  // A saved formula that is not narrative is read by the selected notation.
  assert.ok('outcome' in rollFor('forte', 'roll20', { saved: { forte: '1d6+1' }, random: () => 0 }));
});

test('the results of a list of counts are told apart by a semicolon', () => {
  const tally = (...items: [string, number][]): { kind: 'tally'; items: { symbol: string; count: number }[] } => ({ kind: 'tally', items: items.map(([symbol, count]) => ({ symbol, count })) });
  const item = (value: ReturnType<typeof tally> | { kind: 'number'; value: number }) => ({ value, highlight: null });
  assert.equal(listSeparator([item({ kind: 'number', value: 1 }), item({ kind: 'number', value: 2 })]), ', ');
  assert.equal(listSeparator([item(tally(['success', 1])), item(tally(['threat', 2]))]), ', ');
  assert.equal(listSeparator([item(tally(['success', 1], ['threat', 2])), item(tally())]), '; ');
});

test('a saved formula can be used through another one', () => {
  const rolled = outcomeOf(rollFor('repeat(2, a)', 'roll20', { saved: { a: 'b', b: '1w' }, random: () => 0 }));
  assert.ok(rolled.value.kind === 'list');
  assert.deepEqual(rolled.value.items.map((item) => item.value.kind), ['tally', 'tally']);
});
