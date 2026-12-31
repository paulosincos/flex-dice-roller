# How to contribute

## Tell what is wrong

[Open an issue](https://github.com/paulosincos/flex-dice-roller/issues/new/choose), in English or in Portuguese, with the formula, the device and what you expected. If you have a phone, a tablet, a Mac or Linux, the [manual checks](manual-checks.md) are what helps the most.

## Fix a text or a translation

The texts of the interface are in [`src/locales`](https://github.com/paulosincos/flex-dice-roller/tree/main/src/locales), one file for each language. English is the source, and `npm test` says when a text is missing. These pages are in [`docs`](https://github.com/paulosincos/flex-dice-roller/tree/main/docs), and each one has a link at the end to edit it. English is the source here too, and the folders `pt-BR` and `es` have the same pages.

## Change the code

You need [Node](https://nodejs.org) 22.18 or later.

```sh
npm ci
npm run lint
npm test
npm run build
```

- **`npm run build`** makes `main.js`. To try it, copy it with `manifest.json` and `styles.css` into `.obsidian/plugins/flex-dice-roller` of a test vault, and never of the one you really use.
- **`npm run test:app`** opens the plugin in an Obsidian of its own, with a copy of `tests/vault`. It needs Obsidian installed.
- **`npm run test:session`** plays a long session at a table in one window of that Obsidian, with the notes of `tests/session/vault`: some nights of the same adventure, with notes that open, close, split and are pinned, and rolls everywhere. It looks for problems that only show after many clicks, and reports if the memory or the time of a click grew. It takes some minutes, and is apart from the other tests. `NIGHTS`, `SEED`, `CLICKS` and `SCENE` change what is played, and the start of `tests/session/salt-road.session.ts` explains how. When it fails, it reports the seed and the steps before it.
- **A change comes with a test,** with a line in the first section of the [changelog](https://github.com/paulosincos/flex-dice-roller/blob/main/CHANGELOG.md), and with its page here.
- **What a formula means** is in the engine, [diceglot](https://github.com/paulosincos/diceglot), and in the package of each notation: [diceglot-avrae](https://github.com/paulosincos/diceglot-avrae), [diceglot-fvtt](https://github.com/paulosincos/diceglot-fvtt), [diceglot-roll20](https://github.com/paulosincos/diceglot-roll20) and [diceglot-rollem](https://github.com/paulosincos/diceglot-rollem). A wrong result is usually fixed there.
- **What was decided, and why,** is in the [roadmap](https://github.com/paulosincos/flex-dice-roller/blob/main/ROADMAP.md).

## These pages

They are plain Markdown, and the site is generated from them with [VitePress](https://vitepress.dev), which is in a package of its own:

```sh
cd docs
npm ci
npm run dev
```

The tests read the pages too: every formula has to roll, every link has to exist, and every command, flag and setting has to be in one of them. A page changed in English has to change in the other languages, and a test compares their titles, rows and examples. To show a formula that is an error, do not write `dice:` before it.
