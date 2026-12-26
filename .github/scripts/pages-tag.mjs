// Prints the tag that the root of the site shows: the newest stable version that has the docs, or, when there is none,
// the newest pre-release that has them. It prints nothing when there is no such tag. `pages.yml` runs it.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** The file that says that a tag has the site. */
const SITE_FILE = 'docs/.vitepress/config.mjs';

const VERSION = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

/** The order of semver: below zero when `a` is older than `b`. */
export function compareTags(a, b) {
  const [x, y] = [VERSION.exec(a), VERSION.exec(b)];
  for (let i = 1; i <= 3; i++) if (x[i] !== y[i]) return Number(x[i]) - Number(y[i]);
  if (!x[4] || !y[4]) return (x[4] ? 0 : 1) - (y[4] ? 0 : 1);
  // `beta.10` is after `beta.9`.
  return x[4].localeCompare(y[4], 'en', { numeric: true });
}

/** `tags` in any order; `hasSite(tag)` says if that version has the site. */
export function pickTag(tags, hasSite) {
  const found = tags.filter((tag) => VERSION.test(tag) && hasSite(tag)).sort((a, b) => compareTags(b, a));
  return found.find((tag) => !tag.includes('-')) ?? found[0] ?? null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const has = (tag) => {
    try {
      git('cat-file', '-e', `${tag}:${SITE_FILE}`);
      return true;
    } catch {
      return false;
    }
  };
  const tag = pickTag(git('tag', '--list').split('\n').filter(Boolean), has);
  if (tag) console.log(tag);
}
