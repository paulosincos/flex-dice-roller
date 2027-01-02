# Marcadores

Acrescente marcadores depois da fórmula com `|`, como em `dice: 2d8+3|signed|nodice`. Naquela rolagem, um marcador tem prioridade sobre as configurações do plugin.

| Marcador | O que ele faz |
| --- | --- |
| `\|label(Teste de Destreza)` | Mostra este texto no lugar da fórmula, sempre, também com `\|noform`. |
| `\|nodice`, `\|dice` | Esconde ou mostra o ícone de dados. |
| `\|form`, `\|noform` | Mostra ou esconde a fórmula e os dados rolados, como em `2d6+3 → [3, 4]+3 → 10`. Sem marcador, uma rolagem mostra a fórmula e não os dados: as configurações **Mostrar a fórmula** e **Mostrar os dados rolados** mudam isso. |
| `\|rolls`, `\|norolls` | Mostra ou esconde só os dados rolados. `\|form\|norolls` mostra a fórmula e o resultado. |
| `\|avg` | Mostra a média antes do primeiro clique. Um clique rola os dados. |
| `\|text(Teste de Destreza)` | Mostra este texto em vez do resultado. O resultado fica nos detalhes. |
| `\|coin(yn)`, `\|coin(+-)`, `\|coin(ht)`, `\|coin(Esquerda, Direita)` | O que mostram as duas faces de um `1d2`: sim ou não, + ou −, cara ou coroa, ou dois textos quaisquer. O resultado é o texto da face, como `Direita`. Veja [a moeda](dice-3d.md#a-moeda). |
| `\|signed`, `\|nosigned` | Mostra +3 em vez de 3, ou não. |
| `\|round`, `\|ceil`, `\|floor`, `\|noround` | Arredondamento de resultados com decimais. |
| `\|paren`, `\|noparen` | Mostra a fórmula entre parênteses depois do resultado, ou não. |
| `\|avrae`, `\|basic`, `\|diceroller`, `\|fvtt`, `\|roll20`, `\|rollem`, `\|rpgdiceroller` | Escolhe a [notação dos dados](notation.md#as-notações) desta rolagem. |

O texto de `|label(...)` e de `|text(...)` pode ter espaços, emojis, `|` e pares de parênteses, como `dice: 1d8+2|label(⚔️ Luta (desarmado))`. Escreva um parêntese sem par como `\)`. O rótulo também fica no cartão da rolagem no histórico, e `dice-mod:` o escreve no lugar da fórmula. Uma tabela também aceita um rótulo: `dice: [[Tesouro]]|label(Saque)`.

Três marcadores são lidos só para que as notas escritas para o Dice Roller funcionem: `|render` e `|norender` não fazem nada, e `|none` é para uma rolagem que espera o clique, o que toda rolagem faz. Com `|avg`, ele esconde a média até o clique.

Para ver a média de uma rolagem, com ou sem `|avg`, clique nela com Alt pressionado, ou use o menu dela. Um código `dice-mod:` e uma rolagem de tabela ainda rolam. A média não vai para o histórico.

Na média, cada dado vale a média das suas faces, e explosões, rerrolagens e valores repetidos são ignorados: `dice: 2d6+3|avg` dá 10. Um valor mínimo ou máximo para cada dado conta: `dice: 1d6min5|fvtt|avg` dá 5,17. Uma fórmula que conta sucessos, dados narrativos e tabelas não têm média, então `|avg` é um erro neles.

Um marcador que não existe, como `|noicon`, é um erro: a rolagem mostra o código com um tracejado vermelho embaixo, e os detalhes dizem qual marcador está errado.

Um código tem que estar em uma linha só, e um que está em um comentário (`%%`) não é uma rolagem. Em uma tabela Markdown, escreva `\|` para cada barra vertical, como em `` `dice: 2d6+1\|form` ``.
