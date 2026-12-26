/** Colors, from the text of a computed style. Pure. */

/** Red, green and blue, from 0 to 255. */
export type Color = readonly [number, number, number];

export function readColor(text: string): Color {
  const found = /(\d*\.?\d+(?:e-?\d+)?)[ ,]+(\d*\.?\d+(?:e-?\d+)?)[ ,]+(\d*\.?\d+(?:e-?\d+)?)/.exec(text);
  // Some themes give the color in another space (`color(srgb 0.5 0.3 1)`), from 0 to 1.
  const by = text.startsWith('color(') ? 255 : 1;
  return found ? [Number(found[1]) * by, Number(found[2]) * by, Number(found[3]) * by] : [120, 82, 238];
}

/** `#rrggbb`. */
export const hexColor = (text: string): Color => [1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16)) as unknown as Color;

/** The other way: `#rrggbb` of a color. */
export const hexText = (color: Color): string => `#${color.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

/** The place of a color in the wheel, in degrees; null for a gray, which is not near any color. */
function hueOf([r, g, b]: Color): number | null {
  const high = Math.max(r, g, b);
  const range = high - Math.min(r, g, b);
  if (range < 40) return null;
  return 60 * (high === r ? (g - b) / range : high === g ? 2 + (b - r) / range : 4 + (r - g) / range);
}

/** How far two colors have to be in the wheel to be told apart in a small die, in degrees. */
const APART = 45;

/** The first of `choices` that is not mistaken for any of these colors, or the last one. */
export function farFrom(colors: readonly Color[], choices: readonly Color[]): Color {
  const near = (a: number | null, b: number | null) => a !== null && b !== null && Math.abs(((a - b + 540) % 360) - 180) < APART;
  return choices.find((choice) => !colors.some((color) => near(hueOf(color), hueOf(choice)))) ?? choices[choices.length - 1];
}
