# Validação no Obsidian

Roteiro da tarefa 13b. Os motores já foram conferidos com testes. Aqui se confere só o que aparece na tela.

Este arquivo é temporário, como os outros de `docs/plans/`.

## Preparação

1. Faça um backup do vault, ou um commit, se ele usa Git. Guarde também o `data.json` do plugin.
2. Com o Obsidian **fechado**, rode `npm run build` e copie `main.js`, `manifest.json` e `styles.css` para a pasta do plugin, dentro do vault.
3. Abra o Obsidian e crie duas notas com os textos abaixo: `Validação` e `Validação Tabelas`.
4. Nas configurações do Flex Dice Roller, deixe o **Motor de dados** em "Roll20 (recomendado)".
5. Desligue o plugin Dice Roller durante a validação. Com os dois ligados, ambos desenham os mesmos códigos.

Os textos da tela estão aqui em português. Em outro idioma, muda só o texto.

### Nota `Validação Tabelas`

~~~markdown
## Dano

| Arma | Dano | Texto |
| --- | --- | --- |
| Espada | 5 | **forte** |
| Machado | 5 | **forte** |

## Formula

| Dano |
| --- |
| 1d1+6 |
| `dice: 1d1+6` |

## Nivel

| Resultado |
| --- |
| [[Validação Tabelas#Dano\|2]] |

## Lenta

| Item |
| --- |
| Ouro |
| Prata |
| Cobre |
| Ferro |
| Bronze |
| Estanho |
~~~

### Nota `Validação`

~~~markdown
---
bonus: 4
cab: 9
---

## Motores

1. `dice: 5d1!2` `dice: 1dS` `dice: 1dS|diceroller`
2. `dice: 2d1+3|roll20` `dice: 2d1+3|diceroller` `dice: 2d1+3|roll20|diceroller`
3. `dice: 3d6>3|form`

| Roll20 | Dice Roller |
| --- | --- |
| `dice: 1d6!\|roll20\|form` | `dice: 1d6!\|diceroller\|form` |

## Narrativos

4. `dice: 2g1y1p` `dice: 3pro boo` `dice: 1w` `dice: 0g`
5. `dice: cab` `dice: w` `dice: 2g1y+1` `dice: 2g1y|avg`
6. `dice-mod: 2g1y1p`

## Tabelas

7. `dice: 1d1+[[Validação Tabelas#Dano|2]]` `dice: [[Validação Tabelas#Formula]]+1` `dice: [[Validação Tabelas#Nivel]]*2`
8. `dice: repeat(2, [[Validação Tabelas#Dano|3]])` `dice: repeat(3, [[Validação Tabelas#Lenta]])`
9. `dice: [[#Encontros]]+bonus` `dice: [[#Encontros|2]]` `dice: [[Validação Tabelas#Dano]]`
10. `dice: 1+[[Nota que não existe]]` `dice: 1+[[Validação Tabelas#Nada]]` `dice: 1+[[Validação Tabelas#Dano|9]]` `dice: 1+[[Validação Tabelas#Dano]]`
11. `dice-mod: repeat(2, [[Validação Tabelas#Dano|3]])` `dice-mod: 1d1+[[Validação Tabelas#Dano|2]]`

### Encontros

| Quantos | O quê |
| --- | --- |
| 3 | Lobos com [[Validação Tabelas]] |
| 3 | Ursos com [[Validação Tabelas]] |
~~~

## O que conferir

Confira cada item na **Leitura** e na **visualização dinâmica** (Live Preview), quando ele falar de uma nota.

### Motores

- [ ] **Linha 1.** A primeira rolagem dá 5. A segunda mostra erro, e a dica sugere `|diceroller`. A terceira rola.
- [ ] **Linha 2.** As duas primeiras dão 5. A última, com dois marcadores, é um erro.
- [ ] **Tabela de marcadores.** Clique várias vezes nas duas. Só a da esquerda pode explodir mais de uma vez seguida.
- [ ] **Seletor, com a nota aberta.** "Motor de dados" é a primeira opção. Mude para "Dice Roller". As rolagens são refeitas na hora. Na linha 3, um dado que cai em 3 deixa de contar, e as rolagens com marcador continuam com o motor delas.
- [ ] **Dica no outro sentido.** Com "Dice Roller" selecionado, role `floor(7/2)` na janela. O erro sugere `|roll20`. Na linha 7, as tabelas também viram erro com essa sugestão.
- [ ] **Volte para Roll20.** Tudo volta a rolar.
- [ ] **Fórmula salva.** Salve `antiga` como `1d6!|diceroller` e role `antiga+10` numa nota, com Roll20 selecionado. Funciona.
- [ ] **Fórmula salva inválida.** Salve `nova` como `floor(7/2)`, sem marcador, e mude o motor para "Dice Roller". Ao abrir as configurações de novo, ela aparece marcada como inválida.

### Histórico, configurações e importação

- [ ] **Dados antigos.** O plugin abre sem erro com o `data.json` que você já tinha, e as rolagens antigas do histórico aparecem com o nome "Dice Roller".
- [ ] **Rolar de novo.** Uma rolagem antiga usa o motor dela, mesmo com Roll20 selecionado.
- [ ] **Botões d4 a d100 do painel.** Eles acrescentam o dado ao campo e não rolam. Dois cliques em d6 dão `2d6`. Enter rola. A lixeira limpa o histórico.
- [ ] **Importação.** Se você tem fórmulas no Dice Roller ou no Dice Rolls, importe-as. Elas vêm com `|diceroller`. As de dados narrativos vêm sem marcador.

### Dados narrativos

- [ ] **Linha 4.** As três primeiras mostram símbolos, como "2 Sucesso, 1 Ameaça" (ou "Nada", se tudo se anular), e a dica mostra as faces de cada dado. `0g` mostra "Nada". Um triunfo deixa o resultado verde, e um desespero, vermelho. O desespero só sai no dado de desafio (`1r1g`).
- [ ] **Linha 5.** `cab` mostra 9, o campo da nota. As outras três são erros, e continuam sendo erros depois de um clique.
- [ ] **Linha 6.** Clique. O código vira o texto com os símbolos. Ctrl+Z desfaz.
- [ ] **Janela e histórico.** Role `2g1y1p` na janela e pelo painel. O histórico mostra os símbolos, sem nome de motor.
- [ ] **Fórmula salva.** Salve `pericia` como `2g1y` e role `repeat(3, pericia)`. São três resultados, separados por ponto e vírgula quando um deles tem mais de um símbolo.

### Tabelas na fórmula

- [ ] **Linha 7.** Os resultados são 6, 8 e 10.
- [ ] **Linha 8.** A primeira mostra **forte**, **forte**, em negrito. A segunda mostra três nomes.
- [ ] **Linha 9.** A primeira dá 7. A segunda mostra o texto com o link desenhado. A terceira mostra a linha inteira da tabela.
- [ ] **Clique num link dentro do resultado** (a segunda da linha 9). Ele abre a nota, e não rola. Ctrl+clique abre em outra aba. Um clique fora do link rola de novo. Role `[[Validação#Encontros|2]]` na janela: o link fecha a janela e abre a nota.
- [ ] **Linha 10.** As quatro são erros. Os três primeiros dizem que falta a nota, a tabela ou a coluna. O último diz que o resultado não é um número.
- [ ] **Linha 11.** Clique nos dois. O primeiro escreve `**forte**, **forte**`, e a nota mostra em negrito. O segundo escreve 6.
- [ ] **Imagem.** Ponha `![[imagem.png]]`, com uma imagem do vault, numa célula de "Lenta". Quando ela sai, a imagem aparece na nota e na janela.
- [ ] **Tabela editada.** Troque os dois `5` por `8` e clique na primeira rolagem da linha 7. Dá 9.
- [ ] **Janela e painel.** Role `1d6+[[Validação Tabelas#Dano|2]]` nos dois. Na janela, use também "Inserir rolagem" e "Inserir resultado".

### Nota aberta em dois lugares, e cliques rápidos

- [ ] **Leitura e edição lado a lado.** Abra a nota `Validação` dividida, uma em Leitura e outra em edição. Logo ao abrir, as rolagens iguais mostram o mesmo resultado. Clique numa delas, em qualquer um dos lados: a outra muda junto. Vale também para a tabela sozinha (a terceira da linha 9).
- [ ] **Cliques rápidos.** Clique várias vezes seguidas na segunda rolagem da linha 8. O resultado final fica parado, e nunca sobra um `…`.
- [ ] **Janela fechada.** Role uma tabela na janela e feche logo. Nada quebra.
- [ ] **Todos de uma vez.** Desfaça as escritas e rode o comando "Escrever nesta nota os resultados das rolagens dice-mod". Os três são escritos, e um Ctrl+Z desfaz tudo.

### Celular ou tablet, se puder

- [ ] A nota `Validação` desenha igual, e um toque rola de novo.
- [ ] O painel do histórico e a janela cabem na tela.

## Como relatar um problema

Diga a linha ou o item, o que apareceu e o que você esperava. Se houver erro no console (Ctrl+Shift+I), copie a linha que começa com `Flex Dice Roller`.

## Depois

Com tudo certo, apague as duas notas e as fórmulas salvas de teste. O que falta está na [tarefa 13b](engines-tasks.md#13b-com-o-usuário).
