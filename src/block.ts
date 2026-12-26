/** The `dice` code block: one roll on each line, with a name before it. Pure, so it runs under plain Node. */

export type BlockLine =
  | { kind: 'title'; text: string }
  | { kind: 'rule' }
  /** `code` is as in a note, `dice: 1d20+4`; `name` is what is before the colon. */
  | { kind: 'roll'; name: string | null; code: string; text: string }
  /** `dice+:` and `dice-mod:` write in the note, and a block never does. */
  | { kind: 'writes'; name: string | null; text: string };

/** `Attack: 1d20+4` in its name and its roll. The colon has a space after it, and is outside of brackets and parentheses. */
function splitName(line: string): { name: string | null; rest: string } {
  let depth = 0;
  for (let i = 0; i < line.length; i++) {
    if ('[({'.includes(line[i])) depth++;
    else if ('])}'.includes(line[i])) depth = Math.max(0, depth - 1);
    else if (depth === 0 && line[i] === ':' && (i + 1 === line.length || /\s/.test(line[i + 1]))) {
      const name = line.slice(0, i).trim();
      // `dice: 1d6` is a roll that was pasted, and it has no name.
      if (/^dice(?:[+-]|-mod)?$/.test(name)) break;
      return { name: name === '' ? null : name, rest: line.slice(i + 1).trim() };
    }
  }
  return { name: null, rest: line };
}

/** A line of the block; null for an empty one. */
export function readLine(line: string): BlockLine | null {
  const text = line.trim();
  if (text === '') return null;
  if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(text)) return { kind: 'rule' };
  const title = /^#{1,6}\s+(.+)$/.exec(text);
  if (title) return { kind: 'title', text: title[1].trim() };
  // A roll pasted with its backticks.
  const plain = (part: string) => /^`([^`]+)`$/.exec(part)?.[1].trim() ?? part;
  const { name, rest } = splitName(plain(text));
  const roll = plain(rest);
  if (/^dice(?:\+|-mod):/.test(roll)) return { kind: 'writes', name, text };
  return { kind: 'roll', name, code: `dice: ${roll.replace(/^dice-?:\s*/, '')}`, text };
}

export function readBlock(source: string): BlockLine[] {
  return source.split('\n').flatMap((line) => readLine(line) ?? []);
}

/** A roll of a block in a note. */
export interface BlockPlace {
  /** The line as it is written, without the spaces around it and the marks of a quote. */
  text: string;
  /** How many equal lines come before it, in all the blocks of the note. */
  nth: number;
  from: number;
  to: number;
}

const OPEN = /^((?:\s|>)*)(`{3,}|~{3,})\s*dice\s*$/;

/** The rolls of every `dice` block of a note, also of the ones in a quote, a callout or a list, in order. */
export function blockPlaces(note: string): BlockPlace[] {
  const out: BlockPlace[] = [];
  if (!note.includes('dice')) return out;
  const seen = new Map<string, number>();
  /** The mark that ends the block of code where this line is, and if it is one of ours. */
  let fence: { mark: string; own: boolean } | null = null;
  let offset = 0;
  for (const written of note.split('\n')) {
    // A note that another program wrote on Windows, git included, ends its lines with two characters.
    const line = written.replace(/\r$/, '');
    const inside = line.replace(/^\s*(?:>\s?)+/, '');
    if (fence) {
      const close = /^\s*(`{3,}|~{3,})\s*$/.exec(inside);
      if (close && close[1].startsWith(fence.mark)) fence = null;
      else if (fence.own && readLine(inside)?.kind === 'roll') {
        const text = inside.trim();
        const nth = seen.get(text) ?? 0;
        seen.set(text, nth + 1);
        const from = offset + line.indexOf(text);
        out.push({ text, nth, from, to: from + text.length });
      }
    } else {
      const open = /^\s*(`{3,}|~{3,})(.*)$/.exec(inside);
      if (open && !(open[1][0] === '`' && open[2].includes('`'))) fence = { mark: open[1], own: OPEN.test(line) };
    }
    offset += written.length + 1;
  }
  return out;
}

/** The roll of a block where `at` is, also when it is in the spaces of the line. */
export function blockPlaceAt(note: string, at: number): BlockPlace | null {
  const start = note.lastIndexOf('\n', at - 1) + 1;
  const end = note.indexOf('\n', at);
  return blockPlaces(note).find((place) => place.from >= start && place.to <= (end < 0 ? note.length : end)) ?? null;
}

/**
 * How many equal lines come before the block with this text, which is the first one of its kind from `from` on. Gives the
 * number for each roll of the block, in order; null when the block is not there.
 */
export function numbersOf(note: string, texts: readonly string[], from: number, to = note.length): number[] | null {
  const places = blockPlaces(note);
  for (let i = 0; i < places.length; i++) {
    if (places[i].from < from || places[i].from >= to) continue;
    if (texts.every((text, k) => places[i + k]?.text === text)) return texts.map((_, k) => places[i + k].nth);
  }
  return null;
}
