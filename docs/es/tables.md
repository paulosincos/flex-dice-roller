# Tablas, listas y etiquetas

Una tirada puede elegir al azar un texto de tus notas: una fila de una tabla, un elemento de una lista, un párrafo, o algo de las notas con una etiqueta. Se muestra como Markdown, con sus imágenes y enlaces. Ninguna nota cambia.

## Una fila de una tabla

`dice: [[Nota#Título]]` elige una fila de una tabla Markdown. El enlace puede ser:

- `[[Nota#^id-de-la-tabla]]` o `[[Nota^id-de-la-tabla]]`: la tabla con ese id de bloque.
- `[[Nota#Título]]`: la primera tabla bajo el título. `[[#Título]]` busca en la misma nota.
- `[[Nota]]`: la primera tabla de la nota.

Escribe `[[Nota#Título|2]]` para usar solo la segunda columna.

Una tabla puede tener sus propios dados: un primer encabezado como `d6`, `d100` o `2d6+1`, sobre una columna de números. El total de los dados elige la fila, y su columna ni se muestra ni se cuenta. Sin un encabezado así, todas las filas tienen la misma probabilidad. Los detalles de la tirada, y su tarjeta en el historial cuando la abres, dicen cuál de los dos fue: **Elegido con dados: 2d6+1** o **Elegido por fila**. Para una tabla [dentro de una fórmula](#una-tabla-dentro-de-una-fórmula), también dicen el total de los dados y qué tabla fue. La primera columna puede tener:

- un número o un rango: `5`, `2-3`;
- un rango abierto: `19+` o `≥19`, y `≤5`;
- una lista de ellos: `1, 3-5`;
- `00`, que es 100 cuando el dado llega a 100;
- con una fórmula que puede bajar de cero, como `1d6-3`, números con signo: `-2`.

**La columna de los dados no tiene número.** En una tabla que se elige con dados, `|1` es la primera columna después de ella:

| 2d6 | Arma | Daño |
| --- | --- | --- |
| 2-7 | Cuchillo | 1d4 |
| 8-12 | Espada | 1d8 |

Aquí `|1` es `Arma` y `|2` es `Daño`, así que `1d6+[[Nota^id-de-la-tabla|2]]` suma el daño, y `|3` es un error. En una tabla que se elige por fila, todas las columnas cuentan: con `Tirada` en lugar de `2d6`, `Daño` sería `|3`.

Un número que no está en ninguna fila muestra `17 → ninguna fila`. Cuando no se puede leer una celda, o dos filas incluyen el mismo número, aparece un signo de aviso junto al resultado, y el primer clic muestra qué está mal.

El encabezado de una tabla no es de ninguna notación, así que solo admite lo que es igual en todas:

| En el encabezado | |
| --- | --- |
| Dados, con D mayúscula o minúscula | `2d6`, `D20`, `d%` |
| Números enteros, `+`, `-`, `*` y paréntesis | `2d6+1`, `1d4+1d8`, `(1d6-1)*10+1d10` |
| **No se admiten:** modificadores, divisiones, funciones, dados Fate ni ningún texto | `4d6kh3`, `2d6!`, `1d6/2`, `floor(1d6)`, `4dF`, `2d6 daño` |

Con un encabezado que no se admite, la primera columna es como cualquier otra, y la tabla se elige por fila.

Un enlace con un id de bloque también admite la sintaxis de Dice Roller:

| Escribes | Qué elige |
| --- | --- |
| `[[Nota^id-de-la-tabla]]\|Daño` | Solo la columna con el encabezado `Daño`. Las filas en las que está vacía se saltan, a no ser que un dado elija la fila. |
| `3d[[Nota^id-de-la-tabla]]`, `3[[Nota^id-de-la-tabla]]` | Tres filas, cada una elegida por separado, así que una se puede repetir. Como máximo 100. |
| `1d4+1[[Nota^id-de-la-tabla]]` | Tantas filas como digan los dados. Solo admiten lo que admite el encabezado de una tabla. Con 0 o menos, no se elige ninguna fila. |
| `[[Nota^id-de-la-tabla]]\|xy` | Cualquier celda que no esté vacía, salvo las de la primera columna. Si la tabla tiene una columna llamada `xy`, elige de esa columna. |
| `[[Nota^id-de-la-tabla]]\|lookup=2d6` | La fila del total de `2d6`, según los números de la primera columna, sea cual sea su encabezado. Puede ir con una columna: `[[Nota^id-de-la-tabla]]\|Daño\|lookup=2d6`. |

La fórmula de `lookup=` se tira con la notación Dice Roller. No hay `+` antes del enlace en `1d4+1[[Nota^id-de-la-tabla]]`: con él, como en `1d4+[[Nota^id-de-la-tabla]]`, la tabla es un [número de la fórmula](#una-tabla-dentro-de-una-fórmula).

Si el primer encabezado empieza por `dice:`, como `dice: 4d6kh3`, la tabla es una tabla de consulta de Dice Roller: la fórmula se tira con la notación Dice Roller, con sus modificadores, y el total elige la fila, con los mismos rangos. `|xy` no cambia nada en ella, como en Dice Roller.

## Un elemento, una línea o un bloque

Cuando no hay ninguna tabla donde apunta el enlace, la tirada elige un elemento de la primera lista y, sin lista, un bloque, como un párrafo o un callout.

| Escribes | Qué elige |
| --- | --- |
| `dice: [[Rumores]]` | Una fila de la primera tabla de la nota, o si no un elemento de su primera lista, o si no un bloque. |
| `dice: [[Rumores#Taberna]]` | Lo mismo, pero bajo ese título. |
| `dice: [[Rumores^puerto]]` | Una fila o un elemento de la tabla o de la lista con ese id de bloque. Un párrafo, un callout o un elemento con un id se elige entero. |
| `dice: [[Rumores]]\|list` | Un elemento de la primera lista, también cuando la nota tiene una tabla. `\|table` es solo una fila. |
| `dice: [[Rumores]]\|line` | Una línea de texto. |
| `dice: [[Rumores]]\|block` | Un bloque que no es un título. |
| `dice: [[Rumores]]\|paragraph,callout` | Un bloque de uno de estos tipos: `paragraph`, `list`, `callout`, `blockquote`, `code`, `table`, `heading`, y de `heading-1` a `heading-6`. |
| `dice: 3d[[Rumores]]` | Tres, cada uno elegido por separado, así que uno se puede repetir. Como máximo 100. |

- **Un elemento trae los que tiene debajo,** y solo se eligen los elementos del primer nivel.
- **Lo que nunca se elige:** las propiedades, los comentarios, y el bloque donde está la propia tirada.
- **Un texto de varias líneas** se muestra en una caja bajo la tirada, con un enlace al sitio de donde vino. La tarjeta del historial lo guarda, o su comienzo cuando es muy largo.
- **Después de un id de bloque, una palabra es primero el nombre de una columna:** `dice: [[Tienda^objetos]]|list` elige de la columna `list`, si la tabla tiene una.
- **`dice-mod:`** escribe el texto entero en la nota, pero no en la celda de una tabla. **`dice+:`** solo conserva un texto de una línea.

## Notas con una etiqueta

| Escribes | Qué elige |
| --- | --- |
| `dice: #npc` | Un bloque de cada nota con la etiqueta `#npc`. |
| `dice: #npc\|-` | Un bloque de una nota al azar. |
| `dice: #npc\|link` | Solo el enlace a una nota al azar. |
| `dice: #npc\|-\|list` | Un elemento de la primera lista de una nota al azar. Funciona cualquier palabra de la sección anterior. |

La etiqueta puede estar en el texto o en las propiedades de la nota, y `#npc` también encuentra `#npc/elfo`. La nota con la tirada queda fuera. Con más de 100 notas, usa `|-` o `|link`.

## Una tabla dentro de una fórmula

En la notación Roll20, una tabla puede ocupar el lugar de un número, y se usa la celda elegida en su lugar. Sin un número de columna, se usa la primera. Una lista es una tabla de una columna.

```markdown
`dice: 1d6+[[Armas#Daño|2]]`        un dado más la celda de la segunda columna
`dice: repeat(3, [[Tesoro]])`        tres filas, cada una un resultado
```

| La celda | Cuánto vale |
| --- | --- |
| `5`, `-2`, `1.5` | El número. |
| `2d6+3` | La fórmula, tirada. La celda entera tiene que ser una fórmula con un dado, una tabla o una función, y todos sus nombres tienen que ser conocidos. |
| `` `dice: ataque` `` | La fórmula del código, tirada. Úsalo para una fórmula guardada o para dados narrativos. |
| Cualquier otra cosa, como `Espada` o `2d6 goblins` | Texto. Puede ser un resultado, solo o en `repeat`, pero es un error en un cálculo. |

Los enlaces y nombres de una celda parten de la nota de la tirada, y no de la nota de la tabla. Una tirada lee como máximo 20 tablas distintas.

## Tabla o tirada incrustada

En la notación Roll20, `[[...]]` es también una tirada incrustada, como en Roll20: `dice: [[2d6]]` tira 2d6. El texto de dentro define cuál de las dos es. En la notación Dice Roller, `[[...]]` solo es siempre una tabla, como en Dice Roller.

- **Es una tirada** cuando tiene otro `[[` dentro, o cuando todo el texto es una fórmula de Roll20 con un dado o una función (`[[2d6]]`, `[[d20]]`), o es un cálculo de números con `+`, `*`, `%` o `**` (`[[5+3]]`).
- **Es una tabla** en todos los demás casos: `[[Armas]]`, `[[5]]`, `[[2026-12-16]]`, `[[10/12]]`. También lo es cualquier cosa con un `|` o un `#` dentro, como `[[Armas#Daño|2]]`, y un enlace seguido de una columna, como `dice: [[2d6]]|2`.
- **Una nota con nombre de tirada:** para leer una nota llamada `1d6`, escribe una columna: `[[1d6|1]]`. Sin ella, `[[1d6]]` tira un d6. Las notas con nombres como `d20` o `5+3` cambian de sentido de la misma forma.

Una tirada incrustada vale su total, como un número: `{[[1d6]], 5}kh1` compara dos números. Se muestra entre paréntesis con sus dados, como `([3, 4])`. Sus dados colorean el resultado, como en Roll20: mira las [tiradas incrustadas](https://github.com/paulosincos/diceglot-roll20/blob/main/docs/notation.md#inline-rolls), en inglés.
