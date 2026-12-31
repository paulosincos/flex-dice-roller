# The dice tray

<img src="./images/panel.png" width="300" alt="The dice tray with the buttons of D&D: saved formulas, the field, advantage and disadvantage, the dice, and the cards of the history.">

The dice tray has the roller and the [history](history.md), in the right sidebar. The command **Open dice tray** opens it.

## The roller

The dice tray, in the sidebar, and the roll dialog have the same parts:

- **The field** shows what is wrong while you type. Press Enter, or **Roll**.
- **The buttons** build the formula, and are the ones of the [template](#templates) you choose.
- **Saved formulas** are above the field, under a title that folds them. On a phone or a tablet they start folded, and each device remembers how you left them. A click rolls one. The right button, or touch and hold, has the other actions: put it in the field without rolling, edit it and delete it. The star saves the formula of the field.

**Insert this formula in the note,** in the **…** of the dice tray, writes what is in the field as a roll, where the cursor of the note is. The note has to be open to write.

**Documentation,** in the same **…**, opens these pages in the browser. They are also at the top of the [settings](settings.md#settings).

On a phone the roller is at the bottom of the dice tray.

## Templates

Choose the buttons for the game you play, in the **…** of the dice tray or in **Settings → Flex Dice Roller → Dice template**. The buttons of the game come first. After them, every template has d4 to d100, with a d2 before them in Basic, D&D and Call of Cthulhu, a button that takes the last die back, and − and +, which change the number at the end. The formula can always be typed.

| Template | Buttons of the game |
| --- | --- |
| Basic | **Coin,** which [goes through the coins](#the-button-of-the-coin). It is the default template. |
| D&D | **Advantage** and **Disadvantage**, which turn the first `1d20` into `2d20kh1` or `2d20kl1`. |
| Savage Worlds | **Wild die**, which turns the last die into a [test](notation.md#savage-worlds): `1d8!+2` is `wild(1d8!, 1d6!)+2`. With no die in the field, it asks for the trait die. The buttons d4 to d12 have a small flame, because their dice explode (`1d8!`). It has the **Coin** of Basic too. |
| Fate | `4dF`. |
| 2d6 (PbtA, Traveller) | `2d6`, with **Advantage** (`3d6kh2`) and **Disadvantage** (`3d6kl2`). |
| Daggerheart | **Hope + Fear** (`1d12[Hope]+1d12[Fear]`), with **Advantage** (`+1d6`) and **Disadvantage** (`-1d6`). |
| Call of Cthulhu | `1d100`, with **Bonus** (`bonus(1)`) and **Penalty** (`penalty(1)`). Another click changes it to two dice, and one more takes them out. |
| Vampire (V5) | **Normal die**, **Hunger die** and **Difficulty**, which make a [pool](notation.md#vampire) and show the numbers that it has. Type how many dice the pool has, such as `6`, and each click on **Hunger die** changes a normal die into one of Hunger: with two clicks, `hunger(4d10>=6, 2d10>=6)`. With no normal die left, it adds one of Hunger. Each click on **Difficulty** adds 1, up to 7, and the next one takes it out. With it, the result can say when a test with some successes is a bestial failure. |
| Successes | A button for each kind of dice pool: d6 with 5+ (Shadowrun), d6 with 6 (Year Zero), d10 with 6+ (Vampire) and d10 with 8+ (Chronicles of Darkness). Each click adds one. Or type how many first: `12` and a click give `12d6>=5`. |
| Genesys | A button for each [narrative die](notation.md#narrative-dice), with its color and shape. The two with an arrow **upgrade** a die: ability to proficiency, and difficulty to challenge. With none to upgrade, they add one. |
| Star Wars | The same, and the Force die. |

Narrative dice and numbers cannot be in one formula, so a die of the other kind starts a new formula, and a message tells you.

On a phone with little room, some buttons go to the **…** beside the field: for games with dice buttons of their own, such as Fate and Genesys, the common dice, and in the other templates − and +.

Clicking a button that is on takes what it wrote out of the formula. When the [notation](notation.md#the-notations) you chose does not accept what a button writes, `|roll20` is added at the end of the formula. This does not happen when the formula would mean something else in the Roll20 notation, such as `3d6cs>=5` of Foundry VTT, `2d6>5` of Dice Roller or `4d6k3` of Avrae: an error shows then.

### The button of the coin

In Basic and Savage Worlds, the button **Coin** is for a quick question. Each click goes to the next [coin](dice-3d.md#the-coin), and the button shows which one it is: **Yes / No**, **+ / −**, **Heads / Tails**, and then no coin. A coin is thrown alone, so it replaces the formula that was in the field, which comes back when you take the coin out.

The plain `1d2`, with 1 and 2, is not one of them: the button **d2** adds it as any other die, in the templates of games where it is an amount of damage or of something lost.

### Exploding dice

In Basic, D&D, Savage Worlds and Successes, the button with a flame, beside − and +, makes the last die of the formula explode, and shows how:

| The button | Roll20, RPG Dice Roller and Rollem | Avrae | Foundry VTT | Dice Roller |
| --- | --- | --- | --- | --- |
| off | `1d6` | `1d6` | `1d6` | `1d6` |
| `1×`: one more die, only once | | | `1d6xo` | `1d6!` |
| `∞`: one more die for each highest face | `1d6!` | `1d6e6` | `1d6x` | `1d6!i` |

Only Foundry VTT and Dice Roller have an explosion that happens only once. With a target, the `!` goes after it in Roll20 and RPG Dice Roller, as in `3d10>=8!`: `3d10!>=8` explodes on 8 or more. It goes before it in Foundry VTT, `3d10xcs>=8`, and in Rollem, `3d10!>>8`. The basic notation has no explosion, so the button adds `|roll20` to its formula.

The buttons of Fate and of Successes write `4df` and `1d6cs>=5` when the notation you chose is the one of Foundry VTT. In the one of Avrae or of Rollem, `>=` compares the whole roll, so the buttons of Successes write `1d6>=5|roll20`.

### A template of your own

**New template**, in the **…** of the dice tray under the templates, or in **Settings → Flex Dice Roller → Your templates**, opens a window with a dice tray on top to try the buttons, and:

- **Name,** as it is in the list of templates.
- **Start from,** which copies the buttons of any template.
- **All the dice,** the buttons from d2 to d100, after the others. − and + are always there.
- **Explosion button,** the one with the [flame](#exploding-dice), which is always beside − and +.
- **Buttons,** in the order you want, up to 40.

There are two kinds of button:

- **Add a button** makes one that writes a text, such as `1d8+2`, `1d6>=5` or `-1d4`. **On click** sets what it does:
  - **Always add:** each click adds one more, at the end of the formula, with its sign or with `+`. The same die adds up: `1d6`, `2d6`, `3d6`.
  - **Add or remove:** one click adds it and the next one removes it, such as the `4dF` of Fate. It goes before the rest of the formula, and the button stays lit while it is there.

  It can also write a coin of yours, such as `1d2|coin(Left, Right)`.

  What it writes is checked when you save it, and can have a [flag](notation.md#the-notations), such as `1d6!i|diceroller`. That flag is for the whole formula, so the one of the last button you clicked counts.
- **Add a ready button** offers what a text cannot do: advantage and disadvantage, the wild die, bonus and penalty dice, the dice of Vampire, the upgrades of the narrative dice, and the [coin](#the-button-of-the-coin).

**Edit the template** is in the same places while your template is in use, and has a button that deletes it. The templates of the plugin cannot be changed: start a new one from them.

### Names of the games

The names of the games belong to their owners. This plugin is not made or approved by them.
