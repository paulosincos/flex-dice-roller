/**
 * Which dice engine reads a formula, and the markers that say so. Pure, so it
 * runs under plain Node; the plugin reads the setting and the code.
 */
import { check } from 'dice-parsers';
import { t } from './i18n.ts';
import { unescapeCode } from './inline.ts';
import { checkText } from './messages.ts';
import { SEPARATOR } from './table.ts';

/** The engines a user can select in the settings or write as a marker (`|roll20`, `|diceroller`). */
export type SelectableEngine = 'roll20' | 'diceroller';

/** The engine of a new install, and of any saved value that is not an engine. */
export const DEFAULT_ENGINE: SelectableEngine = 'roll20';

/** The engine a saved setting holds. Anything that is not exactly one of the two engines is the default. */
export function readEngine(raw: unknown): SelectableEngine {
  return raw === 'roll20' || raw === 'diceroller' ? raw : DEFAULT_ENGINE;
}

/** The engine that reads a formula: its marker, or else the selected engine. */
export function effectiveEngine(marker: SelectableEngine | null, selected: SelectableEngine): SelectableEngine {
  return marker ?? selected;
}

/**
 * A typed formula with its engine marker taken off: `2d6|diceroller` is `2d6` and
 * `'diceroller'`. Case does not matter, an empty flag (`2d6|`) is ignored, and any
 * other flag is an error, because the display flags make no sense outside a note.
 */
export function splitFormula(text: string): { formula: string; flag: SelectableEngine | null } | { error: string } {
  const [formula, ...flags] = unescapeCode(text).split('|');
  if (formula.trim() === '') return { error: t('error.empty') };
  const found = new Set<SelectableEngine>();
  for (const raw of flags) {
    const flag = raw.trim();
    switch (flag.toLowerCase()) {
      case '':
        break;
      case 'roll20':
      case 'diceroller':
        found.add(flag.toLowerCase() as SelectableEngine);
        break;
      default:
        return { error: t('error.flagsHere', { flag }) };
    }
  }
  if (found.size > 1) return { error: t('error.bothEngines') };
  return { formula: formula.trim(), flag: [...found][0] ?? null };
}

/** The marker to write after a formula of `engine`, only when the selected engine would read it differently. */
export function flagFor(engine: SelectableEngine, selected: SelectableEngine): '|roll20' | '|diceroller' | '' {
  return engine === selected ? '' : `|${engine}`;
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
export function formulaProblem(text: string, selected: SelectableEngine): string | null {
  const split = splitFormula(text);
  if ('error' in split) return split.error;
  const checked = checkText(check(split.formula, { engine: effectiveEngine(split.flag, selected) }));
  return 'error' in checked ? checked.error : null;
}

/**
 * The inline code that "Insert roll" writes, backticks included: the formula, the
 * flag only when it is needed, and `\|` for the pipes when the line is in a table.
 */
export function insertRollCode(formula: string, engine: SelectableEngine, selected: SelectableEngine, lines: readonly string[], line: number): string {
  return escapeInTable(`\`dice: ${formula}${flagFor(engine, selected)}\``, lines, line);
}
