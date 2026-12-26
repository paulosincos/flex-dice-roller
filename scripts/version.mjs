// Run by `npm version`, after it changed package.json: takes the new number to the other files.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareVersions, isMain, isPrerelease, parseVersion, readVersion, sections } from './shared.mjs';

/**
 * The changelog with the pending section named after the new version.
 * @param {string} changelog @param {string} version
 */
export function nameSection(changelog, version) {
  const { stable } = readVersion(version);
  const all = sections(changelog);
  const named = all.some(({ name }) => name === version);
  const unreleased = all.find(({ name }) => name.toLowerCase() === 'unreleased');
  if (named && unreleased) throw new Error(`CHANGELOG.md has a section for ${version} and also "Unreleased".`);
  if (named) return changelog;

  const [lastPrerelease] = all
    .filter(({ name }) => parseVersion(name)?.stable === stable)
    .filter(({ name }) => isPrerelease(name) && compareVersions(name, version) < 0)
    .sort((a, b) => compareVersions(b.name, a.name));

  const pending = unreleased ?? lastPrerelease;
  if (!pending) {
    throw new Error(`CHANGELOG.md has no "## Unreleased" section, and none of an earlier pre-release of ${stable}.`);
  }
  return changelog.slice(0, pending.from) + version + changelog.slice(pending.to);
}

/** Keeps the line endings that the file had. @param {string} before @param {unknown} value */
function toJson(before, value) {
  const text = `${JSON.stringify(value, null, 2)}\n`;
  return before.includes('\r\n') ? text.replaceAll('\n', '\r\n') : text;
}

/** @param {string} root @param {string} version */
export function setVersion(root, version) {
  /** @param {string} file */
  const read = (file) => readFileSync(join(root, file), 'utf8');
  const changes = new Map([['CHANGELOG.md', nameSection(read('CHANGELOG.md'), version)]]);

  // Obsidian reads these two on the main branch, and offers to everyone what they say.
  if (!isPrerelease(version)) {
    const [manifest, versions] = [read('manifest.json'), read('versions.json')];
    const { minAppVersion } = JSON.parse(manifest);
    changes.set('manifest.json', toJson(manifest, { ...JSON.parse(manifest), version }));
    changes.set('versions.json', toJson(versions, { ...JSON.parse(versions), [version]: minAppVersion }));
  }

  // Only now, so that an error above leaves every file as it was.
  for (const [file, text] of changes) writeFileSync(join(root, file), text);
}

if (isMain(import.meta.url)) {
  try {
    const version = process.env.npm_package_version;
    if (!version) throw new Error('Run this with `npm version <x.y.z>`.');
    setVersion(process.cwd(), version);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
