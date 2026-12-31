/** Where each die of a roll is in its formula, read from how the engine worked it out. Pure, so it runs under plain Node. */
import type { Outcome, TraceNode } from 'diceglot';

/** What the text of a term of dice does with its dice. */
export type Modifier = 'explode' | 'reroll' | 'keep' | 'count' | 'match';
export const MODIFIERS: readonly Modifier[] = ['explode', 'reroll', 'keep', 'count', 'match'];

export interface Where {
  /** The functions around the die, and which of their arguments it is in, from 1; 0 when the function itself rolled it. */
  functions: readonly { name: string; argument: number; arguments: number }[];
  /** The saved formulas that it comes from. */
  names: readonly string[];
  /** What is written between brackets after it: `2d6[fire]`. */
  labels: readonly string[];
  modifiers: readonly Modifier[];
  group: boolean;
  inline: boolean;
  table: boolean;
  /** It is taken away from the total, as in `1d20-1d4`. */
  minus: boolean;
}

export const NOWHERE: Where = { functions: [], names: [], labels: [], modifiers: [], group: false, inline: false, table: false, minus: false };

/** The labels right after this place of the text. `[[` starts a table or an inline roll. */
function labelsAt(text: string, at: number): string[] {
  const all = /^(?:\s*\[(?!\[)[^\]]*\])+/.exec(text.slice(at))?.[0] ?? '';
  return all.split(/[[\]]/).map((label) => label.trim()).filter((label) => label !== '');
}

/** The text without what is inside brackets of any kind, which can be a formula of its own. */
function outside(text: string): string {
  let depth = 0;
  let out = '';
  for (const c of text) {
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth = Math.max(0, depth - 1);
    else if (depth === 0) out += c;
  }
  return out;
}

const NAMED: Readonly<Record<string, Modifier>> = { '!': 'explode', x: 'explode', xo: 'explode', r: 'reroll', ro: 'reroll', rr: 'reroll', k: 'keep', kh: 'keep', kl: 'keep', d: 'keep', dh: 'keep', dl: 'keep', m: 'match', mt: 'match' };

/** What each piece of a term does in the notations of the two bots, whose letters mean other things: the `p` of Avrae drops, and the `c` of Rollem only gives a color. */
const OF_BOTS: Readonly<Record<string, readonly (readonly [RegExp, Modifier])[]>> = {
  avrae: [[/(?:e|ra)[<>hl]?\d/, 'explode'], [/r[ro][<>hl]?\d/, 'reroll'], [/[kp][<>hl]?\d/, 'keep']],
  rollem: [[/!/, 'explode'], [/aro/, 'reroll'], [/k[hl]?\d|d[hl]?\d/, 'keep'], [/>>|<<|^[bgw]\d/, 'count']],
};

/** The modifiers of a term, such as `4d6!>5kh3`. In Foundry VTT (`fvtt`), `cs` and `cf` count, and in the others they only give a color. */
export function modifiersOf(term: string, notation = ''): Modifier[] {
  const rest = outside(term).toLowerCase().replace(/^[^d]*d(?:f(?:\.\d)?|\d*%?)/, '');
  if (notation in OF_BOTS) return OF_BOTS[notation].flatMap(([pattern, modifier]) => (pattern.test(rest) ? [modifier] : []));
  const out = new Set<Modifier>();
  // Each one is a name, or none, and its target: `r<2`, `!>5`, `>7`.
  rest.replace(/(!!p|!!|!p|!|min|max|xo|rr|ro|r|kh|kl|k|dh|dl|d|mt|m|cs|cf|sa|sd|[a-z])?([<>=]*)\d*/g, (all, name: string | undefined = '', sign: string) => {
    const known = NAMED[name.startsWith('!') ? '!' : name];
    if (known) out.add(known);
    else if (name === '' ? sign !== '' : notation === 'fvtt' && /^c[sf]$/.test(name)) out.add('count');
    return all;
  });
  return [...out];
}

/** The operators of the bots that the engine has as functions, and that act on each die: the text after the dice says what they do. */
const ON_DICE: ReadonlySet<string> = new Set(['operations', 'allsame', 'countge', 'countle']);

/** The place of each die, by its `id` in `outcome.dice`. A die that is not here, such as one of symbols, has no place. */
export function wheresOf({ trace, formula, texts, notation: main }: Pick<Outcome, 'trace' | 'formula' | 'texts' | 'notation'>): Map<number, Where> {
  const out = new Map<number, Where>();
  /** `item` is the label of the whole expression, for the dice that have none. */
  const walk = (node: TraceNode | null, text: string, where: Where, item: readonly string[], notation = main): void => {
    if (!node || node.kind === 'omitted') return;
    const own = labelsAt(text, node.end);
    const inside = own.length > 0 ? { ...where, labels: [...where.labels, ...own] } : where;
    const put = (dice: readonly { id: number }[], more: Partial<Where>) => {
      for (const { id } of dice) if (!out.has(id)) out.set(id, { ...inside, labels: inside.labels.length > 0 ? inside.labels : item, ...more });
    };
    switch (node.kind) {
      case 'dice':
        walk(node.count, text, where, item, notation);
        walk(node.faces, text, where, item, notation);
        for (const target of node.targets) walk(target, text, where, item, notation);
        put(node.dice, { modifiers: [...where.modifiers, ...modifiersOf(text.slice(node.start, node.end), notation)] });
        break;
      case 'paren':
        walk(node.expr, text, inside, item, notation);
        break;
      case 'unary':
        // A label after a calculation is of its last part, and not of all of it.
        walk(node.expr, text, node.sign === '-' ? { ...where, minus: !where.minus } : where, item, notation);
        break;
      case 'binary':
        walk(node.left, text, where, item, notation);
        walk(node.right, text, node.op === '-' ? { ...where, minus: !where.minus } : where, item, notation);
        break;
      case 'group':
        for (const target of node.targets) walk(target, text, where, item, notation);
        // With many expressions, the label at the end of one is its name.
        for (const arg of node.args) walk(arg, text, { ...inside, group: true }, node.args.length > 1 && arg.kind !== 'omitted' ? labelsAt(text, arg.end) : item, notation);
        break;
      case 'call':
        if (notation in OF_BOTS) {
          // It is an operator, and no function that a person wrote.
          const { modifiers } = where;
          const does = ON_DICE.has(node.name) ? { ...inside, modifiers: [...modifiers, ...modifiersOf(`d${text.slice(node.args[0].end, node.end)}`, notation)] } : inside;
          for (const { evaluations } of node.args) for (const one of evaluations) walk(one, text, does, item, notation);
          put(node.dice, { modifiers: does.modifiers });
          break;
        }
        node.args.forEach(({ end, evaluations }, i) => {
          const next = { ...inside, functions: [...inside.functions, { name: node.name.toLowerCase(), argument: i + 1, arguments: node.args.length }] };
          for (const one of evaluations) walk(one, text, next, one.kind === 'omitted' ? labelsAt(text, end) : labelsAt(text, one.end), notation);
        });
        put(node.dice, { functions: [...inside.functions, { name: node.name.toLowerCase(), argument: 0, arguments: node.args.length }] });
        break;
      case 'name':
        if (node.formula) walk(node.formula.root, texts[node.formula.text] ?? '', { ...inside, names: [...inside.names, node.name] }, item, node.formula.notation);
        break;
      case 'table':
        if (node.formula) walk(node.formula.root, texts[node.formula.text] ?? '', { ...inside, table: true }, item, node.formula.notation);
        break;
      case 'inline':
        walk(node.expr, text, { ...inside, inline: true }, item, notation);
        break;
    }
  };
  walk(trace, formula, NOWHERE, []);
  return out;
}
