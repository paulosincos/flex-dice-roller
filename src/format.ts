/** How a rolled number is shown. It lives outside the dice engines: they and the plugin both use it. */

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
