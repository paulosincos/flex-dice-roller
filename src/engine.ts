/**
 * Which dice engine reads a formula, and the flags that say so. Pure, so it
 * runs under plain Node; the plugin reads the setting and the code.
 */
import { check } from 'dice-parsers';
import type { Engine } from 'dice-parsers';
import { t } from './i18n.ts';
import { unescapeCode } from './inline.ts';
import { checkText } from './messages.ts';
import { SEPARATOR } from './table.ts';

/** The engine that reads a formula: its flag, or else the "Legacy mode" setting. */
export function effectiveEngine(flag: Engine | null, legacyMode: boolean): Engine {
  return flag ?? (legacyMode ? 'diceroller' : 'roll20');
}

/**
 * A typed formula with its engine flag taken off: `2d6|legacy` is `2d6` and
 * `'diceroller'`. Case does not matter, an empty flag (`2d6|`) is ignored, and any
 * other flag is an error, because the display flags make no sense outside a note.
 */
export function splitFormula(text: string): { formula: string; flag: Engine | null } | { error: string } {
  const [formula, ...flags] = unescapeCode(text).split('|');
  if (formula.trim() === '') return { error: t('error.empty') };
  let legacy = false;
  let modern = false;
  for (const raw of flags) {
    const flag = raw.trim();
    switch (flag.toLowerCase()) {
      case '':
        break;
      case 'legacy':
        legacy = true;
        break;
      case 'nolegacy':
        modern = true;
        break;
      default:
        return { error: t('error.flagsHere', { flag }) };
    }
  }
  if (legacy && modern) return { error: t('error.bothEngines') };
  return { formula: formula.trim(), flag: legacy ? 'diceroller' : modern ? 'roll20' : null };
}

/** The flag to write after a formula of `engine`, only when the setting alone would read it differently. */
export function flagFor(engine: Engine, legacyMode: boolean): '|legacy' | '|nolegacy' | '' {
  if (engine === 'diceroller') return '|legacy';
  return legacyMode ? '|nolegacy' : '';
}

/** Is line `line` part of a Markdown table: a run of lines with `|` whose second line is the separator? */
function inTable(lines: readonly string[], line: number): boolean {
  if (line < 0 || line >= lines.length || !lines[line].includes('|')) return false;
  let start = line;
  while (start > 0 && lines[start - 1].includes('|')) start--;
  const second = lines[start + 1];
  return second !== undefined && second.includes('|') && second.includes('-') && SEPARATOR.test(second);
}

/** In a table, a `|` in code must be `\|` or it splits the cell; one already escaped stays as it is. */
export function escapeInTable(code: string, lines: readonly string[], line: number): string {
  return inTable(lines, line) ? code.replace(/\\?\|/g, '\\|') : code;
}

/** What is wrong with a typed or saved formula (flags included), read by its own engine; null when it is fine. */
export function formulaProblem(text: string, legacyMode: boolean): string | null {
  const split = splitFormula(text);
  if ('error' in split) return split.error;
  const checked = checkText(check(split.formula, { engine: effectiveEngine(split.flag, legacyMode) }));
  return 'error' in checked ? checked.error : null;
}

/**
 * The inline code that "Insert roll" writes, backticks included: the formula, the
 * flag only when it is needed, and `\|` for the pipes when the line is in a table.
 */
export function insertRollCode(formula: string, engine: Engine, legacyMode: boolean, lines: readonly string[], line: number): string {
  return escapeInTable(`\`dice: ${formula}${flagFor(engine, legacyMode)}\``, lines, line);
}
