// Holds the docs to what the plugin does: each formula rolls, each link and image exists, and nothing is left out.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import test from 'node:test';

import { LANGUAGES, sidebarOf } from '../docs/.vitepress/languages.mjs';
import { slug } from '../docs/.vitepress/slug.mjs';
import { compareTags, pickTag } from '../.github/scripts/pages-tag.mjs';
import { readRollCode } from '../src/roll-code.ts';
import { takeTexts } from '../src/text-flags.ts';
import { readBlock } from '../src/block.ts';
import { splitKept } from '../src/keep.ts';
import { markerOf } from '../src/engine.ts';
import type { SelectableNotation } from '../src/engine.ts';
import en from '../src/locales/en.ts';
import es from '../src/locales/es.ts';
import ptBR from '../src/locales/pt-BR.ts';
import { formulaProblem } from '../src/notation.ts';
import { readTableCode } from '../src/table-code.ts';

const ROOT = resolve(import.meta.dirname, '..');
const read = (file: string) => readFileSync(join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
const docs = (readdirSync(join(ROOT, 'docs'), { recursive: true }) as string[])
  .map((file) => `docs/${file.replace(/\\/g, '/')}`)
  .filter((file) => file.endsWith('.md') && !/node_modules|\.vitepress/.test(file));
const readmes = readdirSync(ROOT).filter((file) => /^README.*\.md$/.test(file));
const pages = [...readmes, ...docs];

/** Each language of the docs: its folder, its README, and the words of the interface in it. */
const languages = [
  { folder: 'docs', readme: 'README.md', words: en },
  { folder: 'docs/pt-BR', readme: 'README.pt-BR.md', words: ptBR },
  { folder: 'docs/es', readme: 'README.es.md', words: es },
];
const [source, ...translations] = languages;
/** The pages of a folder, with no folder in their names. */
const pagesOf = (folder: string) => docs.filter((page) => dirname(page) === folder).map((page) => page.slice(folder.length + 1)).sort();
/** It is only in English: the other languages have a page that says so. */
const ONLY_ENGLISH = 'manual-checks.md';

/** Codes of the docs that are there to say that they are not read. */
const NOT_READ = new Set(['dice: dv(...)']);

test('every roll of the docs can be rolled', () => {
  let count = 0;
  for (const page of pages) {
    for (const line of read(page).split('\n')) {
      const inTable = /^\s*\|/.test(line);
      // A code can be inside a longer one, `` `dice: 1d20` ``, as an example of what to type.
      for (const [, code] of line.matchAll(/`((?:dice|dice-|dice\+|dice-mod): [^`]+)`/g)) {
        const text = splitKept(inTable ? code.replaceAll('\\|', '|') : code).code.replace(/\s*(?:→.*)?$/, '');
        if (NOT_READ.has(text)) continue;
        count++;
        if (readTableCode(takeTexts(text).rest, 'roll20')) continue;
        const roll = readRollCode(text);
        assert.ok(roll && roll.unknown === null, `${page}: ${text}`);
        const notation = roll.notation ?? 'roll20';
        assert.ok(notation !== 'conflict', `${page}: ${text}`);
        assert.equal(formulaProblem(roll.formula + (roll.notation === null ? '' : markerOf(notation)), 'roll20', (name) => /^[a-z_]+$/i.test(name) && !/^(?:repeat|each|wild)$/.test(name)), null, `${page}: ${text}`);
      }
    }
  }
  assert.ok(count > 60, String(count));
});

test('every line of the blocks of the docs can be rolled', () => {
  const blocks = pages.flatMap((page) => [...read(page).matchAll(/^```dice\n([\s\S]*?)^```$/gm)].map((found) => found[1]));
  assert.ok(blocks.length > 0);
  for (const line of blocks.flatMap(readBlock)) {
    assert.notEqual(line.kind, 'writes');
    if (line.kind !== 'roll' || readTableCode(takeTexts(line.code).rest, 'roll20')) continue;
    const roll = readRollCode(line.code);
    assert.ok(roll && roll.unknown === null && roll.notation !== 'conflict', line.text);
    assert.equal(formulaProblem(roll.formula + (roll.notation === null ? '' : markerOf(roll.notation)), 'roll20', () => false), null, line.text);
  }
});

test('the formulas of the notation page are read', () => {
  for (const { folder } of languages) {
    // Dice and math, modifiers and groups.
    const sections = read(`${folder}/notation.md`).split(/\n##+ /).slice(1, 4);
    let count = 0;
    for (const [, cell] of sections.join('\n').matchAll(/^\| (.+?) \| /gm)) {
      for (const [, formula] of cell.matchAll(/`([^`]*\d[^`]*)`/g)) {
        assert.equal(formulaProblem(formula, 'roll20'), null, `${folder}: ${formula}`);
        count++;
      }
    }
    assert.ok(count > 20, `${folder}: ${count}`);
  }
});

/** What a page and its translation have in common: its titles, its blocks, and the codes, links and images of each line. */
function shapeOf(file: string): string[] {
  let fence = false;
  return read(file).split('\n').flatMap((line, i, all) => {
    if (/^`{3,}/.test(line)) {
      fence = !fence;
      return ['fence'];
    }
    // The text of an example can be translated, but not how many lines it has.
    if (fence) return ['example'];
    // The line with the other languages, where each page has its own.
    if (/^(?:\*\*English\*\*|\[English\])/.test(line)) return ['languages'];
    if (line.trim() === '' && all[i - 1]?.trim() !== '') return [];
    const kind = /^(#+ |\| --- |\||- |\d+\. |<img | {2}- title:|)/.exec(line)?.[1] ?? '';
    const codes = [...line.matchAll(/(`+)(?!`)(.+?)(?<!`)\1(?!`)/g)].length;
    const links = [...line.matchAll(/\]\(([^)\s]+)\)/g)].map(([, link]) => link.replace(/#.*/, '#').replace(/^\.\.\/(?=images)/, './').replace(/^.*\/(?=[\w-]+\.md)/, '').replace(/(github\.io\/flex-dice-roller\/)[\w-]+\/$/, '$1'));
    return [`${kind}${codes} ${links.sort().join(' ')}`];
  });
}

test('each translation has the pages, titles, rows, codes and links of the English one', () => {
  const different: string[] = [];
  for (const { folder, readme } of translations) {
    assert.deepEqual(pagesOf(folder), pagesOf(source.folder), folder);
    const pairs = [[source.readme, readme], ...pagesOf(folder).filter((page) => page !== ONLY_ENGLISH).map((page) => [`docs/${page}`, `${folder}/${page}`])];
    for (const [english, translated] of pairs) {
      const [want, got] = [shapeOf(english), shapeOf(translated)];
      const at = want.findIndex((line, i) => line !== got[i]);
      if (at >= 0 || want.length !== got.length) different.push(`${translated}, part ${at}: "${got[at]}" and not "${want[at]}", after "${want[at - 1]}"`);
    }
  }
  assert.deepEqual(different, []);
});

/** The anchors of a page. */
function anchorsOf(file: string): Set<string> {
  const found = new Set<string>();
  for (const [, title] of read(file).replace(/^```[\s\S]*?^```/gm, '').matchAll(/^#{1,6} (.+)$/gm)) {
    const id = slug(title.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, ''));
    assert.ok(!found.has(id), `${file}: two headings with the anchor ${id}`);
    found.add(id);
  }
  return found;
}

test('every link and image of the docs goes to something that is there', () => {
  const anchors = new Map<string, Set<string>>();
  for (const page of [...pages, 'AGENTS.md', 'CONTRIBUTING.md', 'ROADMAP.md', 'IDEAS.md', 'CHANGELOG.md']) {
    const text = read(page).replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, '``');
    const targets = [...text.matchAll(/\]\(([^)\s]+)\)/g), ...text.matchAll(/(?:src|link): (\S+)/g), ...text.matchAll(/src="([^"]+)"/g)].map((m) => m[1]);
    for (const target of targets) {
      const ours = target.replace(/^https:\/\/github\.com\/paulosincos\/flex-dice-roller\/(?:blob|tree)\/main\//, () => `${relative(dirname(page), '.').replace(/\\/g, '/') || '.'}/`);
      if (/^https?:/.test(ours)) continue;
      const [path, anchor] = ours.split('#');
      // The home page has the addresses of the site: the pages with no ending, and the images from their folder.
      const file = path === '' ? page : path.startsWith('/') ? (path.endsWith('.png') || path.endsWith('.gif') ? `docs/images${path}` : `docs${path}.md`) : join(dirname(page), path).replace(/\\/g, '/');
      assert.ok(existsSync(join(ROOT, file)), `${page}: ${target}`);
      // A page of the site cannot go to a file out of its folder with a path of the repository.
      if (page.startsWith('docs/') && !target.startsWith('http')) assert.ok(file.startsWith('docs/'), `${page}: ${target} is not in the site`);
      if (anchor === undefined || !file.endsWith('.md')) continue;
      if (!anchors.has(file)) anchors.set(file, anchorsOf(file));
      assert.ok(anchors.get(file)?.has(anchor), `${page}: ${target}`);
    }
  }
});

test('the formulas of the notations of other programs are read by each one', () => {
  for (const { folder } of languages) {
    for (const [title, notation] of [['Avrae', 'avrae'], ['Foundry VTT', 'fvtt'], ['Rollem', 'rollem']] as [string, SelectableNotation][]) {
      const section = read(`${folder}/notation.md`).split(/\n##+ /).find((text) => text.startsWith(`${title}\n`)) ?? '';
      const formulas = [...section.matchAll(/^\| (`.*?`) \|/gm)].flatMap(([, cell]) => [...cell.matchAll(/`([^`]+)`/g)].map(([, formula]) => formula));
      assert.ok(formulas.length > 10, `${folder}, ${title}`);
      for (const formula of formulas) assert.equal(formulaProblem(formula, notation, () => true), null, `${folder}, ${title}: ${formula}`);
    }
  }
});

test('every command, setting and flag is in the docs, in each language', () => {
  for (const { folder, words } of languages) {
    const settings = read(`${folder}/settings.md`);
    for (const [key, text] of Object.entries(words)) {
      if (key.startsWith('command.') || /^setting\.\w+\.name$/.test(key) || ['setting.dice', 'setting.mod', 'setting.notes', 'setting.history', 'setting.diceroller', 'setting.formulas'].includes(key)) {
        assert.ok(settings.includes(text), `${folder}, ${key}: ${text}`);
      }
    }
    const flags = read(`${folder}/flags.md`);
    for (const flag of ['nodice', 'dice', 'form', 'noform', 'rolls', 'norolls', 'avg', 'none', 'text(', 'label(', 'coin(', 'signed', 'nosigned', 'round', 'ceil', 'floor', 'noround', 'paren', 'noparen', 'render', 'norender', 'avrae', 'basic', 'diceroller', 'fvtt', 'roll20', 'rollem', 'rpgdiceroller']) {
      assert.match(flags, new RegExp(`\\|${flag.replace('(', '\\(')}`), `${folder}: ${flag}`);
    }
  }
});

test('every page is in the menu of the site, in each language', () => {
  assert.deepEqual(LANGUAGES.map(({ folder }) => `docs/${folder}`.replace(/\/$/, '')), languages.map(({ folder }) => folder));
  for (const language of LANGUAGES) {
    const folder = `docs/${language.folder}`.replace(/\/$/, '');
    const links = sidebarOf(language).flatMap(({ items }) => items.map(({ link }: { link: string }) => `docs${link}.md`));
    assert.deepEqual(links.sort(), pagesOf(folder).filter((page) => page !== 'index.md').map((page) => `${folder}/${page}`));
    for (const { text, items } of sidebarOf(language)) for (const title of [text, ...items.map((item: { text: string }) => item.text)]) assert.ok(title, folder);
  }
});

test('the docs do not say in which beta of 1.0.0 something came', () => {
  for (const page of pages) assert.doesNotMatch(read(page), /1\.0\.0-beta|\bsince (?:0\.|1\.0)/i, page);
});

test('the root of the site is the newest stable version that has the docs, or the newest beta', () => {
  assert.equal(pickTag(['1.0.0-beta.9', '1.0.0-beta.10', '0.7.0', 'x'], (tag: string) => tag !== '0.7.0'), '1.0.0-beta.10');
  assert.equal(pickTag(['1.0.0-beta.10', '1.0.0', '1.1.0-beta.1'], () => true), '1.0.0');
  assert.equal(pickTag(['1.0.0-beta.10', '1.0.0'], () => false), null);
  assert.ok(compareTags('1.0.0-beta.2', '1.0.0-beta.10') < 0);
  assert.ok(compareTags('1.0.0', '1.0.0-beta.10') > 0);
});
