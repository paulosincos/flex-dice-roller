# What keeps working

From version 1.0 on, what you write in your notes works the same in every 1.x. If something here should be different, [open an issue](https://github.com/paulosincos/flex-dice-roller/issues).

## In your notes

- **The codes:** `dice:`, `dice-:`, `dice+:` and `dice-mod:`.
- **The formulas** of the [Roll20 notation](notation.md), of [Foundry VTT, Dice Roller and RPG Dice Roller](notation.md#the-notations), and the [narrative dice](notation.md#narrative-dice). With the same dice, a formula gives the same result.
- **Tables:** `dice: [[Note^block]]`, with a column, with a number of rows, and inside a formula.
- **[Lists, lines, blocks and tags](tables.md):** the words after a link and after a tag. What a roll picks from is what these words say, and not which one comes out.
- **The [`dice` block](block.md):** one roll on each line, with its name, its titles and its dividing lines.
- **The [flags](flags.md),** also the ones that are only for notes of Dice Roller.
- **What `dice+:` keeps:** the result after the arrow, as it is written. A note with `` `dice+: 1d20+5|signed → [17]+5 → +22` `` always shows +22, and so does one with `=` before the result. A later version may write more in it, and still reads this.

## In Obsidian

- **The [commands](settings.md#commands)** keep their identifiers, so a hotkey stays with its command.
- **The [CSS variables](look.md).** The classes are not promised: they can change with the drawing.
- **The [API](api.md)** for other plugins and scripts: its functions, their options, what they give, and the two events. More can be added to them.
- **Your settings, saved formulas and history.** A new version reads them, and does not lose a roll.

## What can change

- How it looks: colors, icons, spaces, texts of the interface, and the order of a menu.
- What a setting starts as, for someone who never changed it. The changelog says so.
- The [other plugins](api.md#initiative-tracker-and-fantasy-statblocks) that this one works with, and how: it follows what they do.
- A formula that is an error today can roll in a later version.
- A result that is wrong by the rules of its notation is a defect. It is fixed, and the changelog says what was wrong.
- The oldest Obsidian that is accepted, which is 1.4.4 now. An older Obsidian keeps the last version that runs in it.

The tests hold this page: `tests/promise.test.ts` has the codes, the flags, the texts, the commands, the variables and the API, and `tests/data` has saved files that have to be read.
