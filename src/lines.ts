/**
 * The lines of a roll: one for each result, with the dice that made it. The card of the history, the roll in a
 * note, the details and the written text are all drawn from them. Pure, so it runs under plain Node.
 *
 * The engine gives one breakdown for the whole roll (`repeat(2, [3]; [5])+1`) and a tree that says how it was
 * worked out. The tree is walked along the breakdown, reading each part from it, so a text here is always one
 * the engine wrote. Where the two do not agree, or a result has no dice of its own, the breakdown stays whole.
 */
import type { DieTrace, Highlight, ItemValue, Outcome, TraceNode } from 'diceglot';
import type { Coin } from './coin.ts';
import { cutDecimals } from './number-text.ts';

/** A die as the breakdown shows it: its value and its marks, without the `d` of a dropped one. */
export interface DiePiece {
  die: string;
  /** It does not count. */
  dropped?: true;
  /** It counts, and is a critical: the highest face, the lowest one, or what the formula says (`cs`, `cf`). */
  critical?: 'max' | 'min';
}

/** A part of a breakdown: a die, or the text around the dice. */
export type Piece = string | DiePiece;

/** The value of a result: what the engine gave, or the text that was written for it in a note. */
export type LineValue = ItemValue | { kind: 'written'; text: string };

export interface Line {
  label?: string;
  value: LineValue;
  highlight: Highlight;
  /** How this result was rolled; null when it cannot be told apart from the others (see `Lines.whole`). */
  pieces: Piece[] | null;
  /** A link to the text that was picked from a note, which is not a row of a table. */
  from?: string;
  /** It is a text of several lines, or one with a shape of its own. */
  box?: true;
  /** The link shows with it. */
  cite?: true;
  /** It is one coin alone, whose faces say this. */
  coin?: Coin;
  /** The faces of a coin that exploded, 1 or 2, as they came. */
  tosses?: number[];
}

export interface Lines {
  lines: Line[];
  /** The breakdown of the whole roll, when the lines do not have their own. */
  whole: Piece[] | null;
}

/** The breakdown and the tree do not agree, so the breakdown is not divided. */
class Mismatch extends Error {}

type Dice = ReadonlyMap<object, Piece[]>;

const isDie = (piece: Piece): piece is DiePiece => typeof piece !== 'string';

/** Joins the texts that come one after the other. */
function join(...parts: Piece[][]): Piece[] {
  const out: Piece[] = [];
  for (const piece of parts.flat()) {
    const last = out.length - 1;
    if (typeof piece === 'string' && typeof out[last] === 'string') out[last] = `${out[last]}${piece}`;
    else if (piece !== '') out.push(piece);
  }
  return out;
}

/** The place after the `}` that closes a group whose last argument ends at `from`; a `}` in a label does not count. */
function groupEnd(text: string, from: number): number {
  for (let i = from; i < text.length; i++) {
    if (text[i] === '[') {
      const end = text.indexOf(']', i);
      if (end < 0) break;
      i = end;
    } else if (text[i] === '}') return i + 1;
  }
  throw new Mismatch();
}

/** Reads the breakdown from left to right, as the tree says it was written. */
class Reader {
  private at = 0;
  /** What each node with dice showed. */
  readonly dice = new Map<object, Piece[]>();
  private readonly breakdown: string;
  private readonly texts: readonly string[];
  private readonly all: readonly DieTrace[];

  constructor(outcome: Outcome) {
    this.breakdown = outcome.breakdown;
    this.texts = outcome.texts;
    this.all = outcome.dice;
  }

  private take(text: string): Piece[] {
    if (!this.breakdown.startsWith(text, this.at)) throw new Mismatch();
    this.at += text.length;
    return text === '' ? [] : [text];
  }

  /** The first of the ways that agrees with the breakdown. */
  private either(...ways: (() => Piece[])[]): Piece[] {
    const from = this.at;
    for (const way of ways) {
      try {
        return way();
      } catch (e) {
        if (!(e instanceof Mismatch)) throw e;
        this.at = from;
      }
    }
    throw new Mismatch();
  }

  /** The dice of a node, from `[` to `]`. The breakdown may show them in another order (`4d6s`). */
  private list(ids: readonly number[]): Piece[] {
    const from = this.at;
    this.take('[');
    const end = this.breakdown.indexOf(']', from);
    if (end < 0) throw new Mismatch();
    const inside = this.breakdown.slice(from + 1, end);
    const shown = inside === '' ? [] : inside.split(', ');
    if (shown.length !== ids.length) throw new Mismatch();
    const left = [...ids];
    const pieces = shown.map((text): DiePiece => {
      const matching = left.findIndex((id) => this.shows(id, text));
      if (matching < 0) throw new Mismatch();
      const [id] = left.splice(matching, 1);
      const die = this.all[id];
      const dropped = !die.kept;
      const critical = die.criticalSuccess ? 'max' : die.criticalFailure ? 'min' : null;
      return { die: dropped ? text.replace(/d$/, '') : text, ...(dropped ? { dropped: true as const } : critical ? { critical } : {}) };
    });
    this.at = end + 1;
    return ['[', ...pieces.flatMap((piece, i): Piece[] => (i > 0 ? [', ', piece] : [piece])), ']'];
  }

  private shows(id: number, text: string): boolean {
    const die = this.all[id];
    const number = /^-?\d+(?:\.\d+)?/.exec(text);
    return die !== undefined && number !== null && Math.abs(Number(number[0]) - die.value) < 0.01 && text.endsWith('d') === !die.kept;
  }

  /** The text from `from` to `to` with the nodes inside it, which are in order. */
  private span(text: string, from: number, to: number, nodes: readonly TraceNode[]): Piece[] {
    const parts: Piece[][] = [];
    let at = from;
    for (const node of nodes) {
      if (node.kind === 'omitted') throw new Mismatch();
      parts.push(this.take(text.slice(at, node.start)), this.node(node, text));
      at = node.end;
    }
    parts.push(this.take(text.slice(at, to)));
    return join(...parts);
  }

  /** A saved formula or a cell: what was rolled in it, in parentheses or not, or only the number it gave. */
  private inside(root: TraceNode, text: string): Piece[] {
    if (root.kind === 'omitted') throw new Mismatch();
    const { start, end } = root;
    const rolled = () => this.span(text, start, end, [root]);
    return this.either(
      () => join(this.take('('), rolled(), this.take(')')),
      rolled,
      () => this.number(),
    );
  }

  /** A number, as the engine writes one. */
  private number(): Piece[] {
    const m = /^-?\d+(?:\.\d+)?/.exec(this.breakdown.slice(this.at));
    if (!m) throw new Mismatch();
    return this.take(m[0]);
  }

  private node(node: TraceNode, text: string): Piece[] {
    switch (node.kind) {
      case 'number':
        return this.take(text.slice(node.start, node.end));
      case 'paren':
      case 'unary':
        return this.span(text, node.start, node.end, [node.expr]);
      case 'binary':
        return this.span(text, node.start, node.end, [node.left, node.right]);
      case 'inline':
        return this.inside(node.expr, text);
      case 'group': {
        const last = node.args[node.args.length - 1];
        if (!last || last.kind === 'omitted') throw new Mismatch();
        // The modifiers of a group are not in the breakdown.
        return this.span(text, node.start, groupEnd(text, last.end), node.args);
      }
      case 'dice': {
        if (node.shown !== null) return this.take(node.shown);
        const pieces = this.either(
          () => this.list(node.dice.map((ref) => ref.id)),
          () => join(this.take('-'), this.list(node.dice.map((ref) => ref.id))),
        );
        this.dice.set(node, pieces);
        return pieces;
      }
      case 'call': {
        const parts: Piece[][] = [];
        let at = node.start;
        for (const arg of node.args) {
          if (arg.omitted > 0) throw new Mismatch();
          parts.push(this.take(text.slice(at, arg.start)));
          arg.evaluations.forEach((evaluation, i) => {
            if (i > 0) parts.push(this.take('; '));
            parts.push(this.span(text, arg.start, arg.end, [evaluation]));
          });
          if (arg.evaluations.length === 0) parts.push(this.take(text.slice(arg.start, arg.end)));
          at = arg.end;
        }
        parts.push(this.take(text.slice(at, node.end)));
        if (node.dice.length > 0) {
          const own = this.list(node.dice.map((ref) => ref.id));
          this.dice.set(node, own);
          parts.push(own);
        }
        return join(...parts);
      }
      case 'name':
        return node.formula ? this.inside(node.formula.root, this.texts[node.formula.text] ?? '') : this.number();
      case 'table':
        return node.formula ? this.inside(node.formula.root, this.texts[node.formula.text] ?? '') : this.number();
      case 'symbols':
        return join(
          ...node.dice.map(({ faces }) => {
            const end = this.breakdown.indexOf(']', this.at);
            const inside = this.breakdown.slice(this.at + 1, end);
            const shown = inside.split(', ');
            // A face with two symbols can have a comma too: then the dice are not told apart.
            if (this.breakdown[this.at] !== '[' || end < 0) throw new Mismatch();
            this.at = end + 1;
            if (shown.length !== faces.length) return [`[${inside}]`];
            return ['[', ...shown.flatMap((die, i): Piece[] => (i > 0 ? [', ', { die }] : [{ die }])), ']'];
          }),
        );
      default:
        throw new Mismatch();
    }
  }

  /** The whole breakdown, without the free text after the formula. */
  read(root: TraceNode, formula: string): Piece[] {
    if (root.kind === 'omitted') throw new Mismatch();
    return this.span(formula, root.start, root.end, [root]);
  }

  /** The die with this id alone, as the result of `each(3d6)`. */
  single(node: Extract<TraceNode, { kind: 'dice' }>, id: number): Piece[] | null {
    const pieces = this.dice.get(node)?.filter(isDie);
    const index = node.dice.findIndex((ref) => ref.id === id);
    const die = pieces && index >= 0 && this.all[id] ? pieces.find((piece) => this.shows(id, piece.dropped ? `${piece.die}d` : piece.die)) : undefined;
    return die ? ['[', die, ']'] : null;
  }
}

/** How many results a node gave. */
const count = (node: TraceNode): number => (node.kind !== 'omitted' && node.value.kind === 'list' ? node.value.items.length : 1);

/** Functions that work on each result by itself. */
const MAPS = new Set(['floor', 'ceil', 'round', 'abs']);

/** Gives the breakdown of one result of a node that gave many. */
class Divider {
  private readonly reader: Reader;
  private readonly texts: readonly string[];
  private readonly whole: (node: TraceNode, text: string) => Piece[];

  constructor(reader: Reader, texts: readonly string[]) {
    this.reader = reader;
    this.texts = texts;
    this.whole = (node, text) => render(node, text, texts, reader.dice);
  }

  /** The result `index` of the nodes, which come one after the other; null when it cannot be told apart. */
  private among(nodes: readonly TraceNode[], index: number, text: string): Piece[] | null {
    let at = index;
    for (const node of nodes) {
      const n = count(node);
      // A saved formula alone in its place needs no parentheses.
      if (at < n && n === 1 && node.kind === 'name' && node.formula) return this.whole(node.formula.root, this.texts[node.formula.text] ?? '');
      if (at < n) return this.one(node, at, text);
      at -= n;
    }
    return null;
  }

  one(node: TraceNode, index: number, text: string): Piece[] | null {
    if (node.kind === 'omitted') return null;
    if (node.value.kind !== 'list') return this.whole(node, text);
    switch (node.kind) {
      case 'paren':
      case 'unary': {
        const inside = this.one(node.expr, index, text);
        if (!inside || node.expr.kind === 'omitted') return null;
        return join([text.slice(node.start, node.expr.start)], inside, [text.slice(node.expr.end, node.end)]);
      }
      case 'binary': {
        const left = this.one(node.left, index, text);
        const right = this.one(node.right, index, text);
        return left && right ? join(left, [node.op], right) : null;
      }
      case 'name':
      case 'table': {
        const formula = node.formula;
        return formula ? this.one(formula.root, index, this.texts[formula.text] ?? '') : null;
      }
      case 'call': {
        const name = node.name.toLowerCase();
        if (node.dice.length > 0) return null;
        // The `4#` of Rollem is a `repeat` too.
        if ((name === 'repeat' || name === 'times') && node.args.length === 2) return this.among(node.args[1].evaluations, index, text);
        if (name === 'each' && node.args.length === 1 && node.args[0].evaluations.length === 1) return this.opened(node.args[0].evaluations[0], index, text);
        if (MAPS.has(name) && node.args.length === 1) {
          const inside = this.among(node.args[0].evaluations, index, text);
          return inside && join([`${name}(`], inside, [')']);
        }
        return null;
      }
      default:
        return null;
    }
  }

  /** The part `index` of what `each` opened. */
  private opened(node: TraceNode, index: number, text: string): Piece[] | null {
    if (node.kind === 'paren') return this.opened(node.expr, index, text);
    if (node.kind === 'dice') {
      const ref = node.dice.filter((die) => die.kept)[index];
      return ref ? this.reader.single(node, ref.id) : null;
    }
    if (node.kind !== 'group') return null;
    if (node.units.length === node.args.length) return this.among(node.args.filter((_, i) => node.units[i].kept), index, text);
    const unit = node.units.filter((u) => u.kept)[index];
    if (!unit || unit.dice.length !== 1) return null;
    for (const arg of node.args) if (arg.kind === 'dice' && arg.dice.some((ref) => ref.id === unit.dice[0])) return this.reader.single(arg, unit.dice[0]);
    return null;
  }
}

/** The breakdown of one node, put together again from the dice that were read. */
function render(node: TraceNode, text: string, texts: readonly string[], dice: Dice): Piece[] {
  const span = (from: number, to: number, nodes: readonly TraceNode[]): Piece[] => {
    const parts: Piece[][] = [];
    let at = from;
    for (const child of nodes) {
      if (child.kind === 'omitted') throw new Mismatch();
      parts.push([text.slice(at, child.start)], render(child, text, texts, dice));
      at = child.end;
    }
    return join(...parts, [text.slice(at, to)]);
  };
  switch (node.kind) {
    case 'number':
      return [text.slice(node.start, node.end)];
    case 'paren':
    case 'unary':
      return span(node.start, node.end, [node.expr]);
    case 'binary':
      return span(node.start, node.end, [node.left, node.right]);
    case 'inline':
      return join(['('], render(node.expr, text, texts, dice), [')']);
    case 'group': {
      const last = node.args[node.args.length - 1];
      if (!last || last.kind === 'omitted') throw new Mismatch();
      return span(node.start, groupEnd(text, last.end), node.args);
    }
    case 'dice': {
      const read = dice.get(node);
      if (read) return read;
      if (node.shown !== null) return [node.shown];
      throw new Mismatch();
    }
    case 'name':
    case 'table': {
      const formula = node.formula;
      const inside = formula ? render(formula.root, texts[formula.text] ?? '', texts, dice) : [];
      if (inside.some(isDie)) return formula && formula.root.kind === 'binary' ? join(['('], inside, [')']) : inside;
      if (node.value.kind !== 'number') throw new Mismatch();
      return [String(cutDecimals(node.value.value))];
    }
    case 'call': {
      const parts: Piece[][] = [];
      let at = node.start;
      for (const arg of node.args) {
        parts.push([text.slice(at, arg.start)]);
        arg.evaluations.forEach((evaluation, i) => {
          if (evaluation.kind === 'omitted') throw new Mismatch();
          parts.push([i > 0 ? '; ' : ''], [text.slice(arg.start, evaluation.start)], render(evaluation, text, texts, dice), [text.slice(evaluation.end, arg.end)]);
        });
        if (arg.evaluations.length === 0) parts.push([text.slice(arg.start, arg.end)]);
        at = arg.end;
      }
      const own = dice.get(node);
      if (node.dice.length > 0 && !own) throw new Mismatch();
      return join(...parts, [text.slice(at, node.end)], own ?? []);
    }
    default:
      throw new Mismatch();
  }
}

/** The pieces as one text, as the engine writes it: a dropped die has a `d`. */
export function plainText(pieces: readonly Piece[]): string {
  return pieces.map((piece) => (isDie(piece) ? `${piece.die}${piece.dropped ? 'd' : ''}` : piece)).join('');
}

/** The lines of a roll. It needs a roll made with `detail: 'full'`; without the tree, the breakdown is a text. */
export function linesOf(outcome: Outcome): Lines {
  const items = outcome.value.kind === 'list' ? outcome.value.items : [{ value: outcome.value, highlight: outcome.highlight }];
  let whole: Piece[] | null = outcome.breakdown === '' ? null : [outcome.breakdown];
  let divided: Piece[][] | null = null;
  const root = outcome.trace;
  if (whole && root) {
    try {
      const reader = new Reader(outcome);
      whole = reader.read(root, outcome.formula);
      if (outcome.value.kind !== 'list') divided = [whole];
      else {
        const divider = new Divider(reader, outcome.texts);
        const parts = items.map((_, i) => divider.one(root, i, outcome.formula));
        if (parts.every((part) => part !== null)) divided = parts;
      }
    } catch (e) {
      if (!(e instanceof Mismatch)) throw e;
    }
  }
  if (whole && !divided && outcome.value.kind !== 'list') divided = [whole];
  return {
    lines: items.map((item, i) => ({
      ...('label' in item && item.label ? { label: item.label } : {}),
      value: item.value,
      highlight: item.highlight,
      pieces: divided ? divided[i] : null,
    })),
    whole: divided ? null : whole,
  };
}

/**
 * Where the sign of a critical goes. When one die is kept it decides the result, and the sign is on the result;
 * with several it is on each die, because one 6 of a `4d6dl1` already colors its result.
 */
export function resultSign(line: Line): Highlight {
  if (!line.pieces) return null;
  const kept = line.pieces.filter(isDie).filter((piece) => !piece.dropped);
  return kept.length === 1 ? (kept[0].critical ?? null) : null;
}
