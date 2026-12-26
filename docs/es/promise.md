# Lo que sigue funcionando

Desde la versión 1.0, lo que escribes en tus notas funciona igual en todas las 1.x. Si algo de aquí debería ser distinto, [abre una incidencia](https://github.com/paulosincos/flex-dice-roller/issues).

## En tus notas

- **Los códigos:** `dice:`, `dice-:`, `dice+:` y `dice-mod:`.
- **Las fórmulas** de la [notación Roll20](notation.md), de [Foundry VTT, Dice Roller y RPG Dice Roller](notation.md#las-notaciones), y los [dados narrativos](notation.md#dados-narrativos). Con los mismos dados, una fórmula da el mismo resultado.
- **Las tablas:** `dice: [[Nota^bloque]]`, con una columna, con una cantidad de filas, y dentro de una fórmula.
- **[Listas, líneas, bloques y etiquetas](tables.md):** las palabras después de un enlace y después de una etiqueta. Esas palabras definen de dónde se elige, y eso no cambia.
- **El [bloque `dice`](block.md):** una tirada en cada línea, con su nombre, sus títulos y sus líneas divisorias.
- **Las [marcas](flags.md),** también las que son solo para notas de Dice Roller.
- **Lo que conserva `dice+:`:** el resultado después de la flecha, tal como está escrito. Una nota con `` `dice+: 1d20+5|signed → [17]+5 → +22` `` siempre muestra +22, y también una con `=` antes del resultado. Una versión posterior puede escribir más ahí, y seguirá leyendo este formato.

## En Obsidian

- **Los [comandos](settings.md#comandos)** mantienen sus identificadores, así que un atajo se queda con su comando.
- **Las [variables CSS](look.md).** Las clases no entran en la promesa: pueden cambiar con el aspecto.
- **La [API](api.md)** para otros plugins y scripts: sus funciones, sus opciones, lo que devuelven, y los dos eventos. Se puede añadir más.
- **Tus ajustes, fórmulas guardadas e historial.** Una versión nueva los lee, y no pierde ninguna tirada.

## Lo que puede cambiar

- El aspecto: colores, iconos, espacios, textos de la interfaz, y el orden de un menú.
- El valor inicial de un ajuste, para quien nunca lo cambió. El registro de cambios lo dice.
- Los [otros plugins](api.md#initiative-tracker-y-fantasy-statblocks) con los que funciona este, y cómo: sigue lo que ellos hacen.
- Una fórmula que hoy es un error puede tirarse en una versión posterior.
- Un resultado que está mal según las reglas de su notación es un defecto. Se corrige, y el registro de cambios dice qué estaba mal.
- La versión mínima de Obsidian, que hoy es la 1.4.4. Un Obsidian más antiguo se queda con la última versión del plugin que funciona en él.

Las pruebas sostienen esta página: `tests/promise.test.ts` tiene los códigos, las marcas, los textos, los comandos, las variables y la API, y `tests/data` tiene archivos guardados que se tienen que leer.
