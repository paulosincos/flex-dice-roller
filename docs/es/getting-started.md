# Primeros pasos

## Instalar

1. En Obsidian, abre **Opciones → Complementos comunitarios**. Si lo pide, activa los plugins de la comunidad.
2. Elige **Buscar**, y busca [Flex Dice Roller](https://community.obsidian.md/plugins/flex-dice-roller).
3. Elige **Instalar**, y después **Activar**.

Hay otras dos formas:

- **A mano:** descarga `main.js`, `manifest.json` y `styles.css` de la [última versión](https://github.com/paulosincos/flex-dice-roller/releases/latest) en `.obsidian/plugins/flex-dice-roller` de tu bóveda, y activa el plugin en **Opciones → Complementos comunitarios**.
- **[BRAT](https://github.com/TfTHacker/obsidian42-brat),** para probar las betas de las próximas versiones: añade el plugin beta `paulosincos/flex-dice-roller`.

Hasta ahora se ha usado en Windows, en un móvil Android, en una tableta Android y en un iPhone, y no en macOS, en Linux ni en un iPad. Si tienes uno de esos, las [comprobaciones a mano](manual-checks.md) dicen qué mirar.

## Tu primera tirada

1. **Escríbela.** En cualquier nota, escribe `` `dice: 1d20+5` ``, con los acentos graves. Se convierte en una cajita con la fórmula.
2. **Haz clic.** Se tiran los dados, y el resultado aparece después de la fórmula. Los dados también cruzan la ventana. Otro clic vuelve a tirar.
3. **Mira los dados.** Pasa el ratón por encima del resultado, o mantenlo pulsado. Los detalles muestran cada dado, y el menú, en el botón derecho, tiene lo demás que puede hacer la tirada.

Para cambiar la fórmula, pon el cursor dentro del código.

### En el móvil

El acento grave es difícil de encontrar en el teclado de un móvil, y hay tres formas de no necesitarlo. Abre la nota para escribir, y pon el cursor donde va la tirada:

- **El comando Insertar una tirada en la nota** escribe `` `dice: 1d20` `` con la fórmula seleccionada, lista para la tuya. En las opciones de Obsidian, se puede añadir a la barra de herramientas que está sobre el teclado.
- **La bandeja de dados:** escribe la fórmula con sus botones, y elige **Insertar esta fórmula en la nota** en el **…** de arriba.
- **El comando Tirar dados…** tiene el botón **Insertar tirada**.

Si lo escribes tú, el acento agudo (`´`) y el apóstrofo (`'`) se parecen a un acento grave, pero no lo son.

## Sin una nota

El comando **Abrir la bandeja de dados** abre un panel lateral, con botones para los dados y todas las tiradas que hiciste. En su **…**, elige la [plantilla](tray.md#plantillas) de tu juego. El comando **Tirar dados…** tiene los mismos botones en una ventana, y puede escribir la tirada en la nota.

## Adónde ir ahora

- **Tu juego:** [qué escribir en cada uno](games.md).
- **Lo que puede tener una fórmula:** [la notación](notation.md) y las [marcas](flags.md).
- **Tablas aleatorias:** [filas, elementos y textos elegidos de tus notas](tables.md).
- **Muchas tiradas juntas:** [un bloque con una tirada en cada línea](block.md).
- **Usabas Dice Roller:** la [guía de migración](migration.md).
- **Algo salió mal:** [problemas y preguntas](help.md).

## Idioma

La interfaz sigue el idioma configurado en Obsidian: English, 简体中文, 日本語, 한국어, Español, Deutsch, Français, Português (Brasil) y Русский.
