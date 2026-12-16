/**
 * The dice engines are the package `dice-parsers` (`packages/dice-parsers/`).
 * Nothing in the plugin (`main.ts` and `src/`) may reach into it: it imports
 * the package by its name and nothing else, so the engines can change, or be
 * replaced by a package from the npm registry, without touching the plugin.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '..');
const engines = join(root, 'packages');
const PACKAGE = 'dice-parsers';

/** Every module specifier a source imports or re-exports, static or dynamic. */
function specifiers(source: string): string[] {
  const found: string[] = [];
  const patterns = [
    /\b(?:import|export)\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/g, // import x from '...', export * from '...'
    /\bimport\s*['"]([^'"]+)['"]/g, // import '...'
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g, // import('...')
    /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g, // require('...')
  ];
  for (const pattern of patterns) {
    for (let m = pattern.exec(source); m; m = pattern.exec(source)) found.push(m[1]);
  }
  return found;
}

/** The imports of `source` (a file at `file`) that reach into the package by a path, or by a file of it, and not by its name. */
function forbidden(file: string, source: string): string[] {
  return specifiers(source).filter((spec) => {
    if (spec.startsWith('.')) {
      const target = resolve(dirname(file), spec);
      return target === engines || target.startsWith(engines + sep);
    }
    return spec.startsWith(`${PACKAGE}/`) || (spec.includes(PACKAGE) && spec !== PACKAGE);
  });
}

/** `main.ts` and every `.ts` under `src/`. */
function pluginFiles(): string[] {
  const files = [join(root, 'main.ts')];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith('.ts')) files.push(path);
    }
  };
  walk(join(root, 'src'));
  return files;
}

test('the plugin only imports the dice engines through the name of the package', () => {
  const files = pluginFiles();
  assert.ok(files.length > 5, 'the plugin files were not found');
  const offences: string[] = [];
  for (const file of files) {
    for (const spec of forbidden(file, readFileSync(file, 'utf8'))) offences.push(`${relative(root, file)} imports ${spec}`);
  }
  assert.deepEqual(offences, []);
});

test('the check catches imports that bypass the name of the package', () => {
  const file = join(root, 'src', 'inline.ts');
  const bad = [
    "import { roll } from '../packages/dice-parsers/src/index.ts';",
    "import type { Outcome } from '../packages/dice-parsers/src/types.ts';",
    "export { check } from '../packages/dice-parsers';",
    "export * from '../packages/dice-parsers/src/roll20/parser.ts';",
    "import '../packages/dice-parsers/src/index.ts';",
    "const m = await import('../packages/dice-parsers/src/index.ts');",
    "import {\n  roll,\n  check,\n} from '../packages/dice-parsers/src/index.ts';",
    "import { roll } from 'dice-parsers/src/index.ts';",
    "import { roll } from 'dice-parsers/dist/index.js';",
    "import { roll } from 'node_modules/dice-parsers/src/index.ts';",
  ];
  for (const source of bad) assert.equal(forbidden(file, source).length, 1, source);
  assert.equal(forbidden(join(root, 'main.ts'), "import { roll } from './packages/dice-parsers/src/index.ts';").length, 1);
  assert.equal(forbidden(join(root, 'src', 'locales', 'en.ts'), "import { x } from '../../packages/dice-parsers/src/index.ts';").length, 1);
});

test('the check allows the name of the package and everything else', () => {
  const file = join(root, 'src', 'inline.ts');
  assert.deepEqual(forbidden(file, "import { roll } from 'dice-parsers';"), []);
  assert.deepEqual(forbidden(file, "import type { Outcome } from 'dice-parsers';"), []);
  assert.deepEqual(forbidden(file, "export type { Outcome } from 'dice-parsers';"), []);
  assert.deepEqual(forbidden(file, "import { formatTotal } from './format.ts';"), []);
  assert.deepEqual(forbidden(file, "import { Plugin } from 'obsidian';"), []);
  assert.deepEqual(forbidden(join(root, 'main.ts'), "import { roll } from 'dice-parsers';"), []);
  // The engines are not part of the plugin files.
  assert.ok(!pluginFiles().some((file) => file.startsWith(engines + sep)));
});
