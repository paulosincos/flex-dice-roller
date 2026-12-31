/**
 * The notations the plugin gives to the dice engine, their names, and the
 * markers that ask for them. Pure, so it runs under plain Node.
 */
import { basic, check, createEngine, obsidiandiceroller, rpgdiceroller } from 'diceglot';
import type { DicerollerDefaults, Failure, NotationChoice, Outcome, RollPart } from 'diceglot';
import { avrae } from 'diceglot-avrae';
import { fvtt } from 'diceglot-fvtt';
import { narrative } from 'diceglot-narrative';
import { roll20 } from 'diceglot-roll20';
import { rollem } from 'diceglot-rollem';

/** The notations a user can select in the settings. */
export type SelectableNotation = 'avrae' | 'fvtt' | 'obsidiandiceroller' | 'roll20' | 'rollem' | 'rpgdiceroller';

/** The notations a marker can ask for. The basic one is only for a single roll: as the one of a vault, it would refuse nearly everything. */
export type MarkedNotation = SelectableNotation | 'basic';

/** A notation that can read a formula: one that has a marker, or narrative dice. */
export type NotationName = MarkedNotation | 'narrative';

/**
 * The ones that the error of another notation can suggest, as it does with Roll20 and Dice Roller. The basic one never
 * helps: what it reads, the others read too.
 */
const suggested = [fvtt, avrae, rollem].map((notation) => ({ ...notation, canBeSuggested: true }));

/** Every marker, in lower case, and its notation. `diceroller` is short for `obsidiandiceroller`, and was its name before. */
const MARKERS: Readonly<Record<string, MarkedNotation>> = {
  avrae: 'avrae',
  basic: 'basic',
  diceroller: 'obsidiandiceroller',
  fvtt: 'fvtt',
  obsidiandiceroller: 'obsidiandiceroller',
  roll20: 'roll20',
  rollem: 'rollem',
  rpgdiceroller: 'rpgdiceroller',
};

/** The markers as alternatives of a regular expression. */
export const MARKER_PATTERN = Object.keys(MARKERS).join('|');

/** The notation a marker, or a saved name of a notation, asks for; null when it is neither. The case is the caller's. */
export function markedNotation(marker: unknown): MarkedNotation | null {
  return typeof marker === 'string' && Object.prototype.hasOwnProperty.call(MARKERS, marker) ? MARKERS[marker] : null;
}

/** The marker the plugin writes for a notation: the short one for Dice Roller. */
export function markerOf(notation: MarkedNotation): `|${Exclude<MarkedNotation, 'obsidiandiceroller'> | 'diceroller'}` {
  return notation === 'obsidiandiceroller' ? '|diceroller' : `|${notation}`;
}

/**
 * What the `notation` of a call gets: the notation that reads first, then the
 * others, which saved formulas and table cells ask for by name. `defaults` are
 * the count and faces a die of Dice Roller has when it omits them.
 */
export function notationChoice(name: NotationName, defaults?: DicerollerDefaults): NotationChoice {
  const all = [roll20, defaults ? obsidiandiceroller.with(defaults) : obsidiandiceroller, rpgdiceroller, ...suggested, basic, narrative];
  return [...all.filter((n) => n.name === name), ...all.filter((n) => n.name !== name)];
}

/**
 * A failure without the suggestion of a bot that does not help. For Avrae and Rollem, any text after a space is a comment,
 * so they read `1d20 + 5 )` by leaving the mistake out. They help when what comes before the comment is what
 * the notation of the failure does not read, as in `4d6mi2 stealth`.
 */
export function realHint<T extends { ok: true } | Failure>(result: T, formula: string): T {
  if (result.ok) return result;
  const { notation, otherNotation, ...rest } = result;
  if (otherNotation !== 'avrae' && otherNotation !== 'rollem') return result;
  const reads = (name: string, text: string) => check(text, { notation: notationChoice(name as NotationName) });
  const read = reads(otherNotation, formula);
  const helps = read.ok && (read.end >= formula.trimEnd().length || !reads(notation, formula.slice(0, read.end)).ok);
  return helps ? result : ({ ...rest, notation } as T);
}

/** The parts of a roll, to edit it later; null when the engine cannot edit it (an average, or a roll too large). */
export function partsOf(outcome: Outcome, notation: NotationName, defaults?: DicerollerDefaults): RollPart[] | null {
  if (outcome.average || !outcome.trace) return null;
  try {
    return createEngine({ notation: notationChoice(notation, defaults) }).edit(outcome);
  } catch (e) {
    if (e instanceof TypeError) return null;
    throw e;
  }
}
