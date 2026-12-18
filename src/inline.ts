/**
 * Inline code such as `dice: 2d6+3|noform`: which codes are rolls, their
 * flags, where they sit in a note, and the text a `dice-mod:` code becomes.
 */
import { findLinks, isInlineRoll } from 'dice-parsers';
import type { Outcome } from 'dice-parsers';
import { t } from './i18n.ts';
import type { SelectableNotation } from './notation.ts';
import { valueText } from './format.ts';
import type { Rounding } from './format.ts';
import { noteTexts } from './messages.ts';
import { isRowsOfTable, splitFlags } from './table.ts';

export interface InlineRoll {
  /** `dice-mod:` writes its result into the note instead of staying a roll. */
  mod: boolean;
  /** The formula, flags removed. */
  formula: string;
  /** `|form` / `|noform`; null follows the setting. */
  showFormula: boolean | null;
  /** `|dice` / `|nodice`; null follows the setting. */
  showButton: boolean | null;
  /** `|avg`: the first result is the average. */
  average: boolean;
  /** `|none`: nothing until clicked. */
  none: boolean;
  /** `|text(...)`: shown instead of the result, which stays in the tooltip. */
  text: string | null;
  /** `|paren`: the formula follows the result in parentheses. */
  paren: boolean;
  /** `|round`, `|ceil`, `|floor`, `|noround`; null follows the setting. */
  rounding: Rounding | null;
  /** `|signed`: a plus sign before positive results. */
  signed: boolean | null;
  /** `|roll20` or `|diceroller`; `both` when the two are written (an error); null follows the setting. */
  notation: SelectableNotation | 'both' | null;
}

const PREFIX = /^dice(\+|-|-mod)?:\s*([\s\S]*?)\s*$/;
/** Dice Roller's link, tag and Dataview rollers: not dice, so left as code. A `[[...]]` is looked at apart (see `NOT_DICE_LINK`). */
const NOT_DICE = /\]\(|(^|[^\w])#[\p{L}\w/-]|\bdv\(/u;
/**
 * Dice Roller's table roller (`[[Note]]`, alone) and its `3d[[Note]]`: `parseTableRoll` says which of them is a
 * table, and the others stay code. Inside a formula, `[[...]]` is a table of the Roll20 notation,
 * or an inline roll (`[[2d6]]`, `1d[[2d4]]`), which is a dice roll like any other.
 */
const NOT_DICE_LINK = /^(?:\[\[([^[\]]*)\]\]|\d*d\[\[([^\]]*)\]\])$/;

/**
 * Is the formula only a table link, alone or after a number of rows (`3d`, or `3` before a block id)? Only the Roll20
 * notation has inline rolls: for the Dice Roller one, `[[2d6]]` is the table of a note named `2d6`, as in Dice Roller.
 */
function isTableLink(formula: string, roll20: boolean): boolean {
  if (isRowsOfTable(formula)) return true;
  const m = NOT_DICE_LINK.exec(formula);
  if (!m) return false;
  const inside = m[1] ?? m[2];
  return !roll20 || inside.includes('[') || !isInlineRoll(inside);
}

/** Is the formula a table link alone, which Dice Roller reads as a table even when the Roll20 notation rolls it (`[[2d6]]`)? */
export function isDiceRollerTable(formula: string): boolean {
  return isRowsOfTable(formula) || NOT_DICE_LINK.test(formula);
}

/** The formula with each `[[...]]` replaced by a space; a `#` inside one is a heading, not a tag. */
function withoutLinks(formula: string): string {
  let out = '';
  let from = 0;
  for (const link of findLinks(formula)) {
    out += formula.slice(from, link.start) + ' ';
    from = link.end;
  }
  return out + formula.slice(from);
}

/**
 * Reads the content of an inline code. Null when it is not a dice roll this
 * plugin handles; such codes stay plain code. Narrative dice (`2g1y`) are
 * rolls: which notation reads a formula is for `readingNotation` to say. `selected` is the notation of a formula
 * without a marker, which decides whether `[[2d6]]` is an inline roll or a table. A table
 * inside a formula (`1d6+[[Arms#Damage]]`) and an inline roll (`[[2d6]]d5`) are part of the roll.
 */
export function parseInline(code: string, selected: SelectableNotation = 'roll20'): InlineRoll | null {
  const m = code.match(PREFIX);
  if (!m) return null;
  let body = m[2];
  const result: InlineRoll = {
    mod: m[1] === '-mod',
    formula: '',
    showFormula: null,
    showButton: null,
    average: false,
    none: false,
    text: null,
    paren: false,
    rounding: null,
    signed: null,
    notation: null,
  };
  const text = body.match(/\|text\((.*?)\)/);
  if (text) {
    result.text = text[1];
    body = body.replace(text[0], '');
  }
  const [formula, ...flags] = splitFlags(body);
  for (const raw of flags) {
    const flag = raw.trim().toLowerCase();
    switch (flag) {
      case 'form':
      case 'noform':
        result.showFormula = flag === 'form';
        break;
      case 'dice':
      case 'nodice':
        result.showButton = flag === 'dice';
        break;
      case 'avg':
        result.average = true;
        break;
      case 'none':
        result.none = true;
        break;
      case 'paren':
        result.paren = true;
        break;
      case 'noparen':
        result.paren = false;
        break;
      case 'round':
        result.rounding = 'round';
        break;
      case 'ceil':
        result.rounding = 'up';
        break;
      case 'floor':
        result.rounding = 'down';
        break;
      case 'noround':
        result.rounding = 'none';
        break;
      case 'signed':
      case 'nosigned':
        result.signed = flag === 'signed';
        break;
      case 'roll20':
      case 'diceroller':
        result.notation = result.notation !== null && result.notation !== flag ? 'both' : flag;
        break;
      case 'render':
      case 'norender':
      case '':
        break;
      default:
        // A table column, block type or other roller option: not a dice roll.
        return null;
    }
  }
  result.formula = formula.trim();
  const roll20 = (result.notation === 'roll20' || result.notation === 'diceroller' ? result.notation : selected) === 'roll20';
  if (result.formula === '' || isTableLink(result.formula, roll20) || NOT_DICE.test(withoutLinks(result.formula))) return null;
  return result;
}

/**
 * A Markdown table needs `\|` for a pipe inside a cell, even inside inline
 * code, and Obsidian leaves the backslash in. Only that escape is removed:
 * everywhere else code is literal, so `\*` and `\\` stay as they are.
 */
export function unescapeCode(content: string): string {
  return content.replace(/\\\|/g, '|');
}

export interface CodeSpan {
  /** Offset of the opening backtick. */
  from: number;
  /** Offset just past the closing backtick. */
  to: number;
  /** The code between the backticks, as Markdown reads it. */
  content: string;
}

/**
 * The inline code spans of a Markdown note, outside fenced code blocks and
 * front matter, in order. Good enough to number identical rolls the same way
 * in the editor and in Reading view; the editor also checks its syntax tree.
 */
export function findInlineCode(text: string): CodeSpan[] {
  const spans: CodeSpan[] = [];
  const lines = text.split('\n');
  let offset = 0;
  let fence: { char: string; length: number } | null = null;
  /** Lines of the current paragraph, with their offsets; code can span lines but not paragraphs. */
  let paragraph: { start: number; text: string } | null = null;

  const flush = () => {
    if (paragraph) scanParagraph(paragraph.text, paragraph.start, spans);
    paragraph = null;
  };

  let i = 0;
  if (lines[0] === '---') {
    const end = lines.indexOf('---', 1);
    if (end > 0) {
      for (; i <= end; i++) offset += lines[i].length + 1;
    }
  }
  for (; i < lines.length; i++) {
    const line = lines[i];
    const open = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (fence) {
      const close = line.match(/^ {0,3}(`{3,}|~{3,})\s*$/);
      if (close && close[1][0] === fence.char && close[1].length >= fence.length) fence = null;
    } else if (open && !(open[1][0] === '`' && line.slice(open[0].length).includes('`'))) {
      flush();
      fence = { char: open[1][0], length: open[1].length };
    } else if (line.trim() === '') {
      flush();
    } else if (paragraph) {
      paragraph.text += '\n' + line;
    } else {
      paragraph = { start: offset, text: line };
    }
    offset += line.length + 1;
  }
  flush();
  return spans;
}

function scanParagraph(text: string, base: number, out: CodeSpan[]): void {
  let i = 0;
  while (i < text.length) {
    if (text[i] === '\\') {
      i += 2;
      continue;
    }
    if (text[i] !== '`') {
      i++;
      continue;
    }
    let run = 0;
    while (text[i + run] === '`') run++;
    const start = i;
    let j = i + run;
    let closed = -1;
    while (j < text.length) {
      if (text[j] !== '`') {
        j++;
        continue;
      }
      let r = 0;
      while (text[j + r] === '`') r++;
      if (r === run) {
        closed = j;
        break;
      }
      j += r;
    }
    if (closed === -1) {
      i = start + run;
      continue;
    }
    let content = text.slice(start + run, closed).replace(/\n/g, ' ');
    if (content.length > 2 && content.startsWith(' ') && content.endsWith(' ') && content.trim() !== '') content = content.slice(1, -1);
    out.push({ from: base + start, to: base + closed + run, content: unescapeCode(content) });
    i = closed + run;
  }
}

/** How many codes with the same content come before `index` in `spans`. */
export function occurrence(spans: CodeSpan[], index: number): number {
  let n = 0;
  for (let k = 0; k < index; k++) if (spans[k].content === spans[index].content) n++;
  return n;
}

/** The key a roll's result is remembered under: same note, same code, same place among its twins. */
export function rollKey(path: string, content: string, nth: number): string {
  return `${path}\u0000${content}\u0000${nth}`;
}

export interface DisplayOptions {
  rounding: Rounding;
  signed: boolean;
  showFormula: boolean;
}

/** The breakdown and its arrow, or nothing when the roll has no breakdown to show. */
function withBreakdown(breakdown: string, arrow: string): string {
  return breakdown === '' ? '' : breakdown + arrow;
}

/** Does the result have text in it (from a table cell, for one)? Such a text is Markdown, and is drawn as Markdown. */
export function hasText(outcome: Pick<Outcome, 'value'>): boolean {
  const value = outcome.value;
  return value.kind === 'text' || (value.kind === 'list' && value.items.some((item) => item.value.kind === 'text'));
}

/**
 * What is shown for a result, in three parts: what comes before the value (the formula and its rolls, plain text),
 * the value, and what comes after (the notes, plain text). `markdown`: the value is Markdown.
 */
export interface ResultParts {
  before: string;
  value: string;
  after: string;
  markdown: boolean;
}

/** The parts of the text a roll shows in the note. */
export function resultParts(roll: InlineRoll, outcome: Outcome, defaults: DisplayOptions): ResultParts {
  const value = totalText(roll, outcome, defaults);
  const after = outcome.notes.length > 0 ? ` - ${noteTexts(outcome).join(', ')}` : '';
  const showFormula = roll.showFormula ?? defaults.showFormula;
  const before = showFormula ? `${roll.formula} → ${withBreakdown(outcome.breakdown, ' → ')}` : '';
  return { before, value, after, markdown: hasText(outcome) };
}

/** The text a roll shows in the note. */
export function resultText(roll: InlineRoll, outcome: Outcome, defaults: DisplayOptions): string {
  const { before, value, after } = resultParts(roll, outcome, defaults);
  return before + value + after;
}

/** The total alone, rounded and signed by the roll's flags or the settings. */
export function totalText(roll: Pick<InlineRoll, 'rounding' | 'signed'>, outcome: Outcome, defaults: DisplayOptions): string {
  return valueText(outcome, { rounding: roll.rounding ?? defaults.rounding, signed: roll.signed ?? defaults.signed });
}

/**
 * Does a click show the average instead of rolling? `|avg` is only where a roll starts, so once there is a result
 * (`shown`) a click rolls the dice. Alt always gives the average, with the flag or without, as in Dice Roller.
 */
export function clickAverage(roll: Pick<InlineRoll, 'average'>, alt: boolean, shown: boolean): boolean {
  return alt || (roll.average && !shown);
}

/** The tooltip: the formula, then how it rolled. */
export function tooltipText(roll: InlineRoll, outcome: Outcome | null, defaults: DisplayOptions): string {
  if (!outcome) return t('tip.click', { formula: roll.formula });
  const total = totalText(roll, outcome, defaults);
  let lines: string[];
  if (outcome.breakdown === '') {
    // Nothing to show of the roll itself: the formula and the value.
    lines = [roll.formula, total];
  } else {
    const detail = outcome.average ? t('tip.average', { breakdown: outcome.breakdown }) : outcome.breakdown;
    lines = [roll.formula, roll.text !== null ? `${total} = ${detail}` : detail];
  }
  if (outcome.notes.length > 0) lines.push(noteTexts(outcome).join(', '));
  return lines.join('\n');
}

/**
 * What a `dice-mod:` code becomes, as Dice Roller writes it:
 * `3d100 + 12 -> [75, 20, 75] + 12 -> 182`, or just the total with `|noform`
 * or the setting off. Markdown characters in the breakdown are escaped so
 * `[...]` does not read as a link; a text that came from a table is written as it is,
 * so its links and emphasis keep working. `|` is always escaped, so a table cell holds.
 */
export function modReplacement(roll: InlineRoll, outcome: Outcome, defaults: DisplayOptions & { escape: boolean }): string {
  const total = totalText(roll, outcome, defaults);
  const showFormula = roll.showFormula ?? defaults.showFormula;
  const notes = outcome.notes.length > 0 ? ` - ${noteTexts(outcome).join(', ')}` : '';
  const before = showFormula ? `${roll.formula} -> ${withBreakdown(outcome.breakdown, ' -> ')}` : '';
  const escape = (text: string) => (defaults.escape ? text.replace(/([*[\]])/g, '\\$1') : text);
  const text = escape(before) + (hasText(outcome) ? total : escape(total)) + escape(notes);
  // A bare pipe would split a table cell, so it is always escaped.
  return text.replace(/\|/g, '\\|');
}

/**
 * Number fields of a note, for names in formulas: front matter `str: 3` and
 * Dataview-style inline fields `str:: 3` or `[str:: 3]`. Later ones win.
 */
export function noteFields(text: string): Map<string, number> {
  const fields = new Map<string, number>();
  const lines = text.split('\n');
  let i = 0;
  if (lines[0] === '---') {
    const end = lines.indexOf('---', 1);
    if (end > 0) {
      for (i = 1; i < end; i++) {
        const m = lines[i].match(/^([A-Za-z_][\w-]*)\s*:\s*(-?\d+(?:\.\d+)?)\s*$/);
        if (m) fields.set(m[1], Number(m[2]));
      }
      i = end + 1;
    }
  }
  const inline = /(?:^|\[|\()\s*([A-Za-z_][\w-]*)\s*::\s*(-?\d+(?:\.\d+)?)\s*(?=$|\]|\))/gm;
  const body = lines.slice(i).join('\n');
  for (let m = inline.exec(body); m; m = inline.exec(body)) fields.set(m[1], Number(m[2]));
  return fields;
}
