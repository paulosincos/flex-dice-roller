# Si vienes de Dice Roller o de Dice Rolls

Flex Dice Roller usa la [notación Roll20](notation.md). La mayoría de las fórmulas sencillas (`2d6+3`, `4d6kh3`, `3d6>=3`) se tiran igual que antes. Algunas no.

La notación de esos plugins también está aquí, con el nombre **Dice Roller**. Añade `|diceroller` a una tirada para mantener la notación antigua: `` `dice: 1d6!|diceroller` ``. Sigue a Dice Roller, así que algunas fórmulas de Dice Rolls dan resultados distintos en ella: mira [Distinto de Dice Roller](#distinto-de-dice-roller).

## La primera vez

En una bóveda que tiene la carpeta de Dice Roller o de Dice Rolls, la primera apertura pregunta si quieres **revisar tus notas.** No se lee ninguna nota antes de que digas que sí, y nunca se cambia ninguna. Con **Revisar,** una ventana muestra el progreso, y lista las fórmulas que aquí dan resultados distintos. La notación sigue siendo la de Roll20.

Para mantener una fórmula como era, añádele `|diceroller`. Para leerlas todas como antes, elige **Dice Roller** en **Opciones → Flex Dice Roller → Notación de dados**. Los botones de la [bandeja de dados](tray.md) siguen funcionando ahí: añaden `|roll20` a lo que esa notación no admite.

**Ahora no** es definitivo, pero el comando de abajo las revisa en cualquier momento. Si ya quitaste Dice Roller de la bóveda, no se pregunta nada, así que empieza por el paso 2.

## Paso a paso

1. **Importa tus fórmulas guardadas.** Abre **Opciones → Flex Dice Roller** y pulsa **Importar** en "Importar desde Dice Roller o Dice Rolls". Cada fórmula se guarda con `|diceroller`, así que mantiene la notación antigua. Los dados narrativos se guardan sin marca. La importación también trae de Dice Roller la cantidad predeterminada de dados y de caras, a no ser que las hayas cambiado aquí.
2. **Usa el comando "Revisar las tiradas de esta bóveda".** Lista las fórmulas sin marca que la notación nueva no admite, o lee con otro significado.
3. **Corrige cada elemento:** reescríbelo con las tablas de abajo, o añade `|diceroller`. Si una fórmula ya está escrita para la notación nueva, como `1d6!`, añade `|roll20` para quitarla de la lista.
4. **Usa el comando otra vez** hasta que diga "No hay tiradas por revisar".

Para ir con calma, elige **Dice Roller** en **Opciones → Flex Dice Roller → Notación de dados** mientras revisas. Tus notas antiguas mantienen la notación antigua. Marca con `|roll20` las fórmulas ya escritas en la notación nueva: la notación Dice Roller ignora las llaves, así que puede leer `{4d6+5d8}k4` con otro resultado y sin error. Con la notación Dice Roller, `dice: [[2d6]]` sigue siendo la tabla de la nota `2d6`; la notación Roll20 los tira.

## Se escribe igual, pero significa otra cosa

Estas fórmulas se tiran sin error en las dos notaciones, y dan un resultado distinto. En una tabla Markdown, como aquí, una barra vertical se escribe `\|`. Fuera de una tabla, escribe `|diceroller`.

| Fórmula | Antes | Ahora | Para obtener el resultado antiguo |
| --- | --- | --- | --- |
| `1d6!` | un dado en su cara más alta explota una vez | explota una y otra vez, hasta que el dado deja de mostrar la cara más alta | `1d6!\|diceroller` |
| `1d6!3` | explota hasta 3 veces | explota cuando el dado muestra 3 | `1d6!3\|diceroller` |
| `2d6!!` | un dado en su cara más alta suma un dado más en sí mismo, una vez | sigue sumando dados en sí mismo hasta que se detiene | `2d6!!\|diceroller` |
| `2d6!!3` | suma hasta 3 dados extra en un dado en su cara más alta | suma dados extra en un dado que muestra 3 | `2d6!!3\|diceroller` |
| `2d8r` | repite un 1 una vez | repite un 1 hasta que sale otro número | `2d8ro` |
| `2d8r2` | repite un 1, hasta 2 veces | repite un 2 | `2d8r2\|diceroller` |
| `3d6>3` | cuenta los dados por encima de 3 (de 4 en adelante) | cuenta los dados de 3 o más | `3d6>4` |
| `1d6!>5` | explota solo con un 6, una vez | explota con un 5 o un 6, sin límite | `1d6!>5\|diceroller` |
| `1d20r<2` | repite un 1, una vez | repite un 1 o un 2, hasta que sale otro número | `1d20ro<1` |
| `1d4r<2>3` | repite un 1 o un 4, una vez | repite un 1 o un 2, y luego cuenta los dados de 3 o más | `1d4ro<=1ro>=4` |
| `(5/2)d6` | tira 2 dados (corta el número) | tira 3 dados (lo redondea) | `(floor(5/2))d6` |
| `(2.5)d6` | tira 2 dados (corta el número) | tira 3 dados (lo redondea) | `2d6` |
| `(1-3)d6` | tira 2 dados y los resta | no tira ningún dado y da 0 | `0-2d6` |
| `3d6>1d6` | cuenta los dados por encima de un d6, tirado de nuevo para cada dado | cuenta los dados de 1 o más, y luego descarta 6 dados, así que no queda ninguno | `3d6>1d6\|diceroller`: no tiene equivalente en la notación nueva |
| `5d6>=1d6` | cuenta los dados que llegan a un d6, tirado de nuevo para cada dado | lo mismo que arriba | `5d6>=1d6\|diceroller`: no tiene equivalente en la notación nueva |
| `1d6dl1` | un dado solo no se descarta: da su valor | descarta el dado y da 0 | `1d6dl1\|diceroller` |
| `4d6dl1kh2` | actúa en el orden escrito: descarta el más bajo, y luego conserva los 2 más altos | conserva los 2 más altos, y luego descarta el más bajo de ellos | `4d6kh2` |
| `2d6 r` | la `r` después de un espacio repite | el texto después de un espacio es un comentario | `2d6ro` |
| `3d6 u` | la `u` después de un espacio impide que se repitan los dados | el texto después de un espacio es un comentario | `3d6u\|diceroller` |

## Lo que ahora se escribe de otra forma

La notación nueva rechaza estas fórmulas y tiene otra forma de escribir cada una, con el mismo resultado para los mismos dados.

| Antes | Después | Nota |
| --- | --- | --- |
| `5d10>=8-=1` | `5d10>8f1` | Cuenta los dados de 8 o más, y quita un éxito por cada 1. |
| `1d66%` | `10*1d6+1d6` | Un d66: un d6 para las decenas y uno para las unidades. |
| `1d[3-5]`, `1d[3,5]` | `1d3+2` | Un rango de caras, de 3 a 5. |
| `1d[1,3,5]` | `1d3*2-1` | Solo para caras con la misma separación. Para otras caras, usa `\|diceroller`. |
| `2^3` | `2**3` | |
| `3d` | `3d100` | La notación nueva no tiene caras predeterminadas. El ajuste para ellas, y para la cantidad de dados, ahora es solo para la notación Dice Roller. |
| `F` | `1dF` | Un dado Fudge. En la notación nueva, `F` es un nombre. |
| `1d6!i` | `1d6!` | Una explosión sin límite es ahora la normal. |
| `2d6ri` | `2d6r` | Repetir hasta que se detenga es ahora lo normal. |

## Solo en la notación Dice Roller

Estas no tienen equivalente en la notación nueva. Añade `|diceroller` para mantenerlas.

| Fórmula | Qué hace |
| --- | --- |
| `1dS` | El dado de proeza de Fantasy AGE, con puntos de proeza cuando salen números iguales. |
| `4d6u` | Vuelve a tirar dados hasta que todos son distintos. |
| `3d6=!1` | Una condición "distinto de". |

## Distinto de Dice Roller

La notación Dice Roller sigue aquí la documentación de Dice Roller y, donde esta no dice nada, lo que hace su código (versión 11.4.2). Un defecto evidente no se copia. Si tus notas se escribieron para Dice Roller, estas fórmulas dan resultados distintos:

| Fórmula | Dice Roller | Aquí |
| --- | --- | --- |
| `5d6>=5-=1` | `-=` no tiene efecto | cada 1 quita un éxito, como está documentado |
| `1d[3,5]` | un 3 o un 5 | cualquier número de 3 a 5, como está documentado |
| `2d6!!2` | hasta 3 dados extra en un dado | hasta 2, como está documentado |
| `4d6kh3>=4`, `4d6s>3`, `4d6u>3` | ignora la condición y suma los dados | cuenta los dados |
| `4d6kh3dl1`, `3d6dh1kh1` | el último de `k`, `kh` y `dl` sustituye al anterior, lo mismo para `kl` y `dh`, y uno no ve lo que quitó el otro | cada uno actúa en el orden escrito |
| `2d6kl2`, `2d6dh0` | 0 | conserva todos los dados |
| `2d6dl3` | queda un dado | descarta todos los dados |
| `2d4!dl1` | descarta también los dados extra | descarta 1 |
| `(3-3)d6`, `0d6` | tira 1 dado | no tira ninguno |
| `(1d4)d6` | tira `1d6` | tira tantos d6 como muestre el 1d4 |
| `3d6=>4`, `3d6=<4` | nunca se cumplen | lo mismo que `>=` y `<=` |
| `1d[5,1,3]!` | explota en la última cara escrita | explota en la más alta |

La [página de Dice Roller](https://github.com/paulosincos/diceglot/blob/main/docs/notations/diceroller.md#differences-that-stay), en inglés, tiene los motivos y las pocas diferencias que no tienen una prueba propia.

## Lo que no está incluido

Las tiradas de Dataview (`dice: dv(...)`) no están incluidas. Esos códigos siguen siendo código normal, así que puedes dejar Dice Roller instalado para ellos. Si lo haces, los dos plugins actúan en los códigos que ambos admiten.

## Initiative Tracker y Fantasy Statblocks

Tiran a través de Dice Roller. Cuando lo desactivas, este plugin [responde en su lugar](api.md#initiative-tracker-y-fantasy-statblocks), y no hay nada que configurar. Cualquier otro plugin que use Dice Roller lo sigue necesitando.

## Qué más es distinto

- **El texto de `dice-mod:`** es `1d20+5 → [17]+5 → 22`, y Dice Roller escribe `1d20+5 -> [17]+5 -> 22`. Los textos que ya están en tus notas no cambian. Si usas algo que lee esos textos, como una consulta de Dataview, cambia lo que busca.
- **`dice+:`** escribe su resultado en la nota con un clic: `` `dice+: 1d20 → [7] → 7` ``. Los resultados que Dice Roller guardó en sus propios datos no se leen.
- **Colores.** Basta un dado en su cara más alta o más baja para colorear un resultado. Antes, todos los dados tenían que estar en ella. La notación Dice Roller mantiene la regla antigua.
- **Un texto después de un espacio** es un comentario, como en `1d20+5 Iniciativa`. Un texto que parece notación de dados (`4d6 kh3`) es un error.
- **[Dados narrativos](notation.md#dados-narrativos)** (`2g1y1p`): se tiran con las dos notaciones. `diff` es siempre un dado de dificultad, mientras que un defecto de Dice Roller lo convierte en uno de pericia en algunas fórmulas.
- **Tablas.** `[[Nota^id]]`, `[[Nota^id]]|Encabezado`, `3d[[Nota^id]]`, `1d4+1[[Nota^id]]`, `|xy` y `|lookup=` funcionan, y también las tablas de consulta. La [cantidad de filas](tables.md#una-fila-de-una-tabla) solo admite dados, números enteros, `+`, `-`, `*` y paréntesis. Una tabla cuyo primer encabezado es un dado o una fórmula simple, como `d6` o `2d6+1`, se tira aquí con él, mientras que Dice Roller elige cualquier fila. Su primera columna puede tener `19+`, `≤5` y listas como `1, 3-5`, y `1,5` es 1 y 5, no de 1 a 5.
- **Las tiradas sobre [listas, líneas, bloques y etiquetas](tables.md#un-elemento-una-línea-o-un-bloque)** funcionan, con estas diferencias: `[[Nota]]` elige de la primera tabla cuando hay una, y Dice Roller elige cualquier bloque, que aquí es `[[Nota]]|block`; un elemento trae los que tiene debajo; las etiquetas no necesitan Dataview; y `dice-mod:` nunca escribe un id de bloque en la nota de la que elige.
- **Nombres de funciones.** Un nombre seguido de `(` es una función. Una fórmula guardada que se llama como una de ellas, por ejemplo `max`, sigue funcionando cuando escribes el nombre solo.
