# Dados para los jugadores

*Solo en ordenadores.* Con el plugin [TTRPG Tools - Player Screen](https://community.obsidian.md/plugins/ttrpg-tools-screen), una tirada puede aparecer en la ventana que ven tus jugadores, en un segundo monitor, una tele o un proyector: dados 3D grandes, y después la etiqueta y el total.

<img src="../images/second-screen.png" width="560" alt="La ventana de los jugadores: dos d20, uno de ellos atenuado, un d6, la palabra Attack y el total.">

## Enviar una tirada

Instala Player Screen y actívalo. Las acciones aparecen solas:

- **Tirar en la segunda pantalla,** para una tirada nueva: en el menú y en los detalles de una tirada de una nota, y al lado de **Tirar** en la bandeja de dados, en la ventana de tiradas y en **Modificar y tirar**. La tirada también aparece en tu ventana, como siempre, con los dados 3D si están activados.
- **Mostrar en la segunda pantalla,** para una tirada que ya se hizo: en el **…** de su tarjeta en el [historial](history.md). Los dados caen en las mismas caras, y no se tira nada.

Dos [comandos](settings.md#comandos) hacen lo mismo, y pueden tener un atajo. Nada se envía a los jugadores automáticamente: eres tú quien envía cada tirada.

Cuando la ventana de los jugadores está cerrada, se abre primero, y el teclado se queda en la tuya.

## Lo que ven los jugadores

- **Los dados, la etiqueta y el total.** Nunca la fórmula, que revelaría la bonificación de un enemigo. Sin una [etiqueta](flags.md), solo el total.
- **Lo que el juego dice de la tirada,** como "Fallo crítico", y cada resultado con su etiqueta cuando hay varios. Lo que dice de la fórmula, como una parte que [no se ha tirado](help.md#un-texto-después-del-resultado-dice-que-algo-no-se-ha-tirado), solo lo ves tú.
- **Los [colores](dice-3d.md#colores-de-los-dados-3d) de tus dados 3D.** Aquí se ven incluso con **Lanzar dados 3D** desactivado.
- Con más de 20 dados, el resultado aparece solo. Cuando el sistema está configurado para reducir el movimiento, los dados ya están parados, a no ser que hayas elegido [lanzarlos de todos modos](dice-3d.md).

Una tirada se queda 8 segundos después de que se paren sus dados, o el tiempo de los [ajustes](settings.md#integraciones). Una nueva la sustituye.

Las tiradas que eligen de tablas, listas o etiquetas, las medias y `dice-mod:` no se pueden enviar. Una tarjeta del historial necesita sus dados, que se guardan en las 100 tiradas más recientes y en las fijadas.

## Cuando no funciona

Una tirada nunca depende de Player Screen: tu resultado, tu tarjeta y tus dados están ahí aunque la otra ventana falle, y un aviso informa del fallo. Después de tres fallos seguidos, la integración se desactiva, y el aviso tiene un botón para activarla de nuevo. El ajuste está en **Opciones → Flex Dice Roller → Integraciones**.
