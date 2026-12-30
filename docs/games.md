# What to write in each game

Examples to copy into a note. The [dice tray](tray.md#templates) has a template with the buttons of each of these games. The names of the games belong to their owners, and this plugin is not made or approved by them.

## D&D, Pathfinder and other games of d20

| For | You write |
| --- | --- |
| A test | `dice: 1d20+5` |
| Advantage, disadvantage | `dice: 2d20kh1+5`, `dice: 2d20kl1+5` |
| An attack with its damage | `dice: each({1d20+5[Attack], 2d6+3[Damage]})` |
| A great weapon, which rerolls a 1 or a 2 once | `dice: 2d6ro<2+3` |
| Ability scores | `dice: repeat(6, 4d6dl1)` |
| A fireball | `dice: 8d6` |
| A critical on a 19 or a 20 | `dice: 1d20cs>19+5` |

With `dex: 3` in the properties of the character's note, `dice: 1d20+dex` uses it.

## Savage Worlds

| For | You write |
| --- | --- |
| A test, with a d8 and the wild die | `dice: wild(1d8!, 1d6!)+2` |
| A test of an extra | `dice: 1d8!` |
| Three shots with one wild die | `dice: wild(3d8!, 1d6!)+2` |
| Damage | `dice: 2d6!+1` |
| A test with a d6 of Conviction | `dice: wild(1d8!, 1d6!)+1d6!+2` |

A critical failure shows in red, with a notice. The [notation](notation.md#savage-worlds) explains when it happens.

## Fate

| For | You write |
| --- | --- |
| A roll with a +2 skill | `dice: 4dF+2` |
| The dice alone | `dice: 4dF\|rolls` |

## Powered by the Apocalypse, Traveller and other games of 2d6

| For | You write |
| --- | --- |
| A move | `dice: 2d6+1` |
| Advantage, disadvantage | `dice: 3d6kh2+1`, `dice: 3d6kl2+1` |

## Daggerheart

| For | You write |
| --- | --- |
| The duality dice | `dice: 1d12[Hope]+1d12[Fear]+2\|rolls` |
| Advantage, disadvantage | `dice: 1d12[Hope]+1d12[Fear]+1d6`, `dice: 1d12[Hope]+1d12[Fear]-1d6` |

## Call of Cthulhu

| For | You write |
| --- | --- |
| A test | `dice: 1d100` |
| One bonus die, two penalty dice | `dice: bonus(1)`, `dice: penalty(2)` |
| Damage | `dice: 1d10+1d4` |

The result is not compared with the skill. The [notation](notation.md#call-of-cthulhu) explains how the dice are thrown.

## Vampire

The fifth edition, with its Hunger dice.

| For | You write |
| --- | --- |
| A pool of six dice, two of them of Hunger | `dice: hunger(4d10>=6, 2d10>=6)` |
| The same, against a difficulty of 3 | `dice: hunger(4d10>=6, 2d10>=6, 3)` |

The result says if it is a critical success, a messy critical or a bestial failure, as the [notation](notation.md#vampire) explains. For a reroll with Willpower, [edit the roll](history.md#editing-a-roll) and select up to three normal dice: new ones are rolled in their place.

## Genesys and Star Wars

| For | You write |
| --- | --- |
| Two ability dice, one proficiency and two of difficulty | `dice: 2g1y2p` |
| The Force die | `dice: 1w` |

The letters are in [narrative dice](notation.md#narrative-dice).

## Games that count successes

| For | You write |
| --- | --- |
| Shadowrun: d6, 5 or more | `dice: 12d6>=5` |
| Year Zero: d6, only the 6 | `dice: 5d6>=6` |
| Vampire: d10, 6 or more | `dice: 6d10>=6` |
| Chronicles of Darkness: d10, 8 or more, and the 10 explodes | `dice: 6d10>=8!` |

## In any game

| For | You write |
| --- | --- |
| A row of a random table, or an item of a list | `dice: [[Treasure]]` |
| Someone from the notes with a tag | `dice: #npc\|link` |
| A name in the place of the formula | `dice: 1d8+2\|label(⚔️ Sword)` |
| A result that stays in the note | `dice+: 1d100` |
| A result that replaces the code | `dice-mod: 3d6*10` |
