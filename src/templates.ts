/**
 * The templates of the roller: which buttons it has for each game, or the ones that a person chose, and what they do to
 * the formula. Pure, so it runs under plain Node. The roller draws them, in the dice tray and in the dialog.
 */
import { WRITTEN, firstD20 } from './advantage.ts';
import { addDie, addText, cutTerm, hasDice, isDice, joinFront, takeDie, termsOf } from './build.ts';
import type { Term } from './build.ts';
import type { Faces } from './coin.ts';
import { endless, plainExplosions } from './explode.ts';
import type { Kind } from './dice/rules.ts';
import { isNarrative } from 'diceglot-narrative';
import { formulaProblem, splitFormula } from './notation.ts';
import type { MarkedNotation, NotationName, SelectableNotation } from './notation.ts';
import { addSymbols, kindIn, symbolOf, takeSymbol, upgrade } from './symbols.ts';

/** In the order they are chosen from. */
export const GAME_IDS = ['basic', 'dnd', 'savage', 'fate', 'pbta', 'daggerheart', 'cthulhu', 'vampire', 'successes', 'genesys', 'starwars'] as const;
export type GameId = (typeof GAME_IDS)[number];
/** The template of a person. */
export type OwnId = `own-${string}`;
export type TemplateId = GameId | OwnId;
export const DEFAULT_TEMPLATE: GameId = 'basic';

/** The buttons that change what the formula has, which a text cannot do. */
export const READY_IDS = ['explosion', 'advantage', 'disadvantage', 'advantage2d6', 'disadvantage2d6', 'advantageDuality', 'disadvantageDuality', 'wild', 'bonus', 'penalty', 'normalDie', 'hungerDie', 'hungerDifficulty', 'upgradeAbility', 'upgradeDifficulty', 'coin'] as const;
export type ReadyId = (typeof READY_IDS)[number];

/** A button that writes. `first`: it goes before what the formula has, and stays pressed. */
export interface TextButton {
  text: string;
  write: string;
  first?: true;
}
export type OwnButton = TextButton | { ready: ReadyId };

/** What a template has: its buttons, and after them the dice from d2 to d100 when `set`. */
export interface Definition {
  set: boolean;
  buttons: readonly OwnButton[];
}

export interface OwnTemplate extends Definition {
  id: OwnId;
  name: string;
}

/** The value is what a settings file has, which can be anything. */
export const readTemplate = (value: unknown, own: readonly OwnTemplate[] = []): TemplateId => GAME_IDS.find((id) => id === value) ?? own.find(({ id }) => id === value)?.id ?? DEFAULT_TEMPLATE;

/** The most buttons that a template can have, without the one of the explosion. */
export const MOST_BUTTONS = 40;

/** Is it the button of the explosion? It is always beside − and +, so its place among the others says nothing. */
export const isExplosion = (button: OwnButton): boolean => 'ready' in button && button.ready === 'explosion';

/** The buttons that can change places, and after them the one of the explosion when `on`. */
export const withExplosion = (listed: readonly OwnButton[], on: boolean): OwnButton[] => [...listed, ...(on ? [{ ready: 'explosion' } as const] : [])];

/** The templates that were saved. A button that cannot be read goes away, and a template that has no name of its own too. */
export function readTemplates(saved: unknown): OwnTemplate[] {
  if (!Array.isArray(saved)) return [];
  const seen = new Set<string>();
  return (saved as unknown[]).flatMap((one) => {
    const { id, name, set, buttons } = (one ?? {}) as Partial<Record<keyof OwnTemplate, unknown>>;
    if (typeof id !== 'string' || !id.startsWith('own-') || seen.has(id) || typeof name !== 'string' || name.trim() === '' || !Array.isArray(buttons)) return [];
    seen.add(id);
    const read = (buttons as unknown[]).flatMap((button): OwnButton[] => {
      const { ready, text, write, first } = (button ?? {}) as Partial<Record<'ready' | 'text' | 'write' | 'first', unknown>>;
      const known = READY_IDS.find((known) => known === ready);
      if (known) return [{ ready: known }];
      if (typeof write !== 'string' || write.trim() === '') return [];
      return [{ text: typeof text === 'string' ? text : '', write, ...(first === true ? { first } : {}) }];
    });
    const listed = read.filter((button) => !isExplosion(button)).slice(0, MOST_BUTTONS);
    return [{ id: id as OwnId, name, set: set !== false, buttons: withExplosion(listed, read.some(isExplosion)) }];
  });
}

/** A button of the game. */
export interface Press {
  id: 'base' | 'add' | 'advantage' | 'disadvantage' | 'wild' | 'bonus' | 'penalty' | 'normalDie' | 'hungerDie' | 'hungerDifficulty' | 'upgrade' | 'coin';
  /** What it says; empty when the roller has the words for it. */
  text: string;
  /** What it writes in an empty field, for the ones that write a text. */
  written: string;
  /** The faces that it asks for its coins. */
  coin: Faces | null;
  /** Does it write narrative dice? They are never in one formula with numbers. */
  symbols: boolean;
  /** The die, or the two of an upgrade, that it is drawn with. */
  kinds: readonly Kind[];
  /** Is what it writes there, so it stays pressed? It is never so for one that only adds. */
  on: (formula: string, notation?: NotationName) => boolean;
  /** How many times it was pressed, for the ones that go round, or how many of its dice there are. */
  times: (formula: string) => number;
  /** The formula after a click, or null when it has nothing the button works on. `notation` is the one that reads it. */
  press: (formula: string, notation?: NotationName) => string | null;
  /** The notations that read what it writes as the game means it. Another one gets the marker of the first. */
  reads: readonly MarkedNotation[];
}

type Switch = Pick<Press, 'id' | 'on' | 'press' | 'reads'> & Partial<Press>;
const pressOf = (button: Switch): Press => ({ text: '', written: '', coin: null, symbols: false, kinds: [], times: () => 0, ...button });

export interface Template {
  /** The dice that have a button. With them comes the one that takes a die back. */
  dice: readonly number[];
  /** Does this die explode when its button adds it? */
  explodes: (faces: number) => boolean;
  /** The formula with one more of a die. */
  add: (formula: string, faces: number, notation: NotationName) => string;
  /** The formula without its last die. */
  back: (formula: string, notation?: NotationName) => string;
  /** Does the game have dice that explode? Then a button changes how the last die does it. */
  explosion: boolean;
  /** The buttons of the game, before the dice. */
  buttons: readonly Press[];
}

/** The labels of the two dice of Daggerheart, in the language of the app. */
export interface Words {
  hope: string;
  fear: string;
}

/** Any notation but the basic one, which has only sums. */
export const ANY: readonly SelectableNotation[] = ['roll20', 'fvtt', 'rpgdiceroller', 'obsidiandiceroller', 'avrae', 'rollem'];
/** Dice Roller and Rollem have no labels. */
const WITH_LABELS: readonly SelectableNotation[] = ['roll20', 'fvtt', 'rpgdiceroller', 'avrae'];
const ONLY_ROLL20: readonly SelectableNotation[] = ['roll20'];

type Side = 'advantage' | 'disadvantage';

const textOf = (formula: string, { from, to }: Term) => formula.slice(from, to);

const termLike = (pattern: RegExp) => (formula: string): Term | null => termsOf(formula).find((term) => pattern.test(textOf(formula, term))) ?? null;

// ── D&D: the first d20, rolled twice ─────────────────────────────────────

const twice = (id: Side): Switch => ({
  id,
  reads: ANY,
  on: (formula, notation) => firstD20(formula, notation)?.has === id,
  press: (formula, notation) => {
    // It starts a formula, as a die button does.
    if (formula === '') return WRITTEN[id];
    const die = firstD20(formula, notation);
    return die && die.with(die.has === id ? null : id);
  },
});

// ── Savage Worlds: a wild die beside the last trait die ──────────────────

const TRAIT = /^(\+?\s*)(\d*)d(\d+)(?:!i?|xo?|e\d+)?(\s*(?:\[[^\]]*\]\s*)?)$/i;
const WILD = /^([+-]?\s*)wild\((.*),[^,]*\)(\s*(?:\[[^\]]*\]\s*)?)$/i;

/** A test with a trait die of `faces`. */
export const wildTest = (faces: number, count = 1): string => `wild(${count}d${faces}!, 1d6!)`;

const wild: Switch = {
  id: 'wild',
  reads: ONLY_ROLL20,
  on: (formula) => termLike(WILD)(formula) !== null,
  press: (formula) => {
    const terms = termsOf(formula).reverse();
    const change = (pattern: RegExp, write: (m: RegExpExecArray) => string): string | null => {
      for (const term of terms) {
        const m = pattern.exec(textOf(formula, term));
        // Only Roll20 has the function, so the other dice are written for it too.
        if (m) return plainExplosions(formula.slice(0, term.from)) + write(m) + plainExplosions(formula.slice(term.to));
      }
      return null;
    };
    return (
      change(WILD, ([, sign, trait, label]) => sign + trait.trim() + label) ??
      change(TRAIT, ([, sign, count, faces, label]) => sign + wildTest(Number(faces), count === '' ? 1 : Number(count)) + label)
    );
  },
};

/** Is there no die for the wild one to go with? Then the button asks for the trait die. */
export const needsTrait = (formula: string): boolean => !hasDice(formula);

// ── The games that always throw the same dice ────────────────────────────

/** The text of a term, to compare it with another one. */
const plain = (formula: string, term: Term): string => textOf(formula, term).replace(/^\+/, '').replace(/\s/g, '').toLowerCase();

/** Finds the terms of `written`, one after the other. */
const sameTerms = (written: string) => {
  const wanted = termsOf(written).map((term) => plain(written, term));
  return (formula: string): Term | null => {
    const terms = termsOf(formula);
    const at = terms.findIndex((_, i) => wanted.every((text, k) => i + k < terms.length && plain(formula, terms[i + k]) === text));
    return at < 0 ? null : { from: terms[at].from, to: terms[at + wanted.length - 1].to };
  };
};

/** Finds the roll that a button of the start wrote. Some games have more than one way to write it. */
function finderOf(written: string): (formula: string) => Term | null {
  if (/^2d6$/i.test(written)) return findTwoD6;
  if (/^1?d(100|%)$/i.test(written)) return findPercentile;
  const both = findDuality(written);
  return both && both.from === 0 && both.to === written.length ? findDuality : sameTerms(written);
}

/** A button that puts what it writes before what the formula has, and takes it back with another click. */
function baseOf({ text, write }: TextButton, reads: readonly MarkedNotation[]): Press {
  const written = write.trim().replace(/^\+\s*/, '');
  const find = finderOf(written);
  return pressOf({
    id: 'base',
    text: text || written,
    written,
    reads,
    on: (formula) => find(formula) !== null,
    press: (formula) => {
      const term = find(formula);
      return term ? cutTerm(formula, term) : joinFront(written, formula);
    },
  });
}

// ── Vampire: a pool of d10 where some are of Hunger ──────────────────────

const HUNGER = /^(\+?\s*)hunger\(\s*(\d*)(d10(?:>=\d+)?)\s*,\s*(\d*)(d10(?:>=\d+)?)\s*((?:,[^,]*)?)\)(\s*(?:\[[^\]]*\]\s*)?)$/i;
const findHunger = termLike(HUNGER);
/** The target only marks the successes. In Foundry VTT it means something else, so a formula that goes from there to Roll20 cannot have it. */
const hungerPool = (normal: number, hungry: number, notation?: NotationName): string => {
  const die = notation === 'fvtt' ? 'd10' : 'd10>=6';
  return `hunger(${normal}${die}, ${hungry}${die})`;
};

interface Pool {
  term: Term;
  normal: number;
  hungry: number;
  /** The third argument, with its comma; empty when there is none. */
  difficulty: string;
  /** The formula with other dice, or with another difficulty. */
  with: (normal: number, hungry: number, difficulty?: string) => string;
}

/** The pool of a formula; null when it has none. */
function readHunger(formula: string): Pool | null {
  const term = findHunger(formula);
  const m = term && HUNGER.exec(textOf(formula, term));
  if (!m) return null;
  const [, sign, normal, die, hungry, hungerDie, difficulty, label] = m;
  const count = (text: string) => (text === '' ? 1 : Number(text));
  return {
    term,
    normal: count(normal),
    hungry: count(hungry),
    difficulty,
    with: (a, b, c = difficulty) => `${formula.slice(0, term.from)}${sign}hunger(${a}${die}, ${b}${hungerDie}${c})${label}${formula.slice(term.to)}`,
  };
}

/** One more normal die, or a normal die that becomes one of Hunger: the pool stays as large as it was. */
const hungerDice = (id: 'normalDie' | 'hungerDie'): Switch => ({
  id,
  reads: ONLY_ROLL20,
  times: (formula) => readHunger(formula)?.[id === 'normalDie' ? 'normal' : 'hungry'] ?? 0,
  on: () => false,
  press: (formula, notation) => {
    const isNormal = id === 'normalDie';
    // A number alone is how many dice the pool has.
    if (/^[1-9]\d{0,3}$/.test(formula)) return isNormal ? hungerPool(Number(formula), 0, notation) : hungerPool(Number(formula) - 1, 1, notation);
    const has = readHunger(formula);
    if (!has) return joinFront(isNormal ? hungerPool(1, 0, notation) : hungerPool(0, 1, notation), formula);
    return isNormal ? has.with(has.normal + 1, has.hungry) : has.with(Math.max(0, has.normal - 1), has.hungry + 1);
  },
});

/** The one of what is nearly impossible. A harder one can be written. */
const MOST_DIFFICULTY = 7;
/** Zero when there is none; null when it is not a number alone, as a name. */
const difficultyOf = ({ difficulty }: Pool): number | null => (difficulty === '' ? 0 : /^,\s*\d+\s*$/.test(difficulty) ? parseInt(difficulty.slice(1), 10) : null);

/** The difficulty of the test goes up by one, and after the last one there is none. */
const hungerDifficulty: Switch = {
  id: 'hungerDifficulty',
  reads: ONLY_ROLL20,
  times: (formula) => {
    const has = readHunger(formula);
    return (has && difficultyOf(has)) ?? 0;
  },
  on: (formula) => !!readHunger(formula)?.difficulty,
  press: (formula, notation) => {
    // With no pool yet, it starts one, as the button of a normal die does.
    const pool = readHunger(formula) ? formula : hungerDice('normalDie').press(formula, notation)!;
    const has = readHunger(pool);
    if (!has) return pool;
    const now = difficultyOf(has);
    // What a person wrote in another way is theirs.
    if (now === null) return formula;
    return has.with(has.normal, has.hungry, now >= MOST_DIFFICULTY ? '' : `, ${now + 1}`);
  },
};

/** Takes a die of the pool back, a normal one first, when the pool has the last dice of the formula; null when it does not. */
function takeHunger(formula: string): string | null {
  const has = readHunger(formula);
  const last = termsOf(formula).filter((term) => isDice(formula, term)).pop();
  if (!has || last?.from !== has.term.from) return null;
  if (has.normal + has.hungry <= 1) return cutTerm(formula, has.term);
  return has.normal > 0 ? has.with(has.normal - 1, has.hungry) : has.with(0, has.hungry - 1);
}

/** Takes the last die back. The dice that `find` sees came together, and go together. */
const backOf = (finds: readonly ((formula: string) => Term | null)[]) => (formula: string, notation?: NotationName): string => {
  if (notation === 'narrative') return takeSymbol(formula);
  // The 2d6 are only dice, and go one at a time.
  const base = finds.filter((find) => find !== findTwoD6).map((find) => find(formula)).find(Boolean);
  return base && !hasDice(formula.slice(base.to)) ? cutTerm(formula, base) : (takeHunger(formula) ?? takeDie(formula, notation));
};

const TWO_D6 = /^(\+?\s*)(?:2d6|(3d6(?:kh?2|dl1?))|(3d6(?:kl2|dh1?)))(\s*)$/i;
const THIRD: Readonly<Record<Side, string>> = { advantage: '3d6kh2', disadvantage: '3d6kl2' };
const findTwoD6 = termLike(TWO_D6);

/** One more die is beside the roll of the game, and does not turn a `2d6` into a `3d6`. */
const addBeside = (finds: readonly ((formula: string) => Term | null)[]) => (formula: string, faces: number): string =>
  finds.some((find) => find(formula)?.to === formula.length) ? `${formula}+1d${faces}` : addDie(formula, faces);

const thirdDie = (id: Side): Switch => {
  const read = (formula: string) => {
    const term = findTwoD6(formula);
    const m = term && TWO_D6.exec(textOf(formula, term));
    return m && { term, sign: m[1], on: m[id === 'advantage' ? 2 : 3] !== undefined, space: m[4] };
  };
  return {
    id,
    reads: ANY,
    on: (formula) => read(formula)?.on ?? false,
    press: (formula) => {
      const has = read(formula);
      if (!has) return joinFront(THIRD[id], formula);
      return formula.slice(0, has.term.from) + has.sign + (has.on ? '2d6' : THIRD[id]) + has.space + formula.slice(has.term.to);
    },
  };
};

// ── Dice that count successes ────────────────────────────────────────────

const PLAYED: Readonly<Record<string, string | undefined>> = { '1d6>=5': 'Shadowrun', '1d6>=6': 'Year Zero', '1d10>=6': 'Vampire', '1d10>=8': 'Chronicles of Darkness' };
/** The games that count successes with these dice, for the tip of the button. */
export const playedWith = (written: string): string | undefined => PLAYED[written.replace('cs', '')];

// ── Call of Cthulhu: a d100 with more dice for the tens ──────────────────

const PERCENTILE = /^(\+?\s*)(?:1?d(?:100|%)|(bonus|penalty)\(\s*(\d+)\s*\))(\s*(?:\[[^\]]*\]\s*)?)$/i;
const findPercentile = termLike(PERCENTILE);
/** How many bonus or penalty dice the buttons go up to. */
const MOST_TENS = 2;

const tens = (id: 'bonus' | 'penalty'): Switch => {
  const read = (formula: string) => {
    const term = findPercentile(formula);
    const m = term && PERCENTILE.exec(textOf(formula, term));
    return m && { term, sign: m[1], times: m[2]?.toLowerCase() === id ? Number(m[3]) : 0, label: m[4] };
  };
  const times = (formula: string) => read(formula)?.times ?? 0;
  return {
    id,
    reads: ONLY_ROLL20,
    times,
    on: (formula) => times(formula) > 0,
    press: (formula) => {
      const has = read(formula);
      if (!has) return joinFront(`${id}(1)`, formula);
      const next = has.times >= MOST_TENS ? '1d100' : `${id}(${has.times + 1})`;
      return formula.slice(0, has.term.from) + has.sign + next + has.label + formula.slice(has.term.to);
    },
  };
};

// ── Genesys and Star Wars: a better die in the place of another ──────────

const better = (from: Kind, to: Kind): Switch => ({ id: 'upgrade', reads: ANY, symbols: true, kinds: [from, to], on: () => false, press: (formula) => upgrade(formula, from, to) });

const LABELED = /^\+?\s*1?d12\s*\[[^\]]+\]\s*$/i;

/** Two d12 with labels, one after the other. Their words are not looked at: another language has others. */
function findDuality(formula: string): Term | null {
  const terms = termsOf(formula);
  const at = terms.findIndex((term, i) => i + 1 < terms.length && LABELED.test(textOf(formula, term)) && LABELED.test(textOf(formula, terms[i + 1])));
  return at < 0 ? null : { from: terms[at].from, to: terms[at + 1].to };
}

const EXTRA: Readonly<Record<Side, RegExp>> = { advantage: /^\+\s*1?d6\s*$/i, disadvantage: /^-\s*1?d6\s*$/i };

const extraD6 = (id: Side, duality: string): Switch => {
  const extra = `${id === 'advantage' ? '+' : '-'}1d6`;
  /** The two dice, and the d6 after them, added or subtracted. */
  const read = (formula: string) => {
    const base = findDuality(formula);
    if (!base) return null;
    const after = termsOf(formula).filter((term) => term.from >= base.to);
    const find = (side: Side) => after.find((term) => EXTRA[side].test(textOf(formula, term)));
    return { base, same: find(id), other: find(id === 'advantage' ? 'disadvantage' : 'advantage') };
  };
  return {
    id,
    reads: WITH_LABELS,
    on: (formula) => read(formula)?.same !== undefined,
    press: (formula) => {
      const has = read(formula);
      if (!has) return joinFront(duality + extra, formula);
      const { base, same, other } = has;
      if (same) return cutTerm(formula, same);
      if (other) return formula.slice(0, other.from) + extra[0] + formula.slice(other.from + 1);
      const head = formula.slice(0, base.to).trimEnd();
      return head + extra + formula.slice(head.length);
    },
  };
};

// ── The buttons that a person writes ─────────────────────────────────────

/** What a button writes, without its marker. */
function writtenOf({ write }: TextButton): { formula: string; flag: MarkedNotation | null; coin: Faces | null } {
  const split = splitFormula(write);
  return 'error' in split ? { formula: write.trim(), flag: null, coin: null } : split;
}

function textPress(button: TextButton): Press {
  const { formula: written, flag, coin } = writtenOf(button);
  if (flag === null && isNarrative(written)) {
    const kind = kindIn(written);
    return pressOf({ id: 'add', text: button.text, written, symbols: true, kinds: kind ? [kind] : [], reads: ANY, on: () => false, press: (formula) => addSymbols(formula, written) });
  }
  // Without a marker, any notation that reads it is right.
  const known = ANY.filter((notation) => formulaProblem(written.replace(/^[+-]\s*/, ''), notation) === null);
  const reads = flag ? [flag] : known.length > 0 ? known : ANY;
  if (button.first) return { ...baseOf({ ...button, write: written }, reads), coin };
  return pressOf({ id: 'add', text: button.text || written, written, coin, reads, on: () => false, press: (formula, notation) => addText(formula, written, notation) });
}

/** The two dice of Daggerheart, with their names. */
export const duality = ({ hope, fear }: Words): string => `1d12[${hope}]+1d12[${fear}]`;

function readyPress(id: Exclude<ReadyId, 'explosion'>, words: Words): Press {
  switch (id) {
    case 'advantage':
    case 'disadvantage':
      return pressOf(twice(id));
    case 'advantage2d6':
      return pressOf(thirdDie('advantage'));
    case 'disadvantage2d6':
      return pressOf(thirdDie('disadvantage'));
    case 'advantageDuality':
      return pressOf(extraD6('advantage', duality(words)));
    case 'disadvantageDuality':
      return pressOf(extraD6('disadvantage', duality(words)));
    case 'wild':
      return pressOf(wild);
    case 'bonus':
    case 'penalty':
      return pressOf(tens(id));
    case 'normalDie':
    case 'hungerDie':
      return pressOf(hungerDice(id));
    case 'hungerDifficulty':
      return pressOf(hungerDifficulty);
    case 'coin':
      // It changes the flag and not the formula, so the roller does it.
      return pressOf({ id, on: () => false, press: (formula) => formula, reads: ANY });
    case 'upgradeAbility':
      return pressOf(better('ability', 'proficiency'));
    case 'upgradeDifficulty':
      return pressOf(better('difficulty', 'challenge'));
  }
}

// ── The templates ────────────────────────────────────────────────────────

export const POLYHEDRAL = [4, 6, 8, 10, 12, 20, 100];
/** The same, and a coin. */
export const ALL_DICE = [2, ...POLYHEDRAL];

/** The games where a `1d2` is an amount, of damage or of something lost. In the other ones a coin only answers a question, and has a button of its own where it is of use. */
const WITH_D2: readonly GameId[] = ['basic', 'dnd', 'cthulhu'];

/** The dice of tests and damage explode. A d20 and a d100 are for the tables. */
const trait = (faces: number): boolean => faces <= 12;

const ready = (...ids: ReadyId[]): OwnButton[] => ids.map((id) => ({ ready: id }));
const NARRATIVE: readonly Kind[] = ['ability', 'proficiency', 'difficulty', 'challenge', 'boost', 'setback'];
const symbolButtons = (kinds: readonly Kind[]): OwnButton[] => [...kinds.map((kind) => ({ text: '', write: symbolOf(kind) })), ...ready('upgradeAbility', 'upgradeDifficulty')];

/** A die that counts as a success. In the notations of the two bots, `>=` compares the whole roll, with no error, so it is read as Roll20. */
function successesOf(faces: number, target: number, notation: SelectableNotation): string {
  if (notation === 'fvtt') return `1d${faces}cs>=${target}|fvtt`;
  return `1d${faces}>=${target}${notation === 'avrae' || notation === 'rollem' ? '|roll20' : ''}`;
}

/** The buttons of the template of a game. A copy of it is where a person starts from; `notation` is the one that will read it. */
export function definitionOf(id: GameId, words: Words, notation: SelectableNotation = 'roll20'): Definition {
  switch (id) {
    case 'basic':
      return { set: true, buttons: ready('coin', 'explosion') };
    case 'dnd':
      return { set: true, buttons: ready('advantage', 'disadvantage', 'explosion') };
    case 'savage':
      return { set: false, buttons: [...ready('wild', 'coin'), ...POLYHEDRAL.map((faces) => ({ text: `d${faces}`, write: `1d${faces}${trait(faces) ? endless(notation, faces) : ''}` })), ...ready('explosion')] };
    case 'fate':
      return { set: true, buttons: [{ text: '4dF', write: notation === 'fvtt' ? '4df' : '4dF', first: true }] };
    case 'pbta':
      return { set: true, buttons: [{ text: '2d6', write: '2d6', first: true }, ...ready('advantage2d6', 'disadvantage2d6')] };
    case 'daggerheart':
      return { set: true, buttons: [{ text: `${words.hope} + ${words.fear}`, write: duality(words), first: true }, ...ready('advantageDuality', 'disadvantageDuality')] };
    case 'cthulhu':
      return { set: true, buttons: [{ text: '1d100', write: '1d100', first: true }, ...ready('bonus', 'penalty')] };
    case 'vampire':
      return { set: true, buttons: ready('normalDie', 'hungerDie', 'hungerDifficulty') };
    case 'successes':
      return { set: true, buttons: [...[[6, 5], [6, 6], [10, 6], [10, 8]].map(([faces, target]) => ({ text: `d${faces} ${target === faces ? target : `${target}+`}`, write: successesOf(faces, target, notation) })), ...ready('explosion')] };
    case 'genesys':
      return { set: true, buttons: symbolButtons(NARRATIVE) };
    case 'starwars':
      return { set: true, buttons: symbolButtons([...NARRATIVE, 'force']) };
  }
}

/** The buttons of a definition, ready to be drawn. */
export function makeTemplate({ set, buttons }: Definition, words: Words): Template {
  const finds = buttons.flatMap((button) => ('ready' in button || !button.first ? [] : [finderOf(writtenOf(button).formula.replace(/^\+\s*/, ''))]));
  return {
    dice: set ? ALL_DICE : [],
    explodes: () => false,
    add: addBeside(finds),
    back: backOf(finds),
    explosion: buttons.some(isExplosion),
    buttons: buttons.flatMap((button) => ('ready' in button ? (button.ready === 'explosion' ? [] : [readyPress(button.ready, words)]) : [textPress(button)])),
  };
}

/** The template of a game, for the notation that is chosen. */
export function templateOf(id: GameId, words: Words, notation?: SelectableNotation): Template {
  const made = { ...makeTemplate(definitionOf(id, words, notation), words), dice: WITH_D2.includes(id) ? ALL_DICE : POLYHEDRAL };
  if (id !== 'savage') return made;
  // Its own dice explode, so they are the full set.
  return { ...made, explodes: trait, add: (formula, faces, notation) => addDie(formula, faces, trait(faces) ? endless(notation, faces) : ''), buttons: made.buttons.filter(({ id: one }) => one !== 'add') };
}
