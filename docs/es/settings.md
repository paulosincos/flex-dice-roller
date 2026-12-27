# Comandos y ajustes

## Comandos

| Comando | Qué hace |
| --- | --- |
| Tirar dados… | Abre el [panel de tirar](tray.md#el-panel-de-tirar) en una ventana. Puede insertar en la nota la tirada o su resultado. |
| Abrir la bandeja de dados | Abre la bandeja de dados, con el [panel de tirar](tray.md#el-panel-de-tirar) y el [historial](history.md), en la barra lateral derecha. |
| Volver a tirar la última fórmula | Muestra el resultado en un aviso, así que la bandeja de dados puede estar cerrada. |
| Insertar el último resultado | Escribe la última tirada donde está el cursor, como hace `dice-mod:`: `1d20+5 → [17]+5 → 22`. |
| Insertar una tirada en la nota | Convierte la fórmula seleccionada en una tirada `dice:`, o inserta `dice: 1d20` lista para editar. Con varias líneas seleccionadas, va después de ellas. |
| Tirar todos los dice-mod de esta nota y escribir los resultados | Tira todos los códigos `dice-mod:` de la nota y escribe los resultados. Un solo deshacer los devuelve todos. |
| Tirar los dados donde está el cursor | Tira ese código, y muestra sus detalles. |
| Mostrar los detalles de la tirada donde está el cursor | Los muestra sin tirar. |
| Tirar los dados donde está el cursor y mostrarlos en la segunda pantalla | Tira ese código, y tus [jugadores](second-screen.md) también lo ven. |
| Mostrar la última tirada en la segunda pantalla | Muestra la última tirada a tus [jugadores](second-screen.md), sin tirar nada nuevo. |
| Tirar de nuevo todo lo que hay en esta nota | Tira todo lo que hay en la nota, con clic previo o sin él, menos los resultados que conserva `dice+:`. Un solo deshacer lo devuelve todo. |
| Revisar las tiradas de esta bóveda | Lista las tiradas que hay que mirar cuando [vienes de Dice Roller o de Dice Rolls](migration.md). Muestra cuántas notas se han leído, y se puede cancelar. |

Un comando puede tener un atajo, en **Opciones → Atajos de teclado**.

## Ajustes

Están en **Opciones → Flex Dice Roller**. Una [marca](flags.md) en una tirada tiene prioridad sobre el ajuste. Al lado de un número, un texto o un color que cambiaste, una pequeña flecha restablece el valor predeterminado.

| Ajuste | Qué hace |
| --- | --- |
| Documentación | Abre estas páginas en el navegador. También están en el **…** de la bandeja de dados. |
| Notación de dados | Cómo se leen las fórmulas sin marca: mira [las notaciones](notation.md#las-notaciones). Cambiarla modifica cómo se tiran esas fórmulas en todas las notas. |
| Plantilla de dados | Los botones de la bandeja de dados y de la ventana de tiradas: mira [las plantillas](tray.md#plantillas). |
| Tus plantillas | Crea una plantilla con los botones que elijas, o edita la que está en uso: mira [una plantilla propia](tray.md#una-plantilla-propia). |

### Tiradas en las notas

| Ajuste | Qué hace | Marcas |
| --- | --- | --- |
| Al hacer clic en una tirada | Tira, o abre los detalles, en todas partes o solo en móviles y tabletas. Los detalles tienen un botón para tirar. | |
| Aspecto de las tiradas | Con fondo, con borde o solo texto: mira [el aspecto](look.md). | |
| Mostrar el icono de dados | El icono antes de cada resultado. Al lado del interruptor eliges su color, que empieza como el de los [dados 3D](dice-3d.md#colores-de-los-dados-3d). | `\|dice`, `\|nodice` |
| Mostrar la fórmula | La fórmula antes del resultado, como `2d6+3 → 10`. | `\|form`, `\|noform` |
| Mostrar los dados tirados | Los dados antes del resultado, como `[3, 4]+3 → 10`. | `\|rolls`, `\|norolls` |
| Redondeo | Hasta dos decimales, el entero más cercano, siempre hacia arriba o siempre hacia abajo, para resultados que no son enteros, como `7/3`. | `\|round`, `\|ceil`, `\|floor`, `\|noround` |
| Mostrar el signo más | Muestra +3 en vez de 3. | `\|signed`, `\|nosigned` |

### Dados 3D

| Ajuste | Qué hace |
| --- | --- |
| Lanzar dados 3D | Activado, desactivado, o solo en un ordenador: mira [dados 3D](dice-3d.md). En un dispositivo donde iban demasiado lentos, o cuyo sistema está configurado para reducir el movimiento, lo indica, y un botón vuelve a lanzarlos. |
| Marcar los dados que explotaron | La punta de una [llama](dice-3d.md) asoma por detrás de un dado que explotó. |
| Colores de los dados | Abre la ventana de los [colores](dice-3d.md#colores-de-los-dados-3d). |

### Tiradas que escriben el resultado en la nota

Estos ajustes son para [`dice-mod:`](rolls.md#cambiar-una-tirada-por-su-resultado).

| Ajuste | Qué hace | Marcas |
| --- | --- | --- |
| Escribir la fórmula | Escribe `2d6+3 → 10` en vez de `10`. | `\|form`, `\|noform` |
| Escribir los dados tirados | Escribe `[3, 4]+3 → 10` en vez de `10`. | `\|rolls`, `\|norolls` |
| Dejar los corchetes como texto | Los dados se escriben como `\[3, 4\]`, porque Obsidian puede confundir `[3, 4]` con un enlace. | |

### Notación Dice Roller

| Ajuste | Qué hace |
| --- | --- |
| Cantidad predeterminada de dados | Cuántos dados tirar cuando la fórmula no lo indica. Con 2, `d6` se tira como `2d6`. |
| Cantidad predeterminada de caras | Cuántas caras tiene un dado cuando la fórmula no lo indica. Con 20, `2d` se tira como `2d20`. |

### Historial

| Ajuste | Qué hace |
| --- | --- |
| Guardar las tiradas de las notas | Una tirada de una nota también va al [historial](history.md). Las de la ventana de tiradas y las de la bandeja de dados van siempre. |
| Tamaño del historial | Las tiradas más antiguas se eliminan. Las fijadas se conservan y no cuentan para el límite. Si eliges un número menor, el plugin pregunta antes de eliminar ninguna tirada. |
| Carpeta del registro de tiradas | Mientras [**Escribir las tiradas en una nota**](history.md) está activado, cada sesión tiene una nota en esta carpeta, con sus tiradas. |
| Nombre de cada nota del registro | El nombre de esa nota. `{date}` se cambia por el día en que empezó la sesión. |

### Integraciones

Sin el otro plugin, no hacen nada. Una que falla tres veces seguidas se desactiva, y un aviso lo indica.

| Ajuste | Qué hace |
| --- | --- |
| Segunda pantalla (Player Screen) | Te deja enviar una tirada a la ventana de tus [jugadores](second-screen.md). |
| Segundos en la segunda pantalla | Cuánto tiempo se queda allí una tirada después de que se paren sus dados, de 3 a 30. |
| En lugar de Dice Roller | [Initiative Tracker y Fantasy Statblocks](api.md#initiative-tracker-y-fantasy-statblocks) tiran con este plugin cuando Dice Roller no está activado. |

### Fórmulas guardadas

Aquí añades, cambias y eliminas las [fórmulas guardadas](rolls.md#nombres-y-fórmulas-guardadas), e **Importar desde Dice Roller o Dice Rolls** copia las de esos plugins: mira la [guía de migración](migration.md).
