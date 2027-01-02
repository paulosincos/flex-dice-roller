# Marcas

Añade marcas después de la fórmula con `|`, como en `dice: 2d8+3|signed|nodice`. En esa tirada, una marca tiene prioridad sobre los ajustes del plugin.

| Marca | Qué hace |
| --- | --- |
| `\|label(Salvación de Destreza)` | Muestra este texto en lugar de la fórmula, siempre, también con `\|noform`. |
| `\|nodice`, `\|dice` | Oculta o muestra el icono de dados. |
| `\|form`, `\|noform` | Muestra u oculta la fórmula y los dados tirados, como en `2d6+3 → [3, 4]+3 → 10`. Sin marca, una tirada muestra su fórmula y no sus dados: los ajustes **Mostrar la fórmula** y **Mostrar los dados tirados** cambian eso. |
| `\|rolls`, `\|norolls` | Muestra u oculta solo los dados tirados. `\|form\|norolls` muestra la fórmula y el resultado. |
| `\|avg` | Muestra la media antes del primer clic. Un clic tira los dados. |
| `\|text(Salvación de Destreza)` | Muestra este texto en vez del resultado. El resultado está en los detalles. |
| `\|coin(yn)`, `\|coin(+-)`, `\|coin(ht)`, `\|coin(Izquierda, Derecha)` | Lo que muestran las dos caras de un `1d2`: sí o no, + o −, cara o cruz, o dos textos cualesquiera. El resultado es el texto de la cara, como `Derecha`. Mira [la moneda](dice-3d.md#la-moneda). |
| `\|signed`, `\|nosigned` | Muestra +3 en vez de 3, o no. |
| `\|round`, `\|ceil`, `\|floor`, `\|noround` | Redondeo de los resultados con decimales. |
| `\|paren`, `\|noparen` | Muestra la fórmula entre paréntesis después del resultado, o no. |
| `\|avrae`, `\|basic`, `\|diceroller`, `\|fvtt`, `\|roll20`, `\|rollem`, `\|rpgdiceroller` | Elige la [notación de dados](notation.md#las-notaciones) de esta tirada. |

El texto de `|label(...)` y de `|text(...)` puede tener espacios, emojis, `|` y pares de paréntesis, como `dice: 1d8+2|label(⚔️ Pelea (sin armas))`. Escribe un paréntesis sin pareja como `\)`. La etiqueta también está en la tarjeta de la tirada en el historial, y `dice-mod:` la escribe en lugar de la fórmula. Una tabla también admite una etiqueta: `dice: [[Tesoro]]|label(Botín)`.

Tres marcas se leen solo para que funcionen las notas escritas para Dice Roller: `|render` y `|norender` no hacen nada, y `|none` es para una tirada que espera el clic, cosa que hacen todas. Con `|avg`, oculta la media hasta el clic.

Para ver la media de una tirada, con o sin `|avg`, haz clic en ella con Alt pulsado, o usa su menú. Un código `dice-mod:` y una tirada de tabla siguen tirando. La media no va al historial.

En la media, cada dado cuenta como la media de sus caras, y las explosiones, las repeticiones y los valores repetidos se ignoran: `dice: 2d6+3|avg` da 10. Un valor mínimo o máximo para cada dado cuenta: `dice: 1d6min5|fvtt|avg` da 5,17. Una fórmula que cuenta éxitos, los dados narrativos y las tablas no tienen media, así que `|avg` es un error ahí.

Una marca que no existe, como `|noicon`, es un error: la tirada muestra su código con una línea roja discontinua debajo, y los detalles dicen qué marca está mal.

Un código tiene que estar en una sola línea, y uno que está en un comentario (`%%`) no es una tirada. En una tabla Markdown, escribe `\|` por cada barra vertical, como en `` `dice: 2d6+1\|form` ``.
