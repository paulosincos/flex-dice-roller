# Aparência das rolagens

**Aparência das rolagens,** nas configurações, tem três: preenchida, contorno e só texto. Um tema ou um [fragmento CSS](https://help.obsidian.md/snippets) pode mudar estas variáveis, em `body`:

| Variável | O que ela é |
| --- | --- |
| `--flex-dice-roller-background` | O fundo de uma rolagem preenchida. |
| `--flex-dice-roller-background-hover` | O fundo sob o mouse. |
| `--flex-dice-roller-border` | A cor da borda, de uma rolagem preenchida ou de contorno. |
| `--flex-dice-roller-radius` | Os cantos. |
| `--flex-dice-roller-color` | A cor de um resultado sem crítico. |
| `--flex-dice-roller-icon` | A cor do ícone. Se você escolher uma nas configurações, vale a das configurações. |
| `--flex-dice-roller-dice` | A cor dos dados 3D. Nesta e nas próximas, se você escolher uma cor nas configurações, vale a das configurações. |
| `--flex-dice-roller-dice-d2`, `-d4`, `-d6`, `-d8`, `-d10`, `-d12`, `-d20`, `-d100`, `-df`, `-other` | A cor de um tipo de dado 3D. `-other` é o pião. |
| `--flex-dice-roller-dice-exploding`, `-wild`, `-hunger` | As cores das regras para os dados de uma explosão, para o dado selvagem e para os dados de Fome de Vampiro. |
| `--flex-dice-roller-dice-ability`, `-proficiency`, `-difficulty`, `-challenge`, `-boost`, `-setback`, `-force` | As cores dos dados narrativos. |
| `--flex-dice-roller-max`, `-min`, `-mixed` | As cores da maior face, da menor, e das duas. |

```css
body {
  --flex-dice-roller-background: var(--background-secondary);
  --flex-dice-roller-max: gold;
}
```
