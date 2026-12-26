import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test, type TestContext } from 'node:test';
import { compareVersions, parseVersion, sections } from '../scripts/shared.mjs';
import { nameSection, setVersion } from '../scripts/version.mjs';

const SCRIPT = resolve(import.meta.dirname, '../scripts/version.mjs');

const MANIFEST = `{
  "id": "tea-timer",
  "name": "Tea Timer",
  "version": "2.3.0",
  "minAppVersion": "1.6.0",
  "description": "Says when the tea is ready."
}
`;
const VERSIONS = `{
  "2.2.0": "1.5.0",
  "2.3.0": "1.6.0"
}
`;
const PENDING = '# Changelog\n\nWhat changed.\n\n## Unreleased\n\n- Green tea.\n\n## 2.3.0\n\n- Black tea.\n';

type Files = Record<'manifest.json' | 'versions.json' | 'CHANGELOG.md', string>;

/** A plugin in a temporary folder, and what its files have now. */
function project(t: TestContext, changelog: string, others: Partial<Files> = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tea-timer-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const before: Files = { 'manifest.json': MANIFEST, 'versions.json': VERSIONS, 'CHANGELOG.md': changelog, ...others };
  for (const [file, text] of Object.entries(before)) writeFileSync(join(root, file), text);
  const files = (): Files => ({
    'manifest.json': readFileSync(join(root, 'manifest.json'), 'utf8'),
    'versions.json': readFileSync(join(root, 'versions.json'), 'utf8'),
    'CHANGELOG.md': readFileSync(join(root, 'CHANGELOG.md'), 'utf8'),
  });
  return { root, before, files };
}

function runScript(root: string, version: string | undefined) {
  const env = { ...process.env, npm_package_version: version };
  return spawnSync(process.execPath, [SCRIPT], { cwd: root, env, encoding: 'utf8' });
}

test('a stable number goes to manifest.json and versions.json', (t) => {
  const { root, before, files } = project(t, PENDING);
  setVersion(root, '2.4.0');
  const after = files();
  assert.equal(after['manifest.json'], before['manifest.json'].replace('2.3.0', '2.4.0'));
  assert.deepEqual(JSON.parse(after['versions.json']), { '2.2.0': '1.5.0', '2.3.0': '1.6.0', '2.4.0': '1.6.0' });
});

test('a pre-release changes neither', (t) => {
  const { root, before, files } = project(t, PENDING);
  setVersion(root, '2.4.0-rc.1');
  const after = files();
  assert.equal(after['manifest.json'], before['manifest.json']);
  assert.equal(after['versions.json'], before['versions.json']);
});

test('files with Windows line endings keep them', (t) => {
  const crlf = (text: string) => text.replaceAll('\n', '\r\n');
  const { root, files } = project(t, crlf(PENDING), { 'manifest.json': crlf(MANIFEST), 'versions.json': crlf(VERSIONS) });
  setVersion(root, '2.4.0');
  const after = files();
  assert.equal(after['manifest.json'], crlf(MANIFEST.replace('2.3.0', '2.4.0')));
  assert.equal(after['CHANGELOG.md'], crlf(PENDING.replace('Unreleased', '2.4.0')));
  assert.doesNotMatch(after['versions.json'], /[^\r]\n/);
});

test('the pending section takes the name of the version, and nothing else changes', () => {
  assert.equal(nameSection(PENDING, '2.4.0'), PENDING.replace('Unreleased', '2.4.0'));
  assert.equal(nameSection(PENDING, '2.4.0-rc.1'), PENDING.replace('Unreleased', '2.4.0-rc.1'));
});

test('with no pending section, the last pre-release of the same version gives its own', () => {
  const log = (first: string) => `# Changelog\n\n## ${first}\n\n- White tea.\n\n## 2.4.0-rc.2\n\n- Red tea.\n`;
  assert.equal(nameSection(log('2.4.0-rc.10'), '2.4.0-rc.11'), log('2.4.0-rc.11'));
  assert.equal(nameSection(log('2.4.0-rc.10'), '2.4.0'), log('2.4.0'));
});

test('the pending section comes before the one of a pre-release', () => {
  const log = '## Unreleased\n\n- New.\n\n## 2.4.0-rc.1\n\n- Old.\n';
  assert.equal(nameSection(log, '2.4.0'), '## 2.4.0\n\n- New.\n\n## 2.4.0-rc.1\n\n- Old.\n');
});

test('with no section it stops', () => {
  const logs = {
    'nothing at all': '# Changelog\n',
    'only a stable one': '## 2.3.0\n\n- Black tea.\n',
    'a pre-release of another version': '## 2.5.0-rc.1\n\n- Later.\n',
    'a pre-release that is newer': '## 2.4.0-rc.9\n\n- Newer.\n',
    'the word in the text': '# Changelog\n\nWrite under `## Unreleased`.\n\n### Unreleased\n',
  };
  for (const [name, log] of Object.entries(logs)) {
    assert.throws(() => nameSection(log, '2.4.0-rc.2'), /Unreleased/, name);
  }
});

test('a section that already has the name stays, but not beside a pending one', () => {
  const log = '## 2.4.0\n\n- Done by hand.\n';
  assert.equal(nameSection(log, '2.4.0'), log);
  assert.throws(() => nameSection(`## Unreleased\n\n- More.\n\n${log}`, '2.4.0'), /also "Unreleased"/);
});

test('what is not a version is refused', () => {
  for (const version of ['v2.4.0', '2.4', '2.4.0.1', '02.4.0', '2.4.0-', '']) {
    assert.throws(() => nameSection(PENDING, version), /not a version/, version);
  }
});

test('the script, as npm runs it, with a stable number', (t) => {
  const { root, files } = project(t, PENDING);
  const result = runScript(root, '3.0.0');
  assert.equal(result.status, 0, result.stderr);
  const after = files();
  assert.equal(JSON.parse(after['manifest.json']).version, '3.0.0');
  assert.equal(JSON.parse(after['versions.json'])['3.0.0'], '1.6.0');
  assert.match(after['CHANGELOG.md'], /^## 3\.0\.0$/m);
});

test('the script, as npm runs it, with a pre-release', (t) => {
  const { root, before, files } = project(t, PENDING);
  const result = runScript(root, '3.0.0-beta.1');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(files(), { ...before, 'CHANGELOG.md': PENDING.replace('Unreleased', '3.0.0-beta.1') });
});

test('the script stops with no section, and leaves every file as it was', (t) => {
  const { root, before, files } = project(t, '# Changelog\n\n## 2.3.0\n\n- Black tea.\n');
  const result = runScript(root, '3.0.0');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unreleased/);
  assert.deepEqual(files(), before);
});

test('the script says how to run it when npm gives no number', (t) => {
  const { root, before, files } = project(t, PENDING);
  const result = runScript(root, undefined);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /npm version/);
  assert.deepEqual(files(), before);
});

test('versions have the order of semver', () => {
  const inOrder = [
    '0.9.9', '1.0.0-1', '1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-beta.2', '1.0.0-beta.11', '1.0.0', '1.0.1', '1.2.0',
    '1.10.0', '2.0.0-rc.1',
  ];
  for (const [i, a] of inOrder.entries()) {
    for (const [j, b] of inOrder.entries()) {
      assert.equal(Math.sign(compareVersions(a, b)), Math.sign(i - j), `${a} and ${b}`);
    }
  }
  assert.equal(parseVersion('1.0.0-beta.2')?.stable, '1.0.0');
  assert.equal(parseVersion('Unreleased'), undefined);
});

test('a section goes up to the next one, with its smaller headings', () => {
  const found = sections('# Log\n\n## 1.1.0\r\n\r\n### Added\r\n\r\n- One.\r\n\r\n## 1.0.0\n');
  assert.deepEqual(
    found.map(({ name, text }) => [name, text]),
    [
      ['1.1.0', '### Added\n\n- One.'],
      ['1.0.0', ''],
    ],
  );
});
