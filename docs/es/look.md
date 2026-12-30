# Aspecto de las tiradas

**Aspecto de las tiradas,** en los ajustes, tiene tres: con fondo, con borde y solo texto. Un tema o un [fragmento de CSS](https://help.obsidian.md/snippets) puede cambiar estas variables, en `body`:

| Variable | Qué es |
| --- | --- |
| `--flex-dice-roller-background` | El fondo de una tirada con fondo. |
| `--flex-dice-roller-background-hover` | El fondo bajo el ratón. |
| `--flex-dice-roller-border` | El color del borde, de una tirada con fondo o con borde. |
| `--flex-dice-roller-radius` | Las esquinas. |
| `--flex-dice-roller-color` | El color de un resultado sin crítico. |
| `--flex-dice-roller-icon` | El color del icono. Si eliges uno en los ajustes, se usa ese. |
| `--flex-dice-roller-dice` | El color de los dados 3D. En esta y en las siguientes, si eliges un color en los ajustes, se usa ese. |
| `--flex-dice-roller-dice-d2`, `-d4`, `-d6`, `-d8`, `-d10`, `-d12`, `-d20`, `-d100`, `-df`, `-other` | El color de un tipo de dado 3D. `-other` es la peonza. |
| `--flex-dice-roller-dice-exploding`, `-wild`, `-hunger` | Los colores de las reglas para los dados de una explosión, para el dado salvaje y para los dados de Ansia de Vampiro. |
| `--flex-dice-roller-dice-ability`, `-proficiency`, `-difficulty`, `-challenge`, `-boost`, `-setback`, `-force` | Los colores de los dados narrativos. |
| `--flex-dice-roller-max`, `-min`, `-mixed` | Los colores de la cara más alta, de la más baja, y de las dos. |

```css
body {
  --flex-dice-roller-background: var(--background-secondary);
  --flex-dice-roller-max: gold;
}
```
