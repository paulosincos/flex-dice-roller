/** The texts of the plugin, in the language of the reader. */
import de from './locales/de.ts';
import en from './locales/en.ts';
import es from './locales/es.ts';
import fr from './locales/fr.ts';
import ja from './locales/ja.ts';
import ko from './locales/ko.ts';
import ptBR from './locales/pt-BR.ts';
import ru from './locales/ru.ts';
import zh from './locales/zh.ts';

export type MessageKey = keyof typeof en;
/** What a language has to have: a text for each key, and no other key. */
export type Messages = Record<MessageKey, string>;

const CATALOGS = { en, zh, ja, ko, es, de, fr, 'pt-BR': ptBR, ru };

export type Locale = keyof typeof CATALOGS;
export const LOCALES = Object.keys(CATALOGS) as readonly Locale[];

export const catalogOf = (locale: Locale): Readonly<Messages> => CATALOGS[locale];

/** The names between braces in a text. `{ }` is not one: it is how a group of dice is written. */
type NamesIn<Text extends string> = Text extends `${string}{${infer Name}}${infer Rest}` ? Exclude<Name, ' '> | NamesIn<Rest> : never;

/** What comes after the key: a value for each name of the English text, or nothing when it has none. */
type ValuesFor<Key extends MessageKey> = [NamesIn<(typeof en)[Key]>] extends [never] ? [] : [values: Record<NamesIn<(typeof en)[Key]>, string | number>];

/** The text of `key`, with its values in place. A name with no value stays as it is written. */
export function t<Key extends MessageKey>(key: Key, ...[values]: ValuesFor<Key>): string {
  const given = new Map<string, string | number>(Object.entries(values ?? {}));
  return (texts[key] || en[key]).replace(/\{([^{}]+)\}/g, (written, name: string) => String(given.get(name) ?? written));
}

// In a constant, because a lint rule of Obsidian asks for `getLanguage` here, which the oldest app we take does not have.
const LANGUAGE_KEY = 'language';
const chosenInApp = (): string | null => window.localStorage.getItem(LANGUAGE_KEY);
const ofSystem = (): string => window.navigator.language;

const localeCalled = (code: string): Locale | undefined => LOCALES.find((locale) => locale.toLowerCase() === code);

/** The language for a system: `de-AT` reads the `de` one, but `zh` is Simplified Chinese, which is not what `zh-TW` reads. */
function localeForSystem(code: string): Locale | undefined {
  return localeCalled(code) ?? (code === 'zh-tw' ? undefined : localeCalled(code.split('-')[0]));
}

/** The language to show: the one chosen in the app, or else the one of the system. English when we do not have it, or when it cannot be read. */
export function findLocale(chosen: () => string | null = chosenInApp, system: () => string = ofSystem): Locale {
  try {
    const choice = chosen();
    return (choice ? localeCalled(choice.toLowerCase()) : localeForSystem(system().toLowerCase())) ?? 'en';
  } catch {
    return 'en';
  }
}

// The app starts again when its language changes, and some texts are read while the plugin loads.
let texts = catalogOf(findLocale());

const DOCS = 'https://paulosincos.github.io/flex-dice-roller/';
/** The languages of the docs, besides English. Each one is in a folder with its name. */
const DOCS_LOCALES: readonly Locale[] = ['pt-BR', 'es'];

/** The address of the docs, in the language of the reader when they have it. */
export const docsUrl = (locale: Locale = findLocale()): string => (DOCS_LOCALES.includes(locale) ? `${DOCS}${locale}/` : DOCS);

export function setLocale(locale: Locale): void {
  texts = catalogOf(locale);
}
