import { t } from '../../i18n.ts';
import type { Faces, Formula, Node, Op, Rules, Step, Target } from '../ast.ts';
import { DiceError } from '../errors.ts';

/**
 * Dice notation parser. Reads the formulas Dice Roller reads (its "dice
 * rollers": arithmetic, standard, percentile, custom-range, Fudge, stunt and
 * custom-percent dice, every modifier and condition) into the tree that every
 * notation shares, with the meaning of this one already written in it. Pure:
 * no randomness and no Obsidian here.
 *
 * Grammar, after spaces and `{}` are removed (as Dice Roller does):
 *
 *   expr    := term (('+' | '-') term)*
 *   term    := unary (('*' | '/') unary)*
 *   unary   := ('+' | '-') unary | power
 *   power   := primary ('^' unary)?            right-associative
 *   primary := number | dice | name | '(' expr ')' [dice-after-count]
 *   dice    := [count] 'd' [faces] modifier* condition*
 */

/** "Infinite" explosions and rerolls (`!i`, `ri`) stop here, as in Dice Roller. */
export const INFINITE = 100;
/** Largest count, faces or modifier number accepted, to keep a typo from hanging the note. */
export const MAX_NUMBER = 1_000_000_000;
/** What holds for every formula of this notation. */
export const DICEROLLER_RULES: Rules = { highlight: 'all', averageCounts: true, finite: false, countsNames: false, constantNames: true };

/** Parses `formula`, throwing a `DiceError` with a short readable reason. */
export function parseFormula(formula: string): Formula {
  return new Parser(formula).parse();
}

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9';
const isLetter = (c: string | undefined): boolean => c !== undefined && /[A-Za-z_]/.test(c);
const isWord = (c: string | undefined): boolean => c !== undefined && /[A-Za-z0-9_]/.test(c);

/** A condition as it was written. `negative` (`-=`) counts against the total, and inside `!` and `r` never matches. */
interface Condition {
  negative: boolean;
  target: Target;
}

/** A die with its faces, and whether the faces alone make a die critical (not Fudge, `d66%` or `dS`). */
interface Die {
  faces: Faces;
  critical: boolean;
}

class Parser {
  /** The formula without spaces and braces. */
  private s: string;
  /** `map[i]` is where `s[i]` sits in the original formula; `map[s.length]` is its length. */
  private map: number[];
  private i = 0;
  private original: string;

  constructor(original: string) {
    this.original = original;
    let s = '';
    const map: number[] = [];
    for (let k = 0; k < original.length; k++) {
      if (/[\s{}]/.test(original[k])) continue;
      s += original[k];
      map.push(k);
    }
    map.push(original.length);
    this.s = s;
    this.map = map;
  }

  parse(): Formula {
    if (this.s.length === 0) throw new DiceError(t('error.empty'));
    const node = this.expr();
    if (this.i < this.s.length) {
      const c = this.s[this.i];
      throw new DiceError(c === ')' ? t('error.unmatchedClose') : t('error.unexpected', { char: c, pos: this.map[this.i] + 1 }));
    }
    // There is no free text: the formula is all of what was written.
    return { node, end: this.original.length, rules: DICEROLLER_RULES };
  }

  /** A span from clean index `from` to the current position, in original coordinates. */
  private span(from: number): { start: number; end: number } {
    const start = this.map[from];
    const end = this.i > from ? this.map[this.i - 1] + 1 : start;
    return { start, end };
  }

  private peek(offset = 0): string | undefined {
    return this.s[this.i + offset];
  }

  private expr(): Node {
    const from = this.i;
    let left = this.term();
    for (;;) {
      const c = this.peek();
      if (c !== '+' && c !== '-') return left;
      this.i++;
      const right = this.term();
      left = { type: 'binary', op: c, left, right, ...this.span(from) };
    }
  }

  private term(): Node {
    const from = this.i;
    let left = this.unary();
    for (;;) {
      const c = this.peek();
      if (c !== '*' && c !== '/') return left;
      this.i++;
      const right = this.unary();
      left = { type: 'binary', op: c, left, right, ...this.span(from) };
    }
  }

  private unary(): Node {
    const from = this.i;
    const c = this.peek();
    // A `+` leaves no node.
    if (c === '+') {
      this.i++;
      return this.unary();
    }
    if (c === '-') {
      this.i++;
      const expr = this.unary();
      return { type: 'negate', sign: '-', expr, ...this.span(from) };
    }
    return this.power();
  }

  private power(): Node {
    const from = this.i;
    const base = this.primary();
    if (this.peek() !== '^') return base;
    this.i++;
    const exponent = this.unary();
    return { type: 'binary', op: '**', left: base, right: exponent, ...this.span(from) };
  }

  private primary(): Node {
    const from = this.i;
    const c = this.peek();
    if (c === undefined) throw new DiceError(t('error.endsEarly'));
    if (c === '(') {
      this.i++;
      const expr = this.expr();
      if (this.peek() !== ')') throw new DiceError(t('error.missingClose'));
      this.i++;
      const paren: Node = { type: 'paren', expr, ...this.span(from) };
      // `(1d4)d6`: the parenthesis is the number of dice.
      if (this.isD(this.peek())) return this.dice(from, paren);
      return paren;
    }
    if (isDigit(c) || (c === '.' && isDigit(this.peek(1)))) {
      const value = this.number();
      if (this.isD(this.peek())) {
        if (!Number.isInteger(value)) throw new DiceError(t('error.wholeDice'));
        return this.dice(from, { type: 'number', value, ...this.span(from) });
      }
      return { type: 'number', value, ...this.span(from) };
    }
    if (this.isD(c) && this.diceWithoutCount()) return this.dice(from, null);
    if (isLetter(c)) {
      let name = '';
      while (isWord(this.peek())) name += this.s[this.i++];
      return { type: 'name', name, ...this.span(from) };
    }
    if (c === ')') throw new DiceError(t('error.unmatchedClose'));
    throw new DiceError(t('error.unexpected', { char: c, pos: this.map[this.i] + 1 }));
  }

  private isD(c: string | undefined): boolean {
    return c === 'd' || c === 'D';
  }

  /** Whether a `d` with no count starts a die (`d20`, `d%`, `dF`, `d`) rather than a name (`dex`). */
  private diceWithoutCount(): boolean {
    const next = this.peek(1);
    if (next === undefined || isDigit(next) || next === '%' || next === '[') return true;
    if (next === 'F' || next === 'S') return !isWord(this.peek(2));
    return !isWord(next);
  }

  private number(): number {
    const from = this.i;
    while (isDigit(this.peek())) this.i++;
    if (this.peek() === '.' && isDigit(this.peek(1))) {
      this.i++;
      while (isDigit(this.peek())) this.i++;
    }
    const value = Number(this.s.slice(from, this.i));
    if (value > MAX_NUMBER) throw new DiceError(t('error.tooLarge', { number: this.s.slice(from, this.i) }));
    return value;
  }

  private integer(): number | null {
    if (!isDigit(this.peek())) return null;
    const from = this.i;
    while (isDigit(this.peek())) this.i++;
    const value = Number(this.s.slice(from, this.i));
    if (value > MAX_NUMBER) throw new DiceError(t('error.tooLarge', { number: this.s.slice(from, this.i) }));
    return value;
  }

  private dice(from: number, count: Node | null): Node {
    this.i++; // the d
    const { faces, critical } = this.faces(count);
    const regular = faces.kind !== 'digits' && faces.kind !== 'stunt';
    /** The steps in the order written; keep and drop go after them. */
    const steps: Step[] = [];
    const late: Step[] = [];
    const conditions: Condition[] = [];
    /** Conditions written right after `!`, `!!` or `r` belong to it; any others to the die. */
    let owner: (condition: Condition) => void = (condition) => conditions.push(condition);
    for (;;) {
      const c = this.peek();
      const c2 = this.peek(1);
      if (c === undefined) break;
      if (c === '=' || c === '<' || c === '>' || (c === '-' && c2 === '=')) {
        owner(this.condition());
        continue;
      }
      let step: Step;
      if (c === 'k') {
        this.i++;
        const which = this.peek() === 'l' ? 'low' : 'high';
        if (this.peek() === 'l' || this.peek() === 'h') this.i++;
        step = { type: 'keep', which, count: this.integer() ?? 1, ties: 'last' };
      } else if (c === 'd' && (c2 === 'l' || c2 === 'h')) {
        this.i += 2;
        step = { type: 'drop', which: c2 === 'l' ? 'low' : 'high', count: this.integer() ?? 1, ties: 'last' };
      } else if (c === '!') {
        const merge = c2 === '!';
        this.i += merge ? 2 : 1;
        step = { type: 'explode', merge, times: this.times(), targets: [] };
      } else if (c === 'r') {
        this.i++;
        step = { type: 'reroll', times: this.times(), targets: [] };
      } else if (c === 's') {
        this.i++;
        let order: 'asc' | 'desc' = 'asc';
        if (this.peek() === 'a') this.i++;
        else if (this.peek() === 'd' && this.peek(1) !== 'l' && this.peek(1) !== 'h') {
          this.i++;
          order = 'desc';
        }
        step = { type: 'sort', order, shownOnly: false };
      } else if (c === 'u') {
        this.i++;
        step = { type: 'unique' };
      } else {
        break;
      }
      if (!regular) throw new DiceError(t('error.modifiersRegular'));
      if (step.type === 'keep' || step.type === 'drop') {
        late.push(step);
        owner = (condition) => conditions.push(condition);
      } else {
        steps.push(step);
        if (step.type === 'explode' || step.type === 'reroll') {
          const targets = step.targets;
          // Inside `!` and `r`, a negative condition never matches.
          owner = (condition) => targets.push(condition.negative ? { ...condition.target, op: 'never' } : condition.target);
        } else {
          owner = (condition) => conditions.push(condition);
        }
      }
    }
    if (conditions.length > 0 && !regular) throw new DiceError(t('error.conditionsRegular'));
    if (isWord(this.peek())) {
      throw new DiceError(t('error.unknownModifier', { name: this.s.slice(this.i).match(/^\w+/)?.[0] ?? '', pos: this.map[this.i] + 1 }));
    }
    steps.push(...late);
    if (conditions.length > 0) {
      steps.push({
        type: 'count',
        hits: conditions.filter((c) => !c.negative).map((c) => c.target),
        misses: conditions.filter((c) => c.negative).map((c) => c.target),
        exclusive: true,
      });
    }
    return {
      type: 'dice',
      count,
      quantity: 'truncate',
      faces,
      critical: { faces: critical, success: [], failure: [] },
      targets: 'value',
      draw: { explode: null, rerolls: [] },
      steps,
      ...this.span(from),
    };
  }

  /** The number after `!`, `!!` or `r`: absent means once, `i` means "infinitely" (capped). */
  private times(): number {
    if (this.peek() === 'i' && !isWord(this.peek(1))) {
      this.i++;
      return INFINITE;
    }
    const n = this.integer();
    return n === null || n === 0 ? 1 : Math.min(n, INFINITE);
  }

  private faces(count: Node | null): Die {
    const c = this.peek();
    if (isDigit(c)) {
      const start = this.i;
      const max = this.integer() ?? 0;
      if (this.peek() === '%') {
        this.i++;
        const digits = this.s
          .slice(start, this.i - 1)
          .split('')
          .map(Number);
        if (digits.includes(0)) throw new DiceError(t('error.zeroDigit'));
        return { faces: { kind: 'digits', digits }, critical: false };
      }
      if (max < 1) throw new DiceError(t('error.noFaces'));
      return { faces: { kind: 'range', min: 1, max }, critical: true };
    }
    if (c === '%') {
      this.i++;
      return { faces: { kind: 'range', min: 1, max: 100 }, critical: true };
    }
    if (c === 'F' && !isWord(this.peek(1))) {
      this.i++;
      return { faces: { kind: 'range', min: -1, max: 1 }, critical: false };
    }
    if (c === 'S' && !isWord(this.peek(1))) {
      this.i++;
      if (count && !(count.type === 'number' && count.value === 1)) {
        throw new DiceError(t('error.stuntOne'));
      }
      return { faces: { kind: 'stunt' }, critical: false };
    }
    if (c === '[') return this.customFaces();
    return { faces: { kind: 'range', min: 1, max: 100 }, critical: true };
  }

  /** `[3,5]` or `[3-5]`: a die from 3 to 5; `[1,3,5]`: a die with exactly those faces. */
  private customFaces(): Die {
    const close = this.s.indexOf(']', this.i);
    if (close === -1) throw new DiceError(t('error.missingBracket'));
    const inside = this.s.slice(this.i + 1, close);
    this.i = close + 1;
    const range = inside.match(/^(-?\d+)-(-?\d+)$/);
    if (range) return orderedRange(Number(range[1]), Number(range[2]));
    const parts = inside.split(',');
    if (parts.length < 2 || parts.some((p) => !/^-?\d+$/.test(p))) {
      throw new DiceError(t('error.facesShape', { inside }));
    }
    const values = parts.map(Number);
    if (values.some((v) => Math.abs(v) > MAX_NUMBER)) throw new DiceError(t('error.faceTooLarge'));
    if (values.length === 2) return orderedRange(values[0], values[1]);
    return { faces: { kind: 'list', values }, critical: true };
  }

  private condition(): Condition {
    const from = this.i;
    const ops: [string, Op | 'neg'][] = [
      ['>=', '>='],
      ['=>', '>='],
      ['<=', '<='],
      ['=<', '<='],
      ['=!', '!='],
      ['=-', 'neg'],
      ['-=', 'neg'],
      ['>', '>'],
      ['<', '<'],
      ['=', '='],
    ];
    const found = ops.find(([text]) => this.s.startsWith(text, this.i));
    if (!found) throw new DiceError(t('error.unknownCondition', { pos: this.map[this.i] + 1 }));
    this.i += found[0].length;
    const valueFrom = this.i;
    const n = this.integer();
    let value: Node;
    if (this.isD(this.peek()) && (isDigit(this.peek(1)) || this.peek(1) === '%' || this.peek(1) === 'F')) {
      // A rolled comparison value, such as `>1d6`.
      const count: Node | null = n === null ? null : { type: 'number', value: n, ...this.span(valueFrom) };
      this.i++;
      const { faces, critical } = this.faces(count);
      value = {
        type: 'dice',
        count,
        quantity: 'truncate',
        faces,
        critical: { faces: critical, success: [], failure: [] },
        targets: 'value',
        draw: { explode: null, rerolls: [] },
        steps: [],
        ...this.span(valueFrom),
      };
    } else {
      if (n === null) throw new DiceError(t('error.conditionNumber', { condition: found[0] }));
      value = { type: 'number', value: n, ...this.span(valueFrom) };
    }
    const op = found[1];
    return { negative: op === 'neg', target: { op: op === 'neg' ? '=' : op, value, start: this.map[from], end: this.map[this.i - 1] + 1 } };
  }
}

function orderedRange(a: number, b: number): Die {
  if (Math.abs(a) > MAX_NUMBER || Math.abs(b) > MAX_NUMBER) throw new DiceError(t('error.faceTooLarge'));
  return { faces: { kind: 'range', min: Math.min(a, b), max: Math.max(a, b) }, critical: true };
}
