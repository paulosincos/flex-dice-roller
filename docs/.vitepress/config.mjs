// The site of the docs. The pages are the Markdown files of this folder, which are also read on GitHub.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitepress';
import { LANGUAGES, navOf, sidebarOf } from './languages.mjs';
import { slug } from './slug.mjs';

const REPO = 'https://github.com/paulosincos/flex-dice-roller';
/** `/flex-dice-roller/` for the released version, and `/flex-dice-roller/next/` for the main branch. */
const base = process.env.DOCS_BASE ?? '/flex-dice-roller/';
const next = base.endsWith('/next/');
const SITE = 'https://paulosincos.github.io/flex-dice-roller';

export default defineConfig({
  title: 'Flex Dice Roller',
  base,
  cleanUrls: false,
  // Pictures are read from the same folder as in GitHub, and the home page asks for one by its address.
  vite: { publicDir: fileURLToPath(new URL('../images', import.meta.url)) },
  markdown: { anchor: { slugify: slug } },
  locales: Object.fromEntries(
    LANGUAGES.map((language) => [
      language.key,
      {
        label: language.label,
        lang: language.lang,
        description: language.description,
        themeConfig: {
          ...language.theme,
          nav: navOf(language, next, SITE),
          sidebar: sidebarOf(language),
          editLink: { pattern: `${REPO}/edit/main/docs/:path`, text: language.edit },
          footer: { message: language.footer },
        },
      },
    ]),
  ),
  themeConfig: {
    search: {
      provider: 'local',
      options: { locales: Object.fromEntries(LANGUAGES.filter(({ search }) => search).map(({ key, search }) => [key, { translations: search }])) },
    },
    outline: [2, 3],
    socialLinks: [{ icon: 'github', link: REPO }],
  },
});
