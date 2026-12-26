import assert from 'node:assert/strict';
import test from 'node:test';

import { listRows, pickPart, placeText, wantOf } from '../src/pick.ts';
import type { NoteBlock, NoteItem, NoteParts } from '../src/pick.ts';
import { readTableCode } from '../src/table-code.ts';
import { loadSource, pickAlone } from '../src/tables.ts';
import type { TableHost } from '../src/tables.ts';
import { inBoxes, inOneLine, tableData } from '../src/text.ts';

/** The parts of a note as Obsidian gives them, from blocks written one by one: `[type, text, id]`. */
function note(link: string, ...blocks: [type: string, text: string, id?: string][]): NoteParts {
  let text = '';
  const found: NoteBlock[] = [];
  const items: NoteItem[] = [];
  for (const [type, body, id] of blocks) {
    if (text !== '') text += '\n\n';
    const from = text.length;
    text += body;
    found.push({ type, from, to: text.length, ...(id ? { id } : {}) });
    if (type !== 'list') continue;
    const lines = body.split('\n');
    let at = from;
    lines.forEach((line, i) => {
      const lead = /^\s*/.exec(line)![0].length;
      if (/^\s*([-*+]|\d+[.)])\s/.test(line)) {
        const own = / \^([\w-]+)$/.exec(line)?.[1];
        items.push({ top: lead === 0, from: at + lead, to: at + line.length, ...(own ? { id: own } : {}) });
      } else if (i > 0) items[items.length - 1].to = at + line.length;
      at += line.length + 1;
    });
  }
  return { path: `${link}.md`, link, text, blocks: found, items };
}

const inn = note(
  'Inn',
  ['yaml', '---\ntags: place\n---'],
  ['paragraph', 'The door is open.'],
  ['heading', '## Rumors'],
  ['list', '- The mayor *lies*\n- [ ] A wolf\n  - It is white\n    - And old\n- A ghost ^ghost'],
  ['heading', '## Rooms ##'],
  ['paragraph', 'Two lines\nof one room. ^room', 'room'],
  ['callout', '> [!info] Cellar\n> Dark and wet\n> And cold'],
  ['code', '```js\nconst a = 1;\n```'],
  ['thematicBreak', '---'],
  ['comment', '%% secret %%'],
);

const at = (code: string) => {
  const roll = readTableCode(`dice: ${code}`);
  assert.ok(roll, code);
  return roll;
};

/** Everything that a link can pick, in the order of the note. */
function every(parts: NoteParts, code: string, own: string | null = null): string[] {
  const out: string[] = [];
  for (let i = 0; i < 40; i++) {
    const row = pickPart(parts, at(code), () => (i + 0.5) / 40, own);
    if (row && out[out.length - 1] !== row.cells[0]) out.push(row.cells[0]);
  }
  return out;
}

test('the words after a link', () => {
  for (const word of ['line', 'block', 'list', 'table', 'paragraph', 'heading-2', 'paragraph,callout']) assert.equal(wantOf(word), word);
  assert.equal(wantOf(' paragraph , callout '), 'paragraph,callout');
  for (const word of ['lines', 'heading-7', 'list,line', 'form', '', 'Paragraph']) assert.equal(wantOf(word), null, word);
  assert.deepEqual(at('[[Inn]]|line'), { note: 'Inn', section: null, column: null, want: 'line' });
  assert.deepEqual(at('2d[[Inn#Rumors]]|block'), { note: 'Inn', section: { kind: 'heading', name: 'Rumors' }, column: null, rows: 2, want: 'block' });
  // After a block id it can be the name of a column.
  assert.deepEqual(at('[[Inn^arms]]|list'), { note: 'Inn', section: { kind: 'block', name: 'arms' }, column: 'list', want: 'list' });
});

test('the code of a tag', () => {
  assert.deepEqual(at('#npc'), { note: '', section: null, column: null, tag: 'npc' });
  assert.deepEqual(at('#npc|+'), at('#npc'));
  assert.deepEqual(at('#npc/elf|-|list'), { note: '', section: null, column: null, tag: 'npc/elf', of: 'one', want: 'list' });
  assert.equal(at('#npc|link').of, 'link');
  assert.equal(at('#mágico').tag, 'mágico');
  for (const code of ['# npc', '#2024', '#npc+1', '#npc|form', '#a#b', '1d6+#npc', '#']) assert.equal(readTableCode(`dice: ${code}`), null, code);
});

test('a link picks an item of the first list, and with no list a block', () => {
  assert.deepEqual(every(inn, '[[Inn]]'), ['The mayor *lies*', 'A wolf\n- It is white\n  - And old', 'A ghost']);
  assert.deepEqual(every(inn, '[[Inn#Rooms]]'), ['Two lines\nof one room.', '> [!info] Cellar\n> Dark and wet\n> And cold', '```js\nconst a = 1;\n```']);
  assert.deepEqual(every(inn, '[[Inn#Rumors]]|paragraph'), []);
  assert.deepEqual(every(inn, '[[Inn#Nowhere]]'), []);
});

test('each word picks only that', () => {
  assert.equal(every(inn, '[[Inn]]|block').length, 5);
  assert.deepEqual(every(inn, '[[Inn]]|paragraph,callout').length, 3);
  assert.deepEqual(every(inn, '[[Inn]]|heading-2'), ['Rumors', 'Rooms']);
  assert.deepEqual(every(inn, '[[Inn]]|heading-1'), []);
  assert.deepEqual(every(inn, '[[Inn]]|line'), ['The door is open.', 'The mayor *lies*', 'A wolf', 'It is white', 'And old', 'A ghost', 'Two lines', 'of one room.', 'Dark and wet', 'And cold', 'const a = 1;']);
});

test('a block id picks an item of its list, or a paragraph whole', () => {
  assert.deepEqual(every(inn, '[[Inn^room]]'), ['Two lines\nof one room.']);
  assert.deepEqual(every(inn, '[[Inn^GHOST]]'), ['A ghost']);
  assert.deepEqual(every(inn, '[[Inn^nope]]'), []);
  const bags = note('Bags', ['list', '- Rope\n- Coin', 'bags']);
  assert.deepEqual(every(bags, '[[Bags^bags]]'), ['Rope', 'Coin']);
  // An item with an id brings the ones below it, and not the next one.
  const deep = note('Deep', ['list', '- A\n  - B ^b\n    - C\n  - D\n- E']);
  assert.deepEqual(every(deep, '[[Deep^b]]'), ['B\n- C']);
});

test('the block that has the roll is never picked', () => {
  const own = note('Own', ['paragraph', 'Roll `dice: [[#A]]|paragraph` here'], ['heading', '# A'], ['paragraph', 'One'], ['paragraph', 'And `dice+: [[#A]]\\|paragraph → x`']);
  assert.deepEqual(every(own, '[[#A]]|paragraph', '[[#A]]|paragraph'), ['One']);
  const list = note('Own', ['list', '- One\n- `dice: [[Own]]`']);
  assert.deepEqual(every(list, '[[Own]]', '[[Own]]'), ['One']);
  // The same link as a text is not a roll.
  assert.deepEqual(every(note('Own', ['paragraph', 'See [[Own]]']), '[[Own]]', '[[Own]]'), ['See [[Own]]']);
});

test('what was picked says where it is', () => {
  const pick = (code: string, random = 0) => pickPart(inn, at(code), () => random, null);
  assert.deepEqual(pick('[[Inn]]'), { roll: null, cells: ['The mayor *lies*'], from: 'Inn#Rumors' });
  assert.equal(pick('[[Inn]]', 0.99)?.from, 'Inn#^ghost');
  assert.equal(pick('[[Inn]]|block')?.from, 'Inn');
  assert.deepEqual(pick('[[Inn^room]]'), { roll: null, cells: ['Two lines\nof one room.'], from: 'Inn#^room', box: true, cite: true });
});

const host = (notes: NoteParts[], tags: Record<string, string[]> = {}): TableHost => {
  const find = (link: string, source: string) => notes.find((one) => one.link === (link === '' ? source.replace('.md', '') : link)) ?? null;
  return {
    readNote: (link, source) => Promise.resolve(find(link, source)?.text ?? null),
    readParts: (link, source) => Promise.resolve(find(link, source)),
    tagged: (tag) => [...(tags[tag] ?? [])],
    reading: (_formula, marker) => marker ?? 'roll20',
  };
};
const picked = async (code: string, vault: TableHost, random = () => 0) => {
  const rows = await pickAlone(at(code), 'Here.md', vault, random);
  return 'error' in rows ? rows.error : rows.map((row) => row.cells.join(' · '));
};

test('a table still comes first, and a word asks for the others', async () => {
  const both = note('Both', ['list', '- One\n- Two'], ['table', '| Item |\n| --- |\n| Rope |\n\n^t']);
  const vault = host([both, inn]);
  assert.deepEqual(await picked('[[Both]]', vault), ['Rope']);
  assert.deepEqual(await picked('[[Both]]|table', vault), ['Rope']);
  assert.deepEqual(await picked('[[Both]]|list', vault), ['One']);
  assert.deepEqual(await picked('3d[[Both]]|list', vault), ['One', 'One', 'One']);
  assert.equal(await picked('[[Inn]]|table', vault), 'No table was found in the note');
  assert.equal(await picked('[[Inn]]|2', vault), 'No table was found in the note');
  assert.equal(await picked('[[Inn]]|heading-1', vault), 'No heading-1 was found in Inn');
  assert.equal(await picked('[[Inn#Nowhere]]', vault), 'Nothing to pick was found in Nowhere');
  assert.equal(await picked('[[Gone]]|line', vault), 'There is no note named "Gone"');
});

test('after a block id, a word is first the name of a column', async () => {
  const table = '| list | Cost |\n| --- | --- |\n| Rope | 5 |\n^t';
  const vault = host([note('T', ['table', table, 't'])]);
  assert.deepEqual(await picked('[[T^t]]|list', vault), ['Rope']);
  assert.deepEqual(await picked('[[T^t]]|table', vault), ['Rope · 5']);
  assert.equal(await picked('[[T^t]]|line', vault), 'No line was found in t');
});

test('a tag gives a part of each note, of one of them, or a link', async () => {
  const notes = ['Ann', 'Bo', 'Cy'].map((name) => note(name, ['heading', '# Who'], ['paragraph', `I am ${name}`]));
  const vault = host([...notes, note('Empty')], { npc: ['Ann', 'Bo', 'Cy'], few: ['Empty', 'Bo'], none: ['Empty'], many: Array.from({ length: 101 }, () => 'Ann') });
  assert.deepEqual(await picked('#npc', vault), ['I am Ann', 'I am Bo', 'I am Cy']);
  assert.deepEqual(await picked('#npc|-', vault, () => 0.5), ['I am Bo']);
  assert.deepEqual(await picked('#npc|link', vault, () => 0.99), ['[[Cy]]']);
  assert.deepEqual(await picked('#npc|heading', vault), ['Who', 'Who', 'Who']);
  // A note with nothing to pick gives its place to another one.
  assert.deepEqual(await picked('#few|-', vault), ['I am Bo']);
  assert.equal(await picked('#none', vault), 'Nothing to pick was found in #none');
  assert.equal(await picked('#nobody', vault), 'No other note has the tag #nobody');
  assert.match(String(await picked('#many', vault)), /101 notes .* 100 .*\|-/);
  assert.deepEqual(await picked('#many|-', vault), ['I am Ann']);
});

test('the default count and faces are for the table of a note with a tag too', async () => {
  const table = '| dice: 1d | Who |\n| --- | --- |\n| 1-3 | Ann |\n| 4-6 | Bia |';
  const vault = host([note('T', ['table', table])], { npc: ['T'] });
  const rows = await pickAlone(at('#npc|table'), 'Here', vault, () => 0.7, { count: 1, faces: 6 });
  assert.ok(!('error' in rows), JSON.stringify(rows));
  assert.ok(rows[0].cells.includes('Bia'));
});

test('a list is a table of one column for a formula', async () => {
  const vault = host([note('Arms', ['list', '- 5\n- `2d6`\n- 7', 'list'])]);
  assert.deepEqual(listRows(note('Arms', ['list', '- 5\n- 7']), null), [['5'], ['7']]);
  const source = await loadSource('Arms^list', 'Here', vault);
  assert.ok('pick' in source);
  assert.deepEqual(source.pick(() => 0.9, null), { text: '7' });
  assert.deepEqual(await loadSource('Arms#No', 'Here', vault), { error: 'There is no table in "No"' });
});

test('a text of several lines has a box, and one line in the note of rolls', () => {
  const data = tableData('[[Inn]]', [{ roll: null, cells: ['a\nb'], from: 'Inn#^room', box: true, cite: true }]);
  assert.ok(inBoxes(data));
  assert.equal((inOneLine(data).lines[0].value as { text: string }).text, '[[Inn#^room]]');
  const short = tableData('[[Inn]]', [{ roll: null, cells: ['a'], from: 'Inn' }]);
  assert.ok(!inBoxes(short));
  assert.equal(inOneLine(short), short);
});

test('a text of several lines keeps the shape of the place it goes to', () => {
  assert.equal(placeText('a\nb', '', ''), 'a\nb');
  assert.equal(placeText('a\n\nb', '> ', ''), 'a\n>\n> b');
  assert.equal(placeText('a\nb', '- ', ''), 'a\n  b');
  assert.equal(placeText('a\nb', 'Loot: ', ' and more'), '\n\na\nb\n\n');
  assert.equal(placeText('a\nb', '> - Loot: ', ''), '\n>\n>   a\n>   b');
});
