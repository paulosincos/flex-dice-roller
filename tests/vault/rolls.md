---
dex: 2
---
# Rolls

One result: `dice: 1d20+5` and `dice: 2d20kh1+5` here.

With a name: `dice: 1d20+dex`

Six scores: `dice: repeat(6, 4d6dl1)`

Attack and damage: `dice: each({1d20+5[Attack], 2d6+3[Damage]})`

Narrative: `dice: 2g1y1p`

Many: `dice: repeat(50, 1d20)`

An error: `dice: 4d6 kh3`

Flags: `dice: 1d6!|form` and `dice: 1d6|nodice` and `dice: 1d6|none` and `dice: 2d6|paren` and `dice: 1d20|text(Save)`

Writes: `dice-mod: 1d6!`
