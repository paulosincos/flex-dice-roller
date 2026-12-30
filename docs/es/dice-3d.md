# Dados 3D

**Lanzar dados 3D,** en los ajustes, hace que los dados de una tirada crucen la ventana y se detengan cerca de ella, en su resultado, que aparece cuando caen. Empieza activado. Las otras opciones son **Solo en un ordenador** y desactivado.

<img src="../images/dice.png" width="732" alt="Una nota después de un clic en 4d6dl1+1d20. Cinco dados 3D están justo debajo de la tirada, con las caras del resultado, y el d6 más bajo está atenuado.">

- **Los dados son solo una animación.** Los números se sortean al hacer clic, exactamente igual que con los dados 3D desactivados, y los dados no influyen en ellos.
- **Haz clic otra vez** para ver el resultado al momento. No vuelve a tirar.
- **Dónde:** en cada tirada que pides, en una nota, en la bandeja de dados, en la ventana de tiradas o en una tarjeta. Nunca para una media, ni para el dado que elige la fila de una tabla. Después de [una edición](history.md#editar-una-tirada), solo se lanzan los dados nuevos.
- **Qué dados:** d4, d6, d8, d10, d12, d20, d100 (dos d10), dados Fate y los dados narrativos. El `d66%` de la notación Dice Roller son dos d6, las decenas y luego las unidades. Con más de 20 dados, el resultado simplemente aparece.
- **Un d2 es una moneda,** que [dice lo que tú quieras](#la-moneda).
- **Cualquier otro dado es una peonza,** como un d3, un d7 o un d30. Entra girando, con un número borroso, y el resultado es el único que muestra cuando se para.
- Un dado descartado cae atenuado, y una explosión cae después de los demás.
- **Una llama marca cada dado que explotó.** Su punta asoma por detrás del dado cuando se para. **Marcar los dados que explotaron,** en los ajustes, la desactiva.
- **Colores de los dados** abre una ventana con los [colores](#colores-de-los-dados-3d).

**Cuando tu sistema está configurado para reducir el movimiento,** no se lanza nada, y **Lanzar dados 3D,** en los ajustes, lo indica. **Lanzarlos de todos modos,** a su lado, los lanza en ese dispositivo. El icono de una tirada tampoco gira: al hacer clic, el resultado antiguo se va, y el nuevo aparece un momento después. El Escritorio remoto a menudo apaga las animaciones de Windows, y el ahorro de batería de un móvil también puede hacerlo, así que los dados pueden faltar solo por un tiempo.

**En un dispositivo lento** los dados se desactivan solos: cuando la animación va a tirones en dos lanzamientos seguidos, ese dispositivo pasa a mostrar solo los resultados, y un aviso lo indica. El botón del aviso, o **Lanzarlos aquí** en los ajustes, hace que se lancen siempre. Nada cambia en tus otros dispositivos.

Los dados también pueden aparecer en [la ventana de tus jugadores](second-screen.md).

## La moneda

Un `1d2` lanza una moneda. Sus caras son 1 y 2, y una marca puede cambiarlas:

| Marca | Caras |
| --- | --- |
| `\|coin(yn)` | Sí y No, en el idioma del plugin. Sí es el 2. |
| `\|coin(+-)` | + y −. El + es el 2. |
| `\|coin(ht)` | Cara y cruz: la moneda 3D tiene un retrato y una corona. Cara es el 2. |
| `\|coin(Izquierda, Derecha)` | Dos textos cualesquiera, con una coma entre ellos. También funciona un emoji. |
| `\|coin(1, 2)` | Los números. |

En las demás, la primera cara es el 1, y la segunda es el 2. El 2 es la cara más alta, así que es la que explota: un `1d2!|coin(yn)` vuelve a tirar con cada Sí. El resultado es solo el texto de la cara, como `Sí`, sin número y sin color de crítico. En lugar de la fórmula está la moneda que se lanzó, como en `Moneda: Sí / No`, o `suerte: Sí / No` para una fórmula guardada: en la nota, en el historial y en lo que se copia. Una moneda que explota muestra todas las caras, en el orden en que salieron: `1d2!: Sí / No → Sí, Sí, No`. Esto es para una moneda sola: en `3d2` o `1d2+1`, el resultado es un número, y las monedas 3D siguen mostrando sus caras.

La marca funciona en un código de una nota, en el campo de la [bandeja de dados](tray.md#el-botón-de-la-moneda) y de la ventana de tiradas, y en una fórmula guardada, que trae su moneda cuando se tira sola. El historial guarda las caras de cada tirada, así que una tirada que se repite tiene las mismas.

## Colores de los dados 3D

<img src="../images/colors.png" width="560" alt="La ventana de los colores: el color predeterminado, las reglas con sus flechas, y una fórmula para probar, cuyos dados tienen los colores de las reglas.">

El color de un dado se decide en el orden de una lista, de arriba abajo. Empieza por el **color predeterminado,** que es el color de acento de tu tema hasta que elijas otro. Después, cada regla que se aplica al dado sustituye el color de las anteriores, así que vale la última que se aplique. Las flechas cambian el orden.

Cuatro reglas están ahí desde el comienzo, y se pueden cambiar o eliminar:

- **La moneda,** que es un d2. Es dorada, o plateada cuando los dados ya son casi dorados. Es la primera regla, así que cualquier otra tiene prioridad sobre ella.
- **Los dados de Ansia** de [Vampiro](notation.md#vampiro), que son la segunda parte de `hunger(4d10, 2d10)`. Son rojos, o azules cuando los dados ya son casi rojos.
- **Los dados de una explosión.** Son naranjas, o azules cuando los dados ya son casi naranjas.
- **El dado salvaje** de [Savage Worlds](notation.md#savage-worlds), que es el último de `wild(1d8!, 1d6!)`, y sus explosiones. Es verde, o rosa cuando el verde está demasiado cerca de los demás.

**Nueva regla** crea una tuya, con un color, un nombre si quieres, y hasta tres condiciones que tienen que cumplirse todas:

| Condición | Qué puede ser |
| --- | --- |
| Tipo de dado | De d2 a d100, dF, o cualquier otro dado, que es una peonza. |
| Cara | La más alta o la más baja, un número, o como mínimo o como máximo un número. |
| Dentro de una función | Como `wild()` o `max()`, y en qué parte de ella: cualquiera, la primera, la última, o un número desde el comienzo o desde el final. Las partes son lo que separan las comas, así que los tres dados de `wild(3d8!, 1d6!)` son la primera. |
| Etiqueta | El texto después de los dados, como `fuego` en `2d6[fuego]`. |
| Fórmula guardada | Los dados que vienen de ella, como en `ataque+1d6`. |
| Lugar en la fórmula | Dentro de un grupo `{ }` o de una tirada incrustada `[[ ]]`, restado del total, o de una tabla. |
| Modificador de los dados | Explota, vuelve a tirar, conserva o descarta, cuenta éxitos, o marca valores repetidos. |
| Lo que le pasó al dado | Como creado por una explosión, descartado, un éxito o un crítico. |

- Para usar «o» en vez de «y», crea dos reglas con el mismo color.
- Una regla que depende del resultado colorea el dado solo cuando se para, así que el color no revela el resultado antes de tiempo.
- **Probar una fórmula,** al final de la ventana, muestra sus dados con los colores de las reglas.
- **Restablecer los valores predeterminados** recupera las cuatro reglas iniciales y elimina las tuyas.

Las reglas son solo para los dados 3D, y no para el texto de un resultado. Los dados narrativos siempre mantienen sus propios colores.
