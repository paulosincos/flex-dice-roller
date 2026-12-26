// Makes main.js: `node scripts/build.mjs` for a release, `node scripts/build.mjs dev` to watch.
import { readFileSync, readdirSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join, resolve } from 'node:path';
import esbuild from 'esbuild';
import { isMain } from './shared.mjs';

/** What Obsidian has at run time. */
export const PROVIDED = [
  'obsidian',
  'electron',
  '@codemirror/*',
  '@lezer/*',
  'node:*',
  ...builtinModules,
];

/** @param {string} root @returns {import('esbuild').BuildOptions} */
const baseOptions = (root) => ({
  absWorkingDir: root,
  entryPoints: ['main.ts'],
  outfile: 'main.js',
  bundle: true,
  format: 'cjs',
  target: 'es2018',
  charset: 'utf8',
  external: PROVIDED,
  logLevel: 'warning',
});

/**
 * The folders of the packages that ended up in a bundle, from the paths of its files.
 * @param {string[]} inputs
 */
export function bundledPackages(inputs) {
  const folders = inputs.map((path) => /^.*(?:^|\/)node_modules\/(?:@[^/]+\/)?[^/]+/.exec(path)?.[0]);
  return [...new Set(folders.filter((folder) => folder !== undefined))].sort();
}

/** @param {string} folder @param {string} name */
function licenseIn(folder, name) {
  const file = readdirSync(folder).find((entry) => /^licen[sc]e(\.(md|txt))?$/i.test(entry));
  if (!file) throw new Error(`${name} goes into main.js, but it has no license file.`);
  return readFileSync(join(folder, file), 'utf8').replace(/\r\n/g, '\n').trim();
}

/**
 * One comment with the license of the plugin and of each package in the bundle. Packages with the same text share it.
 * @param {string} root
 */
export async function licenseComment(root) {
  const { metafile } = await esbuild.build({ ...baseOptions(root), write: false, metafile: true });
  /** @type {Map<string, string[]>} */
  const names = new Map();
  /** @param {string} folder */
  const add = (folder) => {
    const { name } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
    const text = licenseIn(folder, name);
    names.set(text, [...(names.get(text) ?? []), name]);
  };
  add(root);
  for (const folder of bundledPackages(Object.keys(metafile.inputs))) add(resolve(root, folder));

  const parts = [...names].map(([text, owners]) => `${owners.join(', ')}\n\n${text}`);
  return `/*\n${parts.join('\n\n----\n\n').replaceAll('*/', '* /')}\n*/`;
}

/** Writes main.js once, small and with no source map. @param {string} root */
export async function buildRelease(root) {
  const banner = { js: await licenseComment(root) };
  return esbuild.build({ ...baseOptions(root), banner, minify: true, sourcemap: false, metafile: true });
}

/** Writes main.js now and at each change, with the source map inside it. @param {string} root */
export async function watch(root) {
  const banner = { js: await licenseComment(root) };
  const context = await esbuild.context({
    ...baseOptions(root),
    banner,
    sourcemap: 'inline',
    logLevel: 'info',
  });
  await context.watch();
  return context;
}

if (isMain(import.meta.url)) {
  const root = resolve(import.meta.dirname, '..');
  const mode = process.argv[2] ?? 'release';
  if (mode === 'dev') await watch(root);
  else if (mode === 'release') await buildRelease(root);
  else {
    console.error(`Unknown mode "${mode}": use "dev" or "release".`);
    process.exitCode = 1;
  }
}
