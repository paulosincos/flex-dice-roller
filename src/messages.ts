/**
 * The messages of the dice engine, in the language of the user. The engine
 * only gives a code, its values and the English text (`DiceMessage`); here each
 * code has the key of its text in `src/locales/`. The map has to be complete:
 * a code without a key is a type error, so it cannot ship without a translation.
 */
import { isMessage } from 'diceglot';
import type { CheckResult, DiceMessage, Failure, MessageCode, Outcome, SymbolId, TryRollResult } from 'diceglot';
import { markedNotation, markerOf } from './engine.ts';
import type { MarkedNotation } from './engine.ts';
import { t } from './i18n.ts';
import type { MessageKey } from './i18n.ts';

/** The key of the text of each message. `text` has none: it is shown as it is. */
const KEYS: Record<Exclude<MessageCode, 'text'>, MessageKey> = {
  empty: 'error.empty',
  unmatchedClose: 'error.unmatchedClose',
  unexpected: 'error.unexpected',
  useInstead: 'error.useInstead',
  endsEarly: 'error.endsEarly',
  missingClose: 'error.missingClose',
  wholeDice: 'error.wholeDice',
  tooLarge: 'error.tooLarge',
  modifiersRegular: 'error.modifiersRegular',
  conditionsRegular: 'error.conditionsRegular',
  unknownModifier: 'error.unknownModifier',
  stuntOne: 'error.stuntOne',
  missingBracket: 'error.missingBracket',
  facesShape: 'error.facesShape',
  unknownCondition: 'error.unknownCondition',
  conditionNumber: 'error.conditionNumber',
  divZero: 'error.divZero',
  unknownName: 'error.unknownName',
  selfRef: 'error.selfRef',
  namesTooDeep: 'error.namesTooDeep',
  savedFormula: 'error.savedFormula',
  tooManyDice: 'error.tooManyDice',
  noFaces: 'error.noFaces',
  faceTooLarge: 'error.faceTooLarge',
  missing: 'error.missing',
  missingFaces: 'error.missingFaces',
  usePower: 'error.usePower',
  repeatedModifier: 'error.repeatedModifier',
  failureAlone: 'error.failureAlone',
  textLooksLikeDice: 'error.textLooksLikeDice',
  unknownFunction: 'error.unknownFunction',
  functionArgs: 'error.functionArgs',
  tooDeep: 'error.tooDeep',
  tooLong: 'error.tooLong',
  tooManyNames: 'error.tooManyNames',
  tooManySteps: 'error.tooManySteps',
  tooMuchOutput: 'error.tooMuchOutput',
  notFinite: 'error.notFinite',
  notNumber: 'error.notNumber',
  notANumber: 'error.notANumber',
  listHere: 'error.listHere',
  listSizes: 'error.listSizes',
  tooManyResults: 'error.tooManyResults',
  groupShape: 'error.groupShape',
  noAverage: 'error.noAverage',
  averageSymbols: 'error.averageSymbols',
  argInteger: 'error.argInteger',
  notParts: 'error.notParts',
  oneWildDie: 'error.oneWildDie',
  needsDice: 'error.needsDice',
  onlyD10: 'error.onlyD10',
  functionFailed: 'error.functionFailed',
  functionResult: 'error.functionResult',
  modifierGroup: 'error.modifierGroup',
  modifierDice: 'error.modifierDice',
  afterCalculation: 'error.afterCalculation',
  onlyNumber: 'error.onlyNumber',
  neverEnds: 'error.neverEnds',
  writtenNumber: 'error.writtenNumber',
  timesRange: 'error.timesRange',
  comparisonLast: 'error.comparisonLast',
  twoResults: 'error.twoResults',
  onlyDiceBefore: 'error.onlyDiceBefore',
  diceAtLeast: 'error.diceAtLeast',
  diceExactly: 'error.diceExactly',
  tableShape: 'error.tableShape',
  noTables: 'error.noTables',
  tableNotLoaded: 'error.tableNotLoaded',
  tableCell: 'error.tableCell',
  averageTable: 'error.averageTable',
  part: 'error.part',
  stuntPoints: 'result.stuntPoints',
  criticalFailure: 'result.criticalFailure',
  criticalSuccess: 'result.criticalSuccess',
  messyCritical: 'result.messyCritical',
  bestialFailure: 'result.bestialFailure',
  notRolled: 'result.notRolled',
  neverMatches: 'result.neverMatches',
};

/** `t` for a key that is only known at run time; the values are checked by `tests/messages.test.ts`. */
const translate: (key: MessageKey, vars?: Record<string, string | number>) => string = t;

/** The codes that have a text of their own in the plugin. */
export const MESSAGE_KEYS: Readonly<Record<string, MessageKey>> = KEYS;

/**
 * A message in the language of the user. A message inside another one is
 * translated too. A code this plugin does not know, from an external function,
 * keeps its English text.
 */
export function messageText(message: DiceMessage): string {
  if (message.code === 'text') return message.vars.text;
  const key: MessageKey | undefined = KEYS[message.code];
  if (key === undefined) return message.text;
  const vars: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(message.vars as Record<string, unknown>)) {
    vars[name] = isMessage(value) ? messageText(value) : (value as string | number);
  }
  return translate(key, vars);
}

/** The key of the name of each symbol of the narrative dice. */
const SYMBOL_KEYS: Readonly<Record<string, MessageKey>> = {
  success: 'symbol.success',
  failure: 'symbol.failure',
  advantage: 'symbol.advantage',
  threat: 'symbol.threat',
  triumph: 'symbol.triumph',
  despair: 'symbol.despair',
  light: 'symbol.light',
  dark: 'symbol.dark',
};

/** The symbols the plugin has a name for. */
export const SYMBOLS: readonly SymbolId[] = Object.keys(SYMBOL_KEYS);

/** A symbol of the narrative dice in the language of the user. A symbol the plugin does not know, from an external function, shows as it came. */
export function symbolText(symbol: string): string {
  return Object.prototype.hasOwnProperty.call(SYMBOL_KEYS, symbol) ? translate(SYMBOL_KEYS[symbol]) : symbol;
}

/** The notes of a result, one text for each, in the language of the user. */
export function noteTexts(outcome: Pick<Outcome, 'notes'>): string[] {
  return outcome.notes.map(messageText);
}

/** The notes that have a piece of the formula in them: they say what it did not do, and nothing about the result. */
const ABOUT_FORMULA: readonly MessageCode[] = ['notRolled', 'neverMatches'];

/** The texts of the notes that are about the formula. */
export function formulaNotes(outcome: Pick<Outcome, 'notes'>): string[] {
  return noteTexts({ notes: outcome.notes.filter(({ code }) => ABOUT_FORMULA.includes(code)) });
}

/** The name of each notation. They are proper names, so they are not translated, but for the basic one, which is of no program. */
export const NOTATION_NAMES: Readonly<Record<MarkedNotation, string>> = { avrae: 'Avrae', basic: t('notation.basic'), fvtt: 'Foundry VTT', obsidiandiceroller: 'Dice Roller', roll20: 'Roll20', rollem: 'Rollem', rpgdiceroller: 'RPG Dice Roller' };

/** The error of a check or a roll as one text: the message, and the suggestion of another notation, with its marker. */
export function failureText(failure: Failure): string {
  const text = messageText(failure.error);
  const other = markedNotation(failure.otherNotation);
  return other === null ? text : `${text} ${t('error.tryNotation', { notation: NOTATION_NAMES[other], marker: markerOf(other) })}`;
}

/** What a check says, with the error as text. */
export function checkText(result: CheckResult): { ok: true; end: number } | { error: string } {
  return result.ok ? { ok: true, end: result.end } : { error: failureText(result) };
}

/** What a roll gives, with the error as text. */
export function rollText(result: TryRollResult): { outcome: Outcome } | { error: string } {
  return result.ok ? { outcome: result } : { error: failureText(result) };
}
