/** What the plugin remembers, and the names that the screens show for its choices. */
import type { Redistribute } from 'diceglot';
import { NUMBERS as PLAIN } from './coin.ts';
import type { Coin, CoinName } from './coin.ts';
import { DEFAULT_COUNT, DEFAULT_FACES } from './defaults.ts';
import { defaultRules } from './dice/rules.ts';
import type { Rule } from './dice/rules.ts';
import { t } from './i18n.ts';
import { NOTATION_NAMES } from './messages.ts';
import { DEFAULT_NOTATION } from './notation.ts';
import type { SelectableNotation } from './notation.ts';
import type { Rounding } from './number-text.ts';
import { DEFAULT_TEMPLATE } from './templates.ts';
import type { GameId, OwnTemplate, TemplateId } from './templates.ts';

export type Click = 'roll' | 'details' | 'detailsTouch';
export type Look = 'filled' | 'outline' | 'text';
/** Where the 3D dice cross the window. */
export type Dice3d = 'off' | 'on' | 'computer';

// The names of the fields are in the files of people, so they never change.

/** The rolls in the notes. */
interface NoteSettings {
  /** What a click on one does. */
  click: Click;
  look: Look;
  /** The icon before the result. */
  showButton: boolean;
  /** The color of that icon, as `#rrggbb`; empty for the one of the 3D dice. */
  iconColor: string;
  showFormula: boolean;
  /** The dice rolled, before each result. */
  showRolls: boolean;
  rounding: Rounding;
  /** A plus before a positive result. */
  signed: boolean;
}

/** What `dice-mod:` writes. */
interface WrittenSettings {
  modFormula: boolean;
  /** The dice rolled, before the result. */
  modRolls: boolean;
  /** A backslash before what Markdown would read as its own, as in `\[3, 4\]`. */
  escapeMod: boolean;
}

/** The dice that cross the window. */
interface DiceSettings {
  dice3d: Dice3d;
  /** The color of the dice, as `#rrggbb`; empty for the accent color of the theme. */
  diceColor: string;
  /** The colors of some dice, over that one: each rule paints over the ones before it. */
  diceRules: Rule[];
  /** A flame marks the dice that exploded. */
  markExploded: boolean;
}

/** How formulas are read, and what helps to write them. */
interface FormulaSettings {
  /** The one that reads a formula without a marker. */
  notation: SelectableNotation;
  /** The count and the faces of a die that omits them in the Dice Roller notation (`d6`, `3d`). */
  defaultCount: number;
  defaultFaces: number;
  /** The formula of each saved name. */
  formulas: Record<string, string>;
  /** What the button of a saved formula says, when it is not its name. */
  labels: Record<string, string>;
  /** The buttons of the roller, in the dice tray and in the dialog. */
  template: TemplateId;
  /** The templates of the person, in the order they were made. */
  templates: OwnTemplate[];
  /** The last choice in the editor of a roll for a die that lost its place. */
  redistribute: Redistribute;
}

/** The rolls that are kept, and the notes they are written to. */
interface HistorySettings {
  /** Is a roll of a note kept too? */
  logNoteRolls: boolean;
  /** How many are kept, besides the pinned ones. */
  historySize: number;
  logFolder: string;
  /** The name of the note, where `{date}` is the day of the session. */
  logName: string;
}

/** The plugins this one works with. */
interface OtherSettings {
  /** Can a roll be shown on the window of Player Screen, when that plugin is there? */
  playerScreen: boolean;
  /** How long a roll stays on the second screen after its dice stop, in seconds. */
  screenTime: number;
  /** Is this plugin in the place of Dice Roller for Initiative Tracker and Fantasy Statblocks, when it is not there? */
  standIn: boolean;
}

export interface FlexDiceRollerSettings extends NoteSettings, WrittenSettings, DiceSettings, FormulaSettings, HistorySettings, OtherSettings {
  /** Which changes of the defaults these settings had. */
  version: number;
}

const NOTES: NoteSettings = { click: 'roll', look: 'filled', showButton: true, iconColor: '', showFormula: true, showRolls: false, rounding: 'none', signed: false };
const WRITTEN: WrittenSettings = { modFormula: true, modRolls: true, escapeMod: true };
const DICE: DiceSettings = { dice3d: 'on', diceColor: '', diceRules: defaultRules(), markExploded: true };
const FORMULAS: FormulaSettings = {
  notation: DEFAULT_NOTATION,
  defaultCount: DEFAULT_COUNT,
  defaultFaces: DEFAULT_FACES,
  formulas: {},
  labels: {},
  template: DEFAULT_TEMPLATE,
  templates: [],
  redistribute: 'samePart',
};
const HISTORY: HistorySettings = { logNoteRolls: true, historySize: 500, logFolder: 'Dice rolls', logName: 'Rolls {date}' };
const OTHERS: OtherSettings = { playerScreen: true, screenTime: 8, standIn: true };

export const DEFAULT_SETTINGS: FlexDiceRollerSettings = { ...NOTES, ...WRITTEN, ...DICE, ...FORMULAS, ...HISTORY, ...OTHERS, version: 6 };

/** What the messages call by their names alone, here with what each one is, but for the two virtual tabletops, which are known by their names. The list has the alphabetical order of the names, and no basic one, which is only a flag. */
export const NOTATION_OPTIONS: Record<SelectableNotation, string> = {
  avrae: t('setting.notation.avrae'),
  obsidiandiceroller: t('setting.notation.diceroller'),
  fvtt: NOTATION_NAMES.fvtt,
  roll20: NOTATION_NAMES.roll20,
  rollem: t('setting.notation.rollem'),
  rpgdiceroller: t('setting.notation.rpgdiceroller'),
};

/** In the order of the list. The names of the games are the same in every language. */
const GAME_NAMES: Record<GameId, string> = {
  basic: t('template.basic'),
  dnd: 'D&D',
  savage: 'Savage Worlds',
  fate: 'Fate',
  pbta: '2d6 (PbtA, Traveller)',
  daggerheart: 'Daggerheart',
  cthulhu: 'Call of Cthulhu',
  vampire: 'Vampire (V5)',
  successes: t('template.successes'),
  genesys: 'Genesys',
  starwars: 'Star Wars',
};

/** The templates to choose from, by their ids: the one from the start, and then the others of the plugin and the ones of the person, by their names. */
export const templateNames = ({ templates }: Pick<FlexDiceRollerSettings, 'templates'>): Record<string, string> => {
  const names = [...Object.entries(GAME_NAMES), ...templates.map(({ id, name }): [string, string] => [id, name])];
  const others = names.filter(([id]) => id !== DEFAULT_TEMPLATE).sort(([, a], [, b]) => a.localeCompare(b, undefined, { numeric: true }));
  return Object.fromEntries([[DEFAULT_TEMPLATE, GAME_NAMES[DEFAULT_TEMPLATE]], ...others]);
};

export const CLICK_OPTIONS: Record<Click, string> = { roll: t('setting.click.roll'), details: t('setting.click.details'), detailsTouch: t('setting.click.detailsTouch') };

export const LOOK_OPTIONS: Record<Look, string> = { filled: t('setting.look.filled'), outline: t('setting.look.outline'), text: t('setting.look.text') };

export const DICE_OPTIONS: Record<Dice3d, string> = { off: t('setting.dice3d.off'), on: t('setting.dice3d.on'), computer: t('setting.dice3d.computer') };

/** What each choice of the coin has on its faces, in the language. */
export const COIN_WORDS: Record<CoinName, Coin> = { numbers: PLAIN, yesNo: [t('coin.no'), t('coin.yes'), 'turned'], signs: ['−', '+', 'turned'], heads: [t('coin.tails'), t('coin.heads'), 'tails'] };

const roundings: readonly Rounding[] = ['none', 'round', 'up', 'down'];
export const ROUNDING_OPTIONS = Object.fromEntries(roundings.map((way) => [way, t(`setting.rounding.${way}`)]));

/** The seconds that a roll can stay on the second screen. */
export const SCREEN_TIME = { least: 3, most: 30 };
export const readScreenTime = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= SCREEN_TIME.least && value <= SCREEN_TIME.most ? value : null);
