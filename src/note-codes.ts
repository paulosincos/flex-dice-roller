/** The inline codes of a note, found in its text as CommonMark and Obsidian read them. Pure. */
import { fenceReader } from './fence.ts';

export interface NoteCode {
  /** Where its first backtick is. */
  start: number;
  /** Just after its last backtick. */
  end: number;
  /** What is between them, as it is read. */
  code: string;
}

/** A cell of a Markdown table needs `\|` for a pipe: this is the code with its pipes alone. */
export const readablePipes = (code: string): string => code.replace(/\\\|/g, '|');

/** The start of the keys of one note. JSON keeps the parts of a key apart, whatever is in them. */
export const noteKeys = (path: string): string => `[${JSON.stringify(path)},`;

/** A key for one code of one note. */
export const placeKey = (path: string, code: string, nth: number): string => `${noteKeys(path)}${JSON.stringify(code)},${nth}]`;

/** Where the text begins, after the front matter; 0 when there is none, or it is not closed. */
export function frontMatterEnd(note: string): number {
  return /^\uFEFF?---[ \t]*\r?\n(?:[^]*?\n)?---[ \t]*\r?(?:\n|$)/.exec(note)?.[0].length ?? 0;
}

/** Where the next line begins. */
function nextLine(note: string, from: number): number {
  const at = note.indexOf('\n', from);
  return at < 0 ? note.length : at + 1;
}

/** Has the line nothing, or only the marks of a quote? */
const isEmpty = (line: string): boolean => /^[ \t\r\n>]*$/.test(line);

/** The `>` that a line starts with, `most` at most: how many, and what is after them. */
function takeMarks(line: string, most = Infinity): { marks: number; rest: string } {
  let marks = 0;
  let after = 0;
  for (let i = 0; i < line.length && marks < most; i++) {
    if (line[i] === '>') {
      marks++;
      after = i + 1;
    } else if (line[i] !== ' ' && line[i] !== '\t') break;
  }
  return { marks, rest: line.slice(after) };
}

const opensFence = (line: string): boolean => fenceReader()(takeMarks(line).rest);

/** Where the fenced code that opens at `from` ends. One in a quote ends with the quote too. */
function fenceEnd(note: string, from: number): number {
  const fenced = fenceReader();
  const depth = takeMarks(note.slice(from, nextLine(note, from))).marks;
  let at = from;
  while (at < note.length) {
    const next = nextLine(note, at);
    const { marks, rest } = takeMarks(note.slice(at, next), depth);
    if (marks < depth || !fenced(rest)) break;
    at = next;
  }
  return at;
}

/** Where a paragraph ends, when its next line begins at `from`. */
function paragraphEnd(note: string, from: number): number {
  let at = from;
  while (at < note.length) {
    const next = nextLine(note, at);
    const line = note.slice(at, next);
    if (isEmpty(line) || opensFence(line)) break;
    at = next;
  }
  return at;
}

/**
 * Finds a mark at or after a place, or -1. The places asked for only go forward, so the answer is kept: a note full of
 * marks that never close is still searched only once.
 */
function markFinder(note: string, mark: string): (from: number) => number {
  let found: number | null = null;
  return (from) => {
    if (found === null || (found >= 0 && found < from)) found = note.indexOf(mark, from);
    return found;
  };
}

/** Finds the next run of backticks of a length, at or after a place, or -1. The places only go forward here too. */
function runFinder(note: string): (length: number, from: number) => number {
  const byLength = new Map<number, { starts: number[]; next: number }>();
  const runs = /`+/g;
  for (let run = runs.exec(note); run; run = runs.exec(note)) {
    const same = byLength.get(run[0].length);
    if (same) same.starts.push(run.index);
    else byLength.set(run[0].length, { starts: [run.index], next: 0 });
  }
  return (length, from) => {
    const same = byLength.get(length);
    if (!same) return -1;
    while (same.next < same.starts.length && same.starts[same.next] < from) same.next++;
    return same.starts[same.next] ?? -1;
  };
}

/** What is between the backticks, as it is read. `quote` is how many `>` its first line has: the next lines have them too, and they are not content. */
function readContent(raw: string, quote: number): string {
  const [first, ...others] = raw.split(/\r?\n/);
  const text = [first, ...others.map((line) => takeMarks(line, quote).rest.replace(/^[ \t]+/, ''))].join(' ');
  const padded = text.startsWith(' ') && text.endsWith(' ') && /[^ ]/.test(text);
  return readablePipes(padded ? text.slice(1, -1) : text);
}

/** Every inline code of the note, in order. What starts first wins: a comment in a code is content, and a code in a comment is nothing. */
export function codesOf(note: string): NoteCode[] {
  const codes: NoteCode[] = [];
  if (!note.includes('`')) return codes;
  const nextRun = runFinder(note);
  const comments = [
    { open: '%%', close: '%%', find: markFinder(note, '%%'), wholeLine: false },
    { open: '<!--', close: '-->', find: markFinder(note, '-->'), wholeLine: true },
  ];

  /** Reads a paragraph, and gives where to go on: its end, or the end of a comment that went past it. */
  const readParagraph = (from: number, end: number): number => {
    let at = from;
    // Has the line had only spaces and `>` until here?
    let fresh = from === 0 || note[from - 1] === '\n';
    while (at < end) {
      const c = note[at];
      if (c === '\n') fresh = true;
      if (c === '\n' || c === '\r' || c === ' ' || c === '\t' || c === '>') {
        at++;
        continue;
      }
      const startsLine = fresh;
      fresh = false;
      const comment = c === '%' || c === '<' ? comments.find(({ open }) => note.startsWith(open, at)) : undefined;
      if (comment) {
        // `<!-->` is a whole comment: its end can share the dashes of its start.
        const close = comment.find(at + 2);
        const after = close + comment.close.length;
        if (close < 0 || (!startsLine && after > end)) at += comment.open.length;
        else if (startsLine && comment.wholeLine) {
          at = nextLine(note, after);
          fresh = true;
        } else at = after;
      } else if (c === '`') {
        let inside = at + 1;
        while (note[inside] === '`') inside++;
        const length = inside - at;
        const close = nextRun(length, inside);
        if (close >= 0 && close < end) {
          const raw = note.slice(inside, close);
          const quote = raw.includes('\n') ? takeMarks(note.slice(note.lastIndexOf('\n', at) + 1, at)).marks : 0;
          codes.push({ start: at, end: close + length, code: readContent(raw, quote) });
          at = close + length;
        } else at = inside;
      } else if (c === '\\' && note[at + 1] !== '\n' && note[at + 1] !== '\r') at += 2;
      else at++;
    }
    return at;
  };

  let at = frontMatterEnd(note);
  while (at < note.length) {
    const next = nextLine(note, at);
    const line = note.slice(at, next);
    // After a comment, the reading goes on in the middle of a line, where no fence can start.
    const startsLine = at === 0 || note[at - 1] === '\n';
    if (isEmpty(line)) at = next;
    else if (startsLine && opensFence(line)) at = fenceEnd(note, at);
    else at = readParagraph(at, paragraphEnd(note, next));
  }
  return codes;
}
