# Problemas e dúvidas

## O código aparece como texto comum

- **Ele tem que começar com `dice:`,** com os dois-pontos, dentro de um par de crases e em uma linha só. `Dice:` também funciona. Um acento agudo (`´`) ou um apóstrofo não é uma crase: no celular, há [formas de não precisar dela](getting-started.md#no-celular).
- **Ele não pode estar em um comentário** (`%%`), e um bloco de código com três crases não é uma rolagem.
- **O plugin está ativado?** Veja em **Configurações → Plugins não oficiais**.
- **Uma consulta do Dataview** do Dice Roller não é lida: veja [o que não está incluído](migration.md#o-que-não-está-incluído).

## A rolagem está sublinhada

A fórmula não pode ser rolada. Passe o mouse sobre ela, ou toque e segure, para ler o motivo. Os mais comuns:

- **Um espaço antes de um modificador:** `4d6 kh3` é um erro, e `4d6kh3` não é.
- **Outra notação:** a mensagem diz qual marcador acrescentar, como `|diceroller`, `|fvtt` ou `|avrae`.
- **Um nome que não existe:** uma fórmula salva, ou uma propriedade da nota, foi renomeada ou excluída.
- **Uma barra vertical em uma tabela Markdown:** escreva `\|` para cada uma, como em `` `dice: 2d6+1\|form` ``.

## Um texto depois do resultado diz que algo não foi rolado

A fórmula funciona, mas nem tudo que está escrito nela conta:

- **"… faz parte do comentário":** o texto depois de um espaço é um comentário, e este tem um pedaço de rolagem, como em `1d8 cortante + 2d6`. Para rolá-lo, escreva-o antes do texto: `1d8 + 2d6 cortante`. Para deixá-lo no comentário, escreva uma barra invertida antes do texto: `1d8 \ cortante + 2d6`.
- **"… não faz nada":** nenhum desses dados tem a face que o modificador pede, como em `3d6x10` na [notação Foundry VTT](notation.md#foundry-vtt).

## O resultado sumiu

Um resultado fica até o Obsidian fechar. Para mantê-lo na nota, use [`dice+:`](rolls.md#manter-um-resultado-na-nota). Toda rolagem também está no [histórico](history.md), e **Desfazer**, no menu de uma rolagem, volta ao resultado anterior.

## Um clique rola sem querer

Configure **Ao clicar em uma rolagem** para abrir os detalhes. Veja as [configurações](settings.md#rolagens-nas-notas).

## Os dados 3D não aparecem

- Veja **Lançar dados 3D** nas configurações. Quando os dados não são lançados neste aparelho, porque ficaram lentos ou porque o sistema está configurado para reduzir animações, ela informa isso, com um botão para voltar a lançá-los.
- O sistema pode reduzir as animações só por um tempo: a Área de Trabalho Remota muitas vezes desliga as animações do Windows.
- Com mais de 20 dados, o resultado aparece direto.

## São os dados 3D que decidem o resultado?

Não. Os números são sorteados no clique, e os dados são uma animação que para neles.

## Uma fórmula dá outro resultado que no Dice Roller

O plugin começa com a notação Roll20, em que algumas fórmulas têm outro sentido: `1d6!` explode várias vezes seguidas. Acrescente `|diceroller` à rolagem, ou escolha essa notação nas configurações. O [guia de migração](migration.md) tem todas as diferenças.

## Posso usar as minhas fórmulas do Foundry VTT?

Sim. Acrescente `|fvtt` à rolagem, como em `` `dice: 5d10x10cs>=8|fvtt` ``, ou escolha **Foundry VTT** em **Configurações → Flex Dice Roller → Notação dos dados**. Nessa notação, um número da nota leva um `@` antes do nome: `1d20 + @des`. A [página da notação](notation.md#foundry-vtt) mostra o que pode ser escrito, e o que é diferente.

## Posso usar as minhas fórmulas de um bot do Discord?

Sim, as do Avrae e as do Rollem. Acrescente `|avrae` ou `|rollem` à rolagem, como em `` `dice: 4#1d20+2|rollem` ``, ou escolha a notação em **Configurações → Flex Dice Roller → Notação dos dados**. A [página da notação](notation.md#as-notações) mostra o que cada uma lê. Os comandos dos bots, como `!roll`, ficam fora da fórmula.

## Posso usá-lo com o Dice Roller instalado?

Sim, mas os dois atuam nos códigos que ambos aceitam. Para mudar, siga o [guia de migração](migration.md).

## Os meus jogadores não veem os dados

[Dados para os jogadores](second-screen.md) precisa do plugin TTRPG Tools - Player Screen ativado, e de um computador. Se um aviso disse que a integração foi desativada, ative-a em **Configurações → Flex Dice Roller → Integrações**.

## Ele envia alguma coisa para fora do meu cofre?

Não. Ele não usa a rede, e só escreve na pasta do plugin, e nas notas quando você pede.

## Outro problema

[Conte o que está errado](https://github.com/paulosincos/flex-dice-roller/issues/new/choose), em português ou em inglês, com a fórmula e o aparelho.
