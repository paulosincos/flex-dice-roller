/** Tables inside a formula: the rolls that wait for a note, and the rules that keep them true. No Obsidian here. */
import assert from 'node:assert/strict';
import test, { after as afterAll } from 'node:test';

import { tryRoll } from 'diceglot';
import type { RollOptions } from 'diceglot';
import { notationChoice, partsOf } from '../src/engine.ts';
import { formulaProblem, splitFormula } from '../src/notation.ts';
import { LOCALES, catalogOf, setLocale, t } from '../src/i18n.ts';
import { formulasOf } from '../src/other-plugins.ts';
import { writtenResult } from '../src/shown.ts';
import { readRollCode } from '../src/roll-code.ts';
import { pickTexts } from '../src/picks.ts';
import { rollData, tableData } from '../src/text.ts';
import { readTableCode, readTarget, wrongTableFlag } from '../src/table-code.ts';
import { splitFlags } from '../src/links.ts';
import { MAX_TABLES, Turn, after, all, cellOf, isPromise, loadSource, pickAlone, recorder, rollWithTables } from '../src/tables.ts';
import type { Settled, TableHost } from '../src/tables.ts';
import { inOrder, showing } from './helpers.ts';

setLocale('en');
afterAll(() => setLocale('en'));

/** A roll of the text of `code`, with the formula `[[Words]]` (written alone it would be a table roller, not an inline roll). */
function inlineOf(code: string) {
  return { ...readRollCode(code.replace('[[Words]]', '1d6'))!, formula: '[[Words]]' };
}

const defaults = { rounding: 'none' as const, signed: false, formula: false, dice: false };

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
async function rolled(formula: string, host: TableHost, source = 'Here', random: () => number = Math.random, extra: Omit<RollOptions, 'notation'> = {}): Promise<Settled> {
  return rollWithTables(
    (attempt) => tryRoll(formula, { notation: notationChoice('roll20'), ...extra, random: attempt.random, table: attempt.table }),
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
  const result = rollWithTables((a) => tryRoll('2d6+3', { notation: notationChoice('roll20'), random: a.random, table: a.table }), () => Promise.reject(new Error('no table here')), inOrder(showing(6, 3, 4)));
  assert.ok(!isPromise(result));
  assert.ok('outcome' in result && result.outcome.value.kind === 'number' && result.outcome.value.value === 10);
  const bad = rollWithTables((a) => tryRoll('2d', { notation: notationChoice('roll20'), random: a.random, table: a.table }), () => Promise.reject(new Error('no table here')));
  assert.ok(!isPromise(bad));
  assert.ok('error' in bad);
});

test('a formula with a table gives a Promise, and the random numbers are the same after the table is read', async () => {
  const host = vault({ Arms: table('5') });
  // 1d6 takes the first number (a 4), the row takes the second.
  const random = inOrder(showing(6, 4), [0], showing(6, 2));
  const waiting = rollWithTables(
    (a) => tryRoll('1d6+[[Arms]]+1d6', { notation: notationChoice('roll20'), random: a.random, table: a.table }),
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
  const random = inOrder(showing(6, 3), [0], showing(6, 5), [0]);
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
  assert.deepEqual(await rolled('[[Nope]]', host), { error: 'There is no note named "Nope"' });
  assert.deepEqual(await rolled('[[Arms#Armor]]', host), { error: 'There is no table in "Armor"' });
  assert.deepEqual(await rolled('[[Plain]]', host), { error: 'No table was found in the note' });
  assert.deepEqual(await rolled('[[Arms#Damage|3]]', host), { error: 'Column 3 is not in the table' });
  assert.deepEqual(await rolled('[[Gap]]', host, 'Here', () => 0.9), { error: 'A roll of 6 is not in any row' });
  assert.deepEqual(await rolled('[[#Damage]]', host, ''), { error: 'Tables cannot be used here.' });
  assert.equal(text(await rolled('[[Arms#Damage|1]]', host)).length > 0, true);
});

test('a note that cannot be read is a note that is not found, and a failing reader never rejects', async () => {
  const host: TableHost = { readNote: () => Promise.reject(new Error('gone')), reading: () => 'roll20' };
  assert.deepEqual(await rolled('[[Arms]]', host), { error: 'There is no note named "Arms"' });
  const broken = rollWithTables((a) => tryRoll('[[Arms]]', { notation: notationChoice('roll20'), random: a.random, table: a.table }), () => Promise.reject(new Error('boom')));
  assert.ok(isPromise(broken));
  assert.deepEqual(await broken, { error: 'boom' });
});

test('a table that is not a table of the plugin reads as an error, and the notation of the request is respected', async () => {
  const host = vault({ Arms: table('1') });
  const result = await rolled('1d6+[[Arms]]', host, 'Here', Math.random, { average: true });
  assert.deepEqual(result, { error: 'The average is not available with a table.' });
  const old = rollWithTables((a) => tryRoll('[[Arms]]+1', { notation: notationChoice('obsidiandiceroller'), random: a.random, table: a.table }), () => Promise.reject(new Error('x')));
  assert.ok(!isPromise(old) && 'error' in old);
});

test('a table of text is a result, and a text in a sum is the error of the notation', async () => {
  const host = vault({ Words: table('Rope **coil**'), Nums: table('4') });
  assert.equal(text(await rolled('[[Words]]', host)), 'Rope **coil**');
  const sum = await rolled('1+[[Words]]', host);
  assert.ok('error' in sum);
  const list = await rolled('repeat(3, [[Nums]])', host);
  assert.ok('outcome' in list && list.outcome.value.kind === 'list');
  assert.equal(text(await rolled('[[Nums]]*2', host)), '8');
});

test('a cell that is an inline code is that roll, with its marker or the notation that reads it', () => {
  const reading: TableHost['reading'] = (_f, marker) => marker ?? 'roll20';
  assert.deepEqual(cellOf('`dice: 2d6+1`', reading), { text: '`dice: 2d6+1`', formula: { formula: '2d6+1', notation: 'roll20' } });
  assert.deepEqual(cellOf(' `dice: 1d6!|diceroller` ', reading), { text: '`dice: 1d6!|diceroller`', formula: { formula: '1d6!', notation: 'obsidiandiceroller' } });
  assert.deepEqual(cellOf('`dice: 2g1y`', () => 'narrative'), { text: '`dice: 2g1y`', formula: { formula: '2g1y', notation: 'narrative' } });
  assert.deepEqual(cellOf('`dice: 1d6|roll20|diceroller`', reading), { error: 'Use only one of |avrae, |basic, |diceroller, |fvtt, |roll20, |rollem or |rpgdiceroller.' });
  // Only a code that is the whole cell; any other code is text.
  assert.deepEqual(cellOf('see `dice: 2d6`', reading), { text: 'see `dice: 2d6`' });
  assert.deepEqual(cellOf('`other code`', reading), { text: '`other code`' });
  assert.deepEqual(cellOf('2d6 goblins', reading), { text: '2d6 goblins' });
});

test('a cell with a formula rolls, and one with a pipe in its flag works', async () => {
  const host = vault({ Arms: table('`dice: 2d6+1`', '`dice: [[Other]]+1\\|roll20`'), Other: table('5') });
  const result = await rolled('[[Arms]]', host, 'Here', inOrder([0], showing(6, 2, 3)));
  assert.equal(text(result), '6');
  const nested = await rolled('[[Arms]]', host, 'Here', inOrder([0.99], [0]));
  assert.equal(text(nested), '6');
});

test('a table alone gives the row, the column, and the same errors', async () => {
  const host = vault({ Arms: '| d4 | Item | Cost |\n| --- | --- | --- |\n| 1-2 | Sword | 5 |\n| 3-4 | Bow | 7 |' });
  const found = await pickAlone({ note: 'Arms', section: null, column: null }, 'Here', host, () => 0);
  assert.deepEqual(found, [{ roll: 1, by: { formula: 'd4' }, cells: ['Sword', '5'] }]);
  assert.deepEqual(await pickAlone({ note: 'Arms', section: null, column: 2 }, 'Here', host, () => 0.9), [{ roll: 4, by: { formula: 'd4' }, cells: ['7'] }]);
  assert.deepEqual(await pickAlone({ note: 'Arms', section: null, column: 3 }, 'Here', host, () => 0), { error: 'Column 3 is not in the table' });
  assert.deepEqual(await pickAlone({ note: 'Nope', section: null, column: null }, 'Here', host, () => 0), { error: 'There is no note named "Nope"' });
  assert.deepEqual(await pickAlone({ note: '', section: { kind: 'heading', name: 'X' }, column: null }, 'Here', host, () => 0), { error: 'There is no note named "Here"' });
  // Each row is picked on its own, and the note is read once.
  const draws = [0, 0.9, 0];
  const reads: string[] = [];
  const many = vault({ Arms: '| d4 | Item |\n| --- | --- |\n| 1-2 | Sword |\n| 3-4 | Bow |\n^arms' }, reads);
  const link = { note: 'Arms', section: { kind: 'block' as const, name: 'arms' }, column: 'Item' };
  assert.deepEqual(await pickAlone({ ...link, rows: 3 }, 'Here', many, () => draws.shift()!), [1, 4, 1].map((roll) => ({ roll, by: { formula: 'd4' }, cells: [roll === 1 ? 'Sword' : 'Bow'] })));
  assert.equal(reads.length, 1);
  assert.deepEqual(await pickAlone({ ...link, rows: 101 }, 'Here', many, () => 0), { error: 'That is more than 100 results.' });
});

test('dice say how many rows, and the result says it too', async () => {
  const host = vault({ Loot: '| Item | Cost |\n| --- | --- |\n| Rope | 1 |\n| Tent | 9 |\n\n^loot\n\n- Bat\n- Rat\n\n^list' });
  const link = { note: 'Loot', section: { kind: 'block' as const, name: 'loot' }, column: 1 };
  const roll = (rows: string, ...numbers: number[][]) => pickAlone({ ...link, rows }, 'Here', host, inOrder(...numbers));
  const rows = await roll('1d4+1', showing(4, 2), [0, 0.9, 0]);
  assert.ok(!('error' in rows));
  assert.deepEqual(rows.map(({ cells }) => cells[0]), ['Rope', 'Tent', 'Rope']);
  const data = tableData('1d4+1[[Loot^loot]]', rows);
  assert.deepEqual(data.lines.map((line) => line.value), ['Rope', 'Tent', 'Rope'].map((text) => ({ kind: 'text', text })));
  assert.deepEqual(pickTexts(data.picks), ['How many: 1d4+1 → 3', 'Picked by row']);
  // None is a result, and nothing is picked.
  for (const [formula, total] of [['1d4-1', 0], ['1d4-3', -2]] as const) {
    const none = await roll(formula, showing(4, 1));
    assert.ok(!('error' in none));
    const shown = tableData('x', none);
    assert.deepEqual([shown.lines.map((line) => line.value), pickTexts(shown.picks)], [[{ kind: 'text', text: `${total} → no row` }], [`How many: ${formula} → ${total}`]]);
  }
  assert.deepEqual(await roll('1d100+1', showing(100, 100)), { error: 'That is more than 100 results.' });
});

test('another formula picks the row, and only of a table', async () => {
  const host = vault({ Day: '| When | What |\n| --- | --- |\n| 2-6 | Quiet |\n| 7-12 | Storm |\n\n^day\n\nOnly a text. ^text' });
  const link = (name: string) => ({ note: 'Day', section: { kind: 'block' as const, name }, column: null, lookup: '2d6' });
  const found = await pickAlone(link('day'), 'Here', host, inOrder(showing(6, 6, 5)));
  assert.deepEqual(found, [{ roll: 11, by: { formula: '2d6' }, cells: ['Storm'] }]);
  assert.deepEqual(await pickAlone(link('text'), 'Here', host, () => 0), { error: 'There is no table in "text"' });
});

test('a block id without the # works inside a formula', async () => {
  const host = vault({ Arms: '| Item | Cost |\n| --- | --- |\n| Sword | 5 |\n\n^arms' });
  const source = await loadSource('Arms^arms', 'Here', host);
  assert.ok('pick' in source);
  assert.deepEqual(source.pick(() => 0, 2), { text: '5', picked: { by: 'row', roll: null } });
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
  assert.deepEqual(splitFormula('[[A]]+1\\|roll20'), { formula: '[[A]]+1', flag: 'roll20', coin: null });
  assert.deepEqual(splitFormula('1d6+[[A|2]]|roll20'), { formula: '1d6+[[A|2]]', flag: 'roll20', coin: null });
  assert.deepEqual(splitFormula('1d6+[[A|2]]\\|diceroller'), { formula: '1d6+[[A|2]]', flag: 'obsidiandiceroller', coin: null });
  assert.deepEqual(splitFormula('1d6+[[A|2]]|form'), { error: t('error.flagsHere', { flag: 'form' }) });
  assert.deepEqual(splitFormula('1d6+[[A|2]]'), { formula: '1d6+[[A|2]]', flag: null, coin: null });
});

test('an imported formula with a link keeps the pipe of the link and gets its marker at the end', () => {
  const out = formulasOf([{ formulas: { arma: '1d6+[[A|2]]', sorte: '[[A|2]]|roll20', cab: '2g1y' } }]);
  assert.deepEqual(out, { arma: '1d6+[[A|2]]|diceroller', sorte: '[[A|2]]|roll20', cab: '2g1y' });
});

// What stays code, and what is a roll

test('readRollCode: a table inside a formula is a roll', () => {
  assert.equal(readRollCode('dice: 1d6+[[Arms#Damage]]')?.formula, '1d6+[[Arms#Damage]]');
  assert.equal(readRollCode('dice: [[#Encounters]]+1')?.formula, '[[#Encounters]]+1');
  assert.equal(readRollCode('dice: [[Arms#Damage|2]]*2')?.formula, '[[Arms#Damage|2]]*2');
  assert.equal(readRollCode('dice: repeat(3, [[Loot]])')?.formula, 'repeat(3, [[Loot]])');
  assert.equal(readRollCode('dice: [[A]][Name]')?.formula, '[[A]][Name]');
  assert.equal(readRollCode('dice: [[fogo] 1d6')?.formula, '[[fogo] 1d6');
  const flags = readRollCode('dice: 1d6+[[A|2]]|form|roll20')!;
  assert.deepEqual([flags.formula, flags.showFormula, flags.notation], ['1d6+[[A|2]]', true, 'roll20']);
  assert.equal(readRollCode('dice-mod: [[A]]+1')?.kind, 'write');
  assert.equal(readRollCode('dice: [[A]]+1|roll20')?.notation, 'roll20');
});

test('readRollCode: what stays code', () => {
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
    'dice: [link](Note.md)',
    'dice: #tag',
    'dice: [[A]]+#tag',
    'dice: dv(#tag)',
  ]) {
    assert.equal(readRollCode(code), null, code);
  }
});

test('a flag that a table does not take is an error that says its name', () => {
  const codes: [string, string | null][] = [
    ['dice: [[Note]]|nodice', 'nodice'],
    ['dice: [[Note]]|line|foo', 'foo'],
    ['dice: [[2d6]]|foo', 'foo'],
    ['dice: #npc|foo', 'foo'],
    ['dice: [[Note]]|text(a)', 'text(a)'],
    ['dice: [[Note]]|line', null],
    ['dice: [[Note^id]]|Price', null],
    ['dice: #npc|-', null],
    ['dice: 1d6|foo', null],
    ['dice: [[Note^id]]|xy', null],
    ['dice: [[Note^id]]|lookup=2d6|Price', null],
    ['dice: [[Note]]|xy', 'xy'],
    ['dice: [[Note]]|lookup=2d6', 'lookup=2d6'],
    ['dice: [[Note^id]]|lookup=', 'lookup='],
    ['dice: [a](b)|foo', null],
  ];
  for (const [code, flag] of codes) assert.equal(wrongTableFlag(code), flag, code);
});

test('a table alone: the column inside the link, or after it', () => {
  assert.deepEqual(readTableCode('dice: [[Arms#Damage]]'), { note: 'Arms', section: { kind: 'heading', name: 'Damage' }, column: null });
  assert.deepEqual(readTableCode('dice: [[Arms#Damage|2]]'), { note: 'Arms', section: { kind: 'heading', name: 'Damage' }, column: 2 });
  assert.deepEqual(readTableCode('dice: [[Arms|2]]'), { note: 'Arms', section: null, column: 2 });
  assert.deepEqual(readTableCode('dice: [[Arms#Damage]]|2'), { note: 'Arms', section: { kind: 'heading', name: 'Damage' }, column: 2 });
  // The column written after the link wins.
  assert.equal(readTableCode('dice: [[Arms|2]]|3')?.column, 3);
  // A name that is not a whole number from 1 is ignored: the whole row shows.
  for (const alias of ['arma', '0', '-1', '2.5', '', ' ']) assert.equal(readTableCode(`dice: [[Arms|${alias}]]`)?.column, null, alias);
  assert.equal(readTableCode('dice: [[Arms| 2 ]]')?.column, 2);
  assert.equal(readTableCode('dice: [[Arms]]|0'), null);
  assert.equal(readTableCode('dice: [[Arms|2]]+1'), null);
});

test('the target of a table in a formula: note, heading, block', () => {
  assert.deepEqual(readTarget('Arms'), { note: 'Arms', section: null });
  assert.deepEqual(readTarget('Arms#Damage'), { note: 'Arms', section: { kind: 'heading', name: 'Damage' } });
  assert.deepEqual(readTarget('#Damage'), { note: '', section: { kind: 'heading', name: 'Damage' } });
  assert.deepEqual(readTarget('Arms#^id'), { note: 'Arms', section: { kind: 'block', name: 'id' } });
  assert.equal(readTarget(''), null);
  assert.equal(readTarget('#'), null);
});

// What is shown, and what dice-mod writes

test('a text from a table comes after an arrow, once, and a sum of tables keeps its dice', async () => {
  const host = vault({ Words: table('Rope [[Coil]] **x**') });
  const result = await rolled('[[Words]]', host);
  assert.ok('outcome' in result);
  const all = { ...defaults, formula: true, dice: true, escape: false };
  assert.equal(writtenResult(inlineOf('dice: [[Words]]'), result.outcome, all), '[[Words]] → Rope [[Coil]] **x**');
  const data = rollData('[[Words]]', result.outcome);
  assert.deepEqual(data.lines.map((line) => line.value), [{ kind: 'text', text: 'Rope [[Coil]] **x**' }]);
});

test('dice-mod writes the text of a table without escaping * [ ], and the formula and the pipes as always', async () => {
  const host = vault({ Words: table('See [[Coil]] and **x** \\| y') });
  const result = await rolled('[[Words]]', host);
  assert.ok('outcome' in result);
  const mod = inlineOf('dice-mod: [[Words]]|noform');
  const opts = { ...defaults, escape: true };
  assert.equal(writtenResult(mod, result.outcome, opts), 'See [[Coil]] and **x** \\| y');
  const withFormula = writtenResult(inlineOf('dice-mod: [[Words]]|form'), result.outcome, { ...opts, formula: true });
  assert.equal(withFormula, '\\[\\[Words\\]\\] → See [[Coil]] and **x** \\| y');
  // Numbers are escaped as before.
  const star = tryRoll('2*3', { notation: notationChoice('roll20') });
  assert.ok(star.ok);
  assert.equal(writtenResult(readRollCode('dice-mod: 2*3')!, star, { ...opts, formula: true }), '2\\*3 → 6');
});

test('the check of a formula with a table', () => {
  assert.equal(formulaProblem('1d6+[[A|2]]', 'roll20'), null);
  assert.equal(formulaProblem('1d6+[[A|2]]|roll20', 'obsidiandiceroller'), null);
  assert.ok(formulaProblem('1d6+[[A|2]]', 'obsidiandiceroller')?.endsWith('It works in the Roll20 notation: add |roll20.'));
});

const DICE_TABLE = '| 2D6 | Bonus |\n| --- | --- |\n| 2-6 | 1 |\n| 7-12 | `dice: [[Plain]]+1` |';

test('a roll says how the rows of its tables were picked, also of a table that another one leads to', async () => {
  const host = vault({ Arms: DICE_TABLE, Plain: table('5') });
  const said = (result: Settled) => ('outcome' in result ? pickTexts(rollData('x', result.outcome).picks) : assert.fail(result.error));
  // One number for each row, however many dice its header has.
  const two = await rolled('1d6+[[Arms]]+[[Arms]]', host, 'Here', inOrder(showing(6, 3), [0.1], [0.2], [0]));
  const [dice, plain, ...rest] = said(two);
  const [, a, b] = /^Picked with dice: 2D6 → (\d+), (\d+) \(\[\[Arms\]\]\)$/.exec(dice)!.map(Number);
  assert.equal(plain, 'Picked by row ([[Plain]])');
  assert.deepEqual(rest, []);
  assert.equal(text(two), String(3 + [a, b].reduce((sum, total) => sum + (total < 7 ? 1 : 6), 0)));
  const many = await rolled('repeat(12, [[Arms]])', vault({ Arms: '| d6 | A |\n|-|-|\n| 1-6 | 1 |' }), 'Here', () => 0);
  assert.deepEqual(said(many), ['Picked with dice: d6 → 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, +2 ([[Arms]])']);
  assert.deepEqual(said(await rolled('2d6', host)), []);
});

test('a row that stays in a roll that is edited keeps the total of its dice', async () => {
  const host = vault({ Arms: DICE_TABLE, Plain: table('5') });
  const first = await rolled('1d6+[[Arms]]', host, 'Here', inOrder(showing(6, 3), [0.1]));
  assert.ok('outcome' in first);
  const { picks } = rollData('x', first.outcome);
  assert.equal(picks?.[0].rolls?.length, 1);
  const parts = partsOf(first.outcome, 'roll20');
  assert.ok(parts);
  const edited = await rollWithTables(
    (attempt) => tryRoll([...parts, { op: '+', text: '3' }], { notation: notationChoice('roll20'), random: attempt.random, table: attempt.table }),
    (target) => loadSource(target, 'Here', host),
    () => 0.99,
  );
  assert.equal(text(edited), String(Number(text(first)) + 3));
  assert.ok('outcome' in edited);
  assert.deepEqual(rollData('x', edited.outcome).picks, picks);
});

test('a table that cannot be picked is an error of the roll, and never an exception', async () => {
  // The header has more dice than a roll can have, and the error comes from inside the function that picks.
  const host = vault({ Arms: '| 99999d6 | A |\n|-|-|\n| 1-9 | 1 |' });
  assert.deepEqual(await rolled('1d6+[[Arms]]', host), { error: 'A roll has at most 10000 dice.' });
});

test('the dice of a header in a formula are as likely as any others', async () => {
  const host = vault({ Arms: '| 2d6 | A |\n|-|-|\n| 2-12 | 0 |' });
  const counts = new Map<number, number>();
  let seed = 1;
  // Always the same numbers, so it never fails by chance.
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 60; i++) {
    const result = await rolled('repeat(100, [[Arms]])', host, 'Here', random);
    assert.ok('outcome' in result);
    for (const total of rollData('x', result.outcome).picks?.[0].rolls ?? []) counts.set(total, (counts.get(total) ?? 0) + 1);
  }
  for (let total = 2; total <= 12; total++) {
    const expected = (6000 * (6 - Math.abs(7 - total))) / 36;
    const got = counts.get(total) ?? 0;
    assert.ok(Math.abs(got - expected) < 4.5 * Math.sqrt(expected), `${total}: ${got}, and not about ${expected}`);
  }
});
