/** A number as the plugin writes it. Pure. */

/** What happens to the decimals, by the name that the saved settings have. */
export type Rounding = 'none' | 'round' | 'up' | 'down';

/** At most two decimals, cut towards zero: 1.239 is 1.23. */
export function cutDecimals(n: number): number {
  if (Number.isInteger(n)) return n;
  // 0.7 + 0.1 is a little less than 0.8. A number this near to one of two decimals was meant to be that one.
  const near = Math.round(n * 100) / 100;
  const noise = Math.max(1e-9, Math.abs(n) * Number.EPSILON);
  // Adding 0 makes a minus zero a zero.
  return (Math.abs(near - n) <= noise ? near : Math.trunc(n * 100) / 100) + 0;
}

const ROUNDINGS: Readonly<Record<Rounding, (n: number) => number>> = { none: cutDecimals, round: Math.round, up: Math.ceil, down: Math.floor };

/** The number as text. `signed`: a positive one has its plus. */
export function numberText(n: number, rounding: Rounding, signed = false): string {
  const shown = ROUNDINGS[rounding](n);
  return signed && shown > 0 ? `+${shown}` : String(shown);
}
