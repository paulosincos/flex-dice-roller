# Vindo do Dice Roller ou do Dice Rolls

O Flex Dice Roller usa a [notação Roll20](notation.md). A maioria das fórmulas simples (`2d6+3`, `4d6kh3`, `3d6>=3`) rola como antes. Algumas não.

A notação desses plugins também está aqui, com o nome **Dice Roller**. Acrescente `|diceroller` a uma rolagem para manter a notação antiga: `` `dice: 1d6!|diceroller` ``. Ela segue o Dice Roller, então algumas fórmulas do Dice Rolls dão resultados diferentes nela: veja [Diferente do Dice Roller](#diferente-do-dice-roller).

## A primeira vez

Em um cofre que tem a pasta do Dice Roller ou do Dice Rolls, a primeira abertura pergunta se você quer **verificar as suas notas.** Nenhuma nota é lida antes de você dizer sim, e nenhuma nota é mudada. Com **Verificar,** uma janela mostra o andamento, e lista as fórmulas que dão resultados diferentes aqui. A notação continua sendo a do Roll20.

Para manter uma fórmula como era, acrescente `|diceroller` a ela. Para ler todas como antes, escolha **Dice Roller** em **Configurações → Flex Dice Roller → Notação dos dados**. Os botões da [bandeja de dados](tray.md) continuam funcionando com ela: eles acrescentam `|roll20` ao que essa notação não aceita.

**Agora não** é definitivo, mas o comando abaixo faz a verificação a qualquer momento. Se você já tirou o Dice Roller do cofre, nada é perguntado, então comece pelo passo 2.

## Passo a passo

1. **Importe as suas fórmulas salvas.** Abra **Configurações → Flex Dice Roller** e clique em **Importar** em "Importar do Dice Roller ou do Dice Rolls". Cada fórmula é salva com `|diceroller`, então mantém a notação antiga. Os dados narrativos são salvos sem marcador. A importação também traz do Dice Roller a quantidade padrão de dados e de faces, se você não as mudou aqui.
2. **Use o comando "Verificar rolagens deste cofre".** Ele lista as fórmulas sem marcador que a notação nova não aceita, ou lê com outro sentido.
3. **Corrija cada item:** reescreva com as tabelas abaixo, ou acrescente `|diceroller`. Se uma fórmula já está escrita para a notação nova, como `1d6!`, acrescente `|roll20` para tirá-la da lista.
4. **Use o comando de novo** até ele dizer "Nenhuma rolagem para revisar".

Para ir com calma, escolha **Dice Roller** em **Configurações → Flex Dice Roller → Notação dos dados** enquanto revisa. As suas notas antigas mantêm a notação antiga. Marque com `|roll20` as fórmulas já escritas na notação nova: a notação Dice Roller ignora as chaves, então ela pode ler `{4d6+5d8}k4` com outro resultado e sem erro. Com a notação Dice Roller, `dice: [[2d6]]` continua sendo a tabela da nota `2d6`; a notação Roll20 rola os dados.

## Escrita igual, com outro sentido

Estas fórmulas rolam sem erro nas duas notações, e dão um resultado diferente. Em uma tabela Markdown, como aqui, uma barra vertical se escreve `\|`. Fora de uma tabela, escreva `|diceroller`.

| Fórmula | Antes | Agora | Para ter o resultado antigo |
| --- | --- | --- | --- |
| `1d6!` | um dado na maior face explode uma vez | explode várias vezes, até o dado parar de mostrar a maior face | `1d6!\|diceroller` |
| `1d6!3` | explode até 3 vezes | explode quando o dado mostra 3 | `1d6!3\|diceroller` |
| `2d6!!` | um dado na maior face soma mais um dado em si mesmo, uma vez | ele continua somando dados em si mesmo até parar | `2d6!!\|diceroller` |
| `2d6!!3` | soma até 3 dados extras em um dado na maior face | soma dados extras em um dado que mostra 3 | `2d6!!3\|diceroller` |
| `2d8r` | rola de novo um 1 uma vez | rola de novo um 1 até sair outro número | `2d8ro` |
| `2d8r2` | rola de novo um 1, até 2 vezes | rola de novo um 2 | `2d8r2\|diceroller` |
| `3d6>3` | conta os dados acima de 3 (4 em diante) | conta os dados de 3 ou mais | `3d6>4` |
| `1d6!>5` | explode só com um 6, uma vez | explode com um 5 ou um 6, sem limite | `1d6!>5\|diceroller` |
| `1d20r<2` | rola de novo um 1, uma vez | rola de novo um 1 ou um 2, até sair outro número | `1d20ro<1` |
| `1d4r<2>3` | rola de novo um 1 ou um 4, uma vez | rola de novo um 1 ou um 2, e depois conta os dados de 3 ou mais | `1d4ro<=1ro>=4` |
| `(5/2)d6` | rola 2 dados (corta o número) | rola 3 dados (arredonda) | `(floor(5/2))d6` |
| `(2.5)d6` | rola 2 dados (corta o número) | rola 3 dados (arredonda) | `2d6` |
| `(1-3)d6` | rola 2 dados e os subtrai | não rola nenhum dado e dá 0 | `0-2d6` |
| `3d6>1d6` | conta os dados acima de um d6, rolado de novo para cada dado | conta os dados de 1 ou mais, e depois descarta 6 dados, então não sobra nenhum | `3d6>1d6\|diceroller`: não tem equivalente na notação nova |
| `5d6>=1d6` | conta os dados que chegam a um d6, rolado de novo para cada dado | o mesmo que acima | `5d6>=1d6\|diceroller`: não tem equivalente na notação nova |
| `1d6dl1` | um dado sozinho não é descartado: ele dá o seu valor | descarta o dado e dá 0 | `1d6dl1\|diceroller` |
| `4d6dl1kh2` | age na ordem escrita: descarta o menor, e depois mantém os 2 maiores | mantém os 2 maiores, e depois descarta o menor deles | `4d6kh2` |
| `2d6 r` | o `r` depois de um espaço rola de novo | o texto depois de um espaço é um comentário | `2d6ro` |
| `3d6 u` | o `u` depois de um espaço impede dados repetidos | o texto depois de um espaço é um comentário | `3d6u\|diceroller` |

## O que agora se escreve de outro jeito

A notação nova recusa estas fórmulas e tem outro jeito de escrever cada uma, com o mesmo resultado para os mesmos dados.

| Antes | Depois | Observação |
| --- | --- | --- |
| `5d10>=8-=1` | `5d10>8f1` | Conta os dados de 8 ou mais, e tira um sucesso para cada 1. |
| `1d66%` | `10*1d6+1d6` | Um d66: um d6 para as dezenas e um para as unidades. |
| `1d[3-5]`, `1d[3,5]` | `1d3+2` | Uma faixa de faces, de 3 a 5. |
| `1d[1,3,5]` | `1d3*2-1` | Só para faces com espaços iguais. Para outras faces, use `\|diceroller`. |
| `2^3` | `2**3` | |
| `3d` | `3d100` | A notação nova não tem faces padrão. A configuração delas, e a da quantidade de dados, agora é só para a notação Dice Roller. |
| `F` | `1dF` | Um dado Fudge. Na notação nova, `F` é um nome. |
| `1d6!i` | `1d6!` | Uma explosão sem limite é a normal agora. |
| `2d6ri` | `2d6r` | Rolar de novo até parar é o normal agora. |

## Só na notação Dice Roller

Estas não têm equivalente na notação nova. Acrescente `|diceroller` para mantê-las.

| Fórmula | O que faz |
| --- | --- |
| `1dS` | O dado de façanha de Fantasy AGE, com pontos de façanha quando saem números iguais. |
| `4d6u` | Rola dados de novo até todos serem diferentes. |
| `3d6=!1` | Uma condição "diferente de". |

## Diferente do Dice Roller

A notação Dice Roller aqui segue a documentação do Dice Roller e, onde ela não diz nada, o que o código dele faz (versão 11.4.2). Um defeito evidente não é copiado. Se as suas notas foram escritas para o Dice Roller, estas fórmulas dão resultados diferentes:

| Fórmula | Dice Roller | Aqui |
| --- | --- | --- |
| `5d6>=5-=1` | `-=` nunca tem efeito | cada 1 tira um sucesso, como documentado |
| `1d[3,5]` | um 3 ou um 5 | qualquer número de 3 a 5, como documentado |
| `2d6!!2` | até 3 dados extras em um dado | até 2, como documentado |
| `4d6kh3>=4`, `4d6s>3`, `4d6u>3` | ignora a condição e soma os dados | conta os dados |
| `4d6kh3dl1`, `3d6dh1kh1` | o último entre `k`, `kh` e `dl` substitui o anterior, o mesmo para `kl` e `dh`, e um não vê o que o outro tirou | cada um age na ordem escrita |
| `2d6kl2`, `2d6dh0` | 0 | mantém todos os dados |
| `2d6dl3` | sobra um dado | descarta todos os dados |
| `2d4!dl1` | descarta também os dados extras | descarta 1 |
| `(3-3)d6`, `0d6` | rola 1 dado | não rola nenhum |
| `(1d4)d6` | rola `1d6` | rola tantos d6 quantos o 1d4 mostrar |
| `3d6=>4`, `3d6=<4` | nunca são verdadeiras | o mesmo que `>=` e `<=` |
| `1d[5,1,3]!` | explode na última face escrita | explode na maior |

A [página do Dice Roller](https://github.com/paulosincos/diceglot/blob/main/docs/notations/diceroller.md#differences-that-stay), em inglês, tem os motivos e as poucas diferenças que não têm um teste próprio.

## O que não está incluído

As rolagens do Dataview (`dice: dv(...)`) não estão incluídas. Esses códigos continuam como código comum, então você pode manter o Dice Roller instalado para eles. Se fizer isso, os dois plugins atuam nos códigos que ambos aceitam.

## Initiative Tracker e Fantasy Statblocks

Eles rolam pelo Dice Roller. Quando você o desativa, este plugin [responde no lugar dele](api.md#initiative-tracker-e-fantasy-statblocks), e não há nada para configurar. Qualquer outro plugin que usa o Dice Roller ainda precisa dele.

## O que mais é diferente

- **O texto de `dice-mod:`** é `1d20+5 → [17]+5 → 22`, e o Dice Roller escreve `1d20+5 -> [17]+5 -> 22`. Os textos que já estão nas suas notas não mudam. Se você usa alguma coisa que lê esses textos, como uma consulta do Dataview, mude o que ela procura.
- **`dice+:`** escreve o seu resultado na nota em um clique: `` `dice+: 1d20 → [7] → 7` ``. Os resultados que o Dice Roller salvou nos dados dele não são lidos.
- **Cores.** Um dado na maior ou na menor face basta para colorir um resultado. Antes, todos os dados tinham que estar nela. A notação Dice Roller mantém a regra antiga.
- **Um texto depois de um espaço** é um comentário, como em `1d20+5 Iniciativa`. Um texto que parece notação de dados (`4d6 kh3`) é um erro.
- **[Dados narrativos](notation.md#dados-narrativos)** (`2g1y1p`) rolam com as duas notações. `diff` é sempre um dado de dificuldade, enquanto um defeito do Dice Roller o transforma em um de proficiência em algumas fórmulas.
- **Tabelas.** `[[Nota^id]]`, `[[Nota^id]]|Cabeçalho`, `3d[[Nota^id]]`, `1d4+1[[Nota^id]]`, `|xy` e `|lookup=` funcionam, e as tabelas de consulta também. A [quantidade de linhas](tables.md#uma-linha-de-uma-tabela) só aceita dados, números inteiros, `+`, `-`, `*` e parênteses. Uma tabela cujo primeiro cabeçalho é um dado ou uma fórmula simples, como `d6` ou `2d6+1`, é rolada com ele aqui, enquanto o Dice Roller sorteia qualquer linha. A primeira coluna dela pode ter `19+`, `≤5` e listas como `1, 3-5`, e `1,5` é 1 e 5, e não de 1 a 5.
- **Rolagens em [listas, linhas, blocos e tags](tables.md#um-item-uma-linha-ou-um-bloco)** funcionam, com estas diferenças: `[[Nota]]` sorteia da primeira tabela quando há uma, e o Dice Roller sorteia qualquer bloco, o que aqui é `[[Nota]]|block`; um item traz os que estão abaixo dele; as tags não precisam do Dataview; e `dice-mod:` nunca escreve um id de bloco na nota de onde sorteia.
- **Nomes de funções.** Um nome seguido de `(` é uma função. Uma fórmula salva com o nome de uma delas, como `max`, ainda funciona quando você escreve o nome sozinho.
