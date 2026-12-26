import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test, type TestContext } from 'node:test';
import { buildRelease, bundledPackages, watch } from '../scripts/build.mjs';
import {
  createOptions, notes, plan, problems, releaseManifest, staleDrafts,
  type Project, type Release,
} from '../scripts/release.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const SCRIPT = join(ROOT, 'scripts/release.mjs');

const CHANGELOG = '# Changelog\n\n## 1.5.0\n\n- A bell.\n\n## 1.5.0-rc.2\n\n- A test bell.\n\n## 1.4.0\n\n- A clock.\n';

/** A project that can release 1.5.0, but for what a test changes. */
const stable = (changes: Partial<Project> = {}, manifest: Partial<Project['manifest']> = {}): Project => ({
  version: '1.5.0',
  lockVersion: '1.5.0',
  manifest: {
    id: 'tea-timer', name: 'Tea Timer', version: '1.5.0', minAppVersion: '1.6.0', description: 'Rings a bell.', ...manifest,
  },
  versions: { '1.4.0': '1.5.8', '1.5.0': '1.6.0' },
  changelog: CHANGELOG,
  ...changes,
});

/** The same for 1.5.0-rc.2, with 1.4.0 as the last stable one. */
const prerelease = (changes: Partial<Project> = {}, manifest: Partial<Project['manifest']> = {}): Project =>
  stable(
    { version: '1.5.0-rc.2', lockVersion: '1.5.0-rc.2', versions: { '1.4.0': '1.5.8' }, ...changes },
    { version: '1.4.0', minAppVersion: '1.5.8', ...manifest },
  );

let lastId = 0;
const out = (tag_name: string): Release => ({ id: ++lastId, tag_name, draft: false });
const draft = (tag_name: string): Release => ({ id: ++lastId, tag_name, draft: true });

function folder(t: TestContext, files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), 'tea-release-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  return root;
}

const projectFiles = (project: Project) => ({
  'package.json': JSON.stringify({ name: 'tea-timer', version: project.version }),
  'package-lock.json': JSON.stringify({ version: project.lockVersion }),
  'manifest.json': JSON.stringify(project.manifest),
  'versions.json': JSON.stringify(project.versions),
  'CHANGELOG.md': project.changelog,
});

function runScript(root: string, args: string[], env: Record<string, string> = {}) {
  const clean = { ...process.env, TAG: '', DRAFT: '', GITHUB_EVENT_NAME: '', ...env };
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd: root, env: clean, encoding: 'utf8' });
}

const plugin = {
  'package.json': '{ "name": "tea-timer" }',
  LICENSE: 'Tea License\nKeep this notice.\n',
  'main.ts': `import { Plugin } from 'obsidian';
import { EditorView } from '@codemirror/view';
import { readFileSync } from 'node:fs';
import { join } from 'path';
import { steep } from 'leaves';
import { minutes } from './src/minutes.ts';
export default class Tea extends Plugin {
  all = [EditorView, readFileSync, join, steep(), minutes ?? 3];
}`,
  'src/minutes.ts': 'export const minutes: number | undefined = Date.now();',
  'node_modules/leaves/package.json': '{ "name": "leaves", "main": "index.js" }',
  'node_modules/leaves/index.js': "exports.steep = () => 'leaves in water';",
  'node_modules/leaves/LICENSE.md': 'Leaves License */ 2020\r\n',
};

test('one bundle in CommonJS for ES2018, without what Obsidian gives', async (t) => {
  const root = folder(t, plugin);
  await buildRelease(root);
  const bundle = readFileSync(join(root, 'main.js'), 'utf8');
  const required = [...bundle.matchAll(/require\("([^"]+)"\)/g)].map(([, name]) => name).sort();
  assert.deepEqual(required, ['@codemirror/view', 'node:fs', 'obsidian', 'path']);
  assert.match(bundle, /module\.exports\s*=/);
  assert.match(bundle, /leaves in water/);
  assert.ok(!bundle.includes('??'), '?? is newer than ES2018');
});

test('the licenses are the first lines, and a release has no source map', async (t) => {
  const root = folder(t, plugin);
  await buildRelease(root);
  const bundle = readFileSync(join(root, 'main.js'), 'utf8');
  const comment = bundle.slice(0, bundle.indexOf('*/'));
  assert.ok(comment.startsWith('/*\ntea-timer\n\nTea License\nKeep this notice.\n'));
  assert.match(comment, /leaves\n\nLeaves License \* \/ 2020\n$/);
  assert.doesNotMatch(bundle, /sourceMappingURL/);
});

test('a package with no license does not go into a bundle', async (t) => {
  const { 'node_modules/leaves/LICENSE.md': _, ...files } = plugin;
  await assert.rejects(buildRelease(folder(t, files)), /leaves goes into main\.js, but it has no license/);
});

test('the packages are found in links and in packages of packages', () => {
  const inputs = [
    'src/a.ts', 'node_modules/one/x.js', 'node_modules/one/y.js', '../far/node_modules/@two/b/z.js',
    'node_modules/one/node_modules/three/index.js',
  ];
  assert.deepEqual(bundledPackages(inputs), [
    '../far/node_modules/@two/b', 'node_modules/one', 'node_modules/one/node_modules/three',
  ]);
});

test('for development, it builds at each change, with the source map', async (t) => {
  const root = folder(t, plugin);
  const built = () => {
    try {
      return readFileSync(join(root, 'main.js'), 'utf8');
    } catch {
      return '';
    }
  };
  const waitFor = async (text: string) => {
    const end = Date.now() + 20_000;
    while (!built().includes(text)) {
      assert.ok(Date.now() < end, `main.js never had ${text}`);
      await new Promise((done) => setTimeout(done, 50));
    }
  };
  const context = await watch(root);
  try {
    await waitFor('sourceMappingURL=data:');
    writeFileSync(join(root, 'src/minutes.ts'), "export const minutes = 'four and a half';");
    await waitFor('four and a half');
  } finally {
    await context.dispose();
  }
});

test('a version with no release goes, and one that is out does nothing', () => {
  const state = { version: '1.5.0', byHand: false, releases: [out('1.4.0'), out('1.5.0-rc.2'), draft('1.6.0')] };
  assert.equal(plan(state).go, true);
  assert.equal(plan({ ...state, byHand: true }).go, true);
  const done = { ...state, releases: [...state.releases, out('1.5.0')] };
  assert.equal(plan(done).go, false);
  assert.equal(plan({ ...done, byHand: true, tag: '1.5.0' }).go, false);
});

test('a draft waits for its owner, but a run by hand makes it again', () => {
  const state = { version: '1.5.0', releases: [draft('1.5.0')] };
  assert.deepEqual(plan({ ...state, byHand: false }).go, false);
  assert.match(plan({ ...state, byHand: false }).why, /draft/);
  assert.equal(plan({ ...state, byHand: true }).go, true);
});

test('a run by hand can make a draft', () => {
  assert.deepEqual(createOptions('1.5.0', true), ['--draft']);
  assert.deepEqual(createOptions('1.5.0', false), []);
});

test('a tag that does not agree stops it', () => {
  const state = { version: '1.5.0', releases: [], byHand: true, head: 'aaa' };
  assert.throws(() => plan({ ...state, tag: '1.4.0' }), /The tag is 1\.4\.0/);
  assert.throws(() => plan({ ...state, taggedCommit: 'bbb' }), /another commit/);
  assert.equal(plan({ ...state, tag: '1.5.0', taggedCommit: 'aaa' }).go, true);
});

test('nothing stops a project where everything agrees', () => {
  assert.deepEqual(problems(stable()), []);
  assert.deepEqual(problems(prerelease()), []);
  assert.deepEqual(problems(stable({ lockVersion: undefined })), []);
});

const stops: [string, Project, RegExp][] = [
  ['package.json has no version', stable({ version: 'v1.5' }), /"v1\.5" is not a version/],
  ['manifest.json has another number', stable({ version: '1.5.1', lockVersion: '1.5.1' }), /manifest\.json has 1\.5\.0/],
  ['manifest.json has a pre-release', stable({}, { version: '1.5.0-rc.1' }), /not a stable version/],
  ['manifest.json has the pre-release of package.json', prerelease({}, { version: '1.5.0-rc.2' }), /not a stable version/],
  ['manifest.json is newer than the pre-release', prerelease({}, { version: '1.5.0' }), /newer than the pre-release/],
  ['package-lock.json has another number', stable({ lockVersion: '1.4.0' }), /package-lock\.json has 1\.4\.0/],
  ['versions.json has another oldest version', stable({}, { minAppVersion: '1.7.0' }), /1\.6\.0 for 1\.5\.0.*1\.7\.0/],
  ['versions.json does not have the version', stable({ versions: {} }), /nothing for 1\.5\.0/],
  ['versions.json has another one for the last stable', prerelease({}, { minAppVersion: '1.7.0' }), /1\.5\.8 for 1\.4\.0/],
  ['versions.json has a pre-release', prerelease({ versions: { '1.4.0': '1.5.8', '1.5.0-rc.2': '1.5.8' } }), /does not go there/],
  ['the name has a refused word', stable({}, { name: 'Tea Plugin' }), /"plugin" in the name/],
  ['the id has a refused word', stable({}, { id: 'obsidian-tea' }), /"obsidian" in the id/],
  ['the description has a refused word', stable({}, { description: 'Tea for OBSIDIAN.' }), /"obsidian" in the description/],
  ['the changelog has no section', stable({ changelog: '## 1.4.0\n\n- A clock.\n' }), /no text for 1\.5\.0/],
  ['the changelog has an empty section', stable({ changelog: '## 1.5.0\n\n## 1.4.0\n\n- A clock.\n' }), /no text for 1\.5\.0/],
];
for (const [name, project, message] of stops) {
  test(`it stops when ${name}`, () => {
    const found = problems(project);
    assert.ok(found.some((problem) => message.test(problem)), `found: ${found.join(' | ')}`);
  });
}

test('the text is the one of the changelog, and only of that version', () => {
  assert.equal(notes(CHANGELOG, '1.5.0'), '- A bell.');
  assert.equal(notes(CHANGELOG, '1.5.0-rc.2'), '- A test bell.');
  assert.equal(notes(CHANGELOG, '1.5'), '');
});

test('a pre-release is marked, is not the latest, and its manifest has its own number', () => {
  assert.deepEqual(createOptions('1.5.0-rc.2', false), ['--prerelease', '--latest=false']);
  const { manifest } = prerelease();
  assert.deepEqual(releaseManifest(manifest, '1.5.0-rc.2'), { ...manifest, version: '1.5.0-rc.2' });
  assert.equal(manifest.version, '1.4.0');
});

test('a stable release takes away the older drafts, and only drafts', () => {
  const releases = [
    out('1.4.0'), draft('1.3.0'), draft('1.5.0-rc.2'), draft('1.5.0'), draft('1.6.0-rc.1'), draft('notes for later'),
    out('1.5.0-rc.1'),
  ];
  const tags = (version: string, asDraft: boolean) =>
    staleDrafts(releases, version, asDraft).map(({ tag_name }) => tag_name);
  assert.deepEqual(tags('1.5.0', false), ['1.3.0', '1.5.0-rc.2', '1.5.0']);
  assert.deepEqual(tags('1.5.0', true), ['1.5.0'], 'a draft only takes the place of its own earlier one');
  assert.deepEqual(tags('1.6.0-rc.1', false), ['1.6.0-rc.1'], 'a pre-release too');
});

test('the command line that the workflow uses', (t) => {
  const old = draft('1.3.0');
  const pages = JSON.stringify([[out('1.4.0')], [old]]);
  const root = folder(t, { ...projectFiles(prerelease()), 'releases.json': pages });

  assert.equal(runScript(root, ['check']).status, 0);
  assert.equal(runScript(root, ['notes']).stdout, '- A test bell.\n');
  assert.equal(JSON.parse(runScript(root, ['manifest']).stdout).version, '1.5.0-rc.2');
  assert.equal(runScript(root, ['stale-drafts', 'releases.json']).stdout, '');

  const planned = runScript(root, ['plan', 'releases.json'], { DRAFT: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch' });
  assert.equal(planned.status, 0, planned.stderr);
  assert.match(planned.stdout, /^go=true\nversion=1\.5\.0-rc\.2\n/);
  assert.match(planned.stdout, /^options=--prerelease --latest=false --draft$/m);
  const wrongTag = runScript(root, ['plan', 'releases.json'], { TAG: '1.4.0' });
  assert.equal(wrongTag.status, 1);
  assert.equal(wrongTag.stdout, '');

  const ready = folder(t, { ...projectFiles(stable()), 'releases.json': pages });
  assert.equal(runScript(ready, ['stale-drafts', 'releases.json']).stdout, `${old.id}\n`);
});

test('the command line says every problem at once, and fails', (t) => {
  const root = folder(t, projectFiles(stable({ changelog: '', versions: {} })));
  const result = runScript(root, ['check']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /versions\.json[^]*CHANGELOG\.md/);
  assert.equal(runScript(root, ['publish']).status, 1);
  assert.equal(runScript(root, ['plan']).status, 1);
});

// The workflows are read as text: no package here reads YAML.

const workflow = (name: string) =>
  readFileSync(join(ROOT, '.github/workflows', name), 'utf8').replaceAll('\r\n', '\n').replace(/^ *#.*\n/gm, '');

function jobsOf(text: string): Map<string, string> {
  const parts = text.slice(text.indexOf('\njobs:\n') + 7).split(/^ {2}(\w+):\n/m);
  return new Map(parts.flatMap((name, i) => (i % 2 ? [[name, parts[i + 1]] as const] : [])));
}
const stepsOf = (job: string) => job.slice(job.indexOf('    steps:\n')).split(/^ {6}- /m).slice(1);

/** The shell script of a step, or an empty text. */
const scriptOf = (step: string) => /(?:^|\n {8})run: ([^]*?)(?=\n {8}\S|\s*$)/.exec(step)?.[1] ?? '';

/** Each of these is a fact that a typo would break without a word. */
test('release 6 to 12: the workflows say what they should', () => {
  const ci = workflow('ci.yml');
  const release = workflow('release.yml');
  const ciJobs = jobsOf(ci);
  const jobs = jobsOf(release);
  const job = (name: string) => {
    const text = jobs.get(name);
    assert.ok(text, `the job ${name}`);
    return text;
  };
  const scripts = (text: string) => stepsOf(text).map(scriptOf).filter(Boolean).join('\n');

  for (const [name, text] of Object.entries({ ci, release })) {
    const count = (part: string) => text.split(part).length - 1;
    assert.ok(count('uses: actions/checkout@v4\n') > 0, name);
    assert.equal(count('persist-credentials: false\n'), count('actions/checkout@'), `${name}: a checkout keeps the token`);
    assert.equal(count("node-version: '22'\n"), count('uses: actions/setup-node@v4\n'), `${name}: Node 22`);
    assert.match(text, /^permissions:\n {2}contents: read\n\n/m, `${name}: only reads, unless a job says more`);
    for (const step of [...jobsOf(text).values()].flatMap(stepsOf)) {
      assert.ok(!scriptOf(step).includes('${{'), `${name}: an expression inside a script:\n${step}`);
    }
  }

  // 6
  assert.match(ci, /^on:\n {2}push:\n/m);
  assert.deepEqual([...ciJobs.keys()], ['plugin', 'docs']);
  for (const command of ['npm ci', 'npm run lint', 'npm run build', 'npm test']) {
    assert.ok(scripts(ciJobs.get('plugin') ?? '').split('\n').includes(command), command);
  }
  assert.match(ciJobs.get('docs') ?? '', /working-directory: docs\n[^]*- run: npm ci\n {6}- run: npm run build\n/);

  // 7
  assert.match(release, /push:\n {4}branches: \[main\]\n {4}paths: \[package\.json, manifest\.json\]\n/);
  assert.match(release, /workflow_dispatch:\n {4}inputs:\n {6}tag:\n[^]*\n {6}draft:\n[^]*?type: boolean\n/);
  assert.match(release, /^concurrency:\n {2}group: release\n {2}cancel-in-progress: false\n/m);
  assert.deepEqual([...jobs.keys()], ['plan', 'check', 'build', 'publish']);
  for (const name of ['check', 'build']) assert.match(job(name), /if: needs\.plan\.outputs\.go == 'true'\n/);

  for (const [input, times] of [['TAG: ${{ inputs.tag }}', 1], ['DRAFT: ${{ inputs.draft }}', 2]] as const) {
    assert.equal(release.split(`\n          ${input}\n`).length - 1, times, input);
  }
  assert.ok(job('plan').includes('ref: ${{ inputs.tag || github.sha }}\n'));
  for (const name of ['check', 'build', 'publish']) {
    assert.ok(job(name).includes('ref: ${{ needs.plan.outputs.commit }}\n'), `${name}: the commit that was planned`);
  }
  for (const output of ['go', 'version', 'commit', 'options']) {
    assert.ok(job('plan').includes(`      ${output}: \${{ steps.plan.outputs.${output} }}\n`), output);
  }

  // 8
  assert.match(job('publish'), /needs: \[plan, check, build\]\n/);
  assert.match(scripts(job('plan')), /release\.mjs plan [^]*release\.mjs check/);
  for (const command of ['npm run lint', 'npm test']) assert.ok(scripts(job('check')).includes(command), command);
  assert.match(
    scripts(job('check')),
    /for version in 0\.4\.1 0\.6\.0; do\n +rm -rf node_modules\/\.cache\n +npm install --no-save --legacy-peer-deps --ignore-scripts "eslint-plugin-obsidianmd@\$version"\n +npx eslint --config scripts\/review\.eslint\.config\.mjs \.\n/,
  );
  assert.ok(readFileSync(join(ROOT, 'scripts/review.eslint.config.mjs'), 'utf8').includes('configs.recommended'));

  // 9
  assert.match(scripts(job('build')), /^npm ci\nnpm run build\n/);
  assert.doesNotMatch(job('build'), /obsidianmd|npm install|cache:/);

  // 10
  for (const asset of ['main.js', 'styles.css', 'manifest.json']) {
    assert.match(job('publish'), new RegExp(`subject-path: \\|\\n(?: {12}\\S+\\n)*? {12}assets/${asset.replace('.', '\\.')}\\n`));
    assert.match(scripts(job('publish')), new RegExp(`gh release create "\\$VERSION" .*assets/${asset.replace('.', '\\.')} `));
  }
  assert.match(job('publish'), /uses: actions\/attest-build-provenance@v4\n/);
  assert.match(job('publish'), /permissions:\n {6}contents: write\n {6}id-token: write\n {6}attestations: write\n/);
  assert.match(scripts(job('publish')), /--notes-file release-notes\.md \$OPTIONS/);
  assert.ok(scripts(job('publish')).includes('release.mjs notes > release-notes.md'));

  // 11
  assert.match(scripts(job('publish')), /release\.mjs stale-drafts [^]*api --method DELETE "repos\/\$GITHUB_REPOSITORY\/releases\/\$id"/);
  for (const [name, text] of jobs) {
    if (/: write\n/.test(text)) assert.doesNotMatch(scripts(text), /\bnp[mx]\b/, `${name} can write, and runs packages`);
    for (const step of stepsOf(text).filter((one) => /github\.token|secrets\./.test(one))) {
      assert.match(scriptOf(step), /^(\|\n +)?(gh |while read)/, `${name}: the token is seen by more than gh`);
      assert.doesNotMatch(scriptOf(step), /\b(node|npm|npx)\b/, name);
    }
  }

  // 12
  const last = stepsOf(job('publish')).at(-1) ?? '';
  assert.match(scriptOf(last), /echo ".*https:\/\/community\.obsidian\.md\/plugins\//);
});

test('the scripts of package.json check the types before a release build', () => {
  const { scripts } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(scripts.build, 'tsc && node scripts/build.mjs release');
  assert.match(scripts.lint, /^eslint \. && tsc -p tests\/tsconfig\.json$/);
  assert.equal(scripts.version, 'node scripts/version.mjs && git add manifest.json versions.json CHANGELOG.md');
});
