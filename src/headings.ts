/** The lines of a note, and the section under a heading. Pure. */
import { fenceReader } from './fence.ts';

/** A line without the `>` of a quote or a callout, where a table can be too. */
export const unquoted = (line: string): string => line.replace(/^(?:\s*>)+ ?/, '');

/** As Obsidian compares headings: the link to `Weapons: melee` is `[[Note#Weapons melee]]`. */
const plainHeading = (text: string): string => text.replace(/[!"#$%&()*+,.:;<=>?@^`{|}~/[\]\\\s]+/g, ' ').trim().toLowerCase();

/** The lines below the heading that a link names, up to the next one of its level; null when there is none. In `A#B`, B is a heading below A. */
export function sectionUnder(lines: readonly string[], name: string): { from: number; to: number } | null {
  const fenced = fenceReader();
  const headings: { line: number; level: number; text: string }[] = [];
  lines.forEach((line, i) => {
    const m = fenced(line) ? null : /^(#{1,6})\s([^]*)$/.exec(line);
    if (m) headings.push({ line: i, level: m[1].length, text: m[2].trim().replace(/(^|\s)#+$/, '').trim() });
  });
  const path = name.split('#').filter((part) => part.trim() !== '');
  /** The first heading after `at` that has no deeper level. */
  const endOf = (at: number) => {
    const end = headings.findIndex((heading, i) => i > at && heading.level <= headings[at].level);
    return end < 0 ? headings.length : end;
  };
  const find = (form: (text: string) => string): number => {
    let at = -1;
    for (const part of path) {
      const start = at;
      const end = at < 0 ? headings.length : endOf(at);
      at = headings.findIndex((heading, i) => i > start && i < end && form(heading.text) === form(part));
      if (at < 0) return -1;
    }
    return at;
  };
  const exact = find((text) => text.trim().toLowerCase());
  const at = exact >= 0 ? exact : find(plainHeading);
  return at < 0 ? null : { from: headings[at].line + 1, to: headings[endOf(at)]?.line ?? lines.length };
}
