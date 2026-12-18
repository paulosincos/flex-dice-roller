/**
 * The dice engine is the npm package `diceglot`. The plugin (`main.ts` and
 * `src/`) imports it by its name and nothing else, never a file inside it, so
 * a new version of the engine cannot break the plugin by moving a file.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '..');
const PACKAGE = 'diceglot';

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

/** The imports of `source` that name a file of the package, and not the package. */
function forbidden(source: string): string[] {
  return specifiers(source).filter((spec) => spec !== PACKAGE && spec.split('/').includes(PACKAGE));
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

test('the plugin only imports the dice engine through the name of the package', () => {
  const files = pluginFiles();
  assert.ok(files.length > 5, 'the plugin files were not found');
  const offences: string[] = [];
  for (const file of files) {
    for (const spec of forbidden(readFileSync(file, 'utf8'))) offences.push(`${relative(root, file)} imports ${spec}`);
  }
  assert.deepEqual(offences, []);
});

test('the check catches imports that bypass the name of the package', () => {
  const bad = [
    "import { roll } from 'diceglot/dist/index.js';",
    "import type { Outcome } from 'diceglot/dist/types.js';",
    "export * from '../node_modules/diceglot/dist/index.js';",
    "import '../node_modules/diceglot/dist/index.js';",
    "const m = await import('diceglot/dist/index.js');",
    "import {\n  roll,\n  check,\n} from 'diceglot/dist/index.js';",
  ];
  for (const source of bad) assert.equal(forbidden(source).length, 1, source);
});

test('the check allows the name of the package and everything else', () => {
  assert.deepEqual(forbidden("import { roll } from 'diceglot';"), []);
  assert.deepEqual(forbidden("import type { Outcome } from 'diceglot';"), []);
  assert.deepEqual(forbidden("import { formatTotal } from './format.ts';"), []);
  assert.deepEqual(forbidden("import { Plugin } from 'obsidian';"), []);
});
