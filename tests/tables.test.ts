/** Tables inside a formula: the rolls that wait for a note, and the rules that keep them true. No Obsidian here. */
import assert from 'node:assert/strict';
import test, { after as afterAll } from 'node:test';

import { roll } from 'dice-parsers';
import type { RollRequest } from 'dice-parsers';
import { effectiveEngine, formulaProblem, splitFormula } from '../src/engine.ts';
import { LOCALES, catalogOf, setLocale, t } from '../src/i18n.ts';
import { importedFormulas } from '../src/history.ts';
import { modReplacement, parseInline, resultParts, resultText } from '../src/inline.ts';
import { parseTableRoll, parseTarget, splitFlags } from '../src/table.ts';
import { MAX_TABLES, Shared, Turn, after, all, cellOf, isPromise, loadSource, pickAlone, recorder, rollWithTables } from '../src/tables.ts';
import type { Settled, TableHost } from '../src/tables.ts';
import { faces, script } from './helpers.ts';

setLocale('en');
afterAll(() => setLocale('en'));

/** A roll of the text of `code`, with the formula `[[Words]]` (written alone it would be a table roller, not an inline roll). */
function inlineOf(code: string) {
  return { ...parseInline(code.replace('[[Words]]', '1d6'))!, formula: '[[Words]]' };
}

const defaults = { rounding: 'none' as const, signed: false, showFormula: false };

/** The notes of a pretend vault, by what a link calls them. */
function vault(notes: Record<string, string>, reads: string[] = []): TableHost {
  return {
    readNote: (link, source) => {
      reads.push(`${link}@${source}`);
      const text = notes[link === '' ? source : link];
      return text === undefined ? Promise.resolve(null) : Promise.resolve(text);
    },
    reading: (_formula, marker) => marker ?? 'roll20',
  };
}

const table = (...rows: string[]): string => ['| Item |', '| --- |', ...rows.map((r) => `| ${r} |`)].join('\n');

/** Rolls `formula` as the plugin does: the tables come from the vault, and the answer is awaited whatever it is. */
async function rolled(formula: string, host: TableHost, source = 'Here', random: () => number = Math.random, extra: Omit<RollRequest, 'engine'> = {}): Promise<Settled> {
  return rollWithTables(
    (attempt) => roll(formula, { engine: 'roll20', ...extra, random: attempt.random, table: attempt.table }),
    (target) => loadSource(target, source, host),
    random,
  );
}

function text(result: Settled): string {
  assert.ok('outcome' in result, 'error' in result ? result.error : '');
  return result.outcome.value.kind === 'text' ? result.outcome.value.text : String((result.outcome.value as { value: number }).value);
}

// The recorder

test('a recorder gives the same numbers again after a rewind, and new ones past the last', () => {
  let n = 0;
  const r = recorder(() => ++n / 10);
  assert.deepEqual([r.random(), r.random()], [0.1, 0.2]);
  r.rewind();
  assert.deepEqual([r.random(), r.random(), r.random()], [0.1, 0.2, 0.3]);
  r.rewind();
  assert.deepEqual([r.random(), r.random(), r.random(), r.random()], [0.1, 0.2, 0.3, 0.4]);
});

// A formula without a table is rolled at once

test('a formula without a table gives its result at once, not a Promise', () => {
  const result = rollWithTables((a) => roll('2d6+3', { engine: 'roll20', random: a.random, table: a.table }), () => Promise.reject(new Error('no table here')), script(faces(6, 3, 4)));
  assert.ok(!isPromise(result));
  assert.ok('outcome' in result && result.outcome.value.kind === 'number' && result.outcome.value.value === 10);
  const bad = rollWithTables((a) => roll('2d', { engine: 'roll20', random: a.random, table: a.table }), () => Promise.reject(new Error('no table here')));
  assert.ok(!isPromise(bad));
  assert.ok('error' in bad);
});

test('a formula with a table gives a Promise, and the random numbers are the same after the table is read', async () => {
  const host = vault({ Arms: table('5') });
  // 1d6 takes the first number (a 4), the row takes the second.
  const random = script(faces(6, 4), [0], faces(6, 2));
  const waiting = rollWithTables(
    (a) => roll('1d6+[[Arms]]+1d6', { engine: 'roll20', random: a.random, table: a.table }),
    (target) => loadSource(target, 'Here', host),
    random,
  );
  assert.ok(isPromise(waiting));
  const result = await waiting;
  assert.ok('outcome' in result);
  assert.equal(result.outcome.value.kind === 'number' ? result.outcome.value.value : null, 4 + 5 + 2);
});

test('the numbers of an earlier try are not spent again: the scripted dice are used once each', async () => {
  const host = vault({ Arms: table('1'), Loot: table('2') });
  // Three dice and two rows, in the order the formula asks for them: no number is read twice, none is left.
  const random = script(faces(6, 3), [0], faces(6, 5), [0]);
  const result = await rolled('1d6+[[Arms]]+1d6+[[Loot]]', host, 'Here', random);
  assert.equal(text(result), String(3 + 1 + 5 + 2));
});

test('a table read in one try is not read again', async () => {
  const reads: string[] = [];
  const host = vault({ Arms: table('1') }, reads);
  await rolled('[[Arms]]+[[Arms]]+[[Arms|1]]', host);
  assert.deepEqual(reads, ['Arms@Here']);
});

test('a table that leads to another one keeps the distribution when the roll is repeated', async () => {
  // A has two rows: a number, and a link to B. B has two rows. Every row of every table is equally likely.
  const host = vault({ A: table('1', '[[B]]'), B: table('10', '100') });
  const counts = new Map<string, number>();
  const runs = 20000;
  for (let i = 0; i < runs; i++) {
    const key = text(await rolled('[[A]]', host));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const share = (key: string) => (counts.get(key) ?? 0) / runs;
  assert.ok(Math.abs(share('1') - 0.5) < 0.02, `1: ${share('1')}`);
  assert.ok(Math.abs(share('10') - 0.25) < 0.02, `10: ${share('10')}`);
  assert.ok(Math.abs(share('100') - 0.25) < 0.02, `100: ${share('100')}`);
});

test('a cell that is the rest of a formula reads names and the note of the roll', async () => {
  const reads: string[] = [];
  const host = vault({ Here: '## Loot\n\n' + table('`dice: [[#Loot]]+1|roll20`'), Other: table('7') }, reads);
  // The table in a cell that points at this note starts from the note of the roll, not from the note of the table.
  const result = await rolled('[[Other]]+[[Here#Loot]]', host, 'Here');
  assert.ok('error' in result, 'a cell that leads to itself stops');
  assert.ok(reads.every((read) => read.endsWith('@Here')), reads.join(','));
});

test('a limit of 20 tables in one roll', async () => {
  const notes: Record<string, string> = {};
  for (let i = 1; i <= MAX_TABLES + 1; i++) notes[`T${i}`] = table('1');
  const host = vault(notes);
  const formula = (n: number) => Array.from({ length: n }, (_, i) => `[[T${i + 1}]]`).join('+');
  assert.equal(text(await rolled(formula(MAX_TABLES), host)), String(MAX_TABLES));
  const over = await rolled(formula(MAX_TABLES + 1), host);
  assert.deepEqual(over, { error: `That is more than ${MAX_TABLES} tables in one roll.` });
  // The same table twenty times is one table.
  assert.equal(text(await rolled(Array.from({ length: 30 }, () => '[[T1]]').join('+'), host)), '30');
});

test('the limit has a text in every language, with its number', () => {
  for (const locale of LOCALES) {
    setLocale(locale);
    assert.ok(t('error.tooManyTables', { max: 20 }).includes('20'), locale);
    assert.ok(/\{max\}/.test(catalogOf(locale)['error.tooManyTables']), locale);
  }
  setLocale('en');
});

test('errors of the note, the heading, the table, the row and the column are the plugin texts', async () => {
  const host = vault({ Arms: '# Damage\n\n' + table('1', '2'), Plain: 'no table here', Gap: '| d6 | x |\n| --- | --- |\n| 1-3 | a |' });
  assert.deepEqual(await rolled('[[Nope]]', host), { error: 'The note "Nope" was not found' });
  assert.deepEqual(await rolled('[[Arms#Armor]]', host), { error: 'No table at "Armor"' });
  assert.deepEqual(await rolled('[[Plain]]', host), { error: 'The note has no table' });
  assert.deepEqual(await rolled('[[Arms#Damage|3]]', host), { error: 'The table has no column 3' });
  assert.deepEqual(await rolled('[[Gap]]', host, 'Here', () => 0.9), { error: 'No row covers a roll of 6' });
  assert.deepEqual(await rolled('[[#Damage]]', host, ''), { error: 'Tables cannot be used here.' });
  assert.equal(text(await rolled('[[Arms#Damage|1]]', host)).length > 0, true);
});

test('a note that cannot be read is a note that is not found, and a failing reader never rejects', async () => {
  const host: TableHost = { readNote: () => Promise.reject(new Error('gone')), reading: () => 'roll20' };
  assert.deepEqual(await rolled('[[Arms]]', host), { error: 'The note "Arms" was not found' });
  const broken = rollWithTables((a) => roll('[[Arms]]', { engine: 'roll20', random: a.random, table: a.table }), () => Promise.reject(new Error('boom')));
  assert.ok(isPromise(broken));
  assert.deepEqual(await broken, { error: 'boom' });
});

test('a table that is not a table of the plugin reads as an error, and the engine of the request is respected', async () => {
  const host = vault({ Arms: table('1') });
  const result = await rolled('1d6+[[Arms]]', host, 'Here', Math.random, { average: true });
  assert.deepEqual(result, { error: 'The average is not available with a table.' });
  const old = rollWithTables((a) => roll('[[Arms]]+1', { engine: 'diceroller', random: a.random, table: a.table }), () => Promise.reject(new Error('x')));
  assert.ok(!isPromise(old) && 'error' in old);
});

test('a table of text is a result, and a text in a sum is the error of the engine', async () => {
  const host = vault({ Words: table('Rope **coil**'), Nums: table('4') });
  assert.equal(text(await rolled('[[Words]]', host)), 'Rope **coil**');
  const sum = await rolled('1+[[Words]]', host);
  assert.ok('error' in sum);
  const list = await rolled('repeat(3, [[Nums]])', host);
  assert.ok('outcome' in list && list.outcome.value.kind === 'list');
  assert.equal(text(await rolled('[[Nums]]*2', host)), '8');
});

test('a cell that is an inline code is that roll, with its marker or the engine that reads it', () => {
  const reading: TableHost['reading'] = (_f, marker) => marker ?? 'roll20';
  assert.deepEqual(cellOf('`dice: 2d6+1`', reading), { text: '`dice: 2d6+1`', formula: { formula: '2d6+1', engine: 'roll20' } });
  assert.deepEqual(cellOf(' `dice: 1d6!|diceroller` ', reading), { text: '`dice: 1d6!|diceroller`', formula: { formula: '1d6!', engine: 'diceroller' } });
  assert.deepEqual(cellOf('`dice: 2g1y`', () => 'narrative'), { text: '`dice: 2g1y`', formula: { formula: '2g1y', engine: 'narrative' } });
  assert.deepEqual(cellOf('`dice: 1d6|roll20|diceroller`', reading), { error: 'Use |roll20 or |diceroller, not both.' });
  // Only a code that is the whole cell; any other code is text.
  assert.deepEqual(cellOf('see `dice: 2d6`', reading), { text: 'see `dice: 2d6`' });
  assert.deepEqual(cellOf('`other code`', reading), { text: '`other code`' });
  assert.deepEqual(cellOf('2d6 goblins', reading), { text: '2d6 goblins' });
});

test('a cell with a formula rolls, and one with a pipe in its flag works', async () => {
  const host = vault({ Arms: table('`dice: 2d6+1`', '`dice: [[Other]]+1\\|roll20`'), Other: table('5') });
  const result = await rolled('[[Arms]]', host, 'Here', script([0], faces(6, 2, 3)));
  assert.equal(text(result), '6');
  const nested = await rolled('[[Arms]]', host, 'Here', script([0.99], [0]));
  assert.equal(text(nested), '6');
});

test('a table alone gives the row, the column, and the same errors', async () => {
  const host = vault({ Arms: '| d4 | Item | Cost |\n| --- | --- | --- |\n| 1-2 | Sword | 5 |\n| 3-4 | Bow | 7 |' });
  const found = await pickAlone({ note: 'Arms', section: null, column: null }, 'Here', host.readNote, () => 0);
  assert.deepEqual(found, { roll: 1, cells: ['Sword', '5'] });
  assert.deepEqual(await pickAlone({ note: 'Arms', section: null, column: 2 }, 'Here', host.readNote, () => 0.9), { roll: 4, cells: ['7'] });
  assert.deepEqual(await pickAlone({ note: 'Arms', section: null, column: 3 }, 'Here', host.readNote, () => 0), { error: 'The table has no column 3' });
  assert.deepEqual(await pickAlone({ note: 'Nope', section: null, column: null }, 'Here', host.readNote, () => 0), { error: 'The note "Nope" was not found' });
  assert.deepEqual(await pickAlone({ note: '', section: { kind: 'heading', name: 'X' }, column: null }, 'Here', host.readNote, () => 0), { error: 'The note "Here" was not found' });
});

// Which result counts

test('only the newest roll of a place may be drawn, even if an older one ends later', async () => {
  const turn = new Turn();
  const drawn: string[] = [];
  const start = (name: string, wait: number) => {
    const id = turn.next();
    return new Promise<void>((resolve) => setTimeout(resolve, wait)).then(() => {
      if (turn.isCurrent(id)) drawn.push(name);
    });
  };
  await Promise.all([start('old', 20), start('new', 1)]);
  assert.deepEqual(drawn, ['new']);
  const last = turn.next();
  assert.equal(turn.isCurrent(last), true);
  turn.stop();
  assert.equal(turn.isCurrent(last), false);
  assert.equal(turn.isCurrent(turn.next()), false);
});

test('two readers of one key share the roll on its way, and a settled or forgotten roll is not shared', async () => {
  const shared = new Shared<number>();
  let release: (n: number) => void = () => undefined;
  const first = shared.add('a\u00001', new Promise<number>((resolve) => (release = resolve)));
  assert.equal(shared.find('a\u00001'), first);
  assert.equal(shared.find('a\u00002'), undefined);
  release(7);
  assert.equal(await first, 7);
  await Promise.resolve();
  assert.equal(shared.find('a\u00001'), undefined);
  const again = shared.add('b\u00001', new Promise<number>(() => undefined));
  shared.add('c\u00001', new Promise<number>(() => undefined));
  shared.forget('b\u0000');
  assert.equal(shared.find('b\u00001'), undefined);
  assert.notEqual(shared.find('c\u00001'), undefined);
  assert.ok(again instanceof Promise);
  shared.clear();
  assert.equal(shared.find('c\u00001'), undefined);
});

test('a rejected shared roll leaves nothing behind', async () => {
  const shared = new Shared<number>();
  const failing = shared.add('k', Promise.reject(new Error('x')));
  await assert.rejects(failing);
  await Promise.resolve();
  assert.equal(shared.find('k'), undefined);
});

test('after and all keep a value that is here from waiting', async () => {
  assert.equal(after(2, (n) => n + 1), 3);
  assert.equal(await after(Promise.resolve(2), (n) => n + 1), 3);
  assert.deepEqual(all([1, 2]), [1, 2]);
  const some = all([1, Promise.resolve(2)]);
  assert.ok(isPromise(some));
  assert.deepEqual(await some, [1, 2]);
});

// The `|` inside a link

test('the pipe inside [[...]] is not a flag', () => {
  assert.deepEqual(splitFlags('1d6+[[A|2]]|form'), ['1d6+[[A|2]]', 'form']);
  assert.deepEqual(splitFlags('[[A#B|2]]*2|roll20'), ['[[A#B|2]]*2', 'roll20']);
  assert.deepEqual(splitFlags('[[A]]+1|roll20|avg'), ['[[A]]+1', 'roll20', 'avg']);
  assert.deepEqual(splitFlags('2d6|form'), ['2d6', 'form']);
  assert.deepEqual(splitFlags('[[A|1]] | [[B|2]]'), ['[[A|1]] ', ' [[B|2]]']);
  // A bracket that does not close is only a bracket.
  assert.deepEqual(splitFlags('[[fogo] 1d6|form'), ['[[fogo] 1d6', 'form']);
  assert.deepEqual(splitFlags('[[a|b'), ['[[a', 'b']);
  assert.deepEqual(splitFlags(''), ['']);
});

test('splitFormula takes the marker off after a formula with a table', () => {
  assert.deepEqual(splitFormula('[[A]]+1\\|roll20'), { formula: '[[A]]+1', flag: 'roll20' });
  assert.deepEqual(splitFormula('1d6+[[A|2]]|roll20'), { formula: '1d6+[[A|2]]', flag: 'roll20' });
  assert.deepEqual(splitFormula('1d6+[[A|2]]\\|diceroller'), { formula: '1d6+[[A|2]]', flag: 'diceroller' });
  assert.deepEqual(splitFormula('1d6+[[A|2]]|form'), { error: t('error.flagsHere', { flag: 'form' }) });
  assert.deepEqual(splitFormula('1d6+[[A|2]]'), { formula: '1d6+[[A|2]]', flag: null });
});

test('an imported formula with a link keeps the pipe of the link and gets its marker at the end', () => {
  const out = importedFormulas([{ formulas: { arma: '1d6+[[A|2]]', sorte: '[[A|2]]|roll20', cab: '2g1y' } }]);
  assert.deepEqual(out, { arma: '1d6+[[A|2]]|diceroller', sorte: '[[A|2]]|roll20', cab: '2g1y' });
});

// What stays code, and what is a roll

test('parseInline: a table inside a formula is a roll', () => {
  assert.equal(parseInline('dice: 1d6+[[Arms#Damage]]')?.formula, '1d6+[[Arms#Damage]]');
  assert.equal(parseInline('dice: [[#Encounters]]+1')?.formula, '[[#Encounters]]+1');
  assert.equal(parseInline('dice: [[Arms#Damage|2]]*2')?.formula, '[[Arms#Damage|2]]*2');
  assert.equal(parseInline('dice: repeat(3, [[Loot]])')?.formula, 'repeat(3, [[Loot]])');
  assert.equal(parseInline('dice: [[A]][Name]')?.formula, '[[A]][Name]');
  assert.equal(parseInline('dice: [[fogo] 1d6')?.formula, '[[fogo] 1d6');
  const flags = parseInline('dice: 1d6+[[A|2]]|form|roll20')!;
  assert.deepEqual([flags.formula, flags.showFormula, flags.engine], ['1d6+[[A|2]]', true, 'roll20']);
  assert.equal(parseInline('dice-mod: [[A]]+1')?.mod, true);
  assert.equal(parseInline('dice: [[A]]+1|roll20')?.engine, 'roll20');
});

test('parseInline: what stays code', () => {
  for (const code of [
    'dice: [[Note]]',
    'dice: [[Note|2]]',
    'dice: [[Note#Heading|arma]]',
    'dice: [[Note]]|2',
    'dice: [[Note]]|line',
    'dice: [[Note]]|form',
    'dice: [[Note^table]]|Header 2',
    'dice: 3d[[Note]]',
    'dice: [[]]',
    'dice-mod: [[Note]]',
    'dice: [[A]]+1|line',
    'dice: [link](Note.md)',
    'dice: #tag',
    'dice: [[A]]+#tag',
    'dice: dv(#tag)',
  ]) {
    assert.equal(parseInline(code), null, code);
  }
});

test('a table alone: the column inside the link, or after it', () => {
  assert.deepEqual(parseTableRoll('dice: [[Arms#Damage]]'), { note: 'Arms', section: { kind: 'heading', name: 'Damage' }, column: null });
  assert.deepEqual(parseTableRoll('dice: [[Arms#Damage|2]]'), { note: 'Arms', section: { kind: 'heading', name: 'Damage' }, column: 2 });
  assert.deepEqual(parseTableRoll('dice: [[Arms|2]]'), { note: 'Arms', section: null, column: 2 });
  assert.deepEqual(parseTableRoll('dice: [[Arms#Damage]]|2'), { note: 'Arms', section: { kind: 'heading', name: 'Damage' }, column: 2 });
  // The column written after the link wins.
  assert.equal(parseTableRoll('dice: [[Arms|2]]|3')?.column, 3);
  // A name that is not a whole number from 1 is ignored: the whole row shows.
  for (const alias of ['arma', '0', '-1', '2.5', '', ' ']) assert.equal(parseTableRoll(`dice: [[Arms|${alias}]]`)?.column, null, alias);
  assert.equal(parseTableRoll('dice: [[Arms| 2 ]]')?.column, 2);
  assert.equal(parseTableRoll('dice: [[Arms]]|0'), null);
  assert.equal(parseTableRoll('dice: [[Arms|2]]+1'), null);
});

test('the target of a table in a formula: note, heading, block', () => {
  assert.deepEqual(parseTarget('Arms'), { note: 'Arms', section: null });
  assert.deepEqual(parseTarget('Arms#Damage'), { note: 'Arms', section: { kind: 'heading', name: 'Damage' } });
  assert.deepEqual(parseTarget('#Damage'), { note: '', section: { kind: 'heading', name: 'Damage' } });
  assert.deepEqual(parseTarget('Arms#^id'), { note: 'Arms', section: { kind: 'block', name: 'id' } });
  assert.equal(parseTarget(''), null);
  assert.equal(parseTarget('#'), null);
});

// What is shown, and what dice-mod writes

test('a text from a table is Markdown: the formula and the notes stay plain', async () => {
  const host = vault({ Words: table('Rope [[Coil]] **x**') });
  const result = await rolled('[[Words]]', host);
  assert.ok('outcome' in result);
  const r = inlineOf('dice: [[Words]]');
  assert.deepEqual(resultParts(r, result.outcome, defaults), { before: '', value: 'Rope [[Coil]] **x**', after: '', markdown: true });
  const form = inlineOf('dice: [[Words]]|form');
  const parts = resultParts(form, result.outcome, defaults);
  assert.equal(parts.before, '[[Words]] → Rope [[Coil]] **x** → ');
  assert.equal(parts.markdown, true);
  assert.equal(resultText(form, result.outcome, defaults), '[[Words]] → Rope [[Coil]] **x** → Rope [[Coil]] **x**');
  const number = roll('2+3', { engine: 'roll20' });
  assert.ok('outcome' in number);
  assert.equal(resultParts(parseInline('dice: 2+3')!, number.outcome, defaults).markdown, false);
});

test('dice-mod writes the text of a table without escaping * [ ], and the formula and the pipes as always', async () => {
  const host = vault({ Words: table('See [[Coil]] and **x** \\| y') });
  const result = await rolled('[[Words]]', host);
  assert.ok('outcome' in result);
  const mod = inlineOf('dice-mod: [[Words]]|noform');
  const opts = { ...defaults, escape: true };
  assert.equal(modReplacement(mod, result.outcome, opts), 'See [[Coil]] and **x** \\| y');
  const withFormula = modReplacement(inlineOf('dice-mod: [[Words]]|form'), result.outcome, { ...opts, showFormula: true });
  assert.ok(withFormula.startsWith('\\[\\[Words\\]\\] -> '), withFormula);
  assert.ok(withFormula.endsWith(' -> See [[Coil]] and **x** \\| y'), withFormula);
  // Numbers are escaped as before.
  const star = roll('2*3', { engine: 'roll20' });
  assert.ok('outcome' in star);
  assert.equal(modReplacement(parseInline('dice-mod: 2*3')!, star.outcome, { ...opts, showFormula: true }), '2\\*3 -> 2\\*3 -> 6');
});

test('the choice of the engine for a cell and the check of a formula with a table', () => {
  assert.equal(effectiveEngine(null, 'roll20'), 'roll20');
  assert.equal(formulaProblem('1d6+[[A|2]]', 'roll20'), null);
  assert.equal(formulaProblem('1d6+[[A|2]]|roll20', 'diceroller'), null);
  assert.ok(formulaProblem('1d6+[[A|2]]', 'diceroller')?.endsWith('It works in the Roll20 engine: add |roll20.'));
});
