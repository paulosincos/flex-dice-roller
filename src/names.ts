/** The name a saved formula has inside other formulas, suggested from the one on its button. Pure, so it runs under plain Node. */
import { isName } from 'diceglot';

/** `Ataque furtivo` gives `Ataque_furtivo`. With nothing that can be used, as in `攻撃`, it is `formula_1`. */
export function suggestName(label: string, taken: (name: string) => boolean): string {
  const word = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (isName(word) && !taken(word)) return word;
  const base = word !== '' && isName(`${word}_1`) ? word : 'formula';
  for (let n = base === word ? 2 : 1; ; n++) if (!taken(`${base}_${n}`)) return `${base}_${n}`;
}
