# Look of the rolls

**Look of the rolls** in the settings has three: filled, outline and text only. A theme or a [CSS snippet](https://help.obsidian.md/snippets) can change these variables, on `body`:

| Variable | What it is |
| --- | --- |
| `--flex-dice-roller-background` | The background of a filled roll. |
| `--flex-dice-roller-background-hover` | The background under the mouse. |
| `--flex-dice-roller-border` | The color of the border, of a filled or an outline roll. |
| `--flex-dice-roller-radius` | The corners. |
| `--flex-dice-roller-color` | The color of a result with no critical. |
| `--flex-dice-roller-icon` | The color of the icon. If you choose one in the settings, that one is used. |
| `--flex-dice-roller-dice` | The color of the 3D dice. For this one and the next ones, if you choose a color in the settings, that one is used. |
| `--flex-dice-roller-dice-d2`, `-d4`, `-d6`, `-d8`, `-d10`, `-d12`, `-d20`, `-d100`, `-df`, `-other` | The color of a type of 3D die. `-other` is the spinner. |
| `--flex-dice-roller-dice-exploding`, `-wild`, `-hunger` | The colors of the rules for the dice of an explosion, for the wild die and for the Hunger dice of Vampire. |
| `--flex-dice-roller-dice-ability`, `-proficiency`, `-difficulty`, `-challenge`, `-boost`, `-setback`, `-force` | The colors of the narrative dice. |
| `--flex-dice-roller-max`, `-min`, `-mixed` | The colors of the highest face, of the lowest one, and of both. |

```css
body {
  --flex-dice-roller-background: var(--background-secondary);
  --flex-dice-roller-max: gold;
}
```
