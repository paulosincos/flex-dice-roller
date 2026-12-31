# For other plugins and scripts

A plugin, a [Templater](https://github.com/SilentVoid13/Templater) template or a DataviewJS block can roll with `window.FlexDiceRoller`. It is in the [promise](promise.md) of 1.0. For TypeScript, copy the file of types: [flex-dice-roller.d.ts](https://github.com/paulosincos/flex-dice-roller/blob/main/docs/flex-dice-roller.d.ts).

## Roll

```js
const roll = await FlexDiceRoller.roll('2d20kh1+5', { label: 'Attack' });
if (roll.ok) console.log(roll.total, roll.breakdown);
else console.log(roll.error);
```

`roll` never throws. For a formula with an error, it returns `{ ok: false, error }`, with the text that a person would see. When it works:

| | What it is |
| --- | --- |
| `total` | The number of a roll with one result; `null` for several results, a text or symbols. |
| `results` | A list with each result: its `label`, its `value` (a number, or `null`) and its `text`. A [coin](dice-3d.md#the-coin) has its word in `text`, and 1 or 2 in `value`. |
| `text` | The results as the plugin writes them: `22`. |
| `breakdown` | The results with their dice: `[17]+5 → 22`. A die that does not count is between `~~`. |
| `highlight` | `'max'`, `'min'` or `'mixed'` when a die shows its highest face, its lowest, or there are both; `null` otherwise, and with several results. |

The options, all of them optional:

| Option | What it does | Without it |
| --- | --- | --- |
| `source` | The path of the note where the names and the links of the formula are looked for. | The open note. |
| `notation` | `'avrae'`, `'basic'`, `'diceroller'`, `'fvtt'`, `'roll20'`, `'rollem'` or `'rpgdiceroller'`, for a formula with no flag. | The one of the settings. |
| `label` | The label of the card in the history. | None. |
| `history` | Adds the roll to the history. | It is not added. |
| `dice3d` | Throws the 3D dice, if the settings have them on. The answer comes when they stop. | They are not thrown. |

A formula can also be a [table, a list or a tag](tables.md), as in `roll('[[Rumors]]')`.

## Check a formula

`FlexDiceRoller.check('1d20+')` returns `{ ok: false, error }`, or `{ ok: true }`, without rolling. It does not read other notes, so a link to a table that does not exist is only found by `roll`.

## Draw a roll that can be clicked

```js
await FlexDiceRoller.render(el, 'dice: 1d20+dex|label(Dodge)', { component, source: 'Characters/Ana.md' });
```

It puts the roll inside the element `el`, as in a note. `component` is a `Component` of Obsidian, and the roll stops working when that is unloaded. If the code does not start with `dice:`, it is added. A code that writes in the note, such as `dice-mod:`, is not drawn, and `dice+:` rolls without keeping the result.

## Events

They are events of the workspace:

```js
this.registerEvent(this.app.workspace.on('flex-dice-roller:rolled', (roll) => {
  console.log(roll.formula, roll.text);
}));
```

- **`flex-dice-roller:loaded`** when the API is ready. Your plugin may load first, so check `window.FlexDiceRoller` and, if it is not there, wait for this event.
- **`flex-dice-roller:rolled`** for each roll that goes to the history, also the ones of a person. It has what `roll` returns, and also `formula`, `label` and `source` (the path of the note, or `null`).

## Examples

Hit points of a new monster, with Templater:

```md
<%*
const hp = await FlexDiceRoller.roll('4d8+8');
tR += hp.ok ? `Hit points: ${hp.total}` : hp.error;
%>
```

An attack for each creature of a folder, in a `dataviewjs` block:

```js
for (const page of dv.pages('"Monsters"').where((p) => p.attack)) {
  const line = dv.el('p', `${page.file.name}: `);
  await FlexDiceRoller.render(line, page.attack, { component: this.component, source: page.file.path });
}
```

## Initiative Tracker and Fantasy Statblocks

These two plugins roll through the API of Dice Roller. When one of them is on and Dice Roller is not, this plugin answers in its place, so they roll as before: initiatives, hit points, numbers of creatures, and the dice inside a stat block. Their formulas are read in the [Dice Roller notation](notation.md#the-notations).

Only what these two use is available, and it can change with them, so it is not in the promise of 1.0. For a plugin of yours, use `FlexDiceRoller`. The setting is **In place of Dice Roller**, in [Integrations](settings.md#integrations).
