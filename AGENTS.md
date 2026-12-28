# AGENTS.md

Rules for coding agents, and a short version of them for people. The whole guide is in [docs/contributing.md](docs/contributing.md). [ROADMAP.md](ROADMAP.md) has the [decisions](ROADMAP.md#decisions) and [how the work goes](ROADMAP.md#how-the-work-goes): read both before you change how something works.

## Where things are

- `main.ts` and `src/`: the plugin. `styles.css` is plain CSS, loaded as it is.
- `src/locales/`: the interface in nine languages. English (`en.ts`) is the source.
- `docs/`: the manual, in English, with the same pages in `docs/pt-BR` and `docs/es`. The site is made from it.
- `tests/*.test.ts` are the unit tests, `tests/app` runs the plugin in a real Obsidian, and `tests/session` plays a long session.
- What a formula means is not here: it is in [diceglot](https://github.com/paulosincos/diceglot) and its packages for each notation.

## Commands

Node 22.18 or later.

| Command | What it does |
| --- | --- |
| `npm ci` | Installs the packages. |
| `npm run lint` | ESLint, and the types of the tests. |
| `npm test` | The unit tests. They also read the docs. |
| `npm run build` | The types, and `main.js`. |
| `npm run test:app` | Builds, and tests in Obsidian, which has to be installed. Some minutes. |
| `npm run test:session` | Builds, and plays a long session in Obsidian. Some minutes. |

- One file of the tests in Obsidian: `npm run build`, and then `node --test tests/app/dice.app.ts`. Without the build, it tests the old `main.js`.
- Do not run `test:app` and `test:session` at the same time, or with other heavy work: some tests depend on time.
- CI has no Obsidian, so it does not run these two. Run `test:app` when you change what is seen or clicked, and `test:session` when you change what lives as long as the window does: listeners, caches, the history.
- The tests open an Obsidian of their own, with a temporary vault. Never try the plugin in the vault of a person, and never close an Obsidian that you did not open.

## Every change

- Comes with a test, with its page of the docs, and with a line in `CHANGELOG.md`, under `## Unreleased`. Add that section at the top when it is not there.
- Keeps what people already have: the notes, the settings and the history of every 1.x have to work in the next ones, as the [promise](docs/promise.md) says.
- Works on a computer, a phone and a tablet, with the keyboard and with a screen reader.
- A new idea that nobody asked for goes to [IDEAS.md](IDEAS.md), and not to the code.

## Texts

- A text of the interface changes in the nine files of `src/locales`, and a page or a README in its three languages. The changelog, the roadmap, the ideas, the manual checks and this file are only in English.
- Write each text as a person who speaks that language would say it, and never word by word from the English one. Short and plain.
- The docs name a button or a setting exactly as the interface does in that language.
- The docs describe the plugin as it is. They do not say in which version something came: that is for the changelog.
- The errors of a formula that also exist in diceglot have the same English text in both, and a test compares them.

## Limits of the code

- No Node or Electron API and no lookbehind in a regular expression, because the plugin also runs on phones.
- No code copied from other plugins, also when their license allows it. A new package has its license checked, and named where it asks for that.
- The Obsidian directory reviews the code and the styles of each release. In `styles.css`, do not use `:has()`, `clip-path`, `box-decoration-break`, or `text-decoration` with more than one value: its review warns about them.

## Commits and releases

- Commits, pull requests and comments in the code are in English. Commits start with `feat:`, `fix:`, `docs:`, `test:` or `chore:`.
- **A new version in `package.json` on `main` is released by itself,** to everyone. Do not change it, merge, or publish anything unless the maintainer asks for that release.
- This repository is public. Nothing private goes in it: names of people, paths of a computer, notes of a vault, or text of a published adventure.
