# Problems and questions

## The code shows as plain text

- **It has to start with `dice:`,** with the colon, inside one pair of backticks and in one line. `Dice:` works too. An acute accent (`´`) or an apostrophe is not a backtick: on a phone, there are [ways without it](getting-started.md#on-a-phone).
- **It cannot be in a comment** (`%%`), and a code block with three backticks is not a roll.
- **Is the plugin on?** Look in **Settings → Community plugins**.
- **A Dataview query** of Dice Roller is not read: see what is [not included](migration.md#not-included).

## The roll is underlined

The formula cannot be rolled. Hover over it, or touch and hold it, to read why. The usual reasons:

- **A space before a modifier:** `4d6 kh3` is an error, and `4d6kh3` is not.
- **Another notation:** the message says which flag to add, such as `|diceroller`, `|fvtt` or `|avrae`.
- **A name that is not there:** a saved formula, or a property of the note, was renamed or deleted.
- **A pipe in a Markdown table:** write `\|` for each one, such as `` `dice: 2d6+1\|form` ``.

## A text after the result says that something was not rolled

The formula works, but not all that is written in it counts:

- **"… is in the comment":** the text after a space is a comment, and this one has a piece of a roll, as in `1d8 slashing + 2d6`. To roll it, write it before the text: `1d8 + 2d6 slashing`. To keep it as a comment, write a backslash before the text: `1d8 \ slashing + 2d6`.
- **"… does nothing":** none of these dice has the face that the modifier asks for, as in `3d6x10` of the [Foundry VTT notation](notation.md#foundry-vtt).

## The result is gone

A result stays until Obsidian closes. To keep it in the note, use [`dice+:`](rolls.md#keeping-a-result-in-the-note). Every roll is also in the [history](history.md), and **Undo** in the menu of a roll goes back to the result before.

## A click rolls by accident

Set **When a roll is clicked** to open the details. See the [settings](settings.md#rolls-in-notes).

## The 3D dice do not show

- Look at **Throw 3D dice** in the settings. When the dice are not thrown on this device, because they were slow or because the system is set to reduce motion, it says so, with a button to throw them again.
- The system can reduce motion only for a while: Remote Desktop often turns the animations of Windows off.
- With more than 20 dice, the result just shows.

## Are the 3D dice what decides the result?

No. The numbers are drawn at the click, and the dice are an animation that stops on them.

## A formula gives another result than in Dice Roller

The plugin starts with the Roll20 notation, where some formulas have another meaning: `1d6!` explodes again and again. Add `|diceroller` to the roll, or choose that notation in the settings. The [migration guide](migration.md) has every difference.

## Can I use my formulas of Foundry VTT?

Yes. Add `|fvtt` to the roll, as in `` `dice: 5d10x10cs>=8|fvtt` ``, or choose **Foundry VTT** in **Settings → Flex Dice Roller → Dice notation**. In that notation, a number of the note has an `@` before its name: `1d20 + @dex`. The [notation page](notation.md#foundry-vtt) shows what can be written, and what is different.

## Can I use my formulas of a Discord bot?

Yes, the ones of Avrae and of Rollem. Add `|avrae` or `|rollem` to the roll, as in `` `dice: 4#1d20+2|rollem` ``, or choose the notation in **Settings → Flex Dice Roller → Dice notation**. The [notation page](notation.md#the-notations) shows what each one reads. The commands of the bots, such as `!roll`, stay out of the formula.

## Can I use it with Dice Roller installed?

Yes, but both act on the codes that both accept. To move, follow the [migration guide](migration.md).

## My players do not see the dice

[Dice for the players](second-screen.md) needs the plugin TTRPG Tools - Player Screen turned on, and a computer. If a notice said that it was turned off, turn it on in **Settings → Flex Dice Roller → Integrations**.

## Does it send anything out of my vault?

No. It uses no network, and writes only in the folder of the plugin, and in the notes when you ask for it.

## Another problem

[Tell what is wrong](https://github.com/paulosincos/flex-dice-roller/issues/new/choose), in English or in Portuguese, with the formula and the device.
