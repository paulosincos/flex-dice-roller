# Comandos e configurações

## Comandos

| Comando | O que ele faz |
| --- | --- |
| Rolar dados… | Abre o [rolador](tray.md#o-rolador) em uma janela. Ele pode inserir na nota a rolagem ou o resultado dela. |
| Abrir a bandeja de dados | Abre a bandeja de dados, com o [rolador](tray.md#o-rolador) e o [histórico](history.md), na barra lateral direita. |
| Rolar a última fórmula de novo | Mostra o resultado em um aviso, então a bandeja de dados pode estar fechada. |
| Inserir o último resultado | Escreve a última rolagem onde está o cursor, como `dice-mod:` faz: `1d20+5 → [17]+5 → 22`. |
| Inserir uma rolagem na nota | Transforma a fórmula selecionada em uma rolagem `dice:`, ou insere `dice: 1d20` pronto para editar. Com várias linhas selecionadas, ela vai depois delas. |
| Rolar todos os dice-mod desta nota e escrever os resultados | Rola todos os códigos `dice-mod:` da nota e escreve os resultados. Um só desfazer traz todos de volta. |
| Rolar os dados onde está o cursor | Rola esse código, e mostra os detalhes. |
| Mostrar os detalhes da rolagem onde está o cursor | Mostra os detalhes sem rolar. |
| Rolar os dados onde está o cursor e mostrar na segunda tela | Rola esse código, e os seus [jogadores](second-screen.md) também o veem. |
| Mostrar a última rolagem na segunda tela | Mostra a última rolagem aos seus [jogadores](second-screen.md), sem rolar nada novo. |
| Refazer todas as rolagens desta nota | Rola tudo na nota, clicado antes ou não, menos os resultados mantidos por `dice+:`. Um só desfazer traz tudo de volta. |
| Verificar rolagens deste cofre | Lista as rolagens que precisam de atenção quando você [vem do Dice Roller ou do Dice Rolls](migration.md). Mostra quantas notas já foram lidas, e pode ser cancelado. |

Um comando pode ter um atalho, em **Configurações → Atalhos**.

## Configurações

Elas ficam em **Configurações → Flex Dice Roller**. Um [marcador](flags.md) em uma rolagem tem prioridade sobre a configuração. Ao lado de um número, um texto ou uma cor que você mudou, uma pequena seta restaura o valor padrão.

| Configuração | O que ela faz |
| --- | --- |
| Documentação | Abre estas páginas no navegador. Elas também estão no **…** da bandeja de dados. |
| Notação dos dados | Como são lidas as fórmulas sem marcador: veja [as notações](notation.md#as-notações). Trocar a notação muda o jeito de rolar essas fórmulas em todas as notas. |
| Template dos dados | Os botões da bandeja de dados e da janela de rolagem: veja [templates](tray.md#templates). |
| Seus templates | Crie um template com os botões que escolher, ou edite o que está em uso: veja [um template seu](tray.md#um-template-seu). |

### Rolagens nas notas

| Configuração | O que ela faz | Marcadores |
| --- | --- | --- |
| Ao clicar em uma rolagem | Rola, ou abre os detalhes, em todo lugar ou só em celulares e tablets. Os detalhes têm um botão para rolar. | |
| Aparência das rolagens | Preenchida, contorno ou só texto: veja [a aparência](look.md). | |
| Mostrar o ícone de dados | O ícone antes de cada resultado. Ao lado da chave você escolhe a cor, que começa como a dos [dados 3D](dice-3d.md#cores-dos-dados-3d). | `\|dice`, `\|nodice` |
| Mostrar a fórmula | A fórmula antes do resultado, como `2d6+3 → 10`. | `\|form`, `\|noform` |
| Mostrar os dados rolados | Os dados antes do resultado, como `[3, 4]+3 → 10`. | `\|rolls`, `\|norolls` |
| Arredondamento | Até duas casas decimais, o inteiro mais próximo, sempre para cima ou sempre para baixo, para resultados que não são inteiros, como `7/3`. | `\|round`, `\|ceil`, `\|floor`, `\|noround` |
| Mostrar o sinal de mais | Mostra +3 em vez de 3. | `\|signed`, `\|nosigned` |

### Dados 3D

| Configuração | O que ela faz |
| --- | --- |
| Lançar dados 3D | Ativado, desativado, ou só no computador: veja [dados 3D](dice-3d.md). Em um aparelho em que ficaram lentos demais, ou cujo sistema está configurado para reduzir animações, ela informa isso, e um botão volta a lançá-los. |
| Marcar os dados que explodiram | A ponta de uma [chama](dice-3d.md) surge por trás de um dado que explodiu. |
| Cores dos dados | Abre a janela das [cores](dice-3d.md#cores-dos-dados-3d). |

### Rolagens que escrevem o resultado na nota

Estas configurações valem para [`dice-mod:`](rolls.md#trocar-uma-rolagem-pelo-resultado).

| Configuração | O que ela faz | Marcadores |
| --- | --- | --- |
| Escrever a fórmula | Escreve `2d6+3 → 10` em vez de `10`. | `\|form`, `\|noform` |
| Escrever os dados rolados | Escreve `[3, 4]+3 → 10` em vez de `10`. | `\|rolls`, `\|norolls` |
| Manter os colchetes como texto | Os dados são escritos como `\[3, 4\]`, porque o Obsidian pode confundir `[3, 4]` com um link. | |

### Notação Dice Roller

| Configuração | O que ela faz |
| --- | --- |
| Quantidade padrão de dados | Quantos dados rolar quando a fórmula não informa. Com 2, `d6` rola como `2d6`. |
| Quantidade padrão de faces | Quantas faces tem um dado quando a fórmula não informa. Com 20, `2d` rola como `2d20`. |

### Histórico

| Configuração | O que ela faz |
| --- | --- |
| Guardar as rolagens das notas | Uma rolagem de uma nota também vai para o [histórico](history.md). As da janela de rolagem e as da bandeja de dados vão sempre. |
| Tamanho do histórico | As rolagens mais antigas são excluídas. As fixadas são mantidas e não contam no limite. Se você diminuir o número, o plugin pergunta antes de excluir qualquer rolagem. |
| Pasta do registro de rolagens | Enquanto [**Escrever as rolagens em uma nota**](history.md) está ativado, cada sessão tem uma nota nesta pasta, com as suas rolagens. |
| Nome de cada nota do registro | O nome dessa nota. `{date}` vira o dia em que a sessão começou. |

### Integrações

Sem o outro plugin, elas não fazem nada. Uma que falha três vezes seguidas é desativada, e um aviso informa isso.

| Configuração | O que ela faz |
| --- | --- |
| Segunda tela (Player Screen) | Deixa você enviar uma rolagem para a janela dos seus [jogadores](second-screen.md). |
| Segundos na segunda tela | Quanto tempo uma rolagem fica lá depois que os dados param, de 3 a 30. |
| No lugar do Dice Roller | [Initiative Tracker e Fantasy Statblocks](api.md#initiative-tracker-e-fantasy-statblocks) rolam com este plugin quando o Dice Roller não está ativado. |

### Fórmulas salvas

Aqui você adiciona, muda e exclui as [fórmulas salvas](rolls.md#nomes-e-fórmulas-salvas), e **Importar do Dice Roller ou do Dice Rolls** copia as desses plugins: veja o [guia de migração](migration.md).
