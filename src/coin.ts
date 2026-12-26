/** What the two faces of a coin (a `d2`) say. Pure, so it runs under plain Node. */

/** The pictures that a 3D coin can have in the place of its words, a portrait and a crown, by the one of the 1. */
export type Pictures = 'heads' | 'tails';

/**
 * The words of a 1 and of a 2, and the pictures of the 3D coin. `turned`: the word of the 2 is said first, as in `Yes / No`,
 * where the 2 is the Yes, because it is the 2 that explodes and that is the highest. So it is with `tails`.
 */
export type Coin = readonly [one: string, two: string, more?: Pictures | 'turned'];

/** The two words of a coin, as they are said: `Yes / No`. */
export const coinWords = ([one, two, more]: Coin): string => (more === 'turned' || more === 'tails' ? `${two} / ${one}` : `${one} / ${two}`);

/** The faces that have a name, and what `|coin(...)` calls them. `numbers` needs none: it is `|coin(1, 2)`. */
export const COINS = ['numbers', 'yesNo', 'signs', 'heads'] as const;
export type CoinName = (typeof COINS)[number];
/** What a roll asks for: a coin of the plugin, or two texts. */
export type Faces = Coin | CoinName;
const CODES: ReadonlyMap<string, CoinName> = new Map([['yn', 'yesNo'], ['+-', 'signs'], ['+−', 'signs'], ['ht', 'heads']]);

export const NUMBERS: Coin = ['1', '2'];

/** Reads what is inside `|coin(...)`: `yn`, `+-`, `ht`, or any two texts with a comma between them. Null for anything else. */
export function readCoin(text: string): Faces | null {
  const code = text.trim().toLowerCase();
  const known = CODES.get(code);
  if (known) return known;
  const words = text.split(',').map((word) => word.trim());
  return words.length === 2 && words.every((word) => word !== '') ? [words[0], words[1]] : null;
}

/** A parenthesis with no pair would end the flag, or leave it open. */
function paired(text: string): string {
  let depth = 0;
  for (const c of text) {
    if (c === '(') depth++;
    else if (c === ')' && --depth < 0) break;
  }
  return depth === 0 ? text : text.replace(/[()]/g, '\\$&');
}

/** The flag that asks for these faces. */
export function coinFlag(faces: Faces): string {
  if (typeof faces !== 'string') return `|coin(${paired(faces[0])}, ${paired(faces[1])})`;
  return `|coin(${{ numbers: NUMBERS.join(', '), yesNo: 'yn', signs: '+-', heads: 'ht' }[faces]})`;
}

/** In the order that the button of the coin goes round. The numbers are only a die. */
const ROUND: readonly CoinName[] = ['yesNo', 'signs', 'heads'];

/** The coin after this one, or null when it was the last. Any other faces, or none, go to the first. */
export function nextCoin(faces: Faces | null): CoinName | null {
  const at = ROUND.findIndex((name) => name === faces);
  return at === ROUND.length - 1 ? null : ROUND[at + 1];
}

/** Is it one coin and nothing else? */
export const isLoneCoin = (formula: string): boolean => /^\s*1?d2\s*$/i.test(formula);

/** Is it one coin, which can explode? */
export const isOneCoin = (formula: string): boolean => /^\s*1?d2(?:[!x]\S*)?\s*$/i.test(formula);

/** The coin of a roll, in the place of its formula: `Coin: Yes / No`. `word` is what a `1d2` is called; a saved formula has a name of its own. */
export const coinText = (formula: string, coin: Coin, word: string): string => `${isLoneCoin(formula) ? word : formula}: ${coinWords(coin)}`;

/** Is it what a saved roll asked for? */
export const isFaces = (value: unknown): value is Faces => COINS.some((name) => name === value) || (isCoin(value) && value.length === 2);

/** Is it the coin of a saved roll? */
export const isCoin = (value: unknown): value is Coin =>
  Array.isArray(value) && typeof value[0] === 'string' && typeof value[1] === 'string' && (value.length === 2 || (value.length === 3 && (value[2] === 'heads' || value[2] === 'tails' || value[2] === 'turned')));

/** Does it say something that the number does not? */
export const hasWords = (coin: Coin): boolean => coin[0] !== NUMBERS[0] || coin[1] !== NUMBERS[1];
