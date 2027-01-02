# Dice for the players

*Only on computers.* With the plugin [TTRPG Tools - Player Screen](https://community.obsidian.md/plugins/ttrpg-tools-screen), a roll can show on the window that your players see, on a second monitor, a TV or a projector: big 3D dice, and then the label and the total.

<img src="./images/second-screen.png" width="560" alt="The window of the players: two d20, one of them dimmed, a d6, the word Attack and the total.">

## Send a roll

Install Player Screen and turn it on. The actions show up by themselves:

- **Roll on the second screen,** for a new roll: in the menu and the details of a roll in a note, and beside **Roll** in the dice tray, in the roll dialog and in **Change and roll**. The roll shows in your own window too, as always, with the 3D dice if they are on.
- **Show on the second screen,** for a roll that was already made: in the **…** of its card in the [history](history.md). The dice fall on the same faces, and nothing is rolled.

Two [commands](settings.md#commands) do the same, and can have a hotkey. Nothing is sent to the players automatically: you send each roll.

When the window of the players is closed, it opens first, and the keyboard stays in yours.

## What the players see

- **The dice, the label and the total.** Never the formula, which would give away the bonus of an enemy. Without a [label](flags.md), only the total.
- **What the game says about the roll,** such as "Critical failure", and each result with its label when there are several. What it says about the formula, such as a piece that [was not rolled](help.md#a-text-after-the-result-says-that-something-was-not-rolled), only you see.
- **The [colors](dice-3d.md#colors-of-the-3d-dice) of your 3D dice.** They show here even with **Throw 3D dice** off.
- With more than 20 dice, the result shows alone. When the system is set to reduce motion, the dice are already at rest, unless you chose to [throw them anyway](dice-3d.md).

A roll stays for 8 seconds after its dice stop, or for the time in the [settings](settings.md#integrations). A new one replaces it.

Rolls that pick from tables, lists or tags, averages and `dice-mod:` cannot be sent. A card of the history needs its dice, which are kept for the newest 100 rolls and for the pinned ones.

## When it does not work

A roll never depends on Player Screen: your result, your card and your dice are there even when the other window fails, and a notice tells you about the failure. After three failures in a row, the integration is turned off, and the notice has a button to turn it on again. The setting is in **Settings → Flex Dice Roller → Integrations**.
