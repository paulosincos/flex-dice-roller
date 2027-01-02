# Changelog

What each version brought. The text of a version is also the text of its release. While a version is being made, its text is under `Unreleased`, and all the pre-releases of a version have one text together.

## 1.1.0

The Hunger dice of Vampire, the notations of the Discord bots Avrae and Rollem, a note that says when a piece of a formula was not rolled, and the tables of Dice Roller that were not read. Formulas give the same results as before, but for a few rare forms of the Foundry VTT notation that were rolled wrong, and for an average with a lowest or a highest value. A test of Savage Worlds can now say that it is a critical failure where it did not.

- **The fifth edition of Vampire,** with its Hunger dice: `dice: hunger(4d10>=6, 2d10>=6)` counts the successes of the whole pool, with four for each pair of 10, and says when it is a critical success, a messy critical or a bestial failure. A third number is the difficulty. The template **Vampire (V5)** has a button for each kind of die and one for the difficulty, and the Hunger dice are red in 3D, with a rule that can be changed in **Dice colors**. The [notation](https://paulosincos.github.io/flex-dice-roller/notation#vampire) explains it.
- **Three more notations.** `|avrae` and `|rollem` roll formulas of those two Discord bots, such as `dice: 4d6mi2kh3|avrae` and `dice: 4#1d20+2|rollem`, and both can be chosen for all the notes in **Dice notation**. `|basic` takes only dice and calculations, one roll at a time. The [notations](https://paulosincos.github.io/flex-dice-roller/notation#the-notations) have what each one reads.
- **The roll says what it did not roll.** In `1d8 slashing + 2d6`, the `+ 2d6` is part of the comment, and the total had no word about it. Now a note after the result says so, in the note, in a block, in the history and after an edit. With a backslash before the comment, as in `1d8 \ slashing + 2d6`, there is no note. In the Foundry VTT notation, `3d6x10` says that no d6 has a 10. The [help page](https://paulosincos.github.io/flex-dice-roller/help) explains these notes, and the players never see them, because they have a piece of the formula.
- **Three forms of the tables of Dice Roller** that stayed as plain code now roll: `1d4+1[[Note^id]]`, with dice for the number of rows, `[[Note^id]]|xy`, for any cell, and `[[Note^id]]|lookup=2d6`, for a table picked by a formula that is not in its header. The [page of the tables](https://paulosincos.github.io/flex-dice-roller/tables) has them.
- **`[[5]]d6`,** an inline roll of Roll20 with only a number in it, rolls five dice where it was an error.
- **Errors that help more.** `2d6×2` says to write `*`, and a modifier that is not for the dice before it, as in `4dfx`, is named with them. A chain of more than 10 saved formulas says so, and no longer that a formula is used inside itself.
- **Dice notation,** in the settings, has its list in alphabetical order, with the name of each notation first. **Compatible with Roll20** and **Compatible with Foundry VTT** are only **Roll20** and **Foundry VTT** now.
- **Check dice rolls in this vault** lists a formula with a fraction in its count, such as `(2.5)d6`. Dice Roller rolls two dice for it, and the Roll20 notation rolls three.
- **Two fixes in the Foundry VTT notation.** The modifiers of a pool act from left to right, so `{1d6, 1d8, 1d10}dh1kh1` no longer drops everything. And a die that was dropped does not explode, and is not rolled again, as in `4d6kh1x1`.
- **More fixes in the Foundry VTT notation.** `6d6xodd` explodes and counts the odd dice, and before it dropped two dice. In `{3d6}dl1cs>5`, a part that was dropped is no longer counted. The dice that count for `even`, `odd`, `df` and `sf` have a mark.
- **`4d6min` and `4d6max`,** with no number, are an error in the Foundry VTT notation. They did nothing there, and the total was the one of `4d6`. Write the number, as in `4d6min2`. A roll of this kind that is in the history still opens in the editor, where it can be corrected.
- **An error of the Foundry VTT notation,** the one of a modifier that needs a written number, as in `4d6kh(2)`, is now in the language of Obsidian. It was always in English.
- **An average** counts the lowest and the highest value that a die can have: `1d6min5`, in the notations of Foundry VTT and RPG Dice Roller, gives 5.17, and before it gave 3.5.
- **A critical failure of Savage Worlds** was not seen when the number of trait dice was even, as in an attack with two dice. The wild die now counts among the dice of which more than half need a natural 1. The [notation](https://paulosincos.github.io/flex-dice-roller/notation#savage-worlds) has a table of how many are needed.
- **An edited roll** no longer keeps a die that has other faces now. When a property of the note is the faces, as in `1d(size)+2`, and it changed after the roll, the 6 of a d6 could become a 19 of a d20. Now the d20 is rolled.
- **A button of the dice tray** no longer adds `|roll20` to a formula of Dice Roller or RPG Dice Roller that would give another result with it, such as `2d6>5`, where the 5 is not a success. An error shows, as it did for Foundry VTT.
- **A saved formula with the name F** works as before, and can be changed and keep its name. A new one cannot have it, because Dice Roller reads `F` as a Fate die.

## 1.0.3

A way to the docs from inside the plugin, and a history that shows better what is new and when it was. Formulas roll as before.

- **Documentation,** in the **…** of the dice tray and at the top of the settings, opens the [docs](https://paulosincos.github.io/flex-dice-roller/) in the browser, in Portuguese or Spanish when Obsidian is in one of them, and in English otherwise.
- A new card of the history shows that it is new only once. Before, it did so again each time that you left the tab of the dice tray and came back.
- A roll made while the dice tray is hidden shows that it is new when you open the tray, for up to a minute after the roll.
- The title of a session in the history has the times of its first and last rolls, such as `20:13–23:50`. Before, it had only the first one, and looked like the time of all of them.

## 1.0.2

Fixes in the random tables and in the rolls of a note that gets another name. Formulas roll as before; only a table with a header such as `2d6` is now picked in another way.

- A table whose first header has more than one die, such as `2d6` or `2D6+1`, is picked by the total of its dice. Before, only a header with a single die was read, and with any other each row had the same chance. The column of the dice is no longer shown or counted, so in such a table a column that was `|2` is now `|1`. The [page of the tables](https://paulosincos.github.io/flex-dice-roller/tables) says which formulas a header can have.
- The details of a roll, and its card in the history when it is open, say how the row of a table was picked: with dice, and with which formula, or by row. For a table inside a formula, such as `1d6+[[Arms^id]]`, they also say the total that picked the row.
- A formula with a table whose header is a lookup formula, such as `dice: 2d6`, can be edited after it is rolled.
- A click on a roll just after its note was renamed is no longer lost, and its result stays in the note.

## 1.0.1

Fixes from the use on phones and tablets, and texts that are easier to read. Formulas roll as before.

- The lines of a long roll no longer overlap, which made a darker band between them. It was seen most on phones and tablets, and in tables and headings.
- On an iPhone, the dice of the dice tray no longer stop under the part of the note that stays in sight beside it.
- A flag that does not exist, such as `|noicon`, shows as an error that says its name. Before, the code stayed as plain text, with nothing to click.
- A long text of a table starts next to the icon of its roll, and the color of the roll is behind all of its lines.
- A roll that goes on in the next line has round corners only at its two ends.
- With the look **Text only** and no icon, a text that came from a table also has the line under it.
- Many texts of the plugin, in its nine languages, and of the docs, in their three, were written again: they read like a translation, or were hard to understand. **Roll with a change** is now **Change and roll**, and **Reset to the original**, in the colors of the dice, is **Restore the defaults**.
- The review of the Obsidian directory stopped before its end on the settings of this plugin. It reads all of the code now, and the styles that it warned about were written in another way.

## 1.0.0

The first complete version: everything that 1.0 has. The [docs](https://paulosincos.github.io/flex-dice-roller/) say how to use it, and you can [tell what is wrong](https://github.com/paulosincos/flex-dice-roller/issues/new/choose).

**Rolls in notes**

- `dice: 1d20+5` in inline code rolls with a click, in Reading view and in Live Preview. Hover, touch and hold, or press Shift+Enter to see each die, and use the right button for the rest: advantage, a change for one roll, undo, copy, edit.
- `dice+:` keeps its result in the note, and `dice-mod:` writes it in the place of the code.
- `dice: [[Note]]` picks a row of a table, an item of a list, a line or a block, and `dice: #tag` picks from the notes with a tag.
- A `dice` code block has one roll on each line, with names, titles and a button that rolls everything.
- Labels, averages, rounding and other flags, and numbers from the properties of the note.

**Dice tray and history**

- A panel and a dialog with the same buttons, saved formulas, and templates for Basic, D&D, Savage Worlds, Fate, games of 2d6, Daggerheart, Call of Cthulhu, Successes, Genesys and Star Wars. You can make your own.
- A history with sessions, pinned rolls and a filter for the open note. It can also be written to a note.
- A roll that was already made can be edited: a bonus or a die more, and the other dice stay.

**3D dice**

- They cross the window and stop on the result, with colors by rules that you make and a flame behind each die that exploded. A `1d2` is a coin that can answer yes or no, + or −, heads or tails, or with any two texts, and a die of any other number of faces is a spinner. A device where they are slow stops throwing them by itself, and one whose system asks for less motion does not throw them until you say so.
- On a computer, your players can see them on a second screen, with TTRPG Tools - Player Screen.

**Notations**

- Roll20 is the one from the start, and Foundry VTT, Dice Roller and RPG Dice Roller can be chosen, for everything or for one roll. With them, narrative dice, `wild` for Savage Worlds, `bonus` and `penalty` for Call of Cthulhu, `each` and `repeat`. In a vault that had Dice Roller, the first opening offers to check the notes.

**And also**

- An API for Templater, DataviewJS and other plugins. Initiative Tracker and Fantasy Statblocks roll with this plugin when Dice Roller is not on.
- Made for phones and tablets, the keyboard and screen readers, in nine languages. The docs are in English, Brazilian Portuguese and Spanish.

The idea of it came from [Dice Rolls](https://github.com/perezamadorluisenrique-gif/dice-rolls) by Siulved54. If you come from it or from Dice Roller, see the [migration guide](https://github.com/paulosincos/flex-dice-roller/blob/main/docs/migration.md).
