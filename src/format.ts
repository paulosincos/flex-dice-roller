/** How a rolled number is shown in the plugin; the breakdown is written by the dice engines. */
import type { ItemValue, Outcome, ResultItem } from 'dice-parsers';
import { t } from './i18n.ts';
import { symbolText } from './messages.ts';

export type Rounding = 'none' | 'round' | 'up' | 'down';

/** The total as shown: Dice Roller truncates to two decimals unless told to round. */
export function formatTotal(total: number, rounding: Rounding, signed = false): string {
  let n: number;
  switch (rounding) {
    case 'round':
      n = Math.round(total);
      break;
    case 'up':
      n = Math.ceil(total);
      break;
    case 'down':
      n = Math.floor(total);
      break;
    default:
      n = Math.trunc(total * 100) / 100;
  }
  if (Object.is(n, -0)) n = 0;
  return `${signed && n > 0 ? '+' : ''}${n}`;
}

export interface ValueOptions {
  rounding: Rounding;
  signed: boolean;
}

/** One value as text. Rounding and sign only touch numbers; an average is floored first. */
export function itemText(value: ItemValue, average: boolean, options: ValueOptions): string {
  switch (value.kind) {
    case 'number':
      return formatTotal(average ? Math.floor(value.value) : value.value, options.rounding, options.signed);
    case 'text':
      return value.text;
    case 'tally':
      // Nothing is left when every symbol cancels out, or no die was rolled.
      return value.items.length === 0 ? t('symbol.none') : value.items.map((item) => `${item.count} ${symbolText(item.symbol)}`).join(', ');
  }
}

/**
 * What goes between the results of a list: a comma, or a semicolon when a result
 * has several symbols itself (`2 Success, 1 Threat; Nothing`), so a reader can tell them apart.
 */
export function listSeparator(items: readonly ResultItem[]): string {
  return items.some((item) => item.value.kind === 'tally' && item.value.items.length > 1) ? '; ' : ', ';
}

/** The result as text; a list joins `label: value` (or just `value`) with commas. */
export function valueText(outcome: Outcome, options: ValueOptions): string {
  const value = outcome.value;
  if (value.kind !== 'list') return itemText(value, outcome.average, options);
  return value.items
    .map((item) => {
      const text = itemText(item.value, outcome.average, options);
      return item.label ? `${item.label}: ${text}` : text;
    })
    .join(listSeparator(value.items));
}
