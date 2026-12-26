# Um bloco de rolagens

Um bloco de código `dice` tem uma rolagem em cada linha, como as rolagens de um personagem ou de um monstro:

````markdown
```dice
# Goblin
Ataque: 1d20+4
Dano: 1d6+2
---
Tesouro: [[Bolsas^goblin]]
```
````

<img src="../images/block.png" width="464" alt="Um bloco com o título Wolf e o botão de rolar tudo, e quatro rolagens com nomes, fórmulas e resultados: iniciativa, mordida, dano da mordida e percepção.">

Cada linha é uma rolagem como qualquer outra: um clique ou um toque em qualquer ponto dela rola os dados, e ela tem os mesmos [detalhes e menu](rolls.md#detalhes-e-menu) e o seu próprio cartão no [histórico](history.md). O nome da linha é o título do cartão.

**Rolar tudo** rola todas as linhas. Os [dados 3D](dice-3d.md) são lançados juntos, até 20 deles, e cada linha ainda tem o seu cartão e o seu **Desfazer**.

## O que uma linha pode ser

| Você escreve | O que é |
| --- | --- |
| `Ataque: 1d20+4` | Uma rolagem com nome. O nome é o que vem antes dos primeiros dois-pontos seguidos de um espaço, e pode ter espaços e emojis. |
| `1d20+4` | Uma rolagem sem nome, então ela mostra a fórmula. |
| `# Goblin` | Um título. O da primeira linha fica ao lado de **Rolar tudo**. |
| `---` | Uma linha divisória. |
| `#goblin` | Sem espaço depois do `#`, uma rolagem nas [notas com uma tag](tables.md#notas-com-uma-tag). |

Uma linha aceita tudo o que `dice:` aceita: [marcadores](flags.md), [tabelas, listas e tags](tables.md), e [nomes e fórmulas salvas](rolls.md#nomes-e-fórmulas-salvas). Uma barra vertical se escreve `|`, sem `\`. O nome em um `|label(...)` tem prioridade sobre o que vem antes dos dois-pontos.

Você pode colar uma rolagem que já tem: um `dice:` no começo e as crases em volta são ignorados.

## É bom saber

- **Uma linha com erro** mostra o que está errado, e as outras funcionam.
- **Um bloco nunca escreve na sua nota.** `dice+:` e `dice-mod:` são um erro nele: use-os no texto da nota.
- **Os comandos** **Rolar os dados onde está o cursor** e **Mostrar os detalhes da rolagem onde está o cursor** funcionam na linha com o cursor, e **Refazer todas as rolagens desta nota** rola os blocos também.
- **Se outro plugin já usa o bloco `dice`,** o bloco continua com ele, e um aviso informa isso uma vez.
