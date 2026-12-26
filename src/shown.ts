/** What a roll of a note shows and writes: what its flags ask for, or else the settings. Pure. */
import type { Outcome } from 'diceglot';
import { isCoin } from './coin.ts';
import type { ValueOptions } from './format.ts';
import type { RollCode } from './roll-code.ts';
import { inBoxes, rollData, writtenText } from './text.ts';
import type { RollData } from './text.ts';

export interface Shown extends ValueOptions {
  /** The formula, before the result. */
  formula: boolean;
  /** The dice rolled, before the result. */
  dice: boolean;
}

export function shownBy(code: RollCode, defaults: Shown): Shown {
  return {
    rounding: code.rounding ?? defaults.rounding,
    signed: code.signed ?? defaults.signed,
    formula: code.showFormula ?? defaults.formula,
    dice: code.showDice ?? defaults.dice,
  };
}

/** Does a click show the average, and roll nothing? */
export const showsAverage = (code: RollCode, alt: boolean, hasResult: boolean): boolean => alt || (code.average && !hasResult);

/**
 * The text that `dice-mod:` leaves in the note. The words of `|coin(yn)` change with the language, so for them `result`
 * has to be a `RollData` that already has them; the ones of `|coin(Left, Right)` are in the code.
 */
export function writtenResult(code: RollCode, result: Outcome | RollData, defaults: Shown & { escape: boolean }): string {
  const roll = 'lines' in result ? result : rollData(code.formula, result, isCoin(code.coin) ? code.coin : undefined);
  const text = writtenText(roll, { ...shownBy(code, defaults), label: code.label, escape: defaults.escape });
  // The code can be in a cell of a table, where a pipe would end the cell. A text of several lines cannot be there.
  return inBoxes(roll) ? text : text.replace(/\\?\|/g, '\\|');
}
