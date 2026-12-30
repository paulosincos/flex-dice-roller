import assert from 'node:assert/strict';
import { test } from 'node:test';
import { columnCalled, isSeparator, tableIn } from '../src/table-read.ts';
import type { NoteTable } from '../src/table-read.ts';

const block = (name: string) => ({ kind: 'block', name }) as const;
const heading = (name: string) => ({ kind: 'heading', name }) as const;

/** The table of a note, which has to be there. */
function read(note: string | string[], section: Parameters<typeof tableIn>[1] = null): NoteTable {
  const table = tableIn(typeof note === 'string' ? note : note.join('\n'), section);
  assert.ok(table);
  return table;
}

/** A table with one column, whose only row says which one it is. */
const one = (name: string): string[] => ['| Name |', '| --- |', `| ${name} |`];
const quoted = (lines: string[]): string[] => lines.map((line) => `> ${line}`);

test('a header, a separator, and rows until a line with no pipe', () => {
  const note = ['Prices', '', '| Item | Cost |', '| :--- | ---: |', '| Rope | 1 |', '| Lamp | 5 |', 'More text', '| Tent | 9 |'];
  assert.deepEqual(read(note), { headers: ['Item', 'Cost'], rows: [['Rope', '1'], ['Lamp', '5']], die: null });
  assert.deepEqual(read([...note.slice(0, 5), '', ...note.slice(5)]).rows, [['Rope', '1']]);
});

test('Windows line ends, and a table at the very end', () => {
  assert.deepEqual(read('a | b\r\n- | -\r\n1 | 2\r\n').rows, [['1', '2']]);
  assert.deepEqual(read('| a | b |\r\n|-|-|\r\n| 1 | 2 |').rows, [['1', '2']]);
});

test('each column needs its dash', () => {
  for (const line of ['---', '| - |', '|:-:|', '--- | ---', '| :-- | --: |', '  |-|-|  ']) assert.equal(isSeparator(line), true, line);
  for (const line of ['', '|', '| |', '| --- | |', '| : |', '| - - |', '| -a- |', '| -:- |', 'text', '| \\| |']) assert.equal(isSeparator(line), false, line);
  assert.equal(tableIn('| a | b |\n| --- |\n| 1 | 2 |', null), null);
  // The end of the properties is not a separator.
  assert.equal(tableIn('---\nroll: a | b\n---\nc | d', null), null);
});

test('not in a fenced code block', () => {
  assert.deepEqual(read(['```md', ...one('Code'), '```', ...one('Text')]).rows, [['Text']]);
  assert.deepEqual(read(quoted(['~~~', ...one('Code'), '~~~', '', ...one('Quote')])).rows, [['Quote']]);
  assert.equal(tableIn(['```', ...one('Code')].join('\n'), null), null);
});

test('a block of code ends with its quote, and a quote in code does not end it', () => {
  assert.deepEqual(read(['> ```', '> code', ...one('After')]).rows, [['After']]);
  assert.equal(tableIn(['```', '> ```', ...one('Code'), '```'].join('\n'), null), null);
});

test('a quote and a callout', () => {
  assert.deepEqual(read(['> [!info] Loot', '> | a | b |', '> |---|---|', '> | 1 | 2 |', '>', '> | 3 | 4 |']).rows, [['1', '2']]);
  assert.deepEqual(read(['> > a | b', '>> - | -', '> > 1 | 2']).rows, [['1', '2']]);
});

test('escaped pipes, optional outer pipes and trimmed cells', () => {
  const note = ['  Name|Text  ', '-|-', ' Bow \\| arrow |  [[Bow\\|the bow]]  ', '|Axe|x|', 'Net|'];
  assert.deepEqual(read(note).rows, [['Bow | arrow', '[[Bow|the bow]]'], ['Axe', 'x'], ['Net']]);
  assert.deepEqual(read(['| a |', '|---|', '| x \\|']).rows, [['x |']]);
});

test('an empty cell keeps its place, and a row has no more cells than headers', () => {
  assert.deepEqual(read(['| a | b | c |', '|-|-|-|', '|  | 2 | |', '| 1 | 2 | 3 | 4 |', '|']).rows, [['', '2', ''], ['1', '2', '3'], ['']]);
});

test('a table with no rows is not one', () => {
  assert.equal(tableIn('| a |\n|---|', null), null);
  assert.equal(tableIn('| a |\n|---|\n\n| 1 |', null), null);
  assert.deepEqual(read(['| a |', '|---|', '', ...one('Next')]).rows, [['Next']]);
});

test('an empty note has none', () => {
  for (const note of ['', '\n\n', '|', '\r\n']) for (const section of [null, heading('a'), block('a')]) assert.equal(tableIn(note, section), null);
});

test('a block id at the end of the last row', () => {
  const note = [
    ...one('First'), '', '| Name |', '|---|', '| Second | ^two', '', 'Name | Cost', '-|-', 'Third | 3 ^three', '', '|Name|', '|-|', '|Fourth|^four',
  ];
  assert.deepEqual(read(note, block('two')).rows, [['Second']]);
  assert.deepEqual(read(note, block('three')).rows, [['Third', '3']]);
  assert.deepEqual(read(note, block('four')).rows, [['Fourth']]);
  assert.equal(tableIn(note.join('\n'), block('five')), null);
});

test('a block id in its own line', () => {
  assert.deepEqual(read([...one('Near'), '^near'], block('near')).rows, [['Near']]);
  assert.deepEqual(read([...one('Far'), '', '  ', '^far  ', 'text'], block('far')).rows, [['Far']]);
  assert.deepEqual(read(['> [!info]', ...quoted([...one('Quote'), '', '^quote'])], block('quote')).rows, [['Quote']]);
  assert.deepEqual(read(`${one('Windows').join('\r\n')}\r\n\r\n^win\r\n`, block('win')).rows, [['Windows']]);
  assert.equal(tableIn([...one('Far'), '', 'text', '^far'].join('\n'), block('far')), null);
  assert.equal(tableIn([...one('Far'), '', 'text ^far'].join('\n'), block('far')), null);
});

test('the id is never in a cell, and letter case does not count', () => {
  const note = ['| Name |', '|---|', '| Gem | ^My-Gems'];
  assert.deepEqual(read(note).rows, [['Gem']]);
  assert.deepEqual(read(note, block('my-GEMS')).rows, [['Gem']]);
  // This one has no space before it, so it is a text.
  assert.deepEqual(read(['a | b', '-|-', 'x | y^2']).rows, [['x', 'y^2']]);
});

test('a heading as it is written, with no letter case or closing marks', () => {
  const note = ['# Loot', ...one('Loot'), '', '## In the cave ##', ...one('Cave')];
  assert.deepEqual(read(note, heading('in THE cave')).rows, [['Cave']]);
  assert.deepEqual(read(note, heading('Loot')).rows, [['Loot']]);
  assert.equal(tableIn(note.join('\n'), heading('Cave')), null);
});

test('a heading as Obsidian writes its links', () => {
  const note = ['# Arms melee', ...one('Plain'), '', '# Arms: (melee)', ...one('Signs')];
  assert.deepEqual(read(note, heading('Arms: (melee)')).rows, [['Signs']]);
  assert.deepEqual(read(note, heading('Arms melee')).rows, [['Plain']]);
  assert.deepEqual(read(note.slice(4), heading('Arms melee')).rows, [['Signs']]);
});

test('a heading below another', () => {
  const note = ['# North', '## Loot', ...one('North'), '', '# South', '## Loot', ...one('South')];
  assert.deepEqual(read(note, heading('South#Loot')).rows, [['South']]);
  assert.deepEqual(read(note, heading('Loot')).rows, [['North']]);
  assert.equal(tableIn(note.join('\n'), heading('West#Loot')), null);
});

test('a section ends at a heading of its level or above', () => {
  const note = ['## Empty', 'text', '### Below', ...one('Below'), '## Bare', 'text', '# Top', ...one('Top')];
  assert.deepEqual(read(note, heading('Empty')).rows, [['Below']]);
  assert.equal(tableIn(note.join('\n'), heading('Bare')), null);
});

test('the first table of the section, or of the note', () => {
  const note = [...one('Zero'), '', '# Loot', ...one('One'), '', ...one('Two')];
  assert.deepEqual(read(note, heading('Loot')).rows, [['One']]);
  assert.deepEqual(read(note).rows, [['Zero']]);
});

/** A table with these cells in its first column. */
const picked = (header: string, ...cells: string[]): NoteTable => read([`| ${header} | Name |`, '|-|-|', ...cells.map((cell, i) => `| ${cell} | row ${i + 1} |`)]);

test('a die in the first header is not a column', () => {
  for (const [header, faces] of [['d6', 6], ['1d6', 6], ['D20', 20], ['1D8', 8], ['d%', 100], ['1d100', 100]] as const) {
    const table = picked(header, '1', '2');
    assert.equal(table.die?.roll, faces, header);
    assert.deepEqual(table.headers, ['Name']);
    assert.deepEqual(table.rows, [['row 1'], ['row 2']]);
  }
});

test('the formula of a lookup table', () => {
  for (const header of ['dice: 2d6', '`dice: 2d6`', '`dice:2d6 `']) assert.equal(picked(header, '2-7', '8-12').die?.roll, '2d6', header);
});

test('a formula in the first header, with no `dice:`', () => {
  for (const [header, formula] of [['2D6', '2d6'], ['2d6 + 1', '2d6+1'], ['1d4+D8', '1d4+1d8']] as const) {
    const table = picked(header, '2-7', '8+');
    assert.deepEqual([table.die?.roll, table.die?.written, table.die?.problem], [formula, header, null]);
    assert.deepEqual([table.headers, table.rows], [['Name'], [['row 1'], ['row 2']]]);
  }
  assert.deepEqual(picked('2d6', 'low', 'high').headers, ['2d6', 'Name']);
  assert.deepEqual(picked('1d6-3', '-2--1', '≤−3', '0', '+1').die?.ranges, [[[-2, -1]], [[-Infinity, -3]], [[0, 0]], [[1, 1]]]);
  // A die alone has no number below 1.
  assert.deepEqual(picked('d6', '-1').die?.problem, { cell: '-1' });
});

test('a column like any other', () => {
  for (const header of ['2d6 roll', '4d6kh3', '2d6!', 'd0', 'd', 'Item', 'dice', 'dice:', 'd6 roll', `d${'9'.repeat(400)}`]) {
    const table = picked(header, '1');
    assert.equal(table.die, null, header);
    assert.deepEqual(table.rows, [['1', 'row 1']]);
  }
  assert.deepEqual(picked('d6', 'low', 'high').headers, ['d6', 'Name']);
  assert.equal(picked('dice: 2d6', 'low').die, null);
  // Only the first header is a die.
  assert.equal(read(['Name | d6', '-|-', 'a | 1']).die, null);
});

test('the first column has ranges', () => {
  assert.deepEqual(picked('d20', '1', '2-5', '6, 8-9', '≥19', '**10**').die?.ranges, [[[1, 1]], [[2, 5]], [[6, 6], [8, 9]], [[19, Infinity]], [[10, 10]]]);
});

test('00 is 100 only with a die of 100', () => {
  assert.deepEqual(picked('d100', '01-99', '00').die?.ranges, [[[1, 99]], [[100, 100]]]);
  assert.deepEqual(picked('dice: 1d100', '01-99', '00').die?.ranges, [[[1, 99]], [[100, 100]]]);
  assert.deepEqual(picked('d20', '00').die?.ranges, [[[0, 0]]]);
});

test('a lookup table takes the first two numbers of a cell', () => {
  const { die } = picked('dice: 2d6', '2 to 4', '5 (or 6, or 7)', 'exactly 8 points', '9+');
  assert.deepEqual(die?.ranges, [[[2, 4]], [[5, 6]], [[8, 8]], [[9, Infinity]]]);
  assert.equal(die.problem, null);
  assert.deepEqual(picked('d6', '1 to 4', '5').die?.ranges, [[], [[5, 5]]]);
});

test('another formula takes the place of the one of the header', () => {
  const asked = (first: string, ...cells: string[]) => tableIn([`| ${first} | Name |`, '|-|-|', ...cells.map((cell, i) => `| ${cell} | row ${i + 1} |`)].join('\n'), null, '2d6')!;
  for (const header of ['When', 'd20', '1d12', 'dice: 4d6kh3']) {
    const table = asked(header, '2-7', '8 to 12');
    assert.deepEqual(table.die, { roll: '2d6', written: '2d6', ranges: [[[2, 7]], [[8, 12]]], problem: null, lookup: true }, header);
    assert.deepEqual([table.headers, table.rows], [['Name'], [['row 1'], ['row 2']]]);
  }
  // With no range to read, the table says so, and the first column is still not a result.
  assert.deepEqual(asked('When', 'day', 'night').die?.problem, { cell: 'day' });
});

test('the first cell that is not a range, or else an overlap, is the problem', () => {
  assert.deepEqual(picked('d6', '1-4', 'four', 'five', '4-6').die?.problem, { cell: 'four' });
  assert.deepEqual(picked('d6', '1-4', '4-6').die?.problem, { value: 4 });
  assert.deepEqual(picked('dice: 2d6', '2-6', 'the rest').die?.problem, { cell: 'the rest' });
  assert.deepEqual(picked('d6', '1-3', '', '4-6').die?.problem, { cell: '' });
  // A gap says nothing until it is rolled.
  assert.equal(picked('d6', '1', '6').die?.problem, null);
});

test('a header as it is written, then with no letter case', () => {
  const table = read(['Cost | cost | Name', '-|-|-', '1 | 2 | 3']);
  assert.equal(columnCalled(table, 'cost'), 1);
  assert.equal(columnCalled(table, 'COST'), 0);
  assert.equal(columnCalled(table, ' name '), 2);
  assert.equal(columnCalled(table, 'nam'), -1);
  assert.equal(columnCalled(picked('d6', '1'), 'd6'), -1);
  assert.equal(columnCalled(picked('d6', '1'), 'Name'), 0);
});

test('hostile notes are read fast', () => {
  const start = performance.now();
  const n = 200_000;
  const lines = 20_000;
  const wide = (part: string) => part.repeat(n / part.length);
  const notes = [
    wide('-'),
    wide('|'),
    `a|b\n${wide('-')}\nc|d`,
    `${wide('|')}\n${wide('-|')}\n${'x|y\n'.repeat(lines)}`,
    `a|b\n-|-\n${wide('|^')} ^x`,
    `a|b\n-|-\n1|2${wide(' ')}x`,
    `${wide('> ')}|`,
    `d6|b\n-|-\n${wide('1-')}|x`,
    `dice: 2d6|b\n-|-\n${wide('1 ')}|x`,
    `${'`'.repeat(n)}|b\n-|-\n1|2`,
    'a|b\n'.repeat(lines),
    '-|-\n'.repeat(lines),
    'a|b\n-|-\n1|2\n\n'.repeat(lines / 4),
    `a|b\n-|-\n1|2${'\n'.repeat(lines)}^x`,
    `d6|b\n-|-\n${'1|2\n'.repeat(lines)}`,
  ];
  for (const note of notes) for (const section of [null, block('none'), heading('a')]) tableIn(note, section);
  assert.ok(performance.now() - start < 5000);
});

test('the first letter of a lookup can be a capital, as a phone writes it', () => {
  assert.equal(tableIn('Dice: 1d4 | a\n-|-\n1-4 | x', null)?.die?.roll, '1d4');
});
