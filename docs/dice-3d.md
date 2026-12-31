# 3D dice

**Throw 3D dice** in the settings makes the dice of a roll cross the window and stop near it, on its result, which shows when they land. It starts on. The other choices are **Only on a computer** and off.

<img src="./images/dice.png" width="732" alt="A note after a click on 4d6dl1+1d20. Five 3D dice are just below the roll, showing the faces of the result, and the lowest d6 is dimmed.">

- **The dice are only an animation.** The numbers are drawn at the click, exactly as with 3D dice off, and the dice do not influence them.
- **Click again** to see the result at once. It does not roll again.
- **Where:** every roll you ask for, in a note, the dice tray, the dialog or a card. Never for an average, or for the die that picks the row of a table. After [an edit](history.md#editing-a-roll), only the new dice are thrown.
- **Which dice:** d4, d6, d8, d10, d12, d20, d100 (two d10), Fate dice and the narrative dice. The `d66%` of the Dice Roller notation is two d6, the tens and then the units. With more than 20 dice, the result just shows.
- **A d2 is a coin,** which [says what you want](#the-coin).
- **Any other die is a spinner,** such as a d3, a d7 or a d30. It enters spinning, with a blurred number, and the result is the only one that it shows when it stops.
- A dropped die lands dimmed, and an explosion lands after the others.
- **A flame marks each die that exploded.** Its tip rises from behind the die when it stops. **Mark the dice that exploded** in the settings turns it off.
- **Dice colors** opens a window with the [colors](#colors-of-the-3d-dice).

**When your system is set to reduce motion,** nothing is thrown, and **Throw 3D dice** in the settings says so. **Throw them anyway,** beside it, throws them on that device. The icon of a roll does not turn either: at a click the old result goes away, and the new one shows a moment later. Remote Desktop often turns the animations of Windows off, and the battery saver of a phone can do it too, so the dice can be missing only for a while.

**On a slow device** the dice are turned off by themselves: when the animation stutters in two throws in a row, that device only shows the results from then on, and a notice says so. The button of the notice, or **Throw them here** in the settings, makes it throw them again, always. Nothing changes on your other devices.

The dice can also show on [the window of your players](second-screen.md).

## The coin

A `1d2` throws a coin. Its faces are 1 and 2, and a flag can change them:

| Flag | Faces |
| --- | --- |
| `\|coin(yn)` | Yes and No, in the language of the plugin. Yes is the 2. |
| `\|coin(+-)` | + and −. The + is the 2. |
| `\|coin(ht)` | Heads and tails: the 3D coin has a portrait and a crown. Heads is the 2. |
| `\|coin(Left, Right)` | Any two texts, with a comma between them. An emoji works too. |
| `\|coin(1, 2)` | The numbers. |

In the other ones, the first face is the 1, and the second one is the 2. The 2 is the highest face, so it is the one that explodes: a `1d2!|coin(yn)` rolls again at each Yes. The result is only the text of the face, such as `Yes`, with no number and no color of a critical. In the place of the formula is the coin that was thrown, as in `Coin: Yes / No`, or `luck: Yes / No` for a saved formula: in the note, in the history and in what is copied. A coin that explodes shows every face, as they came: `1d2!: Yes / No → Yes, Yes, No`. This is for one coin alone: in `3d2` or `1d2+1`, the result is a number, and the 3D coins still show their faces.

The flag works in a code of a note, in the field of the [dice tray](tray.md#the-button-of-the-coin) and of the dialog, and in a saved formula, which brings its coin when it is rolled alone. The history keeps the faces of each roll, so a roll made again has the same ones.

## Colors of the 3D dice

<img src="./images/colors.png" width="560" alt="The window of the colors: the default color, the rules with their arrows, and a formula to try, whose dice have the colors of the rules.">

The color of a die is decided in the order of a list, from top to bottom. It starts with the **default color,** which is the accent color of your theme until you choose another. Then each rule that fits the die replaces the color of the ones above it, so the last one that fits wins. The arrows change the order.

Four rules are there from the start, and can be changed or deleted:

- **The coin,** which is a d2. It is gold, or silver when the dice are already near gold. It is the first rule, so any other one takes priority over it.
- **The Hunger dice** of [Vampire](notation.md#vampire), which are the second part of `hunger(4d10, 2d10)`. They are red, or blue when the dice are already near red.
- **Dice of an explosion.** They are orange, or blue when the dice are already near orange.
- **The wild die** of [Savage Worlds](notation.md#savage-worlds), which is the last one of `wild(1d8!, 1d6!)`, and its explosions. It is green, or pink when green is too near the others.

**New rule** makes one of yours, with a color, a name if you want one, and up to three conditions that all have to be true:

| Condition | What it can be |
| --- | --- |
| Type of die | d2 to d100, dF, or any other die, which is a spinner. |
| Face | The highest or the lowest one, a number, or at least or at most a number. |
| Inside a function | Such as `wild()` or `max()`, and in which part of it: any, the first, the last, or a number from the start or from the end. The parts are what the commas separate, so the three dice of `wild(3d8!, 1d6!)` are the first one. |
| Label | The text after the dice, such as `fire` in `2d6[fire]`. |
| Saved formula | The dice that come from it, as in `attack+1d6`. |
| Place in the formula | Inside a group `{ }` or an inline roll `[[ ]]`, subtracted from the total, or from a table. |
| Modifier of the dice | Explodes, rolls again, keeps or drops, counts successes, or marks repeated values. |
| What happened to the die | Such as created by an explosion, dropped, a success or a critical. |

- For "or" instead of "and", make two rules with the same color.
- A rule that depends on the result colors the die only when it stops, so the color does not give the result away.
- **Try a formula,** at the end of the window, shows its dice with the colors of the rules.
- **Restore the defaults** brings back the four initial rules and deletes yours.

The rules are only for the 3D dice, and not for the text of a result. Narrative dice always keep their own colors.
