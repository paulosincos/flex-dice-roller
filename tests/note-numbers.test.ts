import assert from 'node:assert/strict';
import { test } from 'node:test';
import { numbersOf } from '../src/note-numbers.ts';

const found = (note: string) => Object.fromEntries(numbersOf(note));

test('a name is a letter or _, then letters, digits, _ or -', () => {
  assert.deepEqual(found('dex:: 1\n_x:: 2\nsave-2_b:: 3\nA:: 4'), { dex: 1, _x: 2, 'save-2_b': 3, A: 4 });
  assert.deepEqual(found('2x:: 1\n-a:: 2\nsneak attack:: 3\na.b:: 4'), {});
});

test('a number can have a minus and decimals', () => {
  assert.deepEqual(found('a:: -2\nb:: 1.75\nc:: -0.5\nd:: 007'), { a: -2, b: 1.75, c: -0.5, d: 7 });
  assert.deepEqual(found('a:: +2\nb:: 1.\nc:: .5\nd:: 1,5\ne:: 1e3\nf:: - 2\ng:: 0x1'), {});
  assert.deepEqual(found(`a:: ${'9'.repeat(400)}`), {});
});

test('a name of JavaScript is a name like any other, and an empty note has none', () => {
  assert.equal(numbersOf('constructor:: 3').get('constructor'), 3);
  assert.equal(numbersOf('').size, 0);
});

test('in the front matter, name: number and nothing else', () => {
  assert.deepEqual(found('---\ndex: 2\nhp: -3.5  \nname: Mira\nac: 15 # shield\nlist: [1]\n  deep: 4\nq: "5"\ntight:6\n---\ntext'), { dex: 2, hp: -3.5 });
});

test('the two writings do not change places', () => {
  assert.deepEqual(found('---\na:: 1\nb: 2\n---\nc: 3\nd:: 4'), { b: 2, d: 4 });
});

test('a front matter has to be at the very start, and closed', () => {
  assert.deepEqual(found('\n---\na: 1\n---\n'), {});
  assert.deepEqual(found('---\na: 1\nb:: 2'), { b: 2 });
  assert.deepEqual(found('---\n---\nb:: 2'), { b: 2 });
});

test('in the text, alone in a line', () => {
  assert.deepEqual(found('  dex:: 2\t\nx dex2:: 3\ndex3:: 4 x\n- dex4:: 5\ntight::6'), { dex: 2, tight: 6 });
});

test('in the text, between brackets or parentheses', () => {
  assert.deepEqual(found('Has [str:: 3] and (con:: -1), and [ wis:: 0 ].'), { str: 3, con: -1, wis: 0 });
  assert.deepEqual(found('[a:: 1) (b:: 2] [c:: 3 x] {d:: 4} [e: 5]'), {});
});

test('a hostile note takes little time', () => {
  const start = performance.now();
  for (const part of ['[', '[ ', '(a', '[a:: ', '---\n', '9', ' ', 'a:: 1', '\n']) numbersOf(`---\nx:: ${part.repeat(100_000)}`);
  assert.ok(performance.now() - start < 4000, `${performance.now() - start} ms`);
});

test('the later one of a repeated name wins', () => {
  assert.deepEqual(found('---\na: 1\na: 2\n---\nb:: 1 \n(b:: 5) [b:: 6]\nc:: 1'), { a: 2, b: 6, c: 1 });
  assert.deepEqual(found('---\na: 1\n---\n[a:: 3]'), { a: 3 });
});

test('Windows line ends are fine', () => {
  assert.deepEqual(found('---\r\na: 1\r\n---\r\nb:: 2\r\n[c:: 3]\r\n'), { a: 1, b: 2, c: 3 });
});

test('YAML takes spaces before the colon, and needs one after it', () => {
  assert.deepEqual([...numbersOf('---\ndex : -2.5\nstr:3\n---\n')], [['dex', -2.5]]);
});
