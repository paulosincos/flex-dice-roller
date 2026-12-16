import { t } from '../i18n.ts';
import type { Arg, BinaryOp, DiceNode, Faces, Formula, Node, Op, Rules, Step, Target } from './ast.ts';
import { DiceError } from './errors.ts';
import type { RollFunction } from './functions/types.ts';
import { Reader, isDigit, isNameStart, isSpace, isWord } from './reader.ts';

export const MAX_LENGTH = 1000;
/** Expressions inside expressions, counting signs. */
export const MAX_DEPTH = 100;

/**
 * What a text after the formula may not start with: it looks like notation
 * that would be silently left out of the roll (see "Texto livre" in the syntax).
 */
const LOOKS_LIKE_DICE =
  /^(?:[-+*/%^<>=!{}\])]|\(\s*[\d.]|\.\d|\d+(?:[.,]\d+)?(?![\p{L}\w])|\d*d(?:\d|%|f\b|\()|(?:kh|kl|k|dh|dl|ro|r|cs|cf|f|mt|m)[<>=]*\d|(?:kh|kl|dh|dl|ro|mt)\b)/iu;

/** What holds for every formula of this notation. */
export const ROLL20_RULES: Rules = { highlight: 'any', averageCounts: false, finite: true, countsNames: true, constantNames: false };

/** The modifiers only a die has, longest first, and then the ones a group has too. */
const DIE_ONLY = ['!!', '!p', '!', 'ro', 'r', 'cs', 'cf', 'sa', 'sd', 's', 'mt', 'm'];
const SHARED = ['kh', 'kl', 'k', 'dh', 'dl', 'd', 'f'];
/** The comparisons as they are written. */
type Written = '>=' | '<=' | '>' | '<' | '=';
const OPERATORS: Written[] = ['>=', '<=', '>', '<', '='];

/** In Roll20, `>` and `<` include the target. */
const OPS: Record<Written, Op> = { '>=': '>=', '<=': '<=', '>': '>=', '<': '<=', '=': '=' };

type ModifierClass = 'explode' | 'success' | 'sort' | 'match';

/** What the modifiers of a die or group fill in; the parser puts it in order at the end. */
interface Parts {
  draw: DiceNode['draw'];
  critical: { success: Target[]; failure: Target[] };
  keep: Step[];
  drop: Step[];
  hits: Target[];
  misses: Target[];
  match: Step | null;
  sort: Step | null;
  /** Where the first modifier starts. */
  first: number | null;
}

/**
 * Reads a formula into a tree, with a reader over the original text and one
 * method per line of the grammar. Nothing is rolled here, and functions are
 * only checked by name and number of arguments.
 */
class Parser {
  private readonly r: Reader;
  private depth = 0;
  /** The last label that was not empty, and where it ended. */
  private lastLabel: { text: string; end: number } | null = null;

  private readonly functions: ReadonlyMap<string, { args: RollFunction['args'] }>;

  constructor(s: string, functions: ReadonlyMap<string, { args: RollFunction['args'] }>) {
    this.r = new Reader(s);
    this.functions = functions;
  }

  run(): Formula {
    const s = this.r.s;
    if (s.length > MAX_LENGTH) throw new DiceError(t('error.tooLong', { max: MAX_LENGTH }));
    this.r.skipSpaces();
    if (this.r.i >= s.length) throw new DiceError(t('error.empty'));
    const node = this.expr();
    const end = this.r.i;
    this.freeText(end);
    return { node, end, rules: ROLL20_RULES };
  }

  // Free text

  /** After the whole expression: nothing, or a separator and a text that is not notation. */
  private freeText(end: number): void {
    const s = this.r.s;
    let j = end;
    while (isSpace(s[j])) j++;
    if (j >= s.length) return;
    if (j > end) {
      // After a space; a backslash makes the rest a comment.
      if (s[j] === '\\') return;
      this.checkText(j);
      return;
    }
    if (s[end] === '\\') return;
    if (',;:.'.includes(s[end]) && isSpace(s[end + 1])) {
      j = end + 1;
      while (isSpace(s[j])) j++;
      if (j < s.length) this.checkText(j);
      return;
    }
    this.unexpected(end);
  }

  private checkText(from: number): void {
    const rest = this.r.rest(from);
    if (LOOKS_LIKE_DICE.test(rest)) {
      throw new DiceError(t('error.textLooksLikeDice', { text: /^\S+/.exec(rest)?.[0] ?? rest, pos: from + 1 }));
    }
  }

  // Expressions

  private expr(): Node {
    this.enter();
    let left = this.term();
    for (;;) {
      const op = this.peekOperator(['+', '-']);
      if (!op) break;
      const right = this.term();
      left = { type: 'binary', op: op as BinaryOp, left, right, start: left.start, end: right.end };
    }
    this.depth--;
    return left;
  }

  private term(): Node {
    let left = this.unary();
    for (;;) {
      const op = this.peekOperator(['*', '/', '%'], true);
      if (!op) break;
      const right = this.unary();
      left = { type: 'binary', op: op as BinaryOp, left, right, start: left.start, end: right.end };
    }
    return left;
  }

  private unary(): Node {
    this.r.skipSpaces();
    const c = this.r.peek();
    if (c === '+' || c === '-') {
      this.enter();
      const start = this.r.i++;
      this.r.skipSpaces();
      const expr = this.unary();
      this.depth--;
      return { type: 'negate', sign: c, expr, start, end: expr.end };
    }
    return this.power();
  }

  private power(): Node {
    const base = this.labeled();
    if (!this.peekOperator(['**'])) return base;
    const exponent = this.unary();
    return { type: 'binary', op: '**', left: base, right: exponent, start: base.start, end: exponent.end };
  }

  /** `label* primary label*`. The labels stay out of the node. */
  private labeled(): Node {
    this.r.skipSpaces();
    while (this.r.peek() === '[') {
      this.label();
      this.r.skipSpaces();
    }
    const node = this.primary();
    for (;;) {
      const save = this.r.i;
      this.r.skipSpaces();
      if (this.r.peek() !== '[') {
        this.r.i = save;
        break;
      }
      this.label();
    }
    return node;
  }

  private label(): void {
    const close = this.r.s.indexOf(']', this.r.i + 1);
    if (close < 0) throw new DiceError(t('error.missingBracket'));
    // The edges are trimmed, and a label of only spaces is empty; the positions do not change.
    const text = this.r.slice(this.r.i + 1, close).trim();
    this.r.i = close + 1;
    if (text !== '') this.lastLabel = { text, end: this.r.i };
  }

  private primary(): Node {
    const s = this.r.s;
    const c = s[this.r.i];
    if (c === undefined) throw new DiceError(t('error.endsEarly'));
    if (c === '(') return this.paren();
    if (c === '{') return this.group();
    if (isDigit(c) || (c === '.' && isDigit(s[this.r.i + 1]))) return this.numberOrDice();
    if (isNameStart(c)) {
      if (this.isDieStart(this.r.i, false)) return this.dice(null, this.r.i);
      return this.nameOrCall();
    }
    return this.unexpected(this.r.i);
  }

  private paren(): Node {
    const start = this.r.i++;
    const expr = this.expr();
    this.r.skipSpaces();
    this.expect(')');
    if (this.isDieStart(this.r.i, true)) return this.dice(expr, start);
    return { type: 'paren', expr, start, end: this.r.i };
  }

  private numberOrDice(): Node {
    const start = this.r.i;
    const text = this.r.readNumberText();
    const value = this.r.numberValue(text);
    const number: Node = { type: 'number', value, start, end: this.r.i };
    if (!this.isDieStart(this.r.i, true)) return number;
    if (text.includes('.')) throw new DiceError(t('error.wholeDice'));
    return this.dice(number, start);
  }

  private nameOrCall(): Node {
    const s = this.r.s;
    const start = this.r.i;
    const first = this.r.readName();
    let name = first;
    let j = this.r.i;
    while (s[j] === '.' && isNameStart(s[j + 1])) {
      j++;
      const from = j;
      while (isWord(s[j])) j++;
      name += '.' + s.slice(from, j);
    }
    let k = j;
    while (isSpace(s[k])) k++;
    if (s[k] !== '(') {
      return { type: 'name', name: first, start, end: start + first.length };
    }
    this.r.i = k + 1;
    const fn = this.functions.get(name);
    if (!fn) throw new DiceError(t('error.unknownFunction', { name, pos: start + 1 }));
    const args = this.args(')');
    const { min, max } = fn.args;
    if (args.length < min || (max !== null && args.length > max)) throw new DiceError(t('error.functionArgs', { name }));
    return { type: 'call', name, args, start, end: this.r.i };
  }

  private group(): Node {
    const start = this.r.i++;
    const args = this.args('}');
    const parts = this.modifiers(false);
    return { type: 'group', args, steps: this.steps(parts), modifiersAt: parts.first, start, end: this.r.i };
  }

  /** The arguments of a call or group, after the opener and up to the closer, which it consumes. */
  private args(close: ')' | '}'): Arg[] {
    const args: Arg[] = [];
    this.r.skipSpaces();
    if (close === ')' && this.r.peek() === ')') {
      this.r.i++;
      return args;
    }
    for (;;) {
      this.r.skipSpaces();
      args.push(this.arg());
      this.r.skipSpaces();
      if (this.r.peek() === ',') {
        this.r.i++;
        continue;
      }
      this.expect(close);
      return args;
    }
  }

  private arg(): Arg {
    const start = this.r.i;
    const expr = this.expr();
    const label = this.lastLabel && this.lastLabel.end === this.r.i ? this.lastLabel.text : undefined;
    return label === undefined ? { expr, start, end: this.r.i } : { expr, start, end: this.r.i, label };
  }

  // Dice

  /** Is there a die at `i`: a `d` that is not the start of a name such as `dex`? */
  private isDieStart(i: number, hasCount: boolean): boolean {
    const s = this.r.s;
    if (s[i] !== 'd' && s[i] !== 'D') return false;
    const n = s[i + 1];
    if (n === undefined) return true;
    if (isDigit(n) || n === '%' || n === '(') return true;
    if (n === 'f' || n === 'F') return hasCount || !isWord(s[i + 2]);
    return !isWord(n);
  }

  /** At the `d`; `count` is what was read before it, and `start` where the element began. */
  private dice(count: Node | null, start: number): Node {
    const s = this.r.s;
    this.r.i++;
    const c = s[this.r.i];
    let faces: Faces;
    if (isDigit(c)) {
      const value = this.r.readInteger() ?? 0;
      const noDice = count !== null && count.type === 'number' && count.value === 0;
      if (value === 0 && !noDice) throw new DiceError(t('error.noFaces'));
      faces = { kind: 'range', min: 1, max: value };
    } else if (c === '%') {
      this.r.i++;
      faces = { kind: 'range', min: 1, max: 100 };
    } else if (c === 'F' || c === 'f') {
      this.r.i++;
      faces = { kind: 'range', min: -1, max: 1 };
    } else if (c === '(') {
      this.r.i++;
      const expr = this.expr();
      this.r.skipSpaces();
      this.expect(')');
      faces = { kind: 'expr', expr };
    } else {
      throw new DiceError(t('error.missingFaces', { pos: start + 1 }));
    }
    const parts = this.modifiers(true);
    const fate = faces.kind === 'range' && faces.min === -1;
    return {
      type: 'dice',
      count,
      quantity: 'round',
      faces,
      critical: { faces: !fate, ...parts.critical },
      targets: fate ? 'index' : 'value',
      draw: parts.draw,
      steps: this.steps(parts),
      start,
      end: this.r.i,
    };
  }

  // Modifiers

  private modifiers(isDie: boolean): Parts {
    const parts: Parts = {
      draw: { explode: null, rerolls: [] },
      critical: { success: [], failure: [] },
      keep: [],
      drop: [],
      hits: [],
      misses: [],
      match: null,
      sort: null,
      first: null,
    };
    const seen = new Set<ModifierClass>();
    const once = (kind: ModifierClass, name: string, pos: number): void => {
      if (seen.has(kind)) throw new DiceError(t('error.repeatedModifier', { name, pos: pos + 1 }));
      seen.add(kind);
    };
    for (;;) {
      const start = this.r.i;
      const op = OPERATORS.find((o) => this.r.startsWith(o));
      if (op) {
        once('success', op, start);
        parts.first ??= start;
        this.r.i += op.length;
        parts.hits.push(this.target(op, op, true) as Target);
        continue;
      }
      const token = [...(isDie ? DIE_ONLY : []), ...SHARED].find((tok) => this.r.startsWithIgnoreCase(tok));
      if (!token) break;
      parts.first ??= start;
      const written = this.r.slice(start, start + token.length);
      this.r.i += token.length;
      switch (token) {
        case '!!':
        case '!p':
        case '!': {
          once('explode', written, start);
          const target = this.target(null, written, false);
          parts.draw.explode = { mode: token === '!!' ? 'merge' : token === '!p' ? 'penetrate' : 'add', target };
          break;
        }
        case 'ro':
        case 'r': {
          const target = this.target(null, written, false);
          parts.draw.rerolls.push({ once: token === 'ro', target });
          break;
        }
        case 'cs':
        case 'cf': {
          const target = this.target(null, written, true) as Target;
          (token === 'cs' ? parts.critical.success : parts.critical.failure).push(target);
          break;
        }
        case 'sa':
        case 'sd':
        case 's':
          once('sort', written, start);
          parts.sort = { type: 'sort', order: token === 'sd' ? 'desc' : 'asc', shownOnly: true };
          break;
        case 'mt':
        case 'm': {
          once('match', written, start);
          const count = this.r.readInteger();
          const cond = OPERATORS.find((o) => this.r.startsWith(o));
          let target: Target | null = null;
          if (cond) {
            this.r.i += cond.length;
            target = this.target(cond, cond, true);
          }
          parts.match = { type: 'match', distinct: token === 'mt', count: count ?? 2, target };
          break;
        }
        case 'kh':
        case 'kl':
        case 'k':
          parts.keep.push({ type: 'keep', which: token === 'kl' ? 'low' : 'high', count: this.r.readInteger() ?? 1, ties: 'first' });
          break;
        case 'dh':
        case 'dl':
        case 'd':
          parts.drop.push({ type: 'drop', which: token === 'dh' ? 'high' : 'low', count: this.r.readInteger() ?? 1, ties: 'first' });
          break;
        default: {
          // 'f'
          if (parts.hits.length === 0) throw new DiceError(t('error.failureAlone', { pos: start + 1 }));
          parts.misses.push(this.target(null, written, true) as Target);
        }
      }
    }
    if (isWord(this.r.peek())) {
      const name = /^\w+/.exec(this.r.rest())?.[0] ?? '';
      throw new DiceError(t('error.unknownModifier', { name, pos: this.r.i + 1 }));
    }
    return parts;
  }

  /** The steps in the order of this notation: keep, drop, count, match and sort. */
  private steps(parts: Parts): Step[] {
    const steps: Step[] = [...parts.keep, ...parts.drop];
    if (parts.hits.length > 0) steps.push({ type: 'count', hits: parts.hits, misses: parts.misses, exclusive: false });
    if (parts.match) steps.push(parts.match);
    if (parts.sort) steps.push(parts.sort);
    return steps;
  }

  /**
   * A condition after a modifier: `[op] target`. With `op` already read, only
   * the target is left. `name` is what the error shows when the target is
   * missing; `required` says whether it may be missing.
   */
  private target(op: Written | null, name: string, required: boolean): Target | null {
    const start = op ? this.r.i - op.length : this.r.i;
    let written = op;
    if (!written) {
      written = OPERATORS.find((o) => this.r.startsWith(o)) ?? null;
      if (written) {
        this.r.i += written.length;
        name = written;
      }
    }
    const value = this.targetValue();
    if (!value) {
      if (!required && !written) return null;
      throw new DiceError(t('error.conditionNumber', { condition: name }));
    }
    return { op: OPS[written ?? '='], value, start, end: this.r.i };
  }

  /** A target: a number (decimals included) or an expression in parentheses. */
  private targetValue(): Node | null {
    const s = this.r.s;
    const c = s[this.r.i];
    if (isDigit(c) || (c === '.' && isDigit(s[this.r.i + 1]))) {
      const start = this.r.i;
      const value = this.r.readNumber();
      return { type: 'number', value, start, end: this.r.i };
    }
    if (c === '(') {
      this.r.i++;
      const expr = this.expr();
      this.r.skipSpaces();
      this.expect(')');
      return expr;
    }
    return null;
  }

  // Low level

  /** Reads one of the operators, after any spaces, and returns it; otherwise leaves the cursor where it was. */
  private peekOperator(ops: string[], notPower = false): string | null {
    const { r } = this;
    let j = r.i;
    while (isSpace(r.s[j])) j++;
    const op = ops.find((o) => r.startsWith(o, j));
    if (!op) return null;
    if (notPower && op === '*' && r.s[j + 1] === '*') return null;
    r.i = j + op.length;
    return op;
  }

  private enter(): void {
    if (++this.depth > MAX_DEPTH) throw new DiceError(t('error.tooDeep'));
  }

  private expect(close: ')' | '}'): void {
    if (this.r.done) throw new DiceError(t('error.missing', { close }));
    if (this.r.peek() !== close) this.unexpected(this.r.i);
    this.r.i++;
  }

  private unexpected(i: number): never {
    const c = this.r.s[i];
    if (c === undefined) throw new DiceError(t('error.endsEarly'));
    if (c === '^') throw new DiceError(t('error.usePower', { pos: i + 1 }));
    if (c === ')' && this.depth === 0) throw new DiceError(t('error.unmatchedClose'));
    throw new DiceError(t('error.unexpected', { char: String.fromCodePoint(this.r.s.codePointAt(i) ?? 0), pos: i + 1 }));
  }
}

/**
 * Reads a formula into a tree. `end` is where the formula stops and the free
 * text begins (`formula.length` when there is none). Throws a `DiceError`.
 */
export function parse(formula: string, functions: ReadonlyMap<string, { args: RollFunction['args'] }>): Formula {
  return new Parser(formula, functions).run();
}
