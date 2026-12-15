/** How a rolled number is shown. It lives outside the dice engines: they and the plugin both use it. */
import type { ItemValue, Outcome } from './dice/index.ts';

/** A number as shown in a breakdown: whole numbers as is, others with at most two decimals. */
export function formatNumber(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 100) / 100);
}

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
      return value.items.map((item) => `${item.count} ${item.label}`).join(', ');
  }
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
    .join(', ');
}
