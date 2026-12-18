# Changelog

The release workflow uses the section named after the version being released
as the release description, so every version needs one. `npm version <x.y.z>`
renames the `Unreleased` heading below to that version.

## Unreleased

Flex Dice Roller starts from Dice Rolls 0.3.0 by Siulved54, under its own plugin id.

### Dice notation

- Formulas are now read with the Roll20 notation, plus a few extensions. Some old formulas roll differently or need another writing, such as `1d6!`, `3d6>3`, `2d8r`, `2^3` and `1d66%`: the [migration guide](https://github.com/paulosincos/flex-dice-roller/blob/main/docs/migration.md) lists them.
- The old notation stays available, with the name Dice Roller. Choose the notation in the new **Dice notation** setting, or for one roll with `|roll20` or `|diceroller`. If a formula is not valid in one notation but is in the other, the error tells you which marker to add.
- New command **Check dice rolls in this vault**: lists the rolls and saved formulas that the Roll20 notation cannot read, or reads with another meaning.
- New: groups that keep, drop and count (`{4d6+2d8, 3d20+3}kh1`), penetrating explosions `!p`, `ro`, `cs` and `cf`, `f`, `m` and `mt`, `%`, `**`, `floor`, `ceil`, `round`, `abs`, labels such as `1d20+5[Attack]`, and text after the formula.
- New, ours: `max`, `min`, `each` and `repeat`. A formula can give a list of results, such as `repeat(6, 4d6dl1)`, each one with its own color.
- Savage Worlds tests: `wild(1d8!, 1d6!)+2`, with the critical failure rule.

### Narrative dice and tables

- Narrative dice, as in Genesys and Star Wars: `dice: 2g1y1p` rolls, with either notation.
- The table writings of Dice Roller were left as code → they roll: `[[Note^id]]` without the `#`, a column by its header (`[[Note^id]]|Damage`) and several rows (`3d[[Note^id]]`).
- A table with a formula in its first header, such as `dice: 2d6`, picked any row with the same chance → the formula is rolled, and the total picks the row. Its first column is neither shown nor counted.
- The case of a block id no longer matters.
- Tables in formulas: `1d6+[[Weapons#Damage|2]]` rolls a die and adds the cell picked from the table.
- `dice: [[Weapons#Damage|2]]` showed the whole row → it shows the second column, as `dice: [[Weapons#Damage]]|2` does.
- Inline rolls of the Roll20 notation: `[[2d6]]d5`, `1d[[2d4]]` and `3d6>[[1+3]]` were errors → they roll. `dice: [[2d6]]` showed the table of a note named `2d6` → it rolls 2d6, and so do `[[5+3]]` and `[[d20]]`. A link followed by a column (`dice: [[2d6]]|2`) is still that table, and `[[1d6|1]]` reads a note named `1d6`. With the Dice Roller notation, `dice: [[2d6]]` stays a table, and "Check dice rolls in this vault" lists it.

### Dice Roller notation

The Dice Roller notation follows Dice Roller 11.4.2 now, and not only what Dice Rolls did. The [differences that stay](https://github.com/paulosincos/flex-dice-roller/blob/main/docs/migration.md#different-from-dice-roller) are listed in the migration guide.

- `5d6>1d6` rolled the d6 once for all the dice → it is rolled again for each die. The target of `!` and `r` is rolled again at each check.
- `3d6>1d` and `3d6>1d[1,3]` were errors → they use a target of 100 faces, or of those faces.
- `1d20dl1` gave 0 → it gives the value of the die, because keep and drop do nothing to a lone die. `1d6!dl1` with a 6 and a 2 still drops the 2. **Check dice rolls in this vault** lists `1d6dl1`, because the Roll20 notation gives 0.
- `1d6!3!1` exploded twice in a row → a repeated `!`, `!!`, `r`, `u` or `s` replaces the earlier one, so it explodes once. In `4d6r<2r>5` only the `r>5` counts.
- `4dFkh2`, `4dFr`, `4dFs`, `4dFu` and `4dFdl1` were errors → they roll.
- `1d20%` and `1d100%` were errors → they give 10 or 20, and 100: a 0 digit is always 0. Zeros in front are ignored, so `1d06%` is a d6, and `d06%` and `d60%` roll too.
- `(4d6)kh3` and `(4d6!)kh3` were errors → they read as `4d6kh3` and `4d6!kh3`. `(4d6+1)kh3` is still an error.
- `4d6rikh3` and `4d6!idl1` were errors → they roll: the `i` can come before another modifier.
- `F` alone is one Fudge die, as in Dice Roller. A saved formula named `F` is no longer read in that notation (a name that only starts with `F`, such as `Foo` or `F1`, is not affected); rename it.
- `2^1024` and `(-8)^(1/3)` gave Infinity and NaN → an error, as in the Roll20 notation.
- `2d20kh1` and `2d20dl1` with a 7 and a 7 showed the first die as dropped → they show the second: of equal dice, the first one stays. The total is the same.
- `d6` and `3d` always rolled 1 die and 100 faces → the new settings **Default number of dice** and **Default number of faces** change them, for this notation only.

### Other changes

- The interface was in English when Obsidian follows the language of the system, with none chosen in its settings → it follows the system too.
- Alt and a click on a roll show its average, with or without `|avg`, as in Dice Roller. Before, it rolled the dice.
- Colors: a result was green or red only when every die was at its highest or lowest face → one such die is enough, and a result with both is blue. The Dice Roller notation keeps the old rule.
- Markdown tables: `dice: 2d6+1\|form` in a table cell gave an error → it works.
- `dice-mod:`: the note of a roll was left out of the text written into the note → it is written after the result, such as `3 - Critical failure`. A `|` in the written text is escaped, so it cannot break a table.
- The option **Faces of a die written without them** → **Default number of faces**, with the new **Default number of dice**, for the Dice Roller notation only. `3d` is an error in the Roll20 notation.
- **Import from Dice Roller** → **Import from Dice Roller or Dice Rolls**. Each formula is saved with `|diceroller`, so it keeps the Dice Roller notation. The import also brings the two default numbers from Dice Roller, unless you changed them here.
- History: a roll remembers its notation and is rolled again with it. The d4 to d100 buttons rolled at once → they add the die to the formula, as in the roll dialog.

## 0.3.0

- The interface is translated into Chinese, Japanese, Korean, Spanish, German, French, Brazilian Portuguese and Russian, following Obsidian's language setting.

## 0.2.1

- A saved formula now shows its own dice in the result, so `dice: attack` reads `attack -> [12]+[3] -> 15` instead of only the total.
- **Insert inline dice roll** no longer fails with "Selection points outside of document" when the selection is longer than the roll that replaces it (a multi-line selection, for instance).

## 0.2.0

- Table rollers: `dice: [[Note#^id]]`, `dice: [[Note#Heading]]` and `dice: [[Note]]` roll on a Markdown table and show the picked row as Markdown, so images and links in the cells appear. A die header (`d6`) with a range column picks by the die; `|2` shows one column.

## 0.1.1

- On a phone, **Open roll history** now shows the history. The sidebar drawer used to open on whichever tab it showed last, such as Backlinks (Obsidian 1.7.2 and later).
- The pen icon (the dice-mod command and its button in notes) shows in Obsidian versions before 1.7, where it was blank.

## 0.1.0

- First release.
- Inline rolls: `dice:` codes show their result in Live Preview and Reading view; click to roll again. The result stays while you edit the note, and is the same in both views.
- Dice notation compatible with Dice Roller: arithmetic with parentheses, standard, percentile, Fudge, custom-range, custom-percent (d66) and stunt dice; keep, drop, explode, explode and combine, reroll, sort and unique modifiers, with conditions; success counting.
- Flags `|nodice`, `|form`, `|noform`, `|avg`, `|none`, `|text(...)`, `|signed`, `|paren` and rounding.
- Names in formulas: note properties, inline fields and saved formulas, with an import from Dice Roller.
- `dice-mod:` writes its result into the note on click or with a command, in one undo step, and refuses if the note changed.
- A roll dialog and a roll history in the sidebar.
