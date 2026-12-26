# Results

One result: `dice: 1d20+5|form`

Six scores: `dice: repeat(6, 4d6dl1)|form` and text after them.

Attack and damage: `dice: each({1d20+5[Attack], 2d6+3[Damage]})|form`

Many dice: `dice: 60d6|rolls`

No icon: `dice: 1d6!|form|nodice` and only the dice `dice: 3d6|rolls` and only the formula `dice: 3d6|form|norolls`

Narrative: `dice: 2g1y1p|form`

After it: `dice: 2d6|paren`, a text `dice: 1d20|text(Save)`, nothing yet `dice: 1d6|none`

A row: `dice: [[tables#Ranges]]` and a gap `dice: [[#Gap]]` and a wrong one `dice: [[#Wrong]]`

Writes: `dice-mod: 2d1` and `dice-mod: 3d1+1`

## Gap

| d1 | Item |
| --- | --- |
| 2-3 | Nothing gets here |

## Wrong

| d2 | Item |
| --- | --- |
| 1-2 | First |
| 2 | Second |
