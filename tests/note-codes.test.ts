import assert from 'node:assert/strict';
import { test } from 'node:test';
import { codesOf, placeKey, readablePipes } from '../src/note-codes.ts';

const found = (note: string) => codesOf(note).map(({ code }) => code);
const same = (cases: readonly [note: string, codes: string[]][]) => {
  for (const [note, codes] of cases) assert.deepEqual(found(note), codes, JSON.stringify(note));
};

test('each code has its start, its end and its content, in order', () => {
  const note = 'One `dice: 1d6` and ``two`` 🎲 `3`';
  const codes = codesOf(note);
  assert.deepEqual(codes.map(({ code }) => code), ['dice: 1d6', 'two', '3']);
  assert.deepEqual(codes.map(({ start, end }) => note.slice(start, end)), ['`dice: 1d6`', '``two``', '`3`']);
});

test('the positions are of the original text', () => {
  const note = '---\r\na: 1\r\n---\r\n%% x %%\r\n> a `1\r\n> 2\\|3` b';
  const [code, ...others] = codesOf(note);
  assert.equal(others.length, 0);
  assert.equal(note.slice(code.start, code.end), '`1\r\n> 2\\|3`');
  assert.equal(code.code, '1 2|3');
});

test('a long note gives all of its codes', () => {
  const note = 'Roll `dice: 1d20+5` now, %% `not this` %%\nand `` 2 `` too.\n\n'.repeat(20_000);
  assert.equal(codesOf(note).length, 40_000);
});

test('a run closes with a run of the same length', () => {
  same([
    ['`` a`b `` c', ['a`b']],
    ['` a `` b `', ['a `` b']],
    ['``` a ``` b', ['a']],
    ['`a``b`c', ['a``b']],
  ]);
});

test('an unclosed run is text', () => {
  same([
    ['`a', []],
    ['``a` b', []],
    ['``a `b`', ['b']],
    ['it`s ```` `x` ', ['s ```` ']],
    ['', []],
    ['``', []],
  ]);
});

test('a backslash escapes a backtick outside code, and not inside', () => {
  same([
    ['\\`a` b`', [' b']],
    ['`a\\` b', ['a\\']],
    ['\\\\`a`', ['a']],
    ['\\``a`', ['a']],
    ['\\', []],
    ['a\\\n`b`', ['b']],
  ]);
});

test('a line end is a space, and one space is taken from each side', () => {
  same([
    ['`a\nb`', ['a b']],
    ['`\na\n`', ['a']],
    ['`  a  `', [' a ']],
    ['` a`', [' a']],
    ['`a `', ['a ']],
    ['` `', [' ']],
    ['`   `', ['   ']],
    ['`\ta\t`', ['\ta\t']],
  ]);
});

test('a hostile note takes little time', () => {
  const start = performance.now();
  const parts = ['`', '` ', '`a``b', '\\`', '<!-- ', '\n<!-- ', 'a <!-- \n\n', '%% ', '\n%%\n\n', 'a %%\n\n', '> ', '>', '> ```\n', '```\n', '`\n', '> `\n', '---\n', '\n', ' '];
  // One backtick first, or a note with none would not be read at all.
  for (const part of parts) codesOf(`\`${part.repeat(100_000)}`);
  codesOf(Array.from({ length: 1000 }, (_, i) => '`'.repeat(i + 1)).join(' '));
  codesOf(`---\n${'--- x\n'.repeat(100_000)}\``);
  assert.ok(performance.now() - start < 8000, `${performance.now() - start} ms`);
});

test('a code can go on in the next line, but not past its paragraph', () => {
  same([
    ['`dice: 1d6\n+ 2`', ['dice: 1d6 + 2']],
    ['`dice: 1d6\n\n+ 2`', []],
    ['`dice: 1d6\n \t\n+ 2`', []],
    ['`a\n\nb` c `d`', ['c']],
    ['`a\n```\nx`\n```\nb` `c`', [' ']],
  ]);
});

test('in a callout, the marks of the next line are not content, and a line with only them is empty', () => {
  same([
    ['> [!note]\n> `dice: 1d6\n> +2`', ['dice: 1d6 +2']],
    ['>> `a\n>> b`', ['a b']],
    ['> `a\nb`', ['a b']],
    ['> `a\n>\n> b`', []],
    ['> `a\n> > 7`', ['a > 7']],
  ]);
});

test('nothing is found in the front matter, only at the very start and closed', () => {
  same([
    ['---\na: `1`\n---\n`2`', ['2']],
    ['---\n---\n`2`', ['2']],
    ['---\na: `1`\n\n`2`', ['1', '2']],
    ['\n---\na: `1`\n---\n`2`', ['1', '2']],
    ['----\na: `1`\n---\n`2`', ['1', '2']],
    ['---\na: `1`\n---', []],
  ]);
});

test('nothing is found in fenced code', () => {
  same([
    ['```\n`1`\n```\n`2`', ['2']],
    ['~~~js\n`1`\n```\n`2`\n~~~\n`3`', ['3']],
    ['````\n```\n`1`\n````\n`2`', ['2']],
    ['`0`\n```\n\n`1`', ['0']],
    ['```\na\n```\n```\n`1`\n```\n`2`', ['2']],
  ]);
});

test('a fence in a callout ends with it', () => {
  same([
    ['> ```\n> `1`\n> ```\n> `2`', ['2']],
    ['> ```\n> `1`\n`2`', ['2']],
    ['```\n> ```\n`1`\n```\n`2`', ['2']],
    ['> ```\n> `1`\n```\n`2`\n```\n`3`', ['3']],
  ]);
});

test('nothing is found in comments', () => {
  same([
    ['a %% `1` %% `2`', ['2']],
    ['a <!-- `1` --> `2`', ['2']],
    ['a %% ` %% `2`', ['2']],
    ['`a %% b` %% `c`', ['a %% b', 'c']],
    ['%%%% `1`', ['1']],
    ['\\%% `1` \\<!-- `2` -->', ['1', '2']],
  ]);
});

test('a comment that starts a line can go past its paragraph', () => {
  same([
    ['%%\n`1`\n\n`2`\n%%\n`3`', ['3']],
    ['  %% `1`\n\n%% `2`', ['2']],
    ['> %% `1`\n>\n> `2` %% `3`', ['3']],
    ['<!--\n`1`\n\n`2`\n-->\n`3`', ['3']],
    ['text\n%% `1`\n\n`2` %%\n`3`', ['3']],
    ['%%\n```\n%%\n`1`', ['1']],
  ]);
});

test('one in the middle of a line cannot, and is text', () => {
  same([
    ['a %% `1`\n\n`2` %% `3`', ['1', '2', '3']],
    ['a %% `1`\n`2` %% `3`', ['3']],
    ['a <!-- `1`\n\n--> `2`', ['1', '2']],
    ['a <!-- `1`\n--> `2`', ['2']],
  ]);
});

test('an HTML comment that starts a line takes all of the line where it ends', () => {
  same([
    ['<!-- a --> `1`\n`2`', ['2']],
    ['<!--\n\n--> `1`\r\n`2`', ['2']],
    ['> <!-- a --> `1`\n> `2`', ['2']],
    ['%% a %% `1`', ['1']],
    ['<!-- a --> `', []],
  ]);
});

test('a mark that never closes is text', () => {
  same([
    ['%% `1`\n\n`2`', ['1', '2']],
    ['<!-- `1`\n\n`2`', ['1', '2']],
    ['a <!-- `1` %%', ['1']],
  ]);
});

test('an escaped pipe is a pipe, and no other escape changes', () => {
  assert.equal(readablePipes('2d6\\|form \\* \\\\ \\) |'), '2d6|form \\* \\\\ \\) |');
  assert.equal(readablePipes('[[A\\|2]]\\|signed'), '[[A|2]]|signed');
  same([['| `dice: 2d6\\|form` | x |', ['dice: 2d6|form']]]);
});

test('the line ends of Windows give the same codes', () => {
  const notes = [
    '---\na: `0`\n---\n`1\n2`\n\n```\n`3`\n```\n%%\n\n`4`\n%%\n`5`\n<!--\n\n--> `6`\n> `7\n> 8`\n',
    '`a\n\nb`',
    '> ```\n> `1`\n> ```\n`\nx\n`',
  ];
  for (const note of notes) {
    const windows = note.replace(/\n/g, '\r\n');
    assert.deepEqual(found(windows), found(note));
    for (const { start, end } of codesOf(windows)) assert.match(windows.slice(start, end), /^`[^]*`$/);
  }
  assert.deepEqual(found(notes[0].replace(/\n/g, '\r\n')), ['1 2', '5', '7 8']);
});

test('different triples never have the same key', () => {
  const texts = ['', 'a', 'a|1', '|', '"', '","', '\\', '\\"', 'a\n', '1', ',1', '\ud800', '\\ud800', '0:a'];
  const keys = new Set<string>();
  for (const path of texts) for (const code of texts) for (const nth of [0, 1, 11]) keys.add(placeKey(path, code, nth));
  assert.equal(keys.size, texts.length * texts.length * 3);
  assert.equal(placeKey('a', 'b', 0), placeKey('a', 'b', 0));
});
