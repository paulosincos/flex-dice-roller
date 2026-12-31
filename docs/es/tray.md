# La bandeja de dados

<img src="../images/panel.png" width="300" alt="La bandeja de dados con los botones de D&D: fórmulas guardadas, el campo, ventaja y desventaja, los dados y las tarjetas del historial.">

La bandeja de dados tiene el panel de tirar y el [historial](history.md), en la barra lateral derecha. El comando **Abrir la bandeja de dados** la abre.

## El panel de tirar

La bandeja de dados, en la barra lateral, y la ventana de tiradas tienen las mismas partes:

- **El campo** muestra qué está mal mientras escribes. Pulsa Intro, o **Tirar**.
- **Los botones** construyen la fórmula, y son los de la [plantilla](#plantillas) que elijas.
- **Las fórmulas guardadas** están sobre el campo, bajo un título que las pliega. En un móvil o una tableta empiezan plegadas, y cada dispositivo recuerda cómo las dejaste. Un clic tira una. El botón derecho, o mantener pulsado, muestra las demás acciones: ponerla en el campo sin tirar, editarla y eliminarla. La estrella guarda la fórmula del campo.

**Insertar esta fórmula en la nota,** en el **…** de la bandeja de dados, escribe lo que hay en el campo como una tirada, donde está el cursor de la nota. La nota tiene que estar abierta para escribir.

**Documentación,** en el mismo **…**, abre estas páginas en el navegador. También están al principio de los [ajustes](settings.md#ajustes).

En un móvil, el panel de tirar está en la parte de abajo de la bandeja de dados.

## Plantillas

Elige los botones del juego al que juegas, en el **…** de la bandeja de dados o en **Opciones → Flex Dice Roller → Plantilla de dados**. Los botones del juego van primero. Después de ellos, todas las plantillas tienen de d4 a d100, con un d2 delante en Básica, D&D y Call of Cthulhu, un botón que quita el último dado, y − y +, que cambian el número del final. La fórmula siempre se puede escribir.

| Plantilla | Botones del juego |
| --- | --- |
| Básica | **Moneda,** que [recorre las monedas](#el-botón-de-la-moneda). Es la plantilla inicial. |
| D&D | **Ventaja** y **Desventaja**, que convierten el primer `1d20` en `2d20kh1` o `2d20kl1`. |
| Savage Worlds | **Dado salvaje**, que convierte el último dado en un [chequeo](notation.md#savage-worlds): `1d8!+2` pasa a `wild(1d8!, 1d6!)+2`. Sin ningún dado en el campo, pregunta por el dado del rasgo. Los botones de d4 a d12 tienen una pequeña llama, porque sus dados explotan (`1d8!`). También tiene la **Moneda** de Básica. |
| Fate | `4dF`. |
| 2d6 (PbtA, Traveller) | `2d6`, con **Ventaja** (`3d6kh2`) y **Desventaja** (`3d6kl2`). |
| Daggerheart | **Esperanza + Miedo** (`1d12[Esperanza]+1d12[Miedo]`), con **Ventaja** (`+1d6`) y **Desventaja** (`-1d6`). |
| Call of Cthulhu | `1d100`, con **Bonificación** (`bonus(1)`) y **Penalización** (`penalty(1)`). Otro clic pasa a dos dados, y uno más los quita. |
| Vampire (V5) | **Dado normal**, **Dado de Ansia** y **Dificultad**, que forman una [reserva](notation.md#vampiro) y muestran sus números. Escribe cuántos dados tiene la reserva, como `6`, y cada clic en **Dado de Ansia** convierte un dado normal en uno de Ansia: con dos clics, `hunger(4d10>=6, 2d10>=6)`. Si no queda ningún dado normal, añade uno de Ansia. Cada clic en **Dificultad** suma 1, hasta 7, y el siguiente la quita. Con ella, el resultado avisa también cuando una prueba con algunos éxitos es un fallo bestial. |
| Éxitos | Un botón para cada tipo de reserva de dados: d6 con 5+ (Shadowrun), d6 con 6 (Year Zero), d10 con 6+ (Vampiro) y d10 con 8+ (Chronicles of Darkness). Cada clic añade uno. O escribe antes cuántos: `12` y un clic dan `12d6>=5`. |
| Genesys | Un botón para cada [dado narrativo](notation.md#dados-narrativos), con su color y su forma. Los dos con una flecha **mejoran** un dado: habilidad a pericia, y dificultad a desafío. Si no hay ninguno que mejorar, añaden uno. |
| Star Wars | Lo mismo, y el dado de la Fuerza. |

Los dados narrativos y los números no pueden estar en una misma fórmula, así que un dado del otro tipo empieza una fórmula nueva, y un mensaje lo indica.

En un móvil con poco sitio, algunos botones pasan al **…** junto al campo: en los juegos con botones de dados propios, como Fate y Genesys, son los dados comunes, y en las demás plantillas son − y +.

Hacer clic en un botón encendido quita de la fórmula lo que escribió. Cuando la [notación](notation.md#las-notaciones) que elegiste no admite lo que escribe un botón, se añade `|roll20` al final de la fórmula. Esto no ocurre cuando la fórmula significaría otra cosa en la notación Roll20, como `3d6cs>=5` de Foundry VTT, `2d6>5` de Dice Roller o `4d6k3` de Avrae: en ese caso aparece un error.

### El botón de la moneda

En Básica y Savage Worlds, el botón **Moneda** es para una pregunta rápida. Cada clic pasa a la siguiente [moneda](dice-3d.md#la-moneda), y el botón muestra cuál es: **Sí / No**, **+ / −**, **Cara / Cruz**, y después ninguna moneda. Una moneda se lanza sola, así que sustituye a la fórmula que había en el campo, que vuelve cuando quitas la moneda.

El `1d2` normal, con 1 y 2, no es una de ellas: el botón **d2** lo añade como cualquier otro dado, en las plantillas de juegos en los que es una cantidad de daño o de algo que se pierde.

### Dados que explotan

En Básica, D&D, Savage Worlds y Éxitos, el botón con una llama, junto a − y +, hace que el último dado de la fórmula explote, y muestra cómo:

| El botón | Roll20, RPG Dice Roller y Rollem | Avrae | Foundry VTT | Dice Roller |
| --- | --- | --- | --- | --- |
| apagado | `1d6` | `1d6` | `1d6` | `1d6` |
| `1×`: un dado más, solo una vez | | | `1d6xo` | `1d6!` |
| `∞`: un dado más por cada cara más alta | `1d6!` | `1d6e6` | `1d6x` | `1d6!i` |

Solo Foundry VTT y Dice Roller tienen una explosión que ocurre una sola vez. Con un objetivo, el `!` va después de él en Roll20 y RPG Dice Roller, como en `3d10>=8!`: `3d10!>=8` explota con 8 o más. En Foundry VTT va antes, `3d10xcs>=8`, y en Rollem también, `3d10!>>8`. La notación básica no tiene explosión, así que el botón añade `|roll20` a su fórmula.

Los botones de Fate y de Éxitos escriben `4df` y `1d6cs>=5` cuando la notación que elegiste es la de Foundry VTT. En la de Avrae y en la de Rollem, `>=` compara toda la tirada, así que los botones de Éxitos escriben `1d6>=5|roll20`.

### Una plantilla propia

**Nueva plantilla**, en el **…** de la bandeja de dados, bajo las plantillas, o en **Opciones → Flex Dice Roller → Tus plantillas**, abre una ventana con una bandeja de dados arriba para probar los botones, y:

- **Nombre,** tal como aparece en la lista de plantillas.
- **Empezar a partir de,** que copia los botones de cualquier plantilla.
- **Todos los dados,** los botones de d2 a d100, después de los demás. − y + están siempre.
- **Botón de explosión,** el de la [llama](#dados-que-explotan), que está siempre junto a − y +.
- **Botones,** en el orden que quieras, hasta 40.

Hay dos tipos de botón:

- **Añadir un botón** crea uno que escribe un texto, como `1d8+2`, `1d6>=5` o `-1d4`. **Al hacer clic** define qué hace:
  - **Añadir siempre:** cada clic añade uno más, al final de la fórmula, con su signo o con `+`. El mismo dado se suma: `1d6`, `2d6`, `3d6`.
  - **Añadir o quitar:** un clic lo añade y el siguiente lo quita, como el `4dF` de Fate. Va antes del resto de la fórmula, y el botón sigue encendido mientras está en ella.

  También puede escribir una moneda tuya, como `1d2|coin(Izquierda, Derecha)`.

  Lo que escribe se comprueba cuando lo guardas, y puede tener una [marca](notation.md#las-notaciones), como `1d6!i|diceroller`. Una marca vale para toda la fórmula, así que vale la del último botón en el que hiciste clic.
- **Añadir un botón predefinido** ofrece lo que un texto no puede hacer: ventaja y desventaja, el dado salvaje, los dados de bonificación y de penalización, los dados de Vampiro, las mejoras de los dados narrativos, y la [moneda](#el-botón-de-la-moneda).

**Editar la plantilla** está en los mismos sitios mientras tu plantilla está en uso, y tiene un botón que la elimina. Las plantillas del plugin no se pueden cambiar: empieza una nueva a partir de ellas.

### Nombres de los juegos

Los nombres de los juegos pertenecen a sus dueños. Este plugin no está hecho ni aprobado por ellos.
