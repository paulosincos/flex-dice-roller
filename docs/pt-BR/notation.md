# Notação dos dados

O plugin aceita quatro notações. Esta página é sobre a notação padrão, e [as outras](#as-notações) estão no fim.

É a notação da [referência de dados do Roll20](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference). **Toda fórmula que ela documenta funciona aqui e dá o mesmo resultado**, menos alguns `[[...]]` que são lidos como tabelas (veja [Tabela ou rolagem embutida](tables.md#tabela-ou-rolagem-embutida)). O que este plugin acrescenta está marcado abaixo como **extensão**, e nunca muda o sentido de uma fórmula do Roll20. Recursos da mesa virtual do Roll20, como `?{...}`, `@{...}`, `#macro` e `/roll`, não são aceitos. Rolagens embutidas em `[[...]]` são: veja [Tabela ou rolagem embutida](tables.md#tabela-ou-rolagem-embutida).

A [página da notação Roll20](https://github.com/paulosincos/diceglot-roll20/blob/main/docs/notation.md), em inglês, tem todas as regras, extensões e diferenças.

## Dados e contas

| Você escreve | O que quer dizer |
| --- | --- |
| `1d20`, `d20` | Um dado de vinte faces. |
| `4dF` | Dados Fate: -1, 0 ou +1 cada um. |
| `2d%` | Dados de porcentagem, o mesmo que `2d100`. Extensão. |
| `(1d4)d6` | Rola 1d4 para decidir quantos d6 rolar. |
| `[[2d6]]d5` | Uma rolagem embutida: rola 2d6 para decidir quantos d5 rolar. Ela também pode ser as faces (`1d[[2d4]]`) ou o alvo (`3d6>[[1+3]]`). |
| `+ - * /` | As contas de sempre. `7/2` é 3.5: nada é arredondado automaticamente. |
| `%`, `**` | Resto e potência. `2**3` é 8. |
| `floor(x)`, `ceil(x)`, `round(x)`, `abs(x)` | Arredondamento e valor absoluto. `floor(7/2)` é 3. |
| `max(x, ...)`, `min(x, ...)` | O maior ou o menor resultado. Extensão. |

## Modificadores

Escreva os modificadores logo depois dos dados, sem espaço: `2d6kh1`. Eles agem em uma ordem fixa, qualquer que seja a ordem em que você os escreve.

| Você escreve | O que faz |
| --- | --- |
| `1d6!` | Explode: um dado que mostra a maior face rola mais um dado, e assim por diante. `!3` explode com um 3, e `!>5` com um 5 ou um 6. |
| `1d6!!` | Explode, somando tudo no mesmo dado. |
| `1d6!p` | Explosão penetrante: cada dado extra perde 1. |
| `2d6r1` | Rola de novo um 1 até sair outro número. Sem um número, rola de novo a menor face. |
| `2d6ro1` | Rola de novo um 1 só uma vez. |
| `4d6kh3`, `4d6k3` | Mantém os 3 maiores dados. `kl` mantém os menores. |
| `4d6dl1`, `4d6d1` | Descarta o menor dado. `dh` descarta o maior. |
| `5d10>7` | Conta os dados de 7 ou mais, em vez de somá-los. `<7` conta 7 ou menos e `=7` conta exatamente 7. |
| `3d6>4f1` | Conta os dados de 4 ou mais, e tira um sucesso para cada 1. |
| `1d20cs>19` | Colore um 19 ou um 20 como acerto crítico. `cf<3` colore uma falha. O total não muda. |
| `5d6m` | Marca os valores que aparecem 2 ou mais vezes. `m3` precisa de 3. |
| `5d6mt` | O total é quantos valores diferentes aparecem 2 ou mais vezes. |
| `4d6s` | Mostra os dados em ordem crescente. `sd` é decrescente. |

**`>` e `<` incluem o número:** `3d6>3` conta 3, 4, 5 e 6. Um alvo rolado vai entre parênteses: `5d6>(1d6)`. Extensão.

## Grupos

Um grupo `{ }` junta rolagens, para manter, descartar ou contar. Sem um modificador, ele as soma.

| Você escreve | O que quer dizer |
| --- | --- |
| `{4d6+2d8, 3d20+3}kh1` | Com vírgulas, os totais das partes são comparados. Este exemplo mantém o maior total. |
| `{4d6+3d8}k4` | Sem vírgula, os dados são comparados. Este exemplo mantém os 4 maiores dados de todos. |
| `{3d20+5}>21` | Conta os dados que, com o +5, chegam a 21 ou mais. |

## Rótulos e texto livre

- **Um rótulo** `[texto]` é um comentário mostrado com os dados: `1d20+5[Ataque]`. No fim de um item em `each` ou em um grupo, ele dá nome àquele resultado.
- **Um texto livre** depois de um espaço não muda o resultado: `1d20+5 Iniciativa`.
- **Um texto que parece notação é um erro.** O Roll20 ignora em silêncio o `kh3` de `4d6 kh3` e soma os quatro dados. Aqui, junte-o à fórmula (`4d6kh3`), ou escreva uma barra invertida antes dele se for um comentário (`4d6 \ kh3`).
- **Alguns textos não funcionam em uma nota:** um `|` começa um marcador, e um código com `](`, `#palavra` ou `dv(` fora de um `[[...]]` continua como código comum.

## Listas de resultados

**Extensão.** Uma fórmula pode dar vários resultados, e cada conta se aplica a cada um deles:

```
repeat(3, 1d6)       3 resultados
repeat(3, 1d6)+2     3 resultados, cada um com +2
{repeat(3, 1d6)}kh1  o maior deles
```

| Função | O que faz |
| --- | --- |
| `repeat(n, x)` | Rola `x` de novo `n` vezes (1 a 100), um resultado para cada. |
| `each(x)` | Abre `x` nas suas partes. `each({1d20, 1d12, 1d8}kh2)` dá os dois dados mantidos como dois resultados. |
| `wild(trait, wild)` | Um teste de [Savage Worlds](#savage-worlds). |
| `hunger(normal, hunger)` | A parada de d10 de [Vampiro](#vampiro), com os seus dados de Fome. Um terceiro argumento é a dificuldade. |
| `bonus(n)`, `penalty(n)` | Um d100 com `n` dados de bônus ou de penalidade, de 1 a 10, como em [Call of Cthulhu](#call-of-cthulhu). |

Cada dado escrito é rolado uma vez. Em `repeat(3, 1d6)+1d4`, o mesmo 1d4 é somado aos três resultados. Para rolar um para cada, escreva-o dentro: `repeat(3, 1d6+1d4)`.

## Savage Worlds

| Você escreve | O que é |
| --- | --- |
| `dice: wild(1d8!, 1d6!)+2` | Uma característica d8 com um dado selvagem d6 e um bônus de +2. O maior dado é mantido. |
| `dice: wild(3d8!, 1d6!)+2` | Um ataque com Cadência de Tiro 3: três dados da característica e um dado selvagem, mantendo os três maiores como três resultados. |
| `dice: wild(1d8!, 1d6!)+1d6!+2` | O primeiro teste com um d6 de Convicção. Dados extras vão depois da função, e não dentro dela. |

É uma **falha crítica** quando o dado selvagem mostra um 1 natural **e** mais da metade de todos os dados, contando o selvagem, também mostra:

| Dados da característica | Onde precisa sair 1 |
| --- | --- |
| 1 | no dado selvagem e no da característica |
| 2 | no dado selvagem e em 1 da característica |
| 3 ou 4 | no dado selvagem e em 2 da característica |

Os dados extras de uma explosão não contam. O resultado aparece em vermelho, com um aviso: `3 - Falha crítica`. Fora isso, um teste não tem cor.

## Vampiro

A quinta edição de Vampiro: A Máscara, em que os dados de Fome entram no lugar de alguns dados da parada.

| Você escreve | O que é |
| --- | --- |
| `dice: hunger(4d10>=6, 2d10>=6)` | Uma parada de seis dados, dois deles de Fome. O resultado é o número de sucessos. |
| `dice: hunger(4d10>=6, 2d10>=6, 3)` | A mesma parada contra uma dificuldade 3. |
| `dice: hunger(6d10>=6, 0d10)` | Uma parada sem Fome. |

Cada dado com 6 ou mais é um sucesso, e cada par de 10 vale quatro sucessos em vez de dois. O `>=6` marca os sucessos nos detalhes, e `hunger(4d10, 2d10)` dá o mesmo resultado. Os dados precisam ser d10.

| Aviso | Quando | Cor |
| --- | --- | --- |
| **Sucesso crítico** | O teste passa com um par de 10, e nenhum 10 está num dado de Fome. | Verde |
| **Crítico bestial** | O teste passa com um par de 10, e algum 10 está num dado de Fome. | Azul |
| **Falha bestial** | O teste falha com um 1 num dado de Fome. | Vermelho |

Sem dificuldade, um sucesso basta. Por isso um `2` com um 1 num dado de Fome não tem aviso, e é uma falha bestial se a dificuldade era maior: escreva a dificuldade para o aviso levá-la em conta. Não dá para usar a média, porque os sucessos são contados dado a dado.

## Call of Cthulhu

`bonus(1)` lança dois dados para as dezenas e um para as unidades, e usa a menor dezena. `penalty(1)` usa a maior. O dado que não foi usado aparece como descartado: `bonus(1)[~~70~~, 40, 3] → 43`. Dezenas de 00 com um 0 são 100, o pior resultado.

`1d20+bonus`, sem parênteses, ainda é o número `bonus` da sua nota.

## Dados narrativos

Os dados de Genesys e Star Wars, escritos como no Dice Roller: `dice: 2g1y1p` são dois dados de habilidade, um de proficiência e um de dificuldade.

| Dado | Faces | Letras (maiúsculas ou minúsculas) | Palavras (minúsculas) |
| --- | --- | --- | --- |
| Habilidade | 8 | `g`, `a` | |
| Proficiência | 12 | `y`, `p` (veja abaixo) | `pro` |
| Dificuldade | 8 | `p`, `d` | `diff` |
| Desafio | 12 | `r`, `c` | |
| Impulso | 6 | `b` | `boo` |
| Contratempo | 6 | `s`, `k` | `sb`, `blk` |
| Força | 12 | `w`, `f` | |

- **`p` é proficiência** quando a fórmula tem um `a`, um `c` ou um `d` em qualquer lugar, como em `1a2p`, e dificuldade nos outros casos, como em `2g1y1p`.
- **Sem um número, é um dado só:** `ggp` são dois dados de habilidade e um de dificuldade. Um dado sozinho precisa do número: `1w`.
- **A fórmula inteira tem que ser de dados narrativos,** sem contas: `2g1y+1` é um erro. Uma fórmula salva ou um número da nota com o mesmo nome, como `cab`, tem prioridade sobre os dados.

O resultado lista o que sobra depois que os símbolos se cancelam, como `2 Sucesso, 1 Ameaça, 1 Triunfo`, ou "Nada". O triunfo também conta como um sucesso, e o desespero como uma falha. Um resultado com um triunfo é verde, um com um desespero é vermelho, e um com os dois é azul.

## As notações

A notação define como uma fórmula é lida. Escolha em **Configurações → Flex Dice Roller → Notação dos dados**, ou termine a fórmula de uma única rolagem com um marcador, como em `2d6|fvtt`.

| Notação | Marcador | O que é |
| --- | --- | --- |
| **Roll20** (a padrão), **Compatível com Roll20** nas configurações | `\|roll20` | A [notação acima](#notação-dos-dados). |
| **Foundry VTT**, **Compatível com Foundry VTT** nas configurações | `\|fvtt` | A notação do [Foundry VTT](#foundry-vtt), em que um nome precisa de um `@`, e sem tabelas ou rolagens embutidas dentro de uma fórmula. |
| **Dice Roller** | `\|diceroller` | A notação do plugin Dice Roller, sem grupos, funções ou tabelas nas fórmulas. Ela segue o Dice Roller 11.4.2, com [algumas diferenças](migration.md#diferente-do-dice-roller). |
| **RPG Dice Roller** | `\|rpgdiceroller` | A notação da biblioteca JavaScript [RPG Dice Roller](https://github.com/paulosincos/diceglot/blob/main/docs/notations/rpgdiceroller.md), sem fórmulas salvas, tabelas ou rolagens embutidas dentro de uma fórmula. |

```markdown
`dice: 1d6!|diceroller` explode uma vez, e `dice: 1d6!|roll20` explode sem limite.
```

- Um marcador tem prioridade sobre a configuração. Ele também funciona em fórmulas salvas, na janela de rolagem e no histórico.
- Os dados narrativos funcionam com qualquer notação e não precisam de marcador.
- `|obsidiandiceroller` é o nome completo de `|diceroller`, e os dois funcionam.
- **Quantidade padrão de dados** e **Quantidade padrão de faces**, em **Notação Dice Roller** nas mesmas configurações, são os valores usados quando a fórmula não os informa: `d6` rola um dado, e `3d` tem 100 faces. Cada uma é um número inteiro de 1 ou mais. A notação Roll20 não usa essas configurações, e `3d` é um erro nela.
- Se uma fórmula não é válida em uma notação mas é em outra, o erro diz qual marcador acrescentar.

### Foundry VTT

Para quem joga no Foundry VTT, ou copia fórmulas dele:

| Você escreve | O que faz |
| --- | --- |
| `1d6x`, `1d6xo` | Explode sem limite, ou só uma vez. `x>=5` explode com um 5 ou um 6. |
| `5d10cs>=8` | Conta os dados de 8 ou mais. `cf` conta as falhas. |
| `4d6kh3`, `4d6dl1` | Mantém os 3 maiores dados, ou descarta o menor. |
| `2d6r<3`, `2d6rr<3` | Rola um dado de novo uma vez, ou até ele não atender mais à condição. |
| `4d6min2`, `4d6max5` | Um valor menor vira 2, ou um maior vira 5. |
| `{1d20, 10}kh` | Compara o total de cada parte, e mantém o maior. |
| `4df`, `3dc` | Dados Fate, em minúsculas, e moedas, que contam as caras. |
| `1d20 + @des` | Um número da nota, ou uma fórmula salva: o nome vem depois de um `@`. |
| `2d6[fogo]`, `1d20 # Furtividade` | Um rótulo, e um comentário, que precisa do `#`. |

```markdown
`dice: 5d10x10cs>=8|fvtt` e `dice: {1d20, 10}kh + 3 # Furtividade|fvtt`
```

**`>` e `<` deixam o número de fora,** e na notação Roll20 eles o incluem: `5d10cs>8` conta só 9 e 10. Escreva `>=` para ter certeza nas duas.

Ela segue a documentação pública do Foundry VTT, e não foi comparada com rolagens feitas nele. O que ela faz nos casos em que essa documentação não é clara está na [página da notação Foundry VTT](https://github.com/paulosincos/diceglot-fvtt/blob/main/docs/notation.md), em inglês, com todas as regras e diferenças. Os valores de uma ficha do Foundry VTT, como `@abilities.dex.mod`, não estão no seu cofre, então use os nomes da sua nota.
