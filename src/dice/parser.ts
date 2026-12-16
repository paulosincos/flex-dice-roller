import { t } from '../i18n.ts';
import type { Arg, BinaryOp, DiceNode, Faces, Formula, Node, Op, Rules, Step, Target } from './ast.ts';
import { DiceError } from './errors.ts';
import type { RollFunction } from './functions/types.ts';

export const MAX_LENGTH = 1000;
/** Expressions inside expressions, counting signs. */
export const MAX_DEPTH = 100;
/** The largest number that can be written. */
export const MAX_NUMBER = 1_000_000_000;

/**
 * What a text after the formula may not start with: it looks like notation
 * that would be silently left out of the roll (see "Texto livre" in the syntax).
 */
const LOOKS_LIKE_DICE =
  /^(?:[-+*/%^<>=!{}\])]|\(\s*[\d.]|\.\d|\d+(?:[.,]\d+)?(?![\p{L}\w])|\d*d(?:\d|%|f\b|\()|(?:kh|kl|k|dh|dl|ro|r|cs|cf|f|mt|m)[<>=]*\d|(?:kh|kl|dh|dl|ro|mt)\b)/iu;

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9';
const isWord = (c: string | undefined): boolean => c !== undefined && /\w/.test(c);
const isNameStart = (c: string | undefined): boolean => c !== undefined && /[A-Za-z_]/.test(c);
const isSpace = (c: string | undefined): boolean => c !== undefined && /\s/.test(c);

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
 * Reads a formula into a tree, with a cursor over the original text and one
 * method per line of the grammar. Nothing is rolled here, and functions are
 * only checked by name and number of arguments.
 */
class Parser {
  private i = 0;
  private depth = 0;
  /** The last label that was not empty, and where it ended. */
  private lastLabel: { text: string; end: number } | null = null;

  private readonly s: string;
  private readonly functions: ReadonlyMap<string, { args: RollFunction['args'] }>;

  constructor(s: string, functions: ReadonlyMap<string, { args: RollFunction['args'] }>) {
    this.s = s;
    this.functions = functions;
  }

  run(): Formula {
    const s = this.s;
    if (s.length > MAX_LENGTH) throw new DiceError(t('error.tooLong', { max: MAX_LENGTH }));
    this.skipSpaces();
    if (this.i >= s.length) throw new DiceError(t('error.empty'));
    const node = this.expr();
    const end = this.i;
    this.freeText(end);
    return { node, end, rules: ROLL20_RULES };
  }

  // Free text

  /** After the whole expression: nothing, or a separator and a text that is not notation. */
  private freeText(end: number): void {
    const s = this.s;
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
    const rest = this.s.slice(from);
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
    this.skipSpaces();
    const c = this.s[this.i];
    if (c === '+' || c === '-') {
      this.enter();
      const start = this.i++;
      this.skipSpaces();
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
    this.skipSpaces();
    while (this.s[this.i] === '[') {
      this.label();
      this.skipSpaces();
    }
    const node = this.primary();
    for (;;) {
      const save = this.i;
      this.skipSpaces();
      if (this.s[this.i] !== '[') {
        this.i = save;
        break;
      }
      this.label();
    }
    return node;
  }

  private label(): void {
    const close = this.s.indexOf(']', this.i + 1);
    if (close < 0) throw new DiceError(t('error.missingBracket'));
    // The edges are trimmed, and a label of only spaces is empty; the positions do not change.
    const text = this.s.slice(this.i + 1, close).trim();
    this.i = close + 1;
    if (text !== '') this.lastLabel = { text, end: this.i };
  }

  private primary(): Node {
    const s = this.s;
    const c = s[this.i];
    if (c === undefined) throw new DiceError(t('error.endsEarly'));
    if (c === '(') return this.paren();
    if (c === '{') return this.group();
    if (isDigit(c) || (c === '.' && isDigit(s[this.i + 1]))) return this.numberOrDice();
    if (isNameStart(c)) {
      if (this.isDieStart(this.i, false)) return this.dice(null, this.i);
      return this.nameOrCall();
    }
    return this.unexpected(this.i);
  }

  private paren(): Node {
    const start = this.i++;
    const expr = this.expr();
    this.skipSpaces();
    this.expect(')');
    if (this.isDieStart(this.i, true)) return this.dice(expr, start);
    return { type: 'paren', expr, start, end: this.i };
  }

  private numberOrDice(): Node {
    const start = this.i;
    const text = this.readNumberText();
    const value = this.numberValue(text);
    const number: Node = { type: 'number', value, start, end: this.i };
    if (!this.isDieStart(this.i, true)) return number;
    if (text.includes('.')) throw new DiceError(t('error.wholeDice'));
    return this.dice(number, start);
  }

  private nameOrCall(): Node {
    const s = this.s;
    const start = this.i;
    const first = this.readName();
    let name = first;
    let j = this.i;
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
    this.i = k + 1;
    const fn = this.functions.get(name);
    if (!fn) throw new DiceError(t('error.unknownFunction', { name, pos: start + 1 }));
    const args = this.args(')');
    const { min, max } = fn.args;
    if (args.length < min || (max !== null && args.length > max)) throw new DiceError(t('error.functionArgs', { name }));
    return { type: 'call', name, args, start, end: this.i };
  }

  private readName(): string {
    const from = this.i;
    this.i++;
    while (isWord(this.s[this.i])) this.i++;
    return this.s.slice(from, this.i);
  }

  private group(): Node {
    const start = this.i++;
    const args = this.args('}');
    const parts = this.modifiers(false);
    return { type: 'group', args, steps: this.steps(parts), modifiersAt: parts.first, start, end: this.i };
  }

  /** The arguments of a call or group, after the opener and up to the closer, which it consumes. */
  private args(close: ')' | '}'): Arg[] {
    const args: Arg[] = [];
    this.skipSpaces();
    if (close === ')' && this.s[this.i] === ')') {
      this.i++;
      return args;
    }
    for (;;) {
      this.skipSpaces();
      args.push(this.arg());
      this.skipSpaces();
      if (this.s[this.i] === ',') {
        this.i++;
        continue;
      }
      this.expect(close);
      return args;
    }
  }

  private arg(): Arg {
    const start = this.i;
    const expr = this.expr();
    const label = this.lastLabel && this.lastLabel.end === this.i ? this.lastLabel.text : undefined;
    return label === undefined ? { expr, start, end: this.i } : { expr, start, end: this.i, label };
  }

  // Dice

  /** Is there a die at `i`: a `d` that is not the start of a name such as `dex`? */
  private isDieStart(i: number, hasCount: boolean): boolean {
    const s = this.s;
    if (s[i] !== 'd' && s[i] !== 'D') return false;
    const n = s[i + 1];
    if (n === undefined) return true;
    if (isDigit(n) || n === '%' || n === '(') return true;
    if (n === 'f' || n === 'F') return hasCount || !isWord(s[i + 2]);
    return !isWord(n);
  }

  /** At the `d`; `count` is what was read before it, and `start` where the element began. */
  private dice(count: Node | null, start: number): Node {
    const s = this.s;
    this.i++;
    const c = s[this.i];
    let faces: Faces;
    if (isDigit(c)) {
      const value = this.numberValue(this.readDigits());
      const noDice = count !== null && count.type === 'number' && count.value === 0;
      if (value === 0 && !noDice) throw new DiceError(t('error.noFaces'));
      faces = { kind: 'range', min: 1, max: value };
    } else if (c === '%') {
      this.i++;
      faces = { kind: 'range', min: 1, max: 100 };
    } else if (c === 'F' || c === 'f') {
      this.i++;
      faces = { kind: 'range', min: -1, max: 1 };
    } else if (c === '(') {
      this.i++;
      const expr = this.expr();
      this.skipSpaces();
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
      end: this.i,
    };
  }

  // Modifiers

  private startsWith(token: string): boolean {
    for (let k = 0; k < token.length; k++) {
      if (this.s[this.i + k]?.toLowerCase() !== token[k]) return false;
    }
    return true;
  }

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
      const start = this.i;
      const op = OPERATORS.find((o) => this.s.startsWith(o, this.i));
      if (op) {
        once('success', op, start);
        parts.first ??= start;
        this.i += op.length;
        parts.hits.push(this.target(op, op, true) as Target);
        continue;
      }
      const token = [...(isDie ? DIE_ONLY : []), ...SHARED].find((tok) => this.startsWith(tok));
      if (!token) break;
      parts.first ??= start;
      const written = this.s.slice(start, start + token.length);
      this.i += token.length;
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
          const count = this.optionalInteger();
          const cond = OPERATORS.find((o) => this.s.startsWith(o, this.i));
          let target: Target | null = null;
          if (cond) {
            this.i += cond.length;
            target = this.target(cond, cond, true);
          }
          parts.match = { type: 'match', distinct: token === 'mt', count: count ?? 2, target };
          break;
        }
        case 'kh':
        case 'kl':
        case 'k':
          parts.keep.push({ type: 'keep', which: token === 'kl' ? 'low' : 'high', count: this.optionalInteger() ?? 1, ties: 'first' });
          break;
        case 'dh':
        case 'dl':
        case 'd':
          parts.drop.push({ type: 'drop', which: token === 'dh' ? 'high' : 'low', count: this.optionalInteger() ?? 1, ties: 'first' });
          break;
        default: {
          // 'f'
          if (parts.hits.length === 0) throw new DiceError(t('error.failureAlone', { pos: start + 1 }));
          parts.misses.push(this.target(null, written, true) as Target);
        }
      }
    }
    if (isWord(this.s[this.i])) {
      const name = /^\w+/.exec(this.s.slice(this.i))?.[0] ?? '';
      throw new DiceError(t('error.unknownModifier', { name, pos: this.i + 1 }));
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

  private optionalInteger(): number | null {
    if (!isDigit(this.s[this.i])) return null;
    return this.numberValue(this.readDigits());
  }

  /**
   * A condition after a modifier: `[op] target`. With `op` already read, only
   * the target is left. `name` is what the error shows when the target is
   * missing; `required` says whether it may be missing.
   */
  private target(op: Written | null, name: string, required: boolean): Target | null {
    const start = op ? this.i - op.length : this.i;
    let written = op;
    if (!written) {
      written = OPERATORS.find((o) => this.s.startsWith(o, this.i)) ?? null;
      if (written) {
        this.i += written.length;
        name = written;
      }
    }
    const value = this.targetValue();
    if (!value) {
      if (!required && !written) return null;
      throw new DiceError(t('error.conditionNumber', { condition: name }));
    }
    return { op: OPS[written ?? '='], value, start, end: this.i };
  }

  /** A target: a number (decimals included) or an expression in parentheses. */
  private targetValue(): Node | null {
    const s = this.s;
    const c = s[this.i];
    if (isDigit(c) || (c === '.' && isDigit(s[this.i + 1]))) {
      const start = this.i;
      const value = this.numberValue(this.readNumberText());
      return { type: 'number', value, start, end: this.i };
    }
    if (c === '(') {
      this.i++;
      const expr = this.expr();
      this.skipSpaces();
      this.expect(')');
      return expr;
    }
    return null;
  }

  // Low level

  private readDigits(): string {
    const from = this.i;
    while (isDigit(this.s[this.i])) this.i++;
    return this.s.slice(from, this.i);
  }

  /** `digits ['.' digits]` or `'.' digits`. */
  private readNumberText(): string {
    const from = this.i;
    if (this.s[this.i] !== '.') this.readDigits();
    if (this.s[this.i] === '.' && isDigit(this.s[this.i + 1])) {
      this.i++;
      this.readDigits();
    }
    return this.s.slice(from, this.i);
  }

  private numberValue(text: string): number {
    const value = Number(text);
    if (value > MAX_NUMBER) throw new DiceError(t('error.tooLarge', { number: text }));
    return value;
  }

  /** Reads one of the operators, after any spaces, and returns it; otherwise leaves the cursor where it was. */
  private peekOperator(ops: string[], notPower = false): string | null {
    let j = this.i;
    while (isSpace(this.s[j])) j++;
    const op = ops.find((o) => this.s.startsWith(o, j));
    if (!op) return null;
    if (notPower && op === '*' && this.s[j + 1] === '*') return null;
    this.i = j + op.length;
    return op;
  }

  private skipSpaces(): void {
    while (isSpace(this.s[this.i])) this.i++;
  }

  private enter(): void {
    if (++this.depth > MAX_DEPTH) throw new DiceError(t('error.tooDeep'));
  }

  private expect(close: ')' | '}'): void {
    if (this.i >= this.s.length) throw new DiceError(t('error.missing', { close }));
    if (this.s[this.i] !== close) this.unexpected(this.i);
    this.i++;
  }

  private unexpected(i: number): never {
    const c = this.s[i];
    if (c === undefined) throw new DiceError(t('error.endsEarly'));
    if (c === '^') throw new DiceError(t('error.usePower', { pos: i + 1 }));
    if (c === ')' && this.depth === 0) throw new DiceError(t('error.unmatchedClose'));
    throw new DiceError(t('error.unexpected', { char: String.fromCodePoint(this.s.codePointAt(i) ?? 0), pos: i + 1 }));
  }
}

/**
 * Reads a formula into a tree. `end` is where the formula stops and the free
 * text begins (`formula.length` when there is none). Throws a `DiceError`.
 */
export function parse(formula: string, functions: ReadonlyMap<string, { args: RollFunction['args'] }>): Formula {
  return new Parser(formula, functions).run();
}
