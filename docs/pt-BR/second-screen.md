# Dados para os jogadores

*Só em computadores.* Com o plugin [TTRPG Tools - Player Screen](https://community.obsidian.md/plugins/ttrpg-tools-screen), uma rolagem pode aparecer na janela que os seus jogadores veem, em um segundo monitor, uma TV ou um projetor: dados 3D grandes, e depois o rótulo e o total.

<img src="../images/second-screen.png" width="560" alt="A janela dos jogadores: dois d20, um deles esmaecido, um d6, a palavra Attack e o total.">

## Enviar uma rolagem

Instale o Player Screen e ative-o. As ações aparecem sozinhas:

- **Rolar na segunda tela,** para uma rolagem nova: no menu e nos detalhes de uma rolagem de uma nota, e ao lado de **Rolar** na bandeja de dados, na janela de rolagem e em **Alterar e rolar**. A rolagem também aparece na sua janela, como sempre, com os dados 3D se eles estiverem ativados.
- **Mostrar na segunda tela,** para uma rolagem que já foi feita: no **…** do cartão dela no [histórico](history.md). Os dados caem nas mesmas faces, e nada é rolado.

Dois [comandos](settings.md#comandos) fazem o mesmo, e podem ter um atalho. Nada é enviado aos jogadores automaticamente: é você que envia cada rolagem.

Quando a janela dos jogadores está fechada, ela abre antes, e o teclado continua na sua.

## O que os jogadores veem

- **Os dados, o rótulo e o total.** Nunca a fórmula, que revelaria o bônus de um inimigo. Sem um [rótulo](flags.md), só o total.
- **O que o jogo diz sobre a rolagem,** como "Falha crítica", e cada resultado com o seu rótulo quando há vários. O que ele diz sobre a fórmula, como uma parte que [não foi rolada](help.md#um-texto-depois-do-resultado-diz-que-algo-não-foi-rolado), só você vê.
- **As [cores](dice-3d.md#cores-dos-dados-3d) dos seus dados 3D.** Elas aparecem aqui mesmo com **Lançar dados 3D** desativado.
- Com mais de 20 dados, o resultado aparece sozinho. Quando o sistema está configurado para reduzir animações, os dados já aparecem parados, a não ser que você tenha escolhido [lançar mesmo assim](dice-3d.md).

Uma rolagem fica lá por 8 segundos depois que os dados param, ou pelo tempo das [configurações](settings.md#integrações). Uma nova substitui a anterior.

Rolagens que sorteiam de tabelas, listas ou tags, médias e `dice-mod:` não podem ser enviadas. Um cartão do histórico precisa dos seus dados, que são guardados nas 100 rolagens mais recentes e nas fixadas.

## Quando não funciona

Uma rolagem nunca depende do Player Screen: o seu resultado, o seu cartão e os seus dados estão lá mesmo quando a outra janela falha, e um aviso informa a falha. Depois de três falhas seguidas, a integração é desativada, e o aviso tem um botão para ativá-la de novo. A configuração está em **Configurações → Flex Dice Roller → Integrações**.
