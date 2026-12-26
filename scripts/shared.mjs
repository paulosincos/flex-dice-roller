import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Whether a script was called by itself, and not imported. @param {string} url its `import.meta.url` */
export const isMain = (url) =>
  process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url));

const NUMBER = '(0|[1-9]\\d*)';
const VERSION = new RegExp(`^${NUMBER}\\.${NUMBER}\\.${NUMBER}(?:-([0-9a-z-]+(?:\\.[0-9a-z-]+)*))?$`, 'i');

/**
 * The parts of `1.2.3` or `1.2.3-beta.4`, or nothing for any other text.
 * @param {string} text
 */
export function parseVersion(text) {
  const match = VERSION.exec(text);
  if (!match) return undefined;
  const [, major, minor, patch, pre] = match;
  return { stable: `${major}.${minor}.${patch}`, core: [major, minor, patch].map(Number), pre: pre?.split('.') ?? [] };
}

/** @param {string} text */
export function readVersion(text) {
  const version = parseVersion(text);
  if (!version) throw new Error(`"${text}" is not a version such as 1.2.3 or 1.2.3-beta.4.`);
  return version;
}

/** @param {string} version */
export const isPrerelease = (version) => readVersion(version).pre.length > 0;

/** One part of a pre-release: numbers go by value and before words. @param {string} a @param {string} b */
function comparePart(a, b) {
  const [aIsNumber, bIsNumber] = [a, b].map((part) => /^\d+$/.test(part));
  if (aIsNumber && bIsNumber) return Number(a) - Number(b);
  if (aIsNumber !== bIsNumber) return aIsNumber ? -1 : 1;
  return a === b ? 0 : a < b ? -1 : 1;
}

/**
 * The order of semver: below zero when `a` is older. A pre-release is older than its stable version.
 * @param {string} a @param {string} b
 */
export function compareVersions(a, b) {
  const [left, right] = [readVersion(a), readVersion(b)];
  const byCore = left.core.map((number, i) => number - right.core[i]).find((difference) => difference !== 0);
  if (byCore !== undefined) return byCore;
  if (!left.pre.length || !right.pre.length) return right.pre.length - left.pre.length;

  const shared = Math.min(left.pre.length, right.pre.length);
  for (let i = 0; i < shared; i++) {
    const order = comparePart(left.pre[i], right.pre[i]);
    if (order !== 0) return order;
  }
  return left.pre.length - right.pre.length;
}

/**
 * The `## ` sections of a changelog. `from` and `to` are the place of the name, and `text` goes up to the next section.
 * @param {string} changelog
 */
export function sections(changelog) {
  const headings = [...changelog.matchAll(/^##[ \t]+(\S.*?)[ \t]*\r?$/gm)];
  return headings.map((heading, i) => {
    const from = heading.index + heading[0].indexOf(heading[1]);
    const end = headings[i + 1]?.index ?? changelog.length;
    return {
      name: heading[1],
      from,
      to: from + heading[1].length,
      text: changelog.slice(heading.index + heading[0].length, end).replaceAll('\r\n', '\n').trim(),
    };
  });
}
