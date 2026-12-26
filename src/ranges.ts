/**
 * The first column of a table that is picked by a die: which numbers each row covers. Pure, so it runs under
 * plain Node.
 */

/** From, to. An open end is infinite: `19+` covers 19 and all above. */
export type Range = [number, number];

const NUMBER = String.raw`([-−+]?\d+)`;
const BETWEEN = new RegExp(`^${NUMBER}\\s*[-–—]\\s*${NUMBER}$`);
const FROM = new RegExp(`^(?:${NUMBER}\\s*\\+|(?:≥|>=)\\s*${NUMBER})$`);
const UP_TO = new RegExp(`^(?:≤|<=)\\s*${NUMBER}$`);
const ONE = new RegExp(`^${NUMBER}$`);
/** Does any of its numbers have a sign? */
const SIGNED = /(?:^|[-–—≥≤=])\s*[-−+]\s*\d/;

/** The number written; `00` is 100 where the die has 100 faces. */
function read(text: string, hundred: boolean): number {
  return hundred && /^0+$/.test(text) ? 100 : Number(text.replace('−', '-'));
}

/**
 * The numbers a cell covers: `5`, `2-3`, `19+`, `≥19`, `≤5`, and lists of them (`1, 3-5`). Null when any part of it
 * is something else. `hundred`: the die goes to 100, where `00` is 100. `signed`: a number can have a sign, as `-2`.
 */
export function readRanges(cell: string, hundred = false, signed = false): Range[] | null {
  // Bold or italic numbers are still numbers.
  const text = cell.replace(/[*_]/g, '').trim();
  if (text === '') return null;
  const out: Range[] = [];
  for (const raw of text.split(/[,;]/)) {
    const part = raw.trim();
    if (!signed && SIGNED.test(part)) return null;
    const between = BETWEEN.exec(part);
    const from = FROM.exec(part);
    const upTo = UP_TO.exec(part);
    const one = ONE.exec(part);
    if (between) out.push([read(between[1], hundred), read(between[2], hundred)]);
    else if (from) out.push([read(from[1] ?? from[2], hundred), Infinity]);
    else if (upTo) out.push([-Infinity, read(upTo[1], hundred)]);
    else if (one) out.push([read(one[1], hundred), read(one[1], hundred)]);
    else return null;
  }
  return out;
}

export function covers(ranges: readonly Range[], value: number): boolean {
  return ranges.some(([lo, hi]) => value >= lo && value <= hi);
}

/** The first number that two rows cover, or null. */
export function overlap(rows: readonly (readonly Range[])[]): number | null {
  const all = rows.flatMap((ranges, row) => ranges.filter(([lo, hi]) => lo <= hi).map(([lo, hi]) => ({ lo, hi, row })));
  all.sort((a, b) => a.lo - b.lo);
  let end = -Infinity;
  let owner = -1;
  let first = true;
  for (const { lo, hi, row } of all) {
    if (!first && lo <= end && row !== owner) return lo === -Infinity ? Math.min(hi, end) : lo;
    if (first || hi > end) {
      end = hi;
      owner = row;
    }
    first = false;
  }
  return null;
}
