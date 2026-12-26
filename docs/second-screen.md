# Dice for the players

*Only on computers.* With the plugin [TTRPG Tools - Player Screen](https://community.obsidian.md/plugins/ttrpg-tools-screen), a roll can show on the window that your players see, on a second monitor, a TV or a projector: big 3D dice, and then the label and the total.

<img src="./images/second-screen.png" width="560" alt="The window of the players: two d20, one of them dimmed, a d6, the word Attack and the total.">

## Send a roll

Install Player Screen and turn it on. The actions show up by themselves:

- **Roll on the second screen,** for a new roll: in the menu and the details of a roll in a note, and beside **Roll** in the dice tray, in the dialog and in **Roll with a change**. Your own window rolls as always, with its 3D dice when they are on.
- **Show on the second screen,** for a roll that was already made: in the **…** of its card in the [history](history.md). The dice fall on the same faces, and nothing is rolled.

Two [commands](settings.md#commands) do the same, and can have a hotkey. Nothing goes to the players by itself: you send each roll.

When the window of the players is closed, it opens first, and the keyboard stays in yours.

## What the players see

- **The dice, the label and the total.** Never the formula, which would tell the bonus of an enemy. Without a [label](flags.md), only the total.
- **What the game says about the roll,** such as "Critical failure", and each result with its label when there are several.
- **The [colors](dice-3d.md#colors-of-the-3d-dice) of your 3D dice.** They show here even with **Throw 3D dice** off.
- With more than 20 dice, the result shows alone. When the system asks for less motion, the dice are already at rest, unless you chose to [throw them anyway](dice-3d.md).

A roll stays for 8 seconds after its dice stop, or for the time in the [settings](settings.md#integrations). A new one takes its place.

Rolls that pick from tables, lists or tags, averages and `dice-mod:` cannot be sent. A card of the history needs its dice, which are kept for the newest 100 rolls and for the pinned ones.

## When it does not work

A roll never depends on Player Screen: your result, your card and your dice are there even when the other window fails, and a notice tells you. After three failures in a row, the integration turns itself off, and its notice has a button to turn it on again. The setting is in **Settings → Flex Dice Roller → Integrations**.
