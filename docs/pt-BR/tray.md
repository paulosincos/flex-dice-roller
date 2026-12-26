# A bandeja de dados

<img src="../images/panel.png" width="300" alt="A bandeja de dados com os botões de D&D: fórmulas salvas, o campo, vantagem e desvantagem, os dados e os cartões do histórico.">

A bandeja de dados tem o rolador e o [histórico](history.md), na barra lateral direita. O comando **Abrir a bandeja de dados** a abre.

## O rolador

A bandeja de dados, na barra lateral, e a janela de rolagem têm o mesmo:

- **O campo** diz o que está errado enquanto você digita. Pressione Enter, ou **Rolar**.
- **Os botões** montam a fórmula, e são os do [template](#templates) que você escolher.
- **As fórmulas salvas** ficam acima do campo, sob um título que as recolhe. Em um celular ou tablet elas começam recolhidas, e cada aparelho lembra como você as deixou. Um clique rola uma. O botão direito, ou tocar e segurar, tem o resto: colocar no campo sem rolar, editar, excluir. A estrela salva a fórmula do campo.

**Inserir esta fórmula na nota,** no **…** da bandeja de dados, escreve o que está no campo como uma rolagem, onde está o cursor da nota. A nota tem que estar aberta para escrever.

No celular, o rolador fica embaixo na bandeja de dados.

## Templates

Escolha os botões do jogo que você joga, no **…** da bandeja de dados ou em **Configurações → Flex Dice Roller → Template dos dados**. Os botões do jogo vêm primeiro. Depois deles, todo template tem d4 a d100, com um d2 antes deles em Básico, D&D e Call of Cthulhu, um botão que tira o último dado, e − e +, que mudam o número no fim. A fórmula sempre pode ser digitada.

| Template | Botões do jogo |
| --- | --- |
| Básico | **Moeda,** que [passa pelas moedas](#o-botão-da-moeda). É o template do começo. |
| D&D | **Vantagem** e **Desvantagem**, que transformam o primeiro `1d20` em `2d20kh1` ou `2d20kl1`. |
| Savage Worlds | **Dado selvagem**, que transforma o último dado em um [teste](notation.md#savage-worlds): `1d8!+2` vira `wild(1d8!, 1d6!)+2`. Sem dado no campo, ele pergunta o dado da característica. Os botões d4 a d12 têm uma pequena chama, porque os dados deles explodem (`1d8!`). Ele também tem a **Moeda** do Básico. |
| Fate | `4dF`. |
| 2d6 (PbtA, Traveller) | `2d6`, com **Vantagem** (`3d6kh2`) e **Desvantagem** (`3d6kl2`). |
| Daggerheart | **Esperança + Medo** (`1d12[Esperança]+1d12[Medo]`), com **Vantagem** (`+1d6`) e **Desvantagem** (`-1d6`). |
| Call of Cthulhu | `1d100`, com **Bônus** (`bonus(1)`) e **Penalidade** (`penalty(1)`). Outro clique é para dois dados, e mais um os tira. |
| Sucessos | Um dado para cada tipo de parada: d6 com 5+ (Shadowrun), d6 com 6 (Year Zero), d10 com 6+ (Vampiro) e d10 com 8+ (Chronicles of Darkness). Cada clique acrescenta um. Ou digite antes quantos são: `12` e um clique dão `12d6>=5`. |
| Genesys | Um botão para cada [dado narrativo](notation.md#dados-narrativos), com a sua cor e forma. Os dois com uma seta **melhoram** um dado: habilidade para proficiência, e dificuldade para desafio. Sem nenhum para melhorar, eles acrescentam um. |
| Star Wars | O mesmo, e o dado da Força. |

Dados narrativos e números não podem estar na mesma fórmula, então um dado do outro tipo começa uma fórmula nova, e avisa.

Em um celular com pouco espaço, os dados dos jogos cujos botões escrevem dados, como Fate e Genesys, ficam no **…** ao lado do campo, e nos outros templates o − e o + ficam lá.

Um botão que está aceso tira o que escreveu com outro clique. Quando a [notação](notation.md#as-notações) que você escolheu não lê o que um botão escreve, a fórmula ganha `|roll20` depois dela. Uma fórmula do Foundry VTT que lá quisesse dizer outra coisa, como `3d6cs>=5`, não ganha, e um erro aparece.

### O botão da moeda

Em Básico e Savage Worlds, o botão **Moeda** é para uma pergunta rápida. Cada clique passa para a próxima [moeda](dice-3d.md#a-moeda), e o botão diz qual é: **Sim / Não**, **+ / −**, **Cara / Coroa**, e depois nenhuma moeda. Uma moeda é rolada sozinha, então ela toma o lugar da fórmula que estava no campo, que volta quando a moeda sai.

O `1d2` simples, com 1 e 2, não é uma delas: o botão **d2** o acrescenta como qualquer outro dado, nos templates de jogos em que ele é uma quantidade de dano ou de algo perdido.

### Dados que explodem

Em Básico, D&D, Savage Worlds e Sucessos, o botão com uma chama, ao lado de − e +, faz o último dado da fórmula explodir, e diz como:

| O botão | Roll20 e RPG Dice Roller | Foundry VTT | Dice Roller |
| --- | --- | --- | --- |
| desligado | `1d6` | `1d6` | `1d6` |
| `1×`: mais um dado, só uma vez | | `1d6xo` | `1d6!` |
| `∞`: mais um dado para cada maior face | `1d6!` | `1d6x` | `1d6!i` |

Roll20 e RPG Dice Roller não conseguem escrever uma explosão que acontece uma vez só. Com um alvo, o `!` vai depois dele, como em `3d10>=8!`: `3d10!>=8` explode com 8 ou mais. No Foundry VTT, o `x` vai antes: `3d10xcs>=8`.

Os botões de Fate e de Sucessos escrevem `4df` e `1d6cs>=5` quando Foundry VTT é a notação que você escolheu.

### Um template seu

**Novo template**, no **…** da bandeja de dados, abaixo dos templates, ou em **Configurações → Flex Dice Roller → Seus templates**, abre uma janela com uma bandeja de dados no topo para testar os botões, e:

- **Nome,** como ele aparece na lista de templates.
- **Começar de,** que copia os botões de qualquer template.
- **Todos os dados,** os botões de d2 a d100, depois dos outros. − e + estão sempre lá.
- **Botão de explosão,** o que tem a [chama](#dados-que-explodem), que fica sempre ao lado de − e +.
- **Botões,** na ordem que você quiser, até 40.

Há dois tipos de botão:

- **Adicionar um botão** cria um que escreve um texto, como `1d8+2`, `1d6>=5` ou `-1d4`. **Ao clicar** diz o que ele faz:
  - **Sempre adicionar:** cada clique acrescenta mais um, no fim da fórmula, com o seu sinal ou com `+`. O mesmo dado se soma: `1d6`, `2d6`, `3d6`.
  - **Adicionar ou remover:** um clique acrescenta e o seguinte tira, como o `4dF` de Fate. Ele vai antes do resto da fórmula, e o botão fica aceso enquanto está nela.

  Ele também pode escrever uma moeda sua, como `1d2|coin(Esquerda, Direita)`.

  O que ele escreve é verificado quando você salva, e pode ter um [marcador](notation.md#as-notações), como `1d6!i|diceroller`. Um marcador vale para a fórmula inteira, então conta o do último botão que você clicou.
- **Adicionar um botão pronto** tem o que um texto não consegue fazer: vantagem e desvantagem, o dado selvagem, dados de bônus e de penalidade, as melhorias dos dados narrativos, e a [moeda](#o-botão-da-moeda).

**Editar o template** fica nos mesmos lugares enquanto o seu template está em uso, e tem um botão que o exclui. Os templates do plugin não podem ser mudados: comece um novo a partir deles.

### Nomes dos jogos

Os nomes dos jogos pertencem aos seus donos. Este plugin não é feito nem aprovado por eles.
