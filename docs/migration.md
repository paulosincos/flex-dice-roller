# Moving from Dice Roller or Dice Rolls

Flex Dice Roller reads dice formulas with the [Roll20 notation](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference), plus a few extensions of its own. Dice Roller and Dice Rolls used another notation. Most simple formulas (`2d6+3`, `4d6kh3`, `3d6>=3`) roll the same in both. Some do not.

The old notation is still here as the **legacy engine**. You can move your notes in one of three ways:

- **Rewrite** the formula in the new notation. This guide shows how.
- **Keep it as it is** by adding `|legacy` to that roll: `` `dice: 1d6!|legacy` ``.
- **Turn on Legacy mode** in the settings, so every formula without a flag is read the old way while you review your notes.

## Step by step

1. **Import your saved formulas.** Open **Settings → Flex Dice Roller** and press **Import** in "Import from Dice Roller or Dice Rolls". Every formula is saved with `|legacy`, so it keeps rolling as before.
2. **Run the command "Check dice rolls in this vault".** It lists the rolls and saved formulas that need a look, with the note, the formula and the reason. It reads only formulas without a flag, so a roll you have already marked is left out.
3. **Fix each item**, using the tables below. A formula the new notation cannot read shows an error. A formula that reads differently rolls with no error, so do not skip the "Reads differently" items.
4. **Or take it slowly.** Turn on **Legacy mode** while you review. Your old notes roll as before. Mark the formulas you have already written in the new notation with `|nolegacy`.

## Same writing, different meaning

These formulas are valid in both notations, roll without an error, and give a different result. The check command lists them.

| Formula | Before | Now | To get the old result |
| --- | --- | --- | --- |
| `1d6!` | a die on its top face explodes once | explodes again and again, until the die stops showing the top face | `1d6!\|legacy` |
| `1d6!3` | explodes up to 3 times | explodes when the die shows 3 | `1d6!3\|legacy` |
| `2d6!!` | a die on its top face adds one more die into itself, once | it keeps adding dice into itself until it stops | `2d6!!\|legacy` |
| `2d6!!3` | adds up to 3 extra dice into a die on its top face | adds extra dice into a die that shows 3 | `2d6!!3\|legacy` |
| `2d8r` | rerolls a 1 once | rerolls a 1 until it is out of the target. `ro` rerolls once. | `2d8ro` |
| `2d8r2` | rerolls a 1, up to 2 times | rerolls a 2 | `2d8r2\|legacy` |
| `3d6>3` | counts dice above 3 (4 and up) | counts dice of 3 or more | `3d6>4` |
| `1d6!>5` | explodes only on a 6, once | explodes on a 5 or a 6, without a limit | `1d6!>5\|legacy` |
| `1d20r<2` | rerolls a 1, once | rerolls a 1 or a 2, until it is out | `1d20ro<1` |
| `1d4r<2>3` | rerolls a 1 or a 4, once | rerolls a 1 or a 2, then counts the dice of 3 or more | `1d4ro<=1ro>=4` |
| `(5/2)d6` | rolls 2 dice (cuts the number) | rolls 3 dice (rounds it) | `(floor(5/2))d6` |
| `(1-3)d6` | rolls 2 dice and subtracts them | rolls no dice and gives 0 | `0-2d6` |
| `3d6>1d6` | counts the dice above a d6 rolled once | counts the dice of 1 or more, then drops 6 dice, so none are left | `3d6>(1d6+1)` |
| `4d6dl1kh2` | acts in the order written: drops the lowest, then keeps the 2 highest | keeps first, then drops: keeps the 2 highest, then drops the lowest of them | `4d6kh2` |
| `2d6 r` | the `r` after a space is a reroll | the text after a space is a comment, so the `r` does nothing | `2d6ro` |
| `3d6 u` | the `u` after a space makes the dice unique | the `u` is a comment and does nothing | `3d6u\|legacy` |

Notes on the table:

- `|legacy` is always a way out. Where a formula can be rewritten with the same result, the last column shows that instead.
- Inside a Markdown table, a pipe must be written `\|`, as in the first rows above. Outside a table, write `|legacy`.
- A formula with a `{` (a group) is also listed by the check, because the legacy engine ignores the braces.
- `ro` gives the same chances as the old `r`, but it draws the dice in another order, so the same dice can give another number.

### The other way around

A formula written for the new notation can also be read the wrong way by the legacy engine, without an error. The legacy engine ignores braces. In `{4d6+5d8}k4`, the `k4` applies to the d8 only: with four 6s on the d6 and 1, 2, 3, 4, 5 on the d8, it gives 38, and the new notation gives 24. In `{5d6!!}>8`, the `>8` is read as a condition for exploding, so nothing is counted. If you turn on Legacy mode, mark the new formulas with `|nolegacy`.

## Written differently now

These worked in Dice Roller and are gone from the new notation. The new notation has another way to write each one, shown here.

| Before | After | Note |
| --- | --- | --- |
| `5d10>=8-=1` | `5d10>8f1` | Counts the dice of 8 or more, and takes one success away for each 1. The failure target `f` comes right after the success target. |
| `5d6>=1d6` | `5d6>(1d6)` | A target that is rolled goes in parentheses. It is rolled once, not once for each die. |
| `1d66%` | `10*1d6+1d6` | A d66: one d6 for the tens and one for the units. |
| `1d[3-5]` | `1d3+2` | A range of faces, 3 to 5. |
| `1d[3,5]` | `1d3+2` | The same range: 3, 4 or 5. |
| `1d[1,3,5]` | `1d3*2-1` | Only for faces that are evenly spaced. For other faces, use `\|legacy`. |
| `2^3` | `2**3` | The power sign is `**`. If you write `^`, the error says so. |
| `3d` | `3d100` | A die without faces is now an error. The setting for the default faces is gone. |
| `1d6!i` | `1d6!` | An explosion with no limit is the normal one now. |
| `2d6ri` | `2d6r` | A reroll until it stops is the normal one now. |

Each rewrite gives the same result as the old formula for the same dice.

## Only in the legacy engine

These have no equivalent in the new notation. Add `|legacy` to keep them.

| Formula | What it does |
| --- | --- |
| `1dS` | Fantasy AGE stunt die, with stunt points on doubles. |
| `4d6u` | Rerolls dice until all are different. |
| `3d6=!1` | A condition "not equal to". |

Roll these with the flag, for example `` `dice: 1dS|legacy` ``, or turn on Legacy mode.

## What else is different

- **The setting for faces left out is gone.** It only affected the legacy engine. There, `3d` is a 100-sided die, as in Dice Roller. In the new notation, `3d` is an error.
- **Colors.** A result is green when any die that counts shows its top face, red when any shows its bottom face, and blue when both happen. Before, every die had to be at the top or at the bottom. `2d6` with one 6 is green now. The legacy engine keeps the old rule.
- **Text after a space.** In the new notation, `1d20+5 Initiative` is a roll with a comment. Text that looks like dice notation (`4d6 kh3`) is an error, because it would not count in the roll. Join it to the formula, or write `\` before it if it is a comment.
- **Tables.** In a Markdown table, write `\|` for a pipe inside a roll, as in `` `dice: 2d6+1\|form` ``. The plugin takes the backslash off. Before, such a roll gave an error.
- **`dice-mod:`** writes a note after the result when the roll has one. A critical failure in a Savage Worlds test is written as `3 - Critical failure`, so it is not lost when the roll is replaced by its result.
- **New functions.** `floor`, `ceil`, `round`, `abs`, `max`, `min`, `each`, `repeat` and `wild` exist now, and a name followed by `(` is a function. A saved formula named like one of them still works when you write the name alone.

## Check that it worked

Run **Check dice rolls in this vault** again. When it says "No rolls to review", every roll in your notes either has a flag or reads the same in both notations.
