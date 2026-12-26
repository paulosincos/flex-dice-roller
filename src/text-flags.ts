/** The flags that have a text, such as `|label(Fighting (unarmed))`, and the capital that a phone writes. Pure. */
import { findLinks } from 'diceglot-roll20';

/** The code with `dice` in small letters: the keyboard of a phone writes a capital at the start of a line. */
export const lowerDice = (code: string): string => code.replace(/^Dice(?=(?:\+|-|-mod)?:)/, 'dice');

/** A flag that has a text, and where it ends. */
export interface TextFlag {
  name: 'text' | 'label' | 'coin';
  value: string;
  end: number;
}

/**
 * The flag with a text that starts at `at`, which is a `|`: `|label(Fighting (unarmed))`. The text ends at the parenthesis
 * that closes the first one. One that has no pair is written `\)` or `\(`; when nothing closes, the first `)` ends the text.
 */
export function textFlag(code: string, at: number): TextFlag | null {
  const start = /^\|\s*(text|label|coin)\(/i.exec(code.slice(at));
  if (!start) return null;
  const from = at + start[0].length;
  if (!code.includes(')', from)) return null;
  let depth = 1;
  let close = -1;
  for (let i = from; i < code.length && depth > 0; i++) {
    if (code[i] === '\\' && (code[i + 1] === '(' || code[i + 1] === ')')) i++;
    else if (code[i] === '(') depth++;
    else if (code[i] === ')') {
      depth--;
      if (close < 0 || depth === 0) close = i;
    }
  }
  if (close < 0) return null;
  return { name: start[1].toLowerCase() as TextFlag['name'], value: code.slice(from, close).replace(/\\([()])/g, '$1'), end: close + 1 };
}

/** A code without its flags that have a text, and these texts. Of two equal flags the last one counts, and an empty label is none. Only the flags of `names` are taken out. */
export function takeTexts(code: string, names: readonly TextFlag['name'][] = ['text', 'label', 'coin']): { rest: string; text: string | null; label: string | null; coin: string | null } {
  const found: Record<TextFlag['name'], string | null> = { text: null, label: null, coin: null };
  const links = new Map(findLinks(code).map((link) => [link.start, link.end]));
  let rest = '';
  let from = 0;
  let i = 0;
  while (i < code.length) {
    const flag = code[i] === '|' ? textFlag(code, i) : null;
    if (flag && names.includes(flag.name)) {
      found[flag.name] = flag.value;
      rest += code.slice(from, i);
      from = i = flag.end;
    } else i = links.get(i) ?? i + 1;
  }
  return { rest: rest + code.slice(from), text: found.text, label: found.label?.trim() || null, coin: found.coin };
}
