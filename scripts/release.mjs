// The decisions of .github/workflows/release.yml. It never talks to GitHub: the workflow gives it the list of releases.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareVersions, isMain, isPrerelease, parseVersion, sections } from './shared.mjs';

/** The directory refuses these in the name, the id and the description. */
const REFUSED = ['obsidian', 'plugin'];

/**
 * @typedef {{ id: number, tag_name: string, draft: boolean }} Release as the API of GitHub gives it
 * @typedef {{ id: string, name: string, version: string, minAppVersion: string, description: string }} Manifest
 * @typedef {{ version: string, lockVersion?: string, manifest: Manifest, versions: Record<string, string>, changelog: string }} Project
 */

/** @param {string} root @returns {Project} */
export function readProject(root) {
  /** @param {string} file */
  const read = (file) => readFileSync(join(root, file), 'utf8');
  return {
    version: JSON.parse(read('package.json')).version,
    lockVersion: existsSync(join(root, 'package-lock.json')) ? JSON.parse(read('package-lock.json')).version : undefined,
    manifest: JSON.parse(read('manifest.json')),
    versions: JSON.parse(read('versions.json')),
    changelog: read('CHANGELOG.md'),
  };
}

/**
 * What the changelog says about a version, or an empty text.
 * @param {string} changelog @param {string} version
 */
export const notes = (changelog, version) => sections(changelog).find(({ name }) => name === version)?.text ?? '';

/**
 * Everything that stops a release, in words for who makes it.
 * @param {Project} project
 * @returns {string[]}
 */
export function problems({ version, lockVersion, manifest, versions, changelog }) {
  if (!parseVersion(version)) return [`package.json: "${version}" is not a version such as 1.2.3 or 1.2.3-beta.4.`];
  if (!parseVersion(manifest.version) || isPrerelease(manifest.version)) {
    return [`manifest.json: "${manifest.version}" is not a stable version such as 1.2.3.`];
  }

  const found = [];
  if (lockVersion !== undefined && lockVersion !== version) {
    found.push(`package-lock.json has ${lockVersion}, and package.json has ${version}.`);
  }
  if (isPrerelease(version)) {
    if (compareVersions(manifest.version, version) > 0) {
      found.push(`manifest.json has ${manifest.version}, which is newer than the pre-release ${version}.`);
    }
    if (version in versions) found.push(`versions.json has ${version}, and a pre-release does not go there.`);
  } else if (manifest.version !== version) {
    found.push(`manifest.json has ${manifest.version}, and package.json has ${version}.`);
  }

  const oldest = versions[manifest.version];
  if (oldest !== manifest.minAppVersion) {
    found.push(
      `versions.json has ${oldest ?? 'nothing'} for ${manifest.version}, and manifest.json asks for Obsidian ${manifest.minAppVersion}.`,
    );
  }
  for (const field of /** @type {const} */ (['name', 'id', 'description'])) {
    for (const word of REFUSED) {
      if (manifest[field].toLowerCase().includes(word)) {
        found.push(`manifest.json: the directory refuses the word "${word}" in the ${field}.`);
      }
    }
  }
  if (!notes(changelog, version)) found.push(`CHANGELOG.md has no text for ${version}.`);
  return found;
}

/**
 * Whether there is something to release. A draft waits for its owner: only a run by hand makes it again.
 * @param {{ version: string, releases: Release[], byHand: boolean, tag?: string, head?: string, taggedCommit?: string }} state
 * @returns {{ go: boolean, why: string }}
 */
export function plan({ version, releases, byHand, tag, head, taggedCommit }) {
  if (tag && tag !== version) throw new Error(`The tag is ${tag}, and package.json has ${version} there.`);
  const same = releases.filter(({ tag_name }) => tag_name === version);
  if (same.some(({ draft }) => !draft)) return { go: false, why: `${version} is already out.` };
  if (same.length && !byHand) {
    return { go: false, why: `${version} has a draft. Publish it on GitHub, or run this workflow by hand.` };
  }
  // GitHub would publish under the old commit what was built from this one.
  if (taggedCommit && taggedCommit !== head) {
    throw new Error(`The tag ${version} is on another commit. Run this workflow by hand with the tag, or move it.`);
  }
  return { go: true, why: `${version} will be released.` };
}

/** The options of `gh release create`. @param {string} version @param {boolean} draft */
export const createOptions = (version, draft) => [
  ...(isPrerelease(version) ? ['--prerelease', '--latest=false'] : []),
  ...(draft ? ['--draft'] : []),
];

/**
 * The manifest that goes in the release: the one of a pre-release has its own number, which main does not.
 * @param {Manifest} manifest @param {string} version
 */
export const releaseManifest = (manifest, version) => ({ ...manifest, version });

/**
 * The drafts to take away after a release: the earlier ones of the same version, and all the older ones once a stable
 * version is out. Drafts that have no version for a tag were made by hand, and stay.
 * @param {Release[]} releases as they were before it @param {string} version @param {boolean} draft
 */
export function staleDrafts(releases, version, draft) {
  const takesOlder = !draft && !isPrerelease(version);
  return releases.filter(
    (release) =>
      release.draft &&
      parseVersion(release.tag_name) !== undefined &&
      (release.tag_name === version || (takesOlder && compareVersions(release.tag_name, version) < 0)),
  );
}

/** The commit of a tag, or nothing. @param {string} root @param {string} ref */
function commitOf(root, ref) {
  try {
    const options = { cwd: root, encoding: /** @type {const} */ ('utf8'), stdio: /** @type {const} */ (['ignore', 'pipe', 'ignore']) };
    return execFileSync('git', ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], options).trim();
  } catch {
    return undefined;
  }
}

/** `gh api --paginate --slurp` gives a list of pages. @param {string} file @returns {Release[]} */
const readReleases = (file) => JSON.parse(readFileSync(file, 'utf8')).flat();

/**
 * @param {string[]} args @param {Record<string, string | undefined>} env @param {string} root
 * @returns {string} what to print
 */
function run([command, file], env, root) {
  const project = readProject(root);
  const { version } = project;
  const draft = env.DRAFT === 'true';
  const needsFile = () => {
    if (!file) throw new Error(`"${command}" needs the file with the list of releases.`);
    return file;
  };

  switch (command) {
    case 'check': {
      const found = problems(project);
      if (found.length) throw new Error(found.join('\n'));
      return `${version} can be released.`;
    }
    case 'plan': {
      const head = commitOf(root, 'HEAD');
      const { go, why } = plan({
        version,
        releases: readReleases(needsFile()),
        byHand: env.GITHUB_EVENT_NAME === 'workflow_dispatch',
        tag: env.TAG,
        head,
        taggedCommit: commitOf(root, `refs/tags/${version}`),
      });
      console.error(why);
      const options = createOptions(version, draft).join(' ');
      return [`go=${go}`, `version=${version}`, `commit=${head}`, `options=${options}`].join('\n');
    }
    case 'notes':
      return notes(project.changelog, version);
    case 'manifest':
      return JSON.stringify(releaseManifest(project.manifest, version), null, 2);
    case 'stale-drafts':
      return staleDrafts(readReleases(needsFile()), version, draft)
        .map(({ id }) => id)
        .join('\n');
    default:
      throw new Error('Use: release.mjs check | plan <releases.json> | notes | manifest | stale-drafts <releases.json>');
  }
}

if (isMain(import.meta.url)) {
  try {
    const text = run(process.argv.slice(2), process.env, process.cwd());
    if (text) console.log(text);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
