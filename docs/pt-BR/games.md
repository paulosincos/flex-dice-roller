# O que escrever em cada jogo

Exemplos para copiar em uma nota. A [bandeja de dados](tray.md#templates) tem um template com os botões de cada um destes jogos. Os nomes dos jogos pertencem aos seus donos, e este plugin não é feito nem aprovado por eles.

## D&D, Pathfinder e outros jogos de d20

| Para | Você escreve |
| --- | --- |
| Um teste | `dice: 1d20+5` |
| Vantagem, desvantagem | `dice: 2d20kh1+5`, `dice: 2d20kl1+5` |
| Um ataque com o seu dano | `dice: each({1d20+5[Ataque], 2d6+3[Dano]})` |
| Uma arma grande, que rola de novo um 1 ou um 2, uma vez | `dice: 2d6ro<2+3` |
| Valores de atributo | `dice: repeat(6, 4d6dl1)` |
| Uma bola de fogo | `dice: 8d6` |
| Um crítico com 19 ou 20 | `dice: 1d20cs>19+5` |

Com `des: 3` nas propriedades da nota do personagem, `dice: 1d20+des` usa esse número.

## Savage Worlds

| Para | Você escreve |
| --- | --- |
| Um teste, com um d8 e o dado selvagem | `dice: wild(1d8!, 1d6!)+2` |
| Um teste de um extra | `dice: 1d8!` |
| Três tiros com um dado selvagem | `dice: wild(3d8!, 1d6!)+2` |
| Dano | `dice: 2d6!+1` |
| Um teste com um d6 de Convicção | `dice: wild(1d8!, 1d6!)+1d6!+2` |

Uma falha crítica aparece em vermelho, com um aviso. A [notação](notation.md#savage-worlds) explica quando ela acontece.

## Fate

| Para | Você escreve |
| --- | --- |
| Uma rolagem com uma perícia +2 | `dice: 4dF+2` |
| Só os dados | `dice: 4dF\|rolls` |

## Powered by the Apocalypse, Traveller e outros jogos de 2d6

| Para | Você escreve |
| --- | --- |
| Um movimento | `dice: 2d6+1` |
| Vantagem, desvantagem | `dice: 3d6kh2+1`, `dice: 3d6kl2+1` |

## Daggerheart

| Para | Você escreve |
| --- | --- |
| Os dados da dualidade | `dice: 1d12[Esperança]+1d12[Medo]+2\|rolls` |
| Vantagem, desvantagem | `dice: 1d12[Esperança]+1d12[Medo]+1d6`, `dice: 1d12[Esperança]+1d12[Medo]-1d6` |

## Call of Cthulhu

| Para | Você escreve |
| --- | --- |
| Um teste | `dice: 1d100` |
| Um dado de bônus, dois dados de penalidade | `dice: bonus(1)`, `dice: penalty(2)` |
| Dano | `dice: 1d10+1d4` |

O resultado não é comparado com a perícia. A [notação](notation.md#call-of-cthulhu) explica como os dados são lançados.

## Vampiro

A quinta edição, com os seus dados de Fome.

| Para | Você escreve |
| --- | --- |
| Uma parada de seis dados, dois deles de Fome | `dice: hunger(4d10>=6, 2d10>=6)` |
| A mesma, contra uma dificuldade 3 | `dice: hunger(4d10>=6, 2d10>=6, 3)` |

O resultado diz se é um sucesso crítico, um crítico bestial ou uma falha bestial, como a [notação](notation.md#vampiro) explica. Para rolar de novo com Força de Vontade, [edite a rolagem](history.md#editar-uma-rolagem) e selecione até três dados normais: dados novos são rolados no lugar deles.

## Genesys e Star Wars

| Para | Você escreve |
| --- | --- |
| Dois dados de habilidade, um de proficiência e dois de dificuldade | `dice: 2g1y2p` |
| O dado da Força | `dice: 1w` |

As letras estão em [dados narrativos](notation.md#dados-narrativos).

## Jogos que contam sucessos

| Para | Você escreve |
| --- | --- |
| Shadowrun: d6, 5 ou mais | `dice: 12d6>=5` |
| Year Zero: d6, só o 6 | `dice: 5d6>=6` |
| Vampiro: d10, 6 ou mais | `dice: 6d10>=6` |
| Chronicles of Darkness: d10, 8 ou mais, e o 10 explode | `dice: 6d10>=8!` |

## Em qualquer jogo

| Para | Você escreve |
| --- | --- |
| Uma linha de uma tabela aleatória, ou um item de uma lista | `dice: [[Tesouro]]` |
| Alguém das notas com uma tag | `dice: #npc\|link` |
| Um nome no lugar da fórmula | `dice: 1d8+2\|label(⚔️ Espada)` |
| Um resultado que fica na nota | `dice+: 1d100` |
| Um resultado que substitui o código | `dice-mod: 3d6*10` |
