/**
 * What a link picks from a note that is not a row of a table: an item of a list, a line, or a block. Pure: where the
 * blocks are comes from Obsidian, and `main.ts` gives it.
 */
import { sectionUnder } from './headings.ts';
import type { TableCode } from './table-code.ts';
import type { Drawn } from './table-pick.ts';

/** A block of a note, from its first character to the one after its last. */
export interface NoteBlock {
  /** As Obsidian names it: `paragraph`, `list`, `callout`, `blockquote`, `code`, `table`, `heading`, `yaml`, `comment`… */
  type: string;
  from: number;
  to: number;
  id?: string;
}

/** An item of a list, without the ones below it. */
export interface NoteItem {
  from: number;
  to: number;
  id?: string;
  /** It is not below another item. */
  top: boolean;
}

export interface NoteParts {
  path: string;
  /** How a link names the note. */
  link: string;
  text: string;
  blocks: readonly NoteBlock[];
  items: readonly NoteItem[];
}

const TYPE = '(?:paragraph|list|callout|blockquote|code|table|heading(?:-[1-6])?)';
const WANT = new RegExp(`^(?:line|block|${TYPE}(?:\\s*,\\s*${TYPE})*)$`);

/** What is asked for after a link (`|line`, `|paragraph,callout`), as it is kept in a `TableCode`; null for anything else. */
export function wantOf(text: string): string | null {
  const word = text.trim();
  return WANT.test(word) ? word.replace(/\s+/g, '') : null;
}

/** Is it part of the note that is not for reading, or only parts it? */
const HIDDEN = new Set(['yaml', 'comment', 'thematicBreak', 'footnoteDefinition']);
/** The blocks whose text goes in a line of its own, when it has one line. */
const PLAIN = new Set(['paragraph', 'text', 'heading']);

interface Part {
  text: string;
  box: boolean;
  from: number;
  /** As it is written in the note. */
  raw: string;
  id?: string;
}

const withoutId = (line: string): string => line.replace(/(?:^|\s)\^[\w-]+\s*$/, '');

/** A block as it is shown: without its id, and a heading without its `#`. */
function blockText(note: NoteParts, block: NoteBlock): string {
  const text = note.text.slice(block.from, block.to);
  if (block.type === 'heading') return withoutId(text.replace(/^\s*#+\s+/, '').replace(/\s+#+\s*$/, '')).trim();
  if (block.type === 'code' || block.type === 'table') return text.replace(/\r\n/g, '\n').trim();
  return text.split(/\r?\n/).map((line, i, all) => (block.type === 'list' || i === all.length - 1 ? withoutId(line) : line)).join('\n').trim();
}

const MARKER = /^(\s*(?:[-*+]|\d+[.)])\s+)(?:\[.\]\s+)?/;

/** An item without its mark, with the ones below it moved to the left. */
function itemText(raw: string): string {
  const lines = raw.split(/\r?\n/).map(withoutId);
  const [first, ...rest] = lines;
  const depths = rest.filter((line) => line.trim() !== '').map((line) => /^\s*/.exec(line)?.[0].length ?? 0);
  const depth = depths.length > 0 ? Math.min(...depths) : 0;
  return [first.replace(MARKER, ''), ...rest.map((line) => line.slice(depth))].join('\n').trim();
}

/** The items of a list, each one with what is below it. */
function itemsOf(note: NoteParts, list: NoteBlock): Part[] {
  const tops = note.items.filter((item) => item.top && item.from >= list.from && item.from < list.to);
  return tops.map((item, i) => {
    // The offset of an item is after the spaces before it, which its first line does not need.
    const end = i + 1 < tops.length ? note.text.lastIndexOf('\n', tops[i + 1].from) : list.to;
    const raw = note.text.slice(item.from, Math.max(end, item.to));
    const text = itemText(raw);
    return { text, box: text.includes('\n'), from: item.from, raw, id: item.id };
  });
}

const partOfBlock = (note: NoteParts, block: NoteBlock): Part => {
  const text = blockText(note, block);
  return { text, box: text.includes('\n') || !PLAIN.has(block.type), from: block.from, raw: note.text.slice(block.from, block.to), id: block.id };
};

/** The lines with a text, without the marks of a list or of a quote. A table has rows, and not lines. */
function linesOf(note: NoteParts, block: NoteBlock): Part[] {
  if (block.type === 'table' || block.type === 'heading') return [];
  const out: Part[] = [];
  let at = block.from;
  const lines = note.text.slice(block.from, block.to).split('\n');
  lines.forEach((line, i) => {
    const fence = block.type === 'code' && (i === 0 || i === lines.length - 1);
    const text = fence ? '' : withoutId(line.replace(/^\s*(?:>\s?)+/, '').replace(MARKER, '')).trim();
    // The title of a callout is not a line of its text.
    if (text !== '' && !(block.type === 'callout' && /^\[![^\]]+\]/.test(text))) out.push({ text, box: false, from: at, raw: line });
    at += line.length + 1;
  });
  return out;
}

/** Is `block` one of the types of `want`, such as `paragraph,heading-2`? */
function isWanted(note: NoteParts, block: NoteBlock, want: string): boolean {
  if (want === 'block') return !HIDDEN.has(block.type) && block.type !== 'heading';
  const level = block.type === 'heading' ? /^\s*(#+)/.exec(note.text.slice(block.from, block.to))?.[1].length ?? 1 : 0;
  return want.split(',').some((type) => type === block.type || type === `heading-${level}`);
}

/** The blocks that a link points at, or the item with the id that it names; null when there is no such heading or id. */
function target(note: NoteParts, section: TableCode['section']): { blocks: NoteBlock[]; item?: NoteItem; id?: true } | null {
  if (section?.kind === 'block') {
    const same = (id: string | undefined) => id?.toLowerCase() === section.name.toLowerCase();
    const item = note.items.find((one) => same(one.id));
    const block = note.blocks.find((one) => (item ? one.from <= item.from && item.from < one.to : same(one.id)));
    return block ? { blocks: [block], item, id: true } : null;
  }
  if (!section) return { blocks: [...note.blocks] };
  const lines = note.text.split('\n');
  const range = sectionUnder(lines, section.name);
  if (!range) return null;
  const offset = (line: number) => lines.slice(0, line).reduce((sum, text) => sum + text.length + 1, 0);
  const [from, to] = [offset(range.from), offset(range.to)];
  return { blocks: note.blocks.filter((block) => block.from >= from && block.from < to) };
}

/** What can be picked, by what the link and its word ask for. */
function partsOf(note: NoteParts, section: TableCode['section'], want: string | undefined, isOwn: (text: string) => boolean): Part[] {
  const at = target(note, section);
  if (!at) return [];
  // A block of rolls is not a text.
  const blocks = at.blocks.filter((block) => !HIDDEN.has(block.type) && !(block.type === 'code' && /^\s*[`~]{3,}\s*dice\s*\n/.test(note.text.slice(block.from, block.to))));
  const free = (parts: Part[]) => parts.filter((part) => part.text !== '' && !isOwn(part.raw));
  const list = blocks.find((block) => block.type === 'list');
  if (at.item && list) {
    // The item itself is what the link names.
    const [own] = itemsOf({ ...note, items: [{ ...at.item, top: true }] }, { ...list, to: endOfItem(note, at.item, list) });
    if (want === undefined || want === 'list' || want === 'block') return free([own]);
    return want === 'line' ? free(own.text.split('\n').map((text) => ({ ...own, text: text.replace(MARKER, '').trim(), box: false, raw: text }))) : [];
  }
  if (want === 'line') return free(blocks.flatMap((block) => linesOf(note, block)));
  if (want === undefined || want === 'list') {
    const items = list ? free(itemsOf(note, list)) : [];
    if (items.length > 0 || want === 'list') return items;
    if (at.id) return free(blocks.map((block) => partOfBlock(note, block)));
  }
  return free(blocks.filter((block) => isWanted(note, block, want ?? 'block')).map((block) => partOfBlock(note, block)));
}

/** Where an item with an id ends, with the ones below it: at the next one that is not deeper. */
function endOfItem(note: NoteParts, item: NoteItem, list: NoteBlock): number {
  const column = (from: number) => from - (note.text.lastIndexOf('\n', from - 1) + 1);
  const next = note.items.find((one) => one.from > item.from && one.from < list.to && column(one.from) <= column(item.from));
  return next ? note.text.lastIndexOf('\n', next.from) : list.to;
}

/** A link to a part of the note: its id, or else the heading above it. */
function linkTo(note: NoteParts, part: Part): string {
  if (part.id) return `${note.link}#^${part.id}`;
  const above = note.blocks.filter((block) => block.type === 'heading' && block.from <= part.from).pop();
  const heading = above ? blockText(note, above).replace(/[#^|[\]]+/g, ' ').trim() : '';
  return heading === '' ? note.link : `${note.link}#${heading}`;
}

/**
 * Picks a part of the note; null when there is none. `own` is the formula of the roll that asks, when it is in this
 * note: the block that has it is never picked. `cite`: the result says which note it came from.
 */
export function pickPart(note: NoteParts, { section, want }: Pick<TableCode, 'section' | 'want'>, random: () => number, own: string | null, cite = false): Drawn | null {
  const isOwn = (text: string) => own !== null && text.replace(/\\\|/g, '|').includes(own) && /`\s*[dD]ice(?:[+-]|-mod)?:|(?:`{3,}|~{3,})\s*dice\s*\n/.test(text);
  const parts = partsOf(note, section, want, isOwn);
  if (parts.length === 0) return null;
  const part = parts[Math.min(parts.length - 1, Math.floor(random() * parts.length))];
  return { roll: null, cells: [part.text], from: linkTo(note, part), ...(part.box ? { box: true as const } : {}), ...(part.box || cite ? { cite: true as const } : {}) };
}

/** The items of the first list that a link points at, as the rows of a table with one column; null when there is no list. */
export function listRows(note: NoteParts, section: TableCode['section'], own: string | null = null): string[][] | null {
  const at = target(note, section);
  const list = at?.item ? undefined : at?.blocks.find((block) => block.type === 'list');
  const rows = list ? itemsOf(note, list).map((item) => [item.text]).filter(([text]) => text !== '' && !(own !== null && text.includes(own))) : [];
  return rows.length > 0 ? rows : null;
}

/**
 * A text of several lines for the place of a code, whose line has `before` and `after` around it: every line stays in
 * the quote or in the item of a list where the code is, and what was in the line does not join the text.
 */
export function placeText(text: string, before: string, after: string): string {
  const [start, quote, mark = ''] = /^(\s*(?:>\s?)*)((?:[-*+]|\d+[.)])\s+)?(?:\[.\]\s+)?/.exec(before) ?? ['', ''];
  const prefix = quote + ' '.repeat(mark.length);
  const blank = prefix.trimEnd();
  const lines = text.split('\n');
  const alone = before.length <= start.length;
  const rest = (from: number) => lines.slice(from).map((line) => (line === '' ? blank : prefix + line));
  const placed = alone ? [lines[0], ...rest(1)].join('\n') : ['', blank, ...rest(0)].join('\n');
  return after.trim() === '' ? placed : `${placed}\n${blank}\n${prefix}`;
}
