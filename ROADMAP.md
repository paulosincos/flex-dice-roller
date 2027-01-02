# Roadmap

[What 1.0 has](#what-10-has), [what was not checked yet](#what-was-not-checked-yet) and [what can come later](#after-10). Then the [decisions](#decisions) that every change follows, and [how the work goes](#how-the-work-goes). There are no dates.

## What 1.0 has

All of it is made. The [docs](docs/index.md) say how to use each one.

- **Rolls in the text of a note,** in Reading view and in Live Preview, with details, a menu, undo, labels, and results that can stay in the note.
- **Rolls on notes:** a row of a table, an item of a list, a line, a block, or a note with a tag.
- **A `dice` block,** with one roll on each line and a button for all of them.
- **A dice tray and a roll dialog,** with saved formulas and templates: Basic, D&D, Savage Worlds, Fate, games of 2d6, Daggerheart, Call of Cthulhu, Vampire (V5), Successes, Genesys, Star Wars, and the ones that a person makes.
- **A history** with sessions, a filter for the open note, pinned rolls and a note of rolls, where a roll can be edited and keeps its dice.
- **3D dice** that land on the result, with colors by rules.
- **Many notations:** Avrae, Dice Roller, Foundry VTT, Roll20, Rollem and RPG Dice Roller, a basic one with only dice and calculations, and the narrative dice.
- **Other plugins:** dice for the players with TTRPG Tools - Player Screen, an API, and the place of Dice Roller for Initiative Tracker and Fantasy Statblocks.
- **Phones, tablets, the keyboard and screen readers,** and the interface in nine languages.

## What was not checked yet

- **macOS, Linux and the iPad.** The plugin was checked on Windows and in its mobile emulation, and tested on an Android phone, an Android tablet and an iPhone. The [manual checks](docs/manual-checks.md) say what to look at, and a [report](https://github.com/paulosincos/flex-dice-roller/issues/new/choose) from one of those systems helps, also when all is right.

A lost roll, a damaged note, a wrong result, or a roll that cannot be used on one of the systems comes before anything new.

From 1.0 on, the [promise](docs/promise.md) says what works the same in every 1.x.

## After 1.0

What was left out can come later with no loss. This is the order that is suggested, by what each one gives for its work. None of it is decided, and the [ideas](IDEAS.md) have the notes.

1. **[Formulas in plain text](IDEAS.md#formulas-in-plain-text),** first only in Reading view. Large as a whole.
2. **[Ready looks for the 3D dice](IDEAS.md#ready-looks-for-the-3d-dice).** Medium.

A **[session of rolls in the local network](IDEAS.md#a-session-of-rolls-in-the-local-network)** is the largest idea, and is on hold: it has no place in the order until its connection is tested on real phones.

## Decisions

### Rules for the whole plugin

1. **The same gesture does the same thing on every roll in a note:** a click or a tap rolls, hovering or a long press opens the details, the right button opens the menu. Only the setting "When a roll is clicked" changes this. In the history a click opens the card, because there people are reading.
2. **On a touch device,** nothing depends on hovering or on swiping, targets are 44 px except in the middle of a text, and nothing opens the keyboard unless a field is touched.
3. **Nothing is lost by accident:** a roll, a text written into a note and a deleted card can be undone, and the history keeps what was undone or edited, marked.
4. **A note only changes by a gesture of the user.** Opening one never writes, and never rolls. Writing the rolls to a note has to be turned on first.
5. **The result first, the dice after:** a roll and a card show the result, and the dice are one step away. A text written into a note is the exception, because it has no details to open.
6. **Few settings:** only what people really want in different ways. What may differ between a computer and a phone has a choice for that, because settings may be synced.
7. **Nothing is said by color, hover or animation alone.** Where a color has no sign next to it, the details say the same in signs and words.

### Shared parts

These are made once and used everywhere, so two places never disagree.

- **Touch device:** a phone or a tablet (`Platform.isMobile`). The details are a sheet at the bottom on a phone (`Platform.isPhone`), and a popover on a tablet and a computer.
- **The lines of a roll:** one for each result, with its label, its dice, its value and its highlight, read from `outcome.trace`. The card, the inline roll, the details and the written text all draw them. When a formula cannot be divided, such as `{repeat(3, 1d6)}kh1`, the whole breakdown shows once, before the results.
- **The text of a roll:** `1d20+5 → [17]+5 → 22`, the same everywhere: in a note, in the history, in "Copy", in the note of rolls, and in what `dice-mod:`, `dice+:` and "Insert result" write. One function writes it for all of them. A `dice+:` that has "=" is still read. With no dice to show there is no second arrow. The notes of the engine come at the end, and a dropped die is `~~2~~`.
- **The formula shown is always the one that was rolled,** also after an advantage, a change or an edit.
- **Critical signs:** ▲ for the highest, ▼ for the lowest, ▲▼ for both, by the highlight of the engine. When only one die is kept the sign is on the result, and with several it is on each die.
- **Undo notice:** every text written into a note shows a notice with "Undo" for 10 seconds. It puts back what was there only if the text is still the one that was written.
- **Limits:** 12 results, then "+38", and 20 dice for each result, then "+80".

### Phone, tablet and computer

- **Narrow first:** the plain CSS is the one of a phone, and what is wider is added to it. The width that counts is the one of the panel, read with container queries, and not the one of the window.
- **Touch is not width:** the size of the targets comes from `is-mobile`. A narrow panel with a mouse keeps small buttons.
- **Pieces of Obsidian first:** `Menu`, `Modal`, `Notice` and `Setting` already change for a phone. A piece of our own is made only for what they do not do, and respects `--safe-area-inset-bottom`.
- **Classes** are BEM with the prefix of the plugin, and states are `is-max`, as in Obsidian. Plain CSS, in the one `styles.css` that Obsidian loads.
- **No Node or Electron API, and no lookbehind in a regular expression,** because older iPhones do not run it.

### Rolls in notes

- **No die is rolled before a click,** and a result is remembered until Obsidian closes. What has to stay is a `dice+:`, which writes only at a click, and a text of it that cannot be read is never deleted.
- **A label always shows,** also when the formula is hidden, because whoever wrote it wants to see it.
- **Advantage and "Change and roll" count once:** the note does not change.
- **Undo** goes back one result at a time, up to 10 for each roll. The history deletes nothing: what was undone stays there, marked.
- **A long press opens the details and the menu together,** so there is one gesture to learn.
- **A link picks from where it points:** a row of the first table, else an item of the first list, else a block. A word after it asks for one of them. A block of a tag comes first, because what a note with a tag has is text.
- **No note that is picked from changes,** and notes are read at the click, never when a note opens.
- **The ranges of a table:** a cell that cannot be read never makes the chances equal. The die is rolled, and a warning shows. A value with no row is a result, and in a calculation it is an error.
- **The forms of Dice Roller for a table** (`1d4+1[[Note^id]]`, `|xy` and `|lookup=`) need the id of a block, as they do there, so no other link changes its meaning. The number of rows takes only what the header of a table does. With 0 or less the result says that no row was picked, because the dice were rolled and the table has nothing to give. In a `dice:` table `|xy` changes nothing, as in Dice Roller.
- **A block never writes in the note,** so `dice+:` and `dice-mod:` are an error in their line. If another plugin already has the `dice` block, it stays with it.

### Dice tray and templates

- **One roller,** in the tray and in the dialog. The field always shows what will be rolled, and is checked while it is typed.
- **The order is the same in every template:** the buttons of the game, then d4 to d100 (d2 to d100 in the games where a `1d2` is an amount), then − and + with the explosion button, because these three change what is in the formula. So a template only says if the explosion button is there.
- **A switch is on when the formula has what it writes,** also when it was typed, and another click takes it back. It can always be used: with no formula it writes one, and with nothing to change a notice says so.
- **The explosion button acts on the last die** and shows its state. Only Dice Roller and Foundry VTT can write an explosion that happens once, and no writing of our own is made for the others.
- **What the chosen notation does not read as the game means it** gets a flag, such as `|roll20`. A formula that would mean something else with it gets an error, and never another result in silence: the `>` of Foundry VTT leaves its number out, and the one of Roll20 does not.
- **`hunger` is a function of the engine,** as `wild` is, because a pair of 10 is over the two groups of dice. The successes that a pair adds, and what makes a critical messy or a failure bestial, are in it, and the plugin only has the buttons, the color and the words. With no difficulty, only a roll with no success is a failure: the plugin does not guess what the table did not say.
- **The button of a Hunger die changes a normal one,** because in the game they take its place and the pool stays as large. A reroll with Willpower is the edit of a roll, and has no button of its own.
- **The rule of the Hunger dice is a weak one,** just after the one of the coin, so a color that a person chose for the d10 goes on winning.
- **`wild` has two parts:** no rule of Savage Worlds mixes dice of different sizes in one roll.
- **A button says what a click does,** and not where it writes. **A click sinks it** at once and it comes back slowly, so a quick one is seen too, in any theme. With reduced motion, the text changes its color. In a note, where the icon turns at a click, the old result goes away and the new one shows a moment later.
- **The templates of the plugin cannot be changed.** A new one starts from any of them.
- **The list of templates** has Basic first, and then the ones of the plugin and of the person together, by their names. In the dice tray a line comes after Basic. The settings have the list of the system, where a line may not show.
- **On a phone** the roller is at the bottom, near the thumb, and never takes more than half of the panel.
- **The docs are in the … of the dice tray and at the top of the settings,** and not in a button of their own, which would take room from the tray on a phone.

### History and editing

- **Its own file,** `history.json`, with a format number, so a roll on a phone does not write old settings over new ones. Two synced devices are joined by the id of each roll.
- **Size:** the parts of a roll are kept up to 6 KB, for the newest 100 and the pinned ones. Above that, a roll cannot be edited, and the button says why.
- **A new card is seen to enter:** it opens its place and is highlighted for about a second. Only a roll that was just made does it, and not one that comes from another device or shows because of a filter. It does it once: a roll made while the dice tray is hidden waits for it, for up to a minute. With reduced motion, it is only highlighted.
- **A session** ends after 4 hours with no roll, so a game that passes midnight stays whole. Its title says from when to when the rolls under it were made, and has only the day it started.
- **An edit is a new roll,** linked to the first one, so the history stays honest. Only the missing dice are rolled, and before that each die shows if it stays, moves, is new or is discarded.
- **What belongs to one device** is not in a file that may be synced: a notice that was seen, and whether the rolls are being written to a note.

### 3D dice

- **The roll comes first, and the animation only shows it.** The engine picks the faces at the click, and the physics never decides anything. A second click shows the result at once.
- **On a 2D canvas, with no 3D library.** With more than 20 dice, or when the system is set to reduce motion, the result just shows. Never when a note opens. A device that does not throw them says why in the settings, and the answer of a person wins there.
- **A d2 is a coin, and any other die with no solid is a spinner.** The faces of the coin are 1 and 2, and a roll can ask for others: they are not a setting, because the question changes at each roll. The word is in the place of the number, which says nothing there, and the coin is in the place of the formula. In the API, `value` is still the number. Yes, + and heads are the 2, the face that explodes, and are still said first.
- **The button of the coin goes through the coins that say something,** and never stops at the plain d2, which has the button of a die. A coin answers a question, so it takes the place of the formula and gives it back.
- **On from the start, on phones too.** Where two throws in a row have fewer than 12 pictures a second, that device stops throwing them, and the answer of a person wins from then on. A smaller canvas did not make them faster.
- **On a phone they stop over what floats at the bottom:** the roller when the dice tray is open, or else the bar of Obsidian.
- **In an edit, only the new dice are thrown.**
- **The flame of a die that exploded** is only a small tip that rises from behind it. A large one around the die was too showy, also when it was see-through.
- **Colors:** the last rule that fits a die gives its color. A rule has up to three conditions, chosen in lists, and all have to be true. A color never tells the result before the die stops.

### Other plugins

- **What comes from outside can fail.** All the contact with a plugin is in one file, each call is guarded, and a roll never depends on it. When the other plugin is not there, nothing happens and nothing is said. After three errors in a row its setting turns itself off, with a notice to turn it on again.
- **The second screen is only on demand,** and never shows the formula, which would tell the bonus of an enemy. So the notes of the engine about the formula, such as the one of a piece that was not rolled, are not there, and the ones of the game are. The window of the game master does what it does in any roll.
- **The API never throws,** and a roll made by code stays out of the history and has no 3D dice unless it asks. It has nothing for the second screen, because only a person sends dice there.
- **The Roll20 notation is the one from the start,** because the functions of the games, the lists of results and the tables in a formula are only in it, and an explosion goes on as the games mean it. After 1.0.0 it cannot change: the notes would roll differently.
- **The basic notation is only a flag,** `|basic`, and not a choice of the settings: with it for every note, the buttons, the saved formulas and most rolls would be errors. No error suggests it, because what it reads the others read too.
- **The notations are in the settings in alphabetical order,** each one by its name first, so a new one has its place and none looks better than another.
- **People who come from Dice Roller are asked once,** in the first opening of a vault that has its folder, if the notes are to be checked. No note is read before a yes, so a large vault does not open slower. The check only lists what rolls differently, and says that the notation is in the settings: a button to go back to the old one looked like the right answer, and it is not for most games. That it was asked is in the settings, because it is about the vault and not about a device. The notes are never marked by the plugin.
- **The place of Dice Roller** is taken only while it is off and one of the two plugins that need it is on, with only what those two use.

### Docs

- **The README is for people who do not know the plugin,** and the pages of `docs/` are the manual. The site is made from the same Markdown, so nothing is written twice.
- **Tests keep them true:** every formula is read by the engine, every link exists, and every command, flag and setting is in a page.
- **English is the source.** `docs/pt-BR` and `docs/es` have the same pages, with the same names of files, and a test says when one has a title, a row or an example that the other has not. The names of buttons and settings are the ones of the interface in that language. The manual checks, this file, the ideas and the changelog are only in English.

## How the work goes

**In every change:**

- Logic in `src/` with tests. `npm test`, `npm run lint` and `npm run build` pass.
- The page of the feature, in its three languages, and the [changelog](CHANGELOG.md) say what changed, and the new texts of the interface are in the nine languages.
- New results are announced to screen readers, only after a gesture. Everything is reached by the keyboard, with a visible focus.
- Checked in Obsidian and in its mobile emulation, with the test vault: Live Preview, Reading view, a light and a dark theme, a sidebar 300 px wide. What only a real device can show goes to the [manual checks](docs/manual-checks.md).

**The test vault.** `npm run test:app` copies `tests/vault` and the build to a temporary folder, and opens them in an Obsidian with a profile of its own, so no other vault is touched. It saves screenshots in the folder of the variable `SHOTS`.

**When something is not decided here,** the first of these that answers it decides, and the choice is written in this file in the same pull request:

1. The [rules for the whole plugin](#rules-for-the-whole-plugin).
2. What the plugin does today.
3. What the diceglot playground does, then Dice Roller.
4. The smallest choice that can be changed later with no loss.

**Never at risk:** the saved format, reading old data, undo, and anything that could damage a note.
