# Moving from Dice Roller or Dice Rolls

Flex Dice Roller uses the [Roll20 notation](notation.md). Most simple formulas (`2d6+3`, `4d6kh3`, `3d6>=3`) roll the same as before. Some do not.

The notation of those plugins is here too, with the name **Dice Roller**. Add `|diceroller` to a roll to keep the old notation: `` `dice: 1d6!|diceroller` ``. It follows Dice Roller, so a few formulas of Dice Rolls give different results in it: see [Different from Dice Roller](#different-from-dice-roller).

## The first time

In a vault that has the folder of Dice Roller or of Dice Rolls, the first opening asks if you want to **check your notes.** No note is read before you say yes, and no note is ever changed. With **Check,** a window shows the progress, and lists the formulas that give different results here. The notation stays the Roll20 one.

To keep a formula as it was, add `|diceroller` to it. To read all of them as before, choose **Dice Roller** in **Settings → Flex Dice Roller → Dice notation**. The buttons of the [dice tray](tray.md) still work there: they add `|roll20` to what that notation does not accept.

**Not now** is final, but the command below does the check at any time. If you took Dice Roller out of the vault before, nothing is asked, so start with step 2.

## Step by step

1. **Import your saved formulas.** Open **Settings → Flex Dice Roller** and press **Import** in "Import from Dice Roller or Dice Rolls". Each formula is saved with `|diceroller`, so it keeps the old notation. Narrative dice are saved without a flag. The import also brings the default number of dice and of faces from Dice Roller, unless you changed them here.
2. **Run the command "Check dice rolls in this vault".** It lists the formulas without a flag that the new notation does not accept, or reads with another meaning.
3. **Fix each item:** rewrite it with the tables below, or add `|diceroller`. If a formula is already written for the new notation, such as `1d6!`, add `|roll20` to take it off the list.
4. **Run the command again** until it says "No rolls to review".

To take it slowly, select **Dice Roller** in **Settings → Flex Dice Roller → Dice notation** while you review. Your old notes keep the old notation. Mark the formulas already written in the new notation with `|roll20`: the Dice Roller notation ignores braces, so it can read `{4d6+5d8}k4` with another result and no error. With the Dice Roller notation, `dice: [[2d6]]` stays the table of the note `2d6`; the Roll20 notation rolls it.

## Same writing, different meaning

These formulas roll without an error in both notations, and give a different result. In a Markdown table, as here, a pipe is written `\|`. Outside a table, write `|diceroller`.

| Formula | Before | Now | To get the old result |
| --- | --- | --- | --- |
| `1d6!` | a die on its top face explodes once | explodes again and again, until the die stops showing the top face | `1d6!\|diceroller` |
| `1d6!3` | explodes up to 3 times | explodes when the die shows 3 | `1d6!3\|diceroller` |
| `2d6!!` | a die on its top face adds one more die into itself, once | it keeps adding dice into itself until it stops | `2d6!!\|diceroller` |
| `2d6!!3` | adds up to 3 extra dice into a die on its top face | adds extra dice into a die that shows 3 | `2d6!!3\|diceroller` |
| `2d8r` | rerolls a 1 once | rerolls a 1 until another number comes out | `2d8ro` |
| `2d8r2` | rerolls a 1, up to 2 times | rerolls a 2 | `2d8r2\|diceroller` |
| `3d6>3` | counts dice above 3 (4 and up) | counts dice of 3 or more | `3d6>4` |
| `1d6!>5` | explodes only on a 6, once | explodes on a 5 or a 6, without a limit | `1d6!>5\|diceroller` |
| `1d20r<2` | rerolls a 1, once | rerolls a 1 or a 2, until another number comes out | `1d20ro<1` |
| `1d4r<2>3` | rerolls a 1 or a 4, once | rerolls a 1 or a 2, then counts the dice of 3 or more | `1d4ro<=1ro>=4` |
| `(5/2)d6` | rolls 2 dice (cuts the number) | rolls 3 dice (rounds it) | `(floor(5/2))d6` |
| `(2.5)d6` | rolls 2 dice (cuts the number) | rolls 3 dice (rounds it) | `2d6` |
| `(1-3)d6` | rolls 2 dice and subtracts them | rolls no dice and gives 0 | `0-2d6` |
| `3d6>1d6` | counts the dice above a d6, rolled again for each die | counts the dice of 1 or more, then drops 6 dice, so none are left | `3d6>1d6\|diceroller`: it has no equivalent in the new notation |
| `5d6>=1d6` | counts the dice that reach a d6, rolled again for each die | the same as above | `5d6>=1d6\|diceroller`: it has no equivalent in the new notation |
| `1d6dl1` | a lone die is not dropped: it gives its value | drops the die and gives 0 | `1d6dl1\|diceroller` |
| `4d6dl1kh2` | acts in the order written: drops the lowest, then keeps the 2 highest | keeps the 2 highest, then drops the lowest of them | `4d6kh2` |
| `2d6 r` | the `r` after a space is a reroll | the text after a space is a comment | `2d6ro` |
| `3d6 u` | the `u` after a space prevents repeated dice | the text after a space is a comment | `3d6u\|diceroller` |

## Written differently now

The new notation refuses these formulas and has another way to write each one, with the same result for the same dice.

| Before | After | Note |
| --- | --- | --- |
| `5d10>=8-=1` | `5d10>8f1` | Counts the dice of 8 or more, and takes one success away for each 1. |
| `1d66%` | `10*1d6+1d6` | A d66: one d6 for the tens and one for the units. |
| `1d[3-5]`, `1d[3,5]` | `1d3+2` | A range of faces, 3 to 5. |
| `1d[1,3,5]` | `1d3*2-1` | Only for faces that are evenly spaced. For other faces, use `\|diceroller`. |
| `2^3` | `2**3` | |
| `3d` | `3d100` | The new notation has no default faces. The setting for them, and for the number of dice, is only for the Dice Roller notation now. |
| `F` | `1dF` | One Fudge die. In the new notation `F` is a name. |
| `1d6!i` | `1d6!` | An explosion with no limit is the normal one now. |
| `2d6ri` | `2d6r` | A reroll until it stops is the normal one now. |

## Only in the Dice Roller notation

These have no equivalent in the new notation. Add `|diceroller` to keep them.

| Formula | What it does |
| --- | --- |
| `1dS` | Fantasy AGE stunt die, with stunt points when two dice match. |
| `4d6u` | Rerolls dice until all are different. |
| `3d6=!1` | A condition "not equal to". |

## Different from Dice Roller

The Dice Roller notation here follows the documentation of Dice Roller and, where that is silent, what its code does (version 11.4.2). An obvious defect is not copied. If your notes were written for Dice Roller, these formulas give different results:

| Formula | Dice Roller | Here |
| --- | --- | --- |
| `5d6>=5-=1` | `-=` has no effect | each 1 takes one success away, as documented |
| `1d[3,5]` | a 3 or a 5 | any number from 3 to 5, as documented |
| `2d6!!2` | up to 3 extra dice into a die | up to 2, as documented |
| `4d6kh3>=4`, `4d6s>3`, `4d6u>3` | ignores the condition and adds the dice | counts the dice |
| `4d6kh3dl1`, `3d6dh1kh1` | the last of `k`, `kh` and `dl` replaces the earlier one, the same for `kl` and `dh`, and one does not see what the other took out | each one acts in the order written |
| `2d6kl2`, `2d6dh0` | 0 | keeps every die |
| `2d6dl3` | one die is left | drops every die |
| `2d4!dl1` | drops the extra dice too | drops 1 |
| `(3-3)d6`, `0d6` | rolls 1 die | rolls none |
| `(1d4)d6` | rolls `1d6` | rolls as many d6 as the 1d4 shows |
| `3d6=>4`, `3d6=<4` | are never true | the same as `>=` and `<=` |
| `1d[5,1,3]!` | explodes on the last face written | explodes on the highest |

The [Dice Roller page](https://github.com/paulosincos/diceglot/blob/main/docs/notations/diceroller.md#differences-that-stay) has the reasons and the few differences that have no test of their own.

## Not included

The Dataview rollers (`dice: dv(...)`) are not included. This plugin leaves those codes as they are, and Dice Roller can stay in the vault to roll them. With the two turned on, both act on the codes that both accept.

## Initiative Tracker and Fantasy Statblocks

They roll through Dice Roller. When you turn it off, this plugin [answers in its place](api.md#initiative-tracker-and-fantasy-statblocks), and there is nothing to set. Any other plugin that uses Dice Roller still needs it.

## What else is different

- **The text of `dice-mod:`** is `1d20+5 → [17]+5 → 22`, and Dice Roller writes `1d20+5 -> [17]+5 -> 22`. Texts that are already in your notes do not change. If you use something that reads those texts, such as a Dataview query, change what it looks for.
- **`dice+:`** needs a click to put its result in the note: `` `dice+: 1d20 → [7] → 7` ``. Results that Dice Roller saved in its own data are not read.
- **Colors.** One die on its top or bottom face is enough to color a result. Before, every die had to be there. The Dice Roller notation keeps the old rule.
- **Text after a space** is a comment, as in `1d20+5 Initiative`. Text that looks like dice notation (`4d6 kh3`) is an error.
- **[Narrative dice](notation.md#narrative-dice)** (`2g1y1p`) roll with either notation. `diff` is always a difficulty die, while a defect of Dice Roller turns it into a proficiency die in some formulas.
- **Tables.** `[[Note^id]]`, `[[Note^id]]|Header`, `3d[[Note^id]]`, `1d4+1[[Note^id]]`, `|xy` and `|lookup=` work, and so do lookup tables. The [number of rows](tables.md#a-row-of-a-table) takes only dice, whole numbers, `+`, `-`, `*` and parentheses. A table whose first header is a die or a simple formula, such as `d6` or `2d6+1`, is rolled with it here, while Dice Roller picks any row. Its first column can have `19+`, `≤5` and lists such as `1, 3-5`, and `1,5` is 1 and 5, not 1 to 5.
- **Rolls on [lists, lines, blocks and tags](tables.md#an-item-a-line-or-a-block)** work, with these differences: `[[Note]]` picks from the first table when there is one, and Dice Roller picks any block, which is `[[Note]]|block` here; an item brings the ones below it; tags do not need Dataview; and `dice-mod:` never writes a block id in the note it picks from.
- **Function names.** A name followed by `(` is a function. A saved formula named like one of them, such as `max`, still works when you write the name alone.
