/**
 * The dice engines sit behind `src/dice/index.ts`. Nothing outside `src/dice/`
 * (that is, `main.ts` and the rest of `src/`) may import any other file in it,
 * so an engine can change or be replaced without touching the plugin.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '..');
const dice = join(root, 'src', 'dice');
const door = join(dice, 'index.ts');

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

/** The imports of `source` (a file at `file`) that reach into `src/dice/` anywhere but its door. */
function forbidden(file: string, source: string): string[] {
  return specifiers(source).filter((spec) => {
    if (!spec.startsWith('.')) return false;
    const target = resolve(dirname(file), spec);
    return (target === dice || target.startsWith(dice + sep)) && target !== door;
  });
}

/** `main.ts` and every `.ts` under `src/`, except `src/dice/`. */
function pluginFiles(): string[] {
  const files = [join(root, 'main.ts')];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (path === dice) continue;
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith('.ts')) files.push(path);
    }
  };
  walk(join(root, 'src'));
  return files;
}

test('the plugin only imports the dice engines through src/dice/index.ts', () => {
  const files = pluginFiles();
  assert.ok(files.length > 5, 'the plugin files were not found');
  const offences: string[] = [];
  for (const file of files) {
    for (const spec of forbidden(file, readFileSync(file, 'utf8'))) offences.push(`${relative(root, file)} imports ${spec}`);
  }
  assert.deepEqual(offences, []);
});

test('the check catches imports that bypass the door', () => {
  const file = join(root, 'src', 'inline.ts');
  const bad = [
    "import { tryRoll } from './dice/legacy/roll.ts';",
    "import type { Outcome } from './dice/types.ts';",
    "export { check } from './dice/other.ts';",
    "export * from './dice/legacy/notation.ts';",
    "import './dice/legacy/roll.ts';",
    "const m = await import('./dice/legacy/roll.ts');",
    "import {\n  roll,\n  check,\n} from './dice/legacy/roll.ts';",
    "import { x } from './dice/index';",
    "import { x } from './dice';",
  ];
  for (const source of bad) assert.equal(forbidden(file, source).length, 1, source);
  assert.equal(forbidden(join(root, 'main.ts'), "import { roll } from './src/dice/legacy/roll.ts';").length, 1);
  assert.equal(forbidden(join(root, 'src', 'locales', 'en.ts'), "import { x } from '../dice/legacy/roll.ts';").length, 1);
});

test('the check allows the door and everything else', () => {
  const file = join(root, 'src', 'inline.ts');
  assert.deepEqual(forbidden(file, "import { roll } from './dice/index.ts';"), []);
  assert.deepEqual(forbidden(file, "import type { Outcome } from './dice/index.ts';"), []);
  assert.deepEqual(forbidden(file, "export type { Outcome } from './dice/index.ts';"), []);
  assert.deepEqual(forbidden(file, "import { formatTotal } from './format.ts';"), []);
  assert.deepEqual(forbidden(file, "import { Plugin } from 'obsidian';"), []);
  assert.deepEqual(forbidden(join(root, 'main.ts'), "import { roll } from './src/dice/index.ts';"), []);
  // Files inside src/dice/ are not checked: they may import each other freely.
  assert.ok(!pluginFiles().some((file) => file.startsWith(dice + sep)));
});

/** Every `.ts` under `src/dice/`. */
function diceFiles(): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith('.ts')) files.push(path);
    }
  };
  walk(dice);
  return files;
}

test('nothing in src/dice/ imports a file outside it, or any package', () => {
  const files = diceFiles();
  assert.ok(files.length > 20, 'the engine files were not found');
  const offences: string[] = [];
  for (const file of files) {
    for (const spec of specifiers(readFileSync(file, 'utf8'))) {
      const inside = spec.startsWith('.') && (resolve(dirname(file), spec) + sep).startsWith(dice + sep);
      if (!inside) offences.push(`${relative(root, file)} imports ${spec}`);
    }
  }
  assert.deepEqual(offences, []);
});
