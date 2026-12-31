# Tabelas, listas e tags

Uma rolagem pode sortear um texto das suas notas: uma linha de uma tabela, um item de uma lista, um parágrafo, ou algo das notas com uma tag. Ele aparece como Markdown, com as suas imagens e links. Nenhuma nota é mudada.

## Uma linha de uma tabela

`dice: [[Nota#Título]]` sorteia uma linha de uma tabela Markdown. O link pode ser:

- `[[Nota#^id-da-tabela]]` ou `[[Nota^id-da-tabela]]`: a tabela com esse id de bloco.
- `[[Nota#Título]]`: a primeira tabela abaixo do título. `[[#Título]]` procura na mesma nota.
- `[[Nota]]`: a primeira tabela da nota.

Escreva `[[Nota#Título|2]]` para usar só a segunda coluna.

Uma tabela pode ter os seus próprios dados: um primeiro cabeçalho como `d6`, `d100` ou `2d6+1`, em cima de uma coluna de números. O total dos dados escolhe a linha, e a coluna deles não é mostrada nem contada. Sem um cabeçalho assim, todas as linhas têm a mesma chance. Os detalhes da rolagem, e o cartão dela no histórico quando você o abre, dizem qual dos dois foi: **Sorteio por dado: 2d6+1** ou **Sorteio por linha**. Para uma tabela [dentro de uma fórmula](#uma-tabela-dentro-de-uma-fórmula), eles também dizem o total dos dados e qual foi a tabela. A primeira coluna pode ter:

- um número ou uma faixa: `5`, `2-3`;
- uma faixa aberta: `19+` ou `≥19`, e `≤5`;
- uma lista deles: `1, 3-5`;
- `00`, que é 100 quando o dado vai até 100;
- com uma fórmula que pode ficar abaixo de zero, como `1d6-3`, números com sinal: `-2`.

**A coluna dos dados não tem número.** Em uma tabela com sorteio por dado, `|1` é a primeira coluna depois dela:

| 2d6 | Arma | Dano |
| --- | --- | --- |
| 2-7 | Faca | 1d4 |
| 8-12 | Espada | 1d8 |

Aqui `|1` é `Arma` e `|2` é `Dano`, então `1d6+[[Nota^id-da-tabela|2]]` soma o dano, e `|3` é um erro. Em uma tabela com sorteio por linha, todas as colunas contam: com `Rolagem` no lugar de `2d6`, `Dano` seria `|3`.

Um número que não está em nenhuma linha mostra `17 → nenhuma linha`. Quando uma célula não pode ser lida, ou duas linhas incluem o mesmo número, um sinal de aviso aparece ao lado do resultado, e o primeiro clique mostra o que está errado.

O cabeçalho de uma tabela não é de nenhuma notação, então ele só aceita o que é igual em todas:

| No cabeçalho | |
| --- | --- |
| Dados, com D maiúsculo ou minúsculo | `2d6`, `D20`, `d%` |
| Números inteiros, `+`, `-`, `*` e parênteses | `2d6+1`, `1d4+1d8`, `(1d6-1)*10+1d10` |
| **Não são aceitos:** modificadores, divisões, funções, dados Fate e qualquer texto | `4d6kh3`, `2d6!`, `1d6/2`, `floor(1d6)`, `4dF`, `2d6 dano` |

Com um cabeçalho que não é aceito, a primeira coluna é como qualquer outra, e o sorteio da tabela é por linha.

Um link com um id de bloco também aceita a sintaxe do Dice Roller:

| Você escreve | O que ela sorteia |
| --- | --- |
| `[[Nota^id-da-tabela]]\|Dano` | Só a coluna com o cabeçalho `Dano`. As linhas em que ela está vazia são puladas, a não ser que um dado escolha a linha. |
| `3d[[Nota^id-da-tabela]]`, `3[[Nota^id-da-tabela]]` | Três linhas, cada uma sorteada separadamente, então uma pode se repetir. No máximo 100. |
| `1d4+1[[Nota^id-da-tabela]]` | Tantas linhas quantas os dados disserem. Eles só aceitam o que o cabeçalho de uma tabela aceita. Com 0 ou menos, nenhuma linha é sorteada. |
| `[[Nota^id-da-tabela]]\|xy` | Qualquer célula que não esteja vazia, menos as da primeira coluna. Se a tabela tem uma coluna chamada `xy`, o sorteio é nessa coluna. |
| `[[Nota^id-da-tabela]]\|lookup=2d6` | A linha do total de `2d6`, pelos números da primeira coluna, seja qual for o cabeçalho dela. Pode vir com uma coluna: `[[Nota^id-da-tabela]]\|Dano\|lookup=2d6`. |

A fórmula de `lookup=` é rolada com a notação Dice Roller. Não há `+` antes do link em `1d4+1[[Nota^id-da-tabela]]`: com ele, como em `1d4+[[Nota^id-da-tabela]]`, a tabela é um [número da fórmula](#uma-tabela-dentro-de-uma-fórmula).

Se o primeiro cabeçalho começa com `dice:`, como `dice: 4d6kh3`, a tabela é uma tabela de consulta do Dice Roller: a fórmula é rolada com a notação Dice Roller, com os modificadores dela, e o total escolhe a linha, com as mesmas faixas. `|xy` não muda nada nela, como no Dice Roller.

## Um item, uma linha ou um bloco

Quando não há tabela onde o link aponta, a rolagem sorteia um item da primeira lista e, sem lista, um bloco, como um parágrafo ou um callout.

| Você escreve | O que ela sorteia |
| --- | --- |
| `dice: [[Rumores]]` | Uma linha da primeira tabela da nota, ou então um item da primeira lista, ou então um bloco. |
| `dice: [[Rumores#Taverna]]` | O mesmo, mas abaixo desse título. |
| `dice: [[Rumores^porto]]` | Uma linha ou um item da tabela ou da lista com esse id de bloco. Um parágrafo, um callout ou um item com um id vem inteiro. |
| `dice: [[Rumores]]\|list` | Um item da primeira lista, mesmo quando a nota tem uma tabela. `\|table` é só uma linha de tabela. |
| `dice: [[Rumores]]\|line` | Uma linha de texto. |
| `dice: [[Rumores]]\|block` | Um bloco que não é um título. |
| `dice: [[Rumores]]\|paragraph,callout` | Um bloco de um destes tipos: `paragraph`, `list`, `callout`, `blockquote`, `code`, `table`, `heading`, e `heading-1` a `heading-6`. |
| `dice: 3d[[Rumores]]` | Três, cada um sorteado separadamente, então um pode se repetir. No máximo 100. |

- **Um item traz os que estão abaixo dele,** e só os itens do primeiro nível são sorteados.
- **O que nunca é sorteado:** as propriedades, os comentários, e o bloco onde a própria rolagem está.
- **Um texto de várias linhas** aparece em uma caixa abaixo da rolagem, com um link para o lugar de onde veio. O cartão no histórico guarda o texto, ou o começo dele quando é muito longo.
- **Depois de um id de bloco, uma palavra é primeiro o nome de uma coluna:** `dice: [[Loja^itens]]|list` sorteia da coluna `list`, se a tabela tiver uma.
- **`dice-mod:`** escreve o texto inteiro na nota, mas não na célula de uma tabela. **`dice+:`** só mantém um texto de uma linha.

## Notas com uma tag

| Você escreve | O que ela sorteia |
| --- | --- |
| `dice: #npc` | Um bloco de cada nota com a tag `#npc`. |
| `dice: #npc\|-` | Um bloco de uma nota ao acaso. |
| `dice: #npc\|link` | Só o link de uma nota ao acaso. |
| `dice: #npc\|-\|list` | Um item da primeira lista de uma nota ao acaso. Qualquer palavra da seção acima funciona. |

A tag pode estar no texto ou nas propriedades da nota, e `#npc` também acha `#npc/elfo`. A nota com a rolagem fica de fora. Com mais de 100 notas, use `|-` ou `|link`.

## Uma tabela dentro de uma fórmula

Na notação Roll20, uma tabela pode ficar no lugar de um número, e a célula sorteada é usada no lugar dela. Sem o número de uma coluna, vale a primeira. Uma lista é uma tabela de uma coluna.

```markdown
`dice: 1d6+[[Armas#Dano|2]]`        um dado mais a célula da segunda coluna
`dice: repeat(3, [[Tesouro]])`       três linhas, cada uma um resultado
```

| A célula | Quanto ela vale |
| --- | --- |
| `5`, `-2`, `1.5` | O número. |
| `2d6+3` | A fórmula, rolada. A célula inteira tem que ser uma fórmula com um dado, uma tabela ou uma função, e todo nome nela tem que ser conhecido. |
| `` `dice: ataque` `` | A fórmula do código, rolada. Use isto para uma fórmula salva ou para dados narrativos. |
| Qualquer outra coisa, como `Espada` ou `2d6 goblins` | Texto. Ele pode ser um resultado, sozinho ou em `repeat`, mas é um erro em uma conta. |

Os links e nomes dentro de uma célula partem da nota da rolagem, e não da nota da tabela. Uma rolagem lê no máximo 20 tabelas diferentes.

## Tabela ou rolagem embutida

Na notação Roll20, `[[...]]` também é uma rolagem embutida, como no Roll20: `dice: [[2d6]]` rola 2d6. O texto de dentro define qual das duas é. Na notação Dice Roller, `[[...]]` sozinho é sempre uma tabela, como no Dice Roller.

- **É uma rolagem** quando tem outro `[[` dentro, ou quando o texto todo é uma fórmula do Roll20 com um dado ou uma função (`[[2d6]]`, `[[d20]]`), ou é uma conta de números com `+`, `*`, `%` ou `**` (`[[5+3]]`).
- **É uma tabela** em todos os outros casos: `[[Armas]]`, `[[5]]`, `[[2026-12-16]]`, `[[10/12]]`. Também é qualquer coisa com um `|` ou um `#` dentro, como `[[Armas#Dano|2]]`, e um link seguido de uma coluna, como `dice: [[2d6]]|2`.
- **Uma nota com nome de rolagem:** para ler uma nota chamada `1d6`, escreva uma coluna: `[[1d6|1]]`. Sem ela, `[[1d6]]` rola um d6. Notas com nomes como `d20` ou `5+3` mudam de sentido do mesmo jeito.

Uma rolagem embutida vale o seu total, como um número: `{[[1d6]], 5}kh1` compara dois números. Ela aparece entre parênteses com os seus dados, como `([3, 4])`. Os dados dela colorem o resultado, como no Roll20: veja as [rolagens embutidas](https://github.com/paulosincos/diceglot-roll20/blob/main/docs/notation.md#inline-rolls), em inglês.
