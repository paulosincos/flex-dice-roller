# Changelog

The release workflow uses the section named after the version being released
as the release description, so every version needs one. `npm version <x.y.z>`
renames the `Unreleased` heading below to that version.

## Unreleased

- Flex Dice Roller starts from Dice Rolls 0.3.0 by Siulved54, under its own plugin id.

### New dice notation

Formulas are now read with the Roll20 notation, plus a few extensions of this plugin. The notation of Dice Roller and Dice Rolls stays available as the Dice Roller engine. The [migration guide](docs/migration.md) has every change and how to rewrite it.

- Engines: every formula was read the Dice Roller way → formulas without a marker are read by the engine you select in the new **Dice engine** setting, the first option: **Roll20** (the default and the recommended one) or **Dice Roller**. `|roll20` and `|diceroller` read one roll with that engine, whatever the setting says. The markers also work in the roll dialog, in saved formulas and in the history. If one engine cannot read a formula and the other can, the error tells you which marker to add.
- Explosions: `1d6!` exploded once → it explodes until the die stops showing the target. `1d6!3` exploded up to 3 times → it explodes when the die shows 3. The same goes for `!!`.
- Rerolls: `2d8r` rerolled once → it rerolls until the die is out of the target, and `2d8ro` rerolls once. `2d8r2` rerolled up to 2 times → it rerolls a 2.
- Conditions: `3d6>3` counted dice above 3 → it counts dice of 3 or more. `1d6!>5` exploded on a 6 → it explodes on a 5 or a 6.
- Dice quantity: `(5/2)d6` rolled 2 dice → it rolls 3. `(1-3)d6` rolled 2 dice and subtracted them → it rolls no dice.
- Rolled target: `3d6>1d6` counted dice above a rolled d6 → it counts dice of 1 or more and drops 6 dice. Write `3d6>(1d6+1)` for the old result.
- Keep and drop: `4d6dl1kh2` acted in the order written → keeping always comes before dropping. Write `4d6kh2` for the old result.
- Text after a space: `2d6 r` read the `r` as a reroll → it is a comment. Text that looks like notation, such as `4d6 kh3`, is an error that says what to do.
- Power: `2^3` → `2**3`. The error for `^` says so.
- Failures: `5d10>=8-=1` → `5d10>8f1`.
- Rolled targets: `5d6>=1d6` → `5d6>(1d6)`.
- d66: `1d66%` → `10*1d6+1d6`.
- Custom faces: `1d[3-5]` and `1d[3,5]` → `1d3+2`. `1d[1,3,5]`, `4d6u`, `1dS` and `3d6=!1` work only in the Dice Roller engine.
- New: groups that keep, drop and count (`{4d6+2d8, 3d20+3}kh1`), penetrating explosions `!p`, `ro`, `cs` and `cf`, `f`, `m` and `mt`, `%`, `**`, `floor`, `ceil`, `round`, `abs`, labels such as `1d20+5[Attack]`, and text after the formula.
- New, ours: `max`, `min`, `each`, `repeat` and `wild`. A formula can give a list of results, such as `repeat(6, 4d6dl1)`, and each result is shown on its own, with its own color.
- Savage Worlds: no way to roll a test → `wild(1d8!, 1d6!)+2`, with the critical failure rule.

### Narrative dice and tables

- Narrative dice: `dice: 2g1y1p` was left as plain code → it rolls, with either engine and with no marker. The result lists the symbols that are left, such as `2 Success, 1 Threat, 1 Triumph`, or "Nothing". Triumph makes the result green, despair makes it red, and both make it blue. A single die needs its number (`1w`). `diff` is always a difficulty die. There is no average of narrative dice: with `|avg`, the roll is an error, also after a click.
- Tables in formulas: a formula with `[[...]]` was left as plain code → in the Roll20 engine, `1d6+[[Weapons#Damage|2]]` rolls a die and adds the cell picked from the table. The column goes inside the link, and without it the first column is used. A cell is a number, a formula (`2d6+3`, or a whole `dice:` code) or text, such as `Sword` or `2d6 goblins`. A text can be a result alone or in `repeat`, and is an error in a calculation. One roll reads at most 20 different tables, and a table has no average.
- Table alone: `dice: [[Weapons#Damage|2]]` showed the whole row → it shows the second column, as `dice: [[Weapons#Damage]]|2` does.
- Text from a table is drawn as Markdown in a note and in the roll dialog. A click on a link opens its note, and a click anywhere else in the result rolls again. `dice-mod:` writes that text without escaping `*`, `[` and `]`, so its links keep working.
- While a table is read from its note, the result shows `…`.

### Changes you will see

- Colors: a result was green or red only when every die was at its highest or lowest face → one such die is enough, as in Roll20. `2d6` with a 6 and a 3 is green now. A result with both is blue. The Dice Roller engine keeps the old rule.
- Tables: `dice: 2d6+1\|form` in a table cell gave an error → the `\|` that Markdown needs in a table is taken off, so the flag works. This also works in table rolls such as `dice: [[Note\|alias]]\|2`.
- `dice-mod:`: the note of a roll was left out of the text written into the note → it is written after the result, such as `3 - Critical failure`. A `|` in the written text is always escaped as `\|`, so it cannot break a table.
- Settings: the option **Faces of a die written without them** is gone. `3d` rolled a die with the faces you chose (100 by default) → the Dice Roller engine always uses 100, as Dice Roller does, and in the new notation `3d` is an error. Write `3d100`. A value saved before is ignored.
- Settings: **Import from Dice Roller** read only Dice Roller → **Import from Dice Roller or Dice Rolls** reads both, and saves each formula with `|diceroller` so it keeps rolling the same. A formula of narrative dice is saved without a marker.
- History: a roll remembers its engine, and rolling it again uses the same engine. A roll of an engine other than the selected one shows the name of its engine. An entry saved before is read as a Dice Roller one.
- History: the d4 to d100 buttons rolled at once → they add the die to the formula, as in the roll dialog. Roll with Enter or **Roll**.
- New command **Check dice rolls in this vault**: lists the rolls and saved formulas without a marker that the Roll20 engine cannot read, or reads with another meaning. A formula written for Roll20 can be listed too, such as `1d6!`: add `|roll20` to take it off the list.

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
