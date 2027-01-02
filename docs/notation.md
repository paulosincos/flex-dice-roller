# Dice notation

The plugin accepts four notations. This page is about the default one, and [the others](#the-notations) are at the end.

It is the notation of the [Roll20 Dice Reference](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference). **Every formula it documents works here and gives the same result**, except a few `[[...]]` that are read as tables (see [Table or inline roll](tables.md#table-or-inline-roll)). The extras of this plugin are marked **extension** below, and they never change what a Roll20 formula means. Features of the Roll20 tabletop, such as `?{...}`, `@{...}`, `#macro` and `/roll`, are not supported. Inline rolls in `[[...]]` are: see [Table or inline roll](tables.md#table-or-inline-roll).

The [Roll20 notation page](https://github.com/paulosincos/diceglot-roll20/blob/main/docs/notation.md) has every rule, extension and difference.

## Dice and math

| You write | Meaning |
| --- | --- |
| `1d20`, `d20` | A die of 20 faces. |
| `4dF` | Four Fate dice, each one from -1 to +1. |
| `2d%` | Percentile dice, the same as `2d100`. Extension. |
| `(1d4)d6` | As many d6 as the 1d4 says. |
| `[[2d6]]d5` | An inline roll: as many d5 as the 2d6 says. It can also be the faces (`1d[[2d4]]`) or the target (`3d6>[[1+3]]`). |
| `+ - * /` | The usual operations. `7/2` is 3.5: nothing is rounded automatically. |
| `%`, `**` | Remainder and power. `2**3` is 8. |
| `floor(x)`, `ceil(x)`, `round(x)`, `abs(x)` | Rounding and absolute value. `floor(7/2)` is 3. |
| `max(x, ...)`, `min(x, ...)` | The highest or lowest result. Extension. |

## Modifiers

Write modifiers right after the dice, with no space: `2d6kh1`. They work in a fixed order, whatever the order you write them.

| You write | What it does |
| --- | --- |
| `1d6!` | Explodes: the highest face brings one more die, which can explode too. `!3` explodes on a 3, and `!>5` on a 5 or a 6. |
| `1d6!!` | Explodes, adding everything into the same die. |
| `1d6!p` | Penetrating explosion: each extra die has 1 taken off. |
| `2d6r1` | Rerolls a 1 until another number comes out. Without a number, it rerolls the lowest face. |
| `2d6ro1` | Rerolls a 1 only once. |
| `4d6kh3`, `4d6k3` | Keeps the 3 highest dice. `kl` keeps the lowest. |
| `4d6dl1`, `4d6d1` | Drops the lowest die. `dh` drops the highest. |
| `5d10>7` | Counts the dice of 7 or more, instead of adding them. `<7` counts 7 or less and `=7` counts exactly 7. |
| `3d6>4f1` | Counts the dice of 4 or more, and takes one success away for each 1. |
| `1d20cs>19` | Colors a 19 or a 20 as a critical hit. `cf<3` colors a failure. The total does not change. |
| `5d6m` | Marks the values that appear 2 or more times. `m3` needs 3. |
| `5d6mt` | The total is how many different values appear 2 or more times. |
| `4d6s` | Shows the dice in ascending order. `sd` is descending. |

**`>` and `<` include the number:** `3d6>3` counts 3, 4, 5 and 6. A rolled target goes in parentheses: `5d6>(1d6)`. Extension.

## Groups

A group `{ }` joins rolls, to keep, drop or count them. Without a modifier, it adds them.

| You write | Meaning |
| --- | --- |
| `{4d6+2d8, 3d20+3}kh1` | With commas, the totals of the parts are compared. This example keeps the higher total. |
| `{4d6+3d8}k4` | With no comma, the dice are compared. This example keeps the 4 highest dice of all. |
| `{3d20+5}>21` | Counts the dice that, with the +5, reach 21 or more. |

## Labels and free text

- **A label** `[text]` is a comment shown with the dice: `1d20+5[Attack]`. At the end of an item in `each` or in a group, it names that result.
- **Free text** after a space does not change the result: `1d20+5 Initiative`. When a piece of it looks like a roll, such as the `+ 2d6` of `1d8 slashing + 2d6`, the result is followed by a note that says that it was not rolled. With a backslash before the text (`1d8 \ slashing + 2d6`), there is no note.
- **Text that looks like notation is an error.** Roll20 quietly ignores the `kh3` of `4d6 kh3` and adds all four dice. Here, join it to the formula (`4d6kh3`), or write a backslash before it if it is a comment (`4d6 \ kh3`).
- **Some texts do not work in a note:** a `|` starts a flag, and a code with `](`, `#word` or `dv(` outside a `[[...]]` stays plain code.

## Lists of results

**Extension.** A formula can give several results, and each operation applies to each result:

```
repeat(3, 1d6)       3 results
repeat(3, 1d6)+2     3 results, each with +2
{repeat(3, 1d6)}kh1  the highest of them
```

| Function | What it does |
| --- | --- |
| `repeat(n, x)` | Rolls `x` again `n` times (1 to 100), one result each. |
| `each(x)` | Opens `x` into its parts. `each({1d20, 1d12, 1d8}kh2)` gives the two kept dice as two results. |
| `wild(trait, wild)` | A [Savage Worlds](#savage-worlds) test. |
| `hunger(normal, hunger)` | The pool of d10 of [Vampire](#vampire), with its Hunger dice. A third argument is the difficulty. |
| `bonus(n)`, `penalty(n)` | A d100 with `n` bonus or penalty dice, from 1 to 10, as in [Call of Cthulhu](#call-of-cthulhu). |

Each written die is rolled once. In `repeat(3, 1d6)+1d4`, the same 1d4 is added to the three results. To roll one for each, write it inside: `repeat(3, 1d6+1d4)`.

## Savage Worlds

| You write | What it is |
| --- | --- |
| `dice: wild(1d8!, 1d6!)+2` | A d8 trait with a d6 wild die and a +2 bonus. The higher die is kept. |
| `dice: wild(3d8!, 1d6!)+2` | A Rate of Fire 3 attack: three trait dice and one wild die, keeping the three highest as three results. |
| `dice: wild(1d8!, 1d6!)+1d6!+2` | The first test with a d6 Conviction die. Extra dice go after the function, not inside it. |

It is a **critical failure** when the wild die shows a natural 1 **and** more than half of all the dice, counting the wild die, show one too:

| Trait dice | A 1 is needed on |
| --- | --- |
| 1 | the wild die and the trait die |
| 2 | the wild die and 1 trait die |
| 3 or 4 | the wild die and 2 trait dice |

The extra dice of an explosion do not count. The result shows in red, with a notice: `3 - Critical failure`. Otherwise a test has no color.

## Vampire

The fifth edition of Vampire: The Masquerade, where Hunger dice take the place of some of the dice of the pool.

| You write | What it is |
| --- | --- |
| `dice: hunger(4d10>=6, 2d10>=6)` | A pool of six dice, two of them of Hunger. The result is the number of successes. |
| `dice: hunger(4d10>=6, 2d10>=6, 3)` | The same pool against a difficulty of 3. |
| `dice: hunger(6d10>=6, 0d10)` | A pool with no Hunger. |

Each die of 6 or more is a success, and each pair of 10 is worth four successes instead of two. `>=6` marks the successes in the details, and `hunger(4d10, 2d10)` gives the same result. The dice have to be d10.

| Notice | When | Color |
| --- | --- | --- |
| **Critical success** | It succeeds with a pair of 10, and no 10 is on a Hunger die. | Green |
| **Messy critical** | It succeeds with a pair of 10, and some 10 is on a Hunger die. | Blue |
| **Bestial failure** | It fails with a 1 on a Hunger die. | Red |

With no difficulty, one success is enough. So a `2` with a 1 on a Hunger die has no notice, and it is a bestial failure if the difficulty was higher: write the difficulty for the notice to know it. An average is not possible, because successes are counted one die at a time.

## Call of Cthulhu

`bonus(1)` throws two dice for the tens and one for the units, and uses the lower tens. `penalty(1)` uses the higher one. The die that was not used shows as dropped: `bonus(1)[~~70~~, 40, 3] → 43`. Tens of 00 with a 0 are 100, the worst result.

`1d20+bonus`, with no parentheses, is still the number `bonus` of your note.

## Narrative dice

The dice of Genesys and Star Wars, written as in Dice Roller: `dice: 2g1y1p` is two ability dice, one proficiency die and one difficulty die.

| Die | Faces | Letters (upper or lower case) | Words (lower case) |
| --- | --- | --- | --- |
| Ability | 8 | `g`, `a` | |
| Proficiency | 12 | `y`, `p` (see below) | `pro` |
| Difficulty | 8 | `p`, `d` | `diff` |
| Challenge | 12 | `r`, `c` | |
| Boost | 6 | `b` | `boo` |
| Setback | 6 | `s`, `k` | `sb`, `blk` |
| Force | 12 | `w`, `f` | |

- **`p` is proficiency** when the formula has an `a`, a `c` or a `d` anywhere, as in `1a2p`, and difficulty otherwise, as in `2g1y1p`.
- **Without a number, you get one die:** `ggp` is two ability dice and one difficulty die. One die alone needs its number: `1w`.
- **The whole formula must be narrative dice,** with no math: `2g1y+1` is an error. A saved formula or a number of the note with the same name, such as `cab`, takes priority over the dice.

The result lists what is left after the symbols cancel out, such as `2 Success, 1 Threat, 1 Triumph`, or "Nothing". Triumph also counts as a success, and despair as a failure. A result with a triumph is green, one with a despair is red, and one with both is blue.

## The notations

The notation sets how a formula is read. Choose it in **Settings → Flex Dice Roller → Dice notation**, or end the formula of a single roll with a flag, as in `2d6|fvtt`.

| Notation | Flag | What it is |
| --- | --- | --- |
| **Avrae** | `\|avrae` | The notation of [Avrae](#avrae), the Discord bot, with no names, tables or inline rolls inside a formula. |
| **Basic**, which is not in the settings | `\|basic` | [Only dice and calculations](#basic), as in `(1d6+2)*2`. |
| **Dice Roller** | `\|diceroller` | The notation of the Dice Roller plugin, with no groups, functions or tables in formulas. It follows Dice Roller 11.4.2, with [a few differences](migration.md#different-from-dice-roller). |
| **Foundry VTT** | `\|fvtt` | The notation of [Foundry VTT](#foundry-vtt), where a name needs an `@`, and with no tables or inline rolls inside a formula. |
| **Roll20** (the default) | `\|roll20` | The [notation above](#dice-notation). |
| **Rollem** | `\|rollem` | The notation of [Rollem](#rollem), the Discord bot, with no names, tables or inline rolls inside a formula. |
| **RPG Dice Roller** | `\|rpgdiceroller` | The notation of the JavaScript library [RPG Dice Roller](https://github.com/paulosincos/diceglot/blob/main/docs/notations/rpgdiceroller.md), with no saved formulas, tables or inline rolls inside a formula. |

```markdown
`dice: 1d6!|diceroller` explodes once, and `dice: 1d6!|roll20` explodes without a limit.
```

- A flag takes priority over the setting. It also works in saved formulas, in the roll dialog and in the history.
- Narrative dice work with any notation and need no flag.
- `|obsidiandiceroller` is the full name of `|diceroller`, and both work.
- **Default number of dice** and **Default number of faces**, under **Dice Roller notation** in the same settings, are the values used when the formula does not give them: `d6` rolls one die, and `3d` has 100 faces. Each one is a whole number of 1 or more. The Roll20 notation does not use these settings, and `3d` is an error there.
- If a formula is not valid in one notation but is in another, the error tells you which flag to add.

### Avrae

For people who play on Discord with Avrae, or copy formulas from it:

| You write | What it does |
| --- | --- |
| `2d20kh1`, `4d6pl1` | Keeps the highest die, or drops the lowest. |
| `4d6k>3`, `4d6p1` | Keeps the dice above 3, or drops the ones that are 1. |
| `4d6ro<3`, `4d6rr1` | Rolls the dice below 3 again once, or rolls every 1 again until there is none. |
| `2d8ra8`, `2d8e8` | One more die if there is an 8, or one more for each 8, and for the new ones too. |
| `4d6mi2`, `4d6ma5` | A lower value becomes 2, or a higher one becomes 5. |
| `(2d8, 1d12 + 1)kh1` | Compares the total of each part, and keeps the highest. |
| `1d20 + 4 >= 13` | Is worth 1 when it is true, and 0 when it is not. |
| `7 // 2`, `7 % 2` | Divides and rounds down, or gives the rest of the division. |
| `2d6 [cold]`, `1d20 stealth` | A label, and a comment, which is any text after a space. |

```markdown
`dice: 4d6mi2kh3 + 2d6 [cold]|avrae` and `dice: (2d8, 1d12 + 1)kh1|avrae`
```

- **`k3` keeps the dice that are 3.** For the three highest, write `kh3`.
- **The total has no fraction:** `7 / 2` is 3.
- **`adv` and `dis` are for the bot to read,** and here they are only a comment, as a note after the result says. Write `2d20kh1` or `2d20kl1`.
- **A modifier after a space is an error,** as in `4d6 kh3`. Join it to the dice, or write a backslash before it if it is a comment.

It follows the public documentation of the dice of Avrae, and was not compared with rolls made by the bot. The [Avrae notation page](https://github.com/paulosincos/diceglot-avrae/blob/main/docs/notation.md) has every rule and difference.

### Basic

For who wants only dice, whole numbers, `+`, `-`, `*`, `/` and parentheses. Anything else is an error: modifiers, labels, comments, names and functions.

```markdown
`dice: (1d6+2)*2|basic`
```

It works only with its flag, one roll at a time, and is not in the settings. The [basic notation page](https://github.com/paulosincos/diceglot/blob/main/docs/notations/basic.md) has all that it reads.

### Foundry VTT

For people who play in Foundry VTT, or copy formulas from it:

| You write | What it does |
| --- | --- |
| `1d6x`, `1d6xo` | Explodes with no limit, or only once. `x>=5` explodes on a 5 or a 6. |
| `5d10cs>=8` | Counts the dice of 8 or more. `cf` counts the failures. |
| `4d6kh3`, `4d6dl1` | Keeps the 3 highest dice, or drops the lowest. |
| `2d6r<3`, `2d6rr<3` | Rolls a die again once, or until it does not match. |
| `4d6min2`, `4d6max5` | A lower value becomes 2, or a higher one becomes 5. |
| `{1d20, 10}kh` | Compares the total of each part, and keeps the highest. |
| `4df`, `3dc` | Fate dice, in lower case, and coins, which count the heads. |
| `1d20 + @dex` | A number of the note, or a saved formula: its name comes after an `@`. |
| `2d6[fire]`, `1d20 # Stealth` | A label, and a comment, which needs the `#`. |

```markdown
`dice: 5d10x10cs>=8|fvtt` and `dice: {1d20, 10}kh + 3 # Stealth|fvtt`
```

**`>` and `<` leave the number out,** and in the Roll20 notation they include it: `5d10cs>8` counts only 9 and 10. Write `>=` to be sure in both.

**What no die can show does nothing,** such as the `x10` of `3d6x10`, and a note after the result says so. A `min` or a `max` with no number is an error.

It follows the public documentation of Foundry VTT, and was not compared with rolls made in it. What it does where that documentation is not clear is in the [Foundry VTT notation page](https://github.com/paulosincos/diceglot-fvtt/blob/main/docs/notation.md), with every rule and difference. The values of a character sheet of Foundry VTT, such as `@abilities.dex.mod`, are not in your vault, so use the names of your note.

### Rollem

For people who play on Discord with Rollem, or copy formulas from it:

| You write | What it does |
| --- | --- |
| `4d6k3`, `4d6d1` | Keeps the 3 highest dice, or drops the lowest. `kl` keeps the lowest ones, and `dh` drops the highest. |
| `5d6!`, `5d10!9` | Explodes with no limit on the highest face, or on a 9 or more. |
| `7d10>>8`, `7d10<<2` | Counts the dice of 8 or more, or of 2 or less. |
| `5d6++1`, `3d10--2` | Adds 1 to each die, or takes 2 from each one. |
| `4#1d20+2` | Rolls four times, with a result for each one. |
| `B4`, `G3`, `W6!` | Burning Wheel: counts the dice of 4 or more, of 3 or more, or of 2 or more. With `!`, they explode. |
| `5d8aro` | Rolls all the dice again, and adds them, while they all show the same number. |
| `1d20+3 >= 12` | Is worth 1 when it is true, and 0 when it is not. It goes at the end. |
| `4dF`, `1d20 stealth` | Fate dice, and a comment, which is any text after a space. |

```markdown
`dice: 4#1d20+2|rollem` and `dice: (5d6++1)>>6|rollem`
```

**A formula that could have two results is an error,** because the documentation of Rollem does not say which one is right. Parentheses solve it: `(7d10>>8)+2`, and not `7d10>>8+2`.

**A modifier after a space is an error too,** as in `5d6 k3`. Join it to the dice, or write a backslash before it if it is a comment.

It follows the public documentation of Rollem, and was not compared with rolls made by the bot. The [Rollem notation page](https://github.com/paulosincos/diceglot-rollem/blob/main/docs/notation.md) has every rule and difference.
