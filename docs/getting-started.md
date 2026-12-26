# First steps

## Install

1. In Obsidian, open **Settings → Community plugins**. If it asks, turn community plugins on.
2. Choose **Browse**, and look for [Flex Dice Roller](https://community.obsidian.md/plugins/flex-dice-roller).
3. Choose **Install**, and then **Enable**.

There are two other ways:

- **By hand:** make the folder `.obsidian/plugins/flex-dice-roller` in your vault, and put in it the three files of the [latest release](https://github.com/paulosincos/flex-dice-roller/releases/latest): `main.js`, `manifest.json` and `styles.css`. Then turn the plugin on in **Settings → Community plugins**.
- **[BRAT](https://github.com/TfTHacker/obsidian42-brat),** to try the betas of the next versions: add the beta plugin `paulosincos/flex-dice-roller`.

It was used on Windows, an Android phone, an Android tablet and an iPhone so far, and not on macOS, Linux or an iPad. If you have one of those, the [checks by hand](manual-checks.md) say what to look at.

## Your first roll

1. **Write it.** In any note, type `` `dice: 1d20+5` ``, with the backticks. It becomes a small box with the formula.
2. **Click it.** The dice are rolled, and the result shows after the formula. The dice also cross the window. Another click rolls again.
3. **Look at the dice.** Hover over the result, or touch and hold it. The details show each die, and the menu, in the right button, has what else the roll can do.

To change the formula, put the cursor inside the code.

### On a phone

The backtick is hard to find on the keyboard of a phone, and there are three ways without it. Open the note to write, and put the cursor where the roll goes:

- **The command Insert a roll in the note** writes `` `dice: 1d20` `` with the formula selected, ready for yours. In the settings of Obsidian, it can be added to the toolbar over the keyboard.
- **The dice tray:** write the formula with its buttons, and choose **Insert this formula in the note** in the **…** on top.
- **The command Roll dice…** has the button **Insert roll**.

If you type it, the acute accent (`´`) and the apostrophe (`'`) look like a backtick, and are not one.

## Without a note

The command **Open dice tray** opens a panel at the side, with buttons for the dice and every roll you made. In its **…**, choose the [template](tray.md#templates) of your game. The command **Roll dice…** has the same buttons in a window, and can write the roll in the note.

## Where to go now

- **Your game:** [what to write in each one](games.md).
- **What a formula can have:** [the notation](notation.md) and the [flags](flags.md).
- **Random tables:** [rows, items and texts picked from your notes](tables.md).
- **Many rolls together:** [a block with one roll on each line](block.md).
- **You used Dice Roller:** the [migration guide](migration.md).
- **Something went wrong:** [problems and questions](help.md).

## Language

The interface follows Obsidian's language setting: English, 简体中文, 日本語, 한국어, Español, Deutsch, Français, Português (Brasil) and Русский.
