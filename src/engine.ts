/**
 * The notations the plugin gives to the dice engine, their names, and the
 * markers that ask for them. Pure, so it runs under plain Node.
 */
import { createEngine, obsidiandiceroller, rpgdiceroller } from 'diceglot';
import type { DicerollerDefaults, NotationChoice, Outcome, RollPart } from 'diceglot';
import { fvtt } from 'diceglot-fvtt';
import { narrative } from 'diceglot-narrative';
import { roll20 } from 'diceglot-roll20';

/** The notations a user can select in the settings or ask for with a marker. */
export type SelectableNotation = 'roll20' | 'fvtt' | 'obsidiandiceroller' | 'rpgdiceroller';

/** A notation that can read a formula: one of the selectable ones, or narrative dice. */
export type NotationName = SelectableNotation | 'narrative';

/** The one of Foundry VTT, which the error of another notation can suggest, as it does with Roll20 and Dice Roller. */
const foundry = { ...fvtt, canBeSuggested: true };

/** Every marker, in lower case, and its notation. `diceroller` is short for `obsidiandiceroller`, and was its name before. */
const MARKERS: Readonly<Record<string, SelectableNotation>> = {
  roll20: 'roll20',
  fvtt: 'fvtt',
  obsidiandiceroller: 'obsidiandiceroller',
  diceroller: 'obsidiandiceroller',
  rpgdiceroller: 'rpgdiceroller',
};

/** The markers as alternatives of a regular expression. */
export const MARKER_PATTERN = Object.keys(MARKERS).join('|');

/** The notation a marker, or a saved name of a notation, asks for; null when it is neither. The case is the caller's. */
export function markedNotation(marker: unknown): SelectableNotation | null {
  return typeof marker === 'string' && Object.prototype.hasOwnProperty.call(MARKERS, marker) ? MARKERS[marker] : null;
}

/** The marker the plugin writes for a notation: the short one for Dice Roller. */
export function markerOf(notation: SelectableNotation): '|roll20' | '|fvtt' | '|diceroller' | '|rpgdiceroller' {
  return notation === 'obsidiandiceroller' ? '|diceroller' : `|${notation}`;
}

/**
 * What the `notation` of a call gets: the notation that reads first, then the
 * others, which saved formulas and table cells ask for by name. `defaults` are
 * the count and faces a die of Dice Roller has when it omits them.
 */
export function notationChoice(name: NotationName, defaults?: DicerollerDefaults): NotationChoice {
  const all = [roll20, defaults ? obsidiandiceroller.with(defaults) : obsidiandiceroller, rpgdiceroller, foundry, narrative];
  return [...all.filter((n) => n.name === name), ...all.filter((n) => n.name !== name)];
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
