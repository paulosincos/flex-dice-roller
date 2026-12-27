import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { catalogOf, docsUrl, findLocale, LOCALES, setLocale, t } from '../src/i18n.ts';
import type { Locale, MessageKey, Messages } from '../src/i18n.ts';
import { LANGUAGES } from '../docs/.vitepress/languages.mjs';

const KEYS = Object.keys(catalogOf('en')) as MessageKey[];
const nothing = (): null => null;
const fails = (): never => {
  throw new Error('no storage');
};

/** Runs `body` with another `window`, and puts back what was there. */
function withWindow(value: unknown, body: () => void): void {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { value, configurable: true });
  try {
    body();
  } finally {
    if (before) Object.defineProperty(globalThis, 'window', before);
    else Reflect.deleteProperty(globalThis, 'window');
  }
}

/** Runs `body` with another text for a key of a language. */
function withText(locale: Locale, key: MessageKey, text: string, body: () => void): void {
  const catalog = catalogOf(locale) as Messages;
  const before = catalog[key];
  catalog[key] = text;
  try {
    body();
  } finally {
    catalog[key] = before;
  }
}

afterEach(() => setLocale('en'));

test('there are nine languages, with the same keys', () => {
  assert.deepEqual([...LOCALES].sort(), ['de', 'en', 'es', 'fr', 'ja', 'ko', 'pt-BR', 'ru', 'zh']);
  for (const locale of LOCALES) assert.deepEqual(Object.keys(catalogOf(locale)).sort(), [...KEYS].sort(), locale);
});

test('a language that lacks a key, or has one more, does not compile', () => {
  // @ts-expect-error: all the other keys are missing
  const short: Messages = { 'dialog.coin': 'Moneda' };
  const { 'dialog.coin': coin, ...others } = catalogOf('es');
  // @ts-expect-error: one key is missing
  const almost: Messages = others;
  // @ts-expect-error: no text has this key
  const more: Messages = { ...others, 'dialog.coin': coin, 'dialog.noSuchKey': '' };
  assert.ok(short && almost && more);
});

test('each language has its own texts', () => {
  const seen = new Set(LOCALES.map((locale) => {
    setLocale(locale);
    return t('command.roll');
  }));
  assert.equal(seen.size, LOCALES.length);
});

test('the names of the English text are asked for by the type', () => {
  assert.equal(t('dialog.add', { what: 'Hope' }), 'Add Hope');
  assert.equal(t('dialog.upgrade', { from: 'a', to: 'b' }), 'Upgrade: a to b');
  // Only for the compiler: nothing calls it.
  const wrong = () => [
    // @ts-expect-error: the value is missing
    t('dialog.add'),
    // @ts-expect-error: one of the two is missing
    t('dialog.upgrade', { from: 'a' }),
    // @ts-expect-error: another name
    t('dialog.add', { which: 'Hope' }),
    // @ts-expect-error: one name too many
    t('dialog.add', { what: 'Hope', which: 'Fear' }),
    // @ts-expect-error: not a text or a number
    t('dialog.add', { what: null }),
    // @ts-expect-error: a text with no names takes no values
    t('dialog.coin', {}),
    // @ts-expect-error: no text has this key
    t('dialog.noSuchKey'),
  ];
  assert.equal(typeof wrong, 'function');
});

test('a pair of braces around only a space is text', () => {
  assert.equal(t('rule.place.group'), 'Inside a group { }');
  // @ts-expect-error: so it takes no values
  const wrong = () => t('rule.place.group', { ' ': 'x' });
  assert.equal(typeof wrong, 'function');
});

test('the choice is in the local storage of the window', () => {
  const asked: string[] = [];
  const localStorage = { getItem: (key: string) => (asked.push(key), 'ko') };
  withWindow({ localStorage, navigator: { language: 'fr' } }, () => assert.equal(findLocale(), 'ko'));
  assert.deepEqual(asked, ['language']);
});

test('with no choice, the window says the language of the system', () => {
  withWindow({ localStorage: { getItem: () => null }, navigator: { language: 'fr-CA' } }, () => assert.equal(findLocale(), 'fr'));
});

test('the exact code of the system, or else the part before the region', () => {
  const cases: [string, Locale][] = [['ru', 'ru'], ['pt-BR', 'pt-BR'], ['de-AT', 'de'], ['es-419', 'es'], ['en-GB', 'en'], ['zh-CN', 'zh'], ['zh', 'zh'], ['pt', 'en'], ['pt-PT', 'en'], ['it-IT', 'en'], ['den', 'en'], ['', 'en']];
  for (const [system, expected] of cases) assert.equal(findLocale(nothing, () => system), expected, system);
  assert.equal(findLocale(() => '', () => 'ja'), 'ja', 'an empty choice is none');
});

test('zh-TW is not zh', () => {
  assert.equal(findLocale(nothing, () => 'zh-TW'), 'en');
  assert.equal(findLocale(nothing, () => 'ZH-tw'), 'en');
  assert.equal(findLocale(() => 'zh-TW', () => 'zh'), 'en');
});

test('the case of the letters does not matter', () => {
  assert.equal(findLocale(() => 'PT-br', () => 'en'), 'pt-BR');
  assert.equal(findLocale(() => 'JA', () => 'en'), 'ja');
  assert.equal(findLocale(nothing, () => 'pt-br'), 'pt-BR');
  assert.equal(findLocale(nothing, () => 'DE-at'), 'de');
});

test('a choice that we do not have is English, and not the language of the system', () => {
  for (const choice of ['it', 'pt', 'xx-YY', 'constructor']) assert.equal(findLocale(() => choice, () => 'fr'), 'en', choice);
});

test('any failure is English', () => {
  assert.equal(findLocale(fails, () => 'fr'), 'en');
  assert.equal(findLocale(nothing, fails), 'en');
  assert.equal(findLocale(nothing, () => undefined as unknown as string), 'en');
  assert.equal(findLocale(() => 7 as unknown as string, () => 'fr'), 'en');
  withWindow(undefined, () => assert.equal(findLocale(), 'en'));
  withWindow({ localStorage: { getItem: fails }, navigator: { language: 'fr' } }, () => assert.equal(findLocale(), 'en'));
});

test('the values go in as they are, in one pass', () => {
  assert.equal(t('dialog.upgrade', { from: '{to}', to: '{from}' }), 'Upgrade: {to} to {from}');
  for (const value of ['$&', '$1', '$$', '$`', '\\1', '{', '{ }', '']) assert.equal(t('dialog.add', { what: value }), `Add ${value}`);
  assert.equal(t('notice.imported', { count: 0 }), 'Saved formulas imported: 0.');
});

test('a name that is there twice gets its value twice', () => {
  withText('de', 'dialog.add', '{what}, {what}!', () => {
    setLocale('de');
    assert.equal(t('dialog.add', { what: 'x' }), 'x, x!');
  });
});

test('an unknown name stays as it is', () => {
  withText('de', 'dialog.add', '{what} {other} {toString} {constructor} {', () => {
    setLocale('de');
    assert.equal(t('dialog.add', { what: 'x' }), 'x {other} {toString} {constructor} {');
  });
});

test('an empty translation shows the English text', () => {
  withText('fr', 'dialog.add', '', () => {
    setLocale('fr');
    assert.equal(t('dialog.add', { what: 'x' }), 'Add x');
  });
});

test('the docs open in the language of the reader, or in English', () => {
  const site = 'https://paulosincos.github.io/flex-dice-roller/';
  const own = LANGUAGES.map(({ folder }: { folder: string }) => folder);
  for (const locale of LOCALES) assert.equal(docsUrl(locale), own.includes(locale) ? `${site}${locale}/` : site, locale);
});

test('no language has a blank text', () => {
  for (const locale of LOCALES) assert.deepEqual(KEYS.filter((key) => catalogOf(locale)[key].trim() === ''), [], locale);
});

test('every language has the names in braces of the English text', () => {
  const names = (text: string): string[] => [...new Set(text.match(/\{[^{}]*\}/g))].sort();
  for (const locale of LOCALES) {
    for (const key of KEYS) assert.deepEqual(names(catalogOf(locale)[key]), names(catalogOf('en')[key]), `${locale} ${key}`);
  }
});
