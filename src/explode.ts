/** Exploding dice in the roller: what the button does to the last die of a formula. Pure, so it runs under plain Node. */
import { isDice, termsOf } from './build.ts';
import type { Term } from './build.ts';
import type { NotationName } from './engine.ts';

/** How a die explodes: not at all, only once, or again for each highest face. */
export type Explosion = 'off' | 'once' | 'endless';

/** How an explosion is written. */
export type Mark = '!' | '!i' | 'x' | 'xo' | `e${number}`;

/** `!` in Dice Roller is only once, and `!i` has no end. The others have no way to say "only once". */
const MARKS: Readonly<Partial<Record<NotationName, { once: Mark; endless: Mark }>>> = { obsidiandiceroller: { once: '!', endless: '!i' }, fvtt: { once: 'xo', endless: 'x' } };

/** The explosion with no end of a die of `faces`: Avrae says on which face. */
export const endless = (notation: NotationName, faces: number): Mark => (notation === 'avrae' ? `e${faces}` : (MARKS[notation]?.endless ?? '!'));

const read = (mark: string, notation: NotationName): Explosion => (mark === '' ? 'off' : mark === MARKS[notation]?.once ? 'once' : 'endless');

/** What a click writes in the place of the explosion that is there. */
function next(now: Explosion, notation: NotationName, faces: number): '' | Mark {
  if (now === 'endless') return '';
  return (now === 'off' && MARKS[notation]?.once) || endless(notation, faces);
}

/**
 * The die with the target that a success needs, the explosion, and what comes after. The mark goes after a target
 * (`3d10>=8!`): `3d10!>=8` explodes on 8 or more. Any other explosion (`!!`, `!p`, `!>5`, `r1!`) is not touched.
 */
const DIE = /^([+-]?\s*\d*d(?:\d+|%)(?:(?:[<>]=?|=)\d+)?)(?:(!i?)(?!p))?((?:(?![!<>=])[^[])*(?:\[[^\]]*\]\s*)?)$/i;

/**
 * The same in Foundry VTT, where the mark goes before the target (`3d10xcs>=8`). An `x` with a target of its own, or
 * after another modifier, is not touched.
 */
const FOUNDRY_DIE = /^([+-]?\s*\d*d\d+)(?:(xo?)(?![\do<>=(@]))?((?:max|[^[x])*(?:\[[^\]]*\]\s*)?)$/i;

/** The same in Avrae, where the mark is `e` and the face. */
const AVRAE_DIE = /^([+-]?\s*\d*d(?:\d+|%))(e\d+)?((?:(?!e[<>hl\d])[^[])*(?:\[[^\]]*\]\s*)?)$/i;

/** The same in Rollem, where the mark comes before all the others (`5d10!>>8`). An explosion with a number of its own (`!9`) is not touched. */
const ROLLEM_DIE = /^([+-]?\s*\d*d\d+)(?:(!)(?!\d))?([^![]*)$/i;

const PATTERNS: Readonly<Partial<Record<NotationName, RegExp>>> = { avrae: AVRAE_DIE, fvtt: FOUNDRY_DIE, rollem: ROLLEM_DIE };

/** The last die of the formula, when it can explode: not one inside a function or a group, which has rules of its own. */
function lastDie(formula: string, notation: NotationName): { term: Term; die: string; faces: number; mark: string; rest: string } | null {
  const term = termsOf(formula)
    .filter((one) => isDice(formula, one))
    .pop();
  const m = term && (PATTERNS[notation] ?? DIE).exec(formula.slice(term.from, term.to));
  // A die of one face never stops.
  if (!m || /d1(?!\d)/i.test(m[1])) return null;
  const faces = Number(/d(\d+)/i.exec(m[1])?.[1] ?? 100);
  const mark = (m[2] ?? '').toLowerCase();
  // An `e` with another face is what a person wrote.
  if (/^e/.test(mark) && mark !== `e${faces}`) return null;
  return { term, die: m[1], faces, mark, rest: m[3] };
}

/** How the last die explodes; null when there is none that can. */
export function explosionOf(formula: string, notation: NotationName): Explosion | null {
  const last = notation === 'narrative' ? null : lastDie(formula, notation);
  return last && read(last.mark, notation);
}

/** The formula with the last die in its next state; null when there is none that can explode. */
export function explode(formula: string, notation: NotationName): string | null {
  const last = notation === 'narrative' ? null : lastDie(formula, notation);
  if (!last) return null;
  const { term, die, faces, mark, rest } = last;
  return formula.slice(0, term.from) + die + next(read(mark, notation), notation, faces) + rest + formula.slice(term.to);
}

/** The formula as Roll20 writes it, where an explosion with no end is `!`. The `xo` of Foundry VTT stays, because Roll20 has none that happens once. */
export const plainExplosions = (formula: string): string => formula.replace(/([\d%])!i/gi, '$1!').replace(/d(\d+)e(\d+)(?!\d)/gi, (all, faces: string, on: string) => (faces === on ? `d${faces}!` : all)).replace(/(d\d+)x(?=\s*(?:$|[-+*/),}[]|k|d[hl]))/gi, '$1!');
