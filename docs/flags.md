# Flags

A flag changes one roll, whatever the settings say. It goes after the formula with a `|` before it, and a roll can have several: `dice: 2d8+3|signed|nodice`.

| Flag | What it does |
| --- | --- |
| `\|label(Dexterity save)` | Shows this text in the place of the formula, always, also with `\|noform`. |
| `\|nodice`, `\|dice` | Without the dice icon, or with it. |
| `\|form`, `\|noform` | Shows or hides the formula and the dice rolled, as in `2d6+3 → [3, 4]+3 → 10`. With no flag, a roll shows its formula and not its dice: the settings **Show the formula** and **Show the dice rolled** change that. |
| `\|rolls`, `\|norolls` | Shows or hides the dice rolled alone. `\|form\|norolls` shows the formula and the result. |
| `\|avg` | Shows the average before the first click. A click rolls the dice. |
| `\|text(Dexterity save)` | The note says this text and not the number, which is in the details. |
| `\|coin(yn)`, `\|coin(+-)`, `\|coin(ht)`, `\|coin(Left, Right)` | What the two faces of a `1d2` show: yes or no, + or −, heads or tails, or any two texts. The result is the text of the face, such as `Right`. See [the coin](dice-3d.md#the-coin). |
| `\|signed`, `\|nosigned` | A result over zero has its sign, as in +3, or not. |
| `\|round`, `\|ceil`, `\|floor`, `\|noround` | What a result with decimals becomes: the nearest whole number, the one above, the one below, or nothing changes. |
| `\|paren`, `\|noparen` | The formula comes after the result, between parentheses, or does not. |
| `\|avrae`, `\|basic`, `\|diceroller`, `\|fvtt`, `\|roll20`, `\|rollem`, `\|rpgdiceroller` | Chooses the [dice notation](notation.md#the-notations) for this roll. |

The text of `|label(...)` and of `|text(...)` can have spaces, emojis, `|` and pairs of parentheses, such as `dice: 1d8+2|label(⚔️ Fighting (unarmed))`. Write a parenthesis that has no pair as `\)`. The label is also in the card of the roll in the history, and `dice-mod:` writes it in the place of the formula. A table takes a label too: `dice: [[Treasure]]|label(Loot)`.

Three flags are read only so that notes written for Dice Roller work: `|render` and `|norender` do nothing, and `|none` is for a roll that waits for the click, which every roll does. With `|avg`, it hides the average until the click.

To see the average of a roll, with or without `|avg`, click it with Alt held, or use its menu. A `dice-mod:` code and a table roll still roll. The average does not go to the history.

In the average, each die counts as the average of its faces, and explosions, rerolls and repeated values are ignored: `dice: 2d6+3|avg` gives 10. A lowest or a highest value for each die counts: `dice: 1d6min5|fvtt|avg` gives 5.17. A formula that counts successes, narrative dice and tables have no average, so `|avg` is an error there.

A flag that does not exist, such as `|noicon`, is an error: the roll shows its code with a dashed red line under it, and its details say which flag is wrong.

A code has to be in one line, and one in a comment (`%%`) is not a roll. In a Markdown table, write `\|` for each pipe, such as `` `dice: 2d6+1\|form` ``.
