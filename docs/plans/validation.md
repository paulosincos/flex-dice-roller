# Validação no Obsidian

Roteiro da tarefa 13b. Os motores já foram conferidos com testes. Aqui se confere só o que aparece na tela.

As instruções e as caixas de marcar ficam dentro das próprias notas de teste, para que tudo seja feito no Obsidian. Este arquivo guarda o texto das três notas e é temporário, como os outros de `docs/plans/`.

## Preparação

1. Faça um backup do vault, ou um commit, se ele usa Git. Guarde também o `data.json` do plugin.
2. Com o Obsidian **fechado**, rode `npm run build` e copie `main.js`, `manifest.json` e `styles.css` para a pasta do plugin, dentro do vault.
3. Crie as três notas abaixo: `Validação`, `Validação Tabelas` e `Validação Escrita`. Na de tabelas, troque `imagem.png` pelo nome de uma imagem do vault.
4. Abra a `Validação` e siga o que ela diz.

Os nomes da tela estão em inglês, com a tradução ao lado quando ajuda.

### Nota `Validação`

~~~markdown
---
bonus: 4
cab: 9
---

# Validação do Flex Dice Roller

**Como usar esta nota**

1. Deixe a nota no modo de edição (Live Preview). Cada rolagem aparece como um resultado com um dado ao lado.
2. Faça o que cada item pede e marque a caixa se aconteceu o que está escrito.
3. Se algo saiu diferente, **não marque** e escreva o que aconteceu na linha **Problema** da seção.
4. "Clique na rolagem" quer dizer clicar no resultado.
5. Se uma rolagem virar código, o cursor está na linha dela. Clique em outra linha.

**Antes de começar**

- [ ] Em Settings → Flex Dice Roller, a primeira opção é **Dice engine** (motor de dados), e ela está em **Roll20 (recommended)**.
- [ ] O plugin antigo **Dice Roller** está desligado, se você o tem. Com os dois ligados, ambos desenham as mesmas rolagens.

---

# Parte 1: o que acabou de ser corrigido

Comece por aqui. São os problemas que você encontrou.

## 1.1 Erro que sumia ao clicar

- **A:** `dice: 2g1y|avg`
- **B:** `dice: 1+[[Validação Tabelas#Dano|2]]|avg`
- **C:** `dice: 2d6|avg`

O que deve acontecer:

- [ ] **A** aparece como erro. Clique nela: surge um aviso, e ela **continua** como erro.
- [ ] **B** faz o mesmo: é erro antes e depois do clique.
- [ ] **C** começa em 7, que é a média. Clique nela: os dados rolam de verdade.

**Problema:**

## 1.2 Link dentro do resultado

- **A:** `dice: [[#Encontros|2]]`

O que deve acontecer:

- [ ] O resultado é um texto com um link para `Validação Tabelas`.
- [ ] Clique **no link**: a nota abre, e nada é rolado. Volte para cá.
- [ ] Ctrl+clique **no link**: a nota abre em outra aba.
- [ ] Clique **fora do link**, na palavra "perto": rola de novo, e nenhuma nota abre.
- [ ] Repita o clique no link e o clique fora dele no modo de leitura (Ctrl+E). Acontece o mesmo.
- [ ] Rode o comando **Roll dice…**, cole `[[Validação#Encontros|2]]` e role. Um clique no link fecha a janela e abre a nota.

**Problema:**

## 1.3 A mesma nota em dois painéis

Clique com o botão direito na aba desta nota e escolha **Split right** (dividir à direita). No painel da direita, mude para o modo de leitura (Ctrl+E). Deixe esta seção visível nos dois.

- **A:** `dice: 1d100`
- **B:** `dice: 1d100+[[Validação Tabelas#Dano|2]]`
- **C:** `dice: [[Validação Tabelas#Nomes]]`

O que deve acontecer:

- [ ] As três mostram o mesmo resultado nos dois painéis.
- [ ] Clique em cada uma no painel da **esquerda**: a da direita muda junto.
- [ ] Clique em cada uma no painel da **direita**: a da esquerda muda junto.
- [ ] Clique muitas vezes seguidas na **B**, bem rápido: os dois painéis param no mesmo número, e não sobra nenhum `…`.

Pode fechar o painel da direita.

**Problema:**

## 1.4 Escrever todos os dice-mod de uma vez

Abra a nota [[Validação Escrita]] e siga o passo a passo dela. As caixas ficam aqui:

- [ ] O comando trocou os **três** códigos por texto, de uma vez.
- [ ] **Um** Ctrl+Z trouxe os três de volta.
- [ ] Um clique no primeiro trocou só o primeiro, e Ctrl+Z o trouxe de volta.

**Problema:**

---

# Parte 2: o resto do roteiro

Você já passou por boa parte disto. Marque o que estava certo e refaça só o que quiser.

## 2.1 Os dois motores

- **A:** `dice: floor(7/2)`
- **B:** `dice: 1dS`
- **C:** `dice: 1dS|diceroller`
- **D:** `dice: 2d1+3|roll20`
- **E:** `dice: 2d1+3|roll20|diceroller`

| Roll20 | Dice Roller |
| --- | --- |
| `dice: 1d2!\|roll20\|form` | `dice: 1d2!\|diceroller\|form` |

Com **Roll20** selecionado:

- [ ] **A** dá 3, **C** rola e **D** dá 5.
- [ ] **B** é erro. Passe o mouse: a dica manda acrescentar `|diceroller`.
- [ ] **E** é erro, porque tem dois marcadores.
- [ ] Na tabela, clique várias vezes nas duas. Só a da esquerda passa de 4.

Agora, sem fechar esta nota, mude **Dice engine** para **Dice Roller** nas configurações:

- [ ] **A** virou erro, e a dica manda acrescentar `|roll20`.
- [ ] **B** passou a rolar.
- [ ] **D** continua em 5, porque tem marcador.

Volte o motor para **Roll20**:

- [ ] **A** volta a dar 3.

**Problema:**

## 2.2 Fórmulas salvas

Em Settings → Flex Dice Roller → **Saved formulas**, crie estas três:

| Nome | Fórmula |
| --- | --- |
| antiga | `1d6!\|diceroller` |
| pericia | `2g1y` |
| nova | `floor(7/2)` |

- **A:** `dice: antiga+10`
- **B:** `dice: repeat(3, pericia)`

Se elas ainda mostram erro depois de criar as fórmulas, clique em cada uma.

- [ ] **A** dá um número de 11 a 22.
- [ ] **B** mostra três resultados com símbolos.
- [ ] Com o motor em **Dice Roller**, feche e abra as configurações: `nova` aparece marcada como inválida. Volte para **Roll20** depois.

**Problema:**

## 2.3 Histórico

Abra pelo comando **Open roll history**.

- [ ] As rolagens antigas estão lá, e as do motor antigo mostram o nome "Dice Roller".
- [ ] **Roll again** (rolar de novo) numa dessas funciona, e a nova entrada também diz "Dice Roller".
- [ ] Os botões **d4 a d100** acrescentam o dado ao campo e não rolam. Dois cliques em d6 dão `2d6`. Enter rola.
- [ ] Role `2g1y1p` no campo: o histórico mostra os símbolos, sem nome de motor.

**Problema:**

## 2.4 Dados narrativos

- **A:** `dice: 2g1y1p`
- **B:** `dice: 3pro boo`
- **C:** `dice: 1w`
- **D:** `dice: 0g`
- **E:** `dice: 3y3r`
- **F:** `dice: cab`
- **G:** `dice: w`
- **H:** `dice: 2g1y+1`

O que deve acontecer:

- [ ] **A**, **B** e **C** mostram símbolos, como "2 Success, 1 Threat", ou "Nothing" se tudo se anular. Passe o mouse para ver as faces.
- [ ] **D** mostra "Nothing".
- [ ] **E:** clique até sair cor. Com Triumph fica verde, com Despair fica vermelho, e com os dois, azul.
- [ ] **F** dá 9, o valor do campo `cab` no topo desta nota.
- [ ] **G** e **H** são erros.

**Problema:**

## 2.5 Tabelas dentro de fórmulas

- **A:** `dice: 1d1+[[Validação Tabelas#Dano|2]]`
- **B:** `dice: [[Validação Tabelas#Formula]]+1`
- **C:** `dice: [[Validação Tabelas#Nivel]]*2`
- **D:** `dice: [[#Encontros]]+bonus`
- **E:** `dice: repeat(2, [[Validação Tabelas#Dano|3]])`
- **F:** `dice: [[Validação Tabelas#Dano]]`

O que deve acontecer:

- [ ] **A** dá 6, **B** dá 8, **C** dá 10 e **D** dá 7.
- [ ] **E** mostra a palavra "forte" duas vezes, em negrito.
- [ ] **F** mostra a linha inteira da tabela: a arma, o 5 e "forte".

Estas são erros de propósito. Passe o mouse para ler o motivo:

- **G:** `dice: 1+[[Nota que não existe]]`
- **H:** `dice: 1+[[Validação Tabelas#Nada]]`
- **I:** `dice: 1+[[Validação Tabelas#Dano|9]]`
- **J:** `dice: 1+[[Validação Tabelas#Dano]]`

O que deve acontecer:

- [ ] **G** diz que a nota não foi encontrada, **H** que não há tabela ali, e **I** que não há coluna 9.
- [ ] **J** diz que o resultado não é um número, porque a primeira coluna é o nome da arma.

**Problema:**

## 2.6 Imagem numa célula

- **A:** `dice: repeat(2, [[Validação Tabelas#Figura]])`

O que deve acontecer:

- [ ] A rolagem mostra a figura duas vezes, e não o texto do link dela.
- [ ] Na janela **Roll dice…**, role `repeat(2, [[Validação Tabelas#Figura]])`: as figuras aparecem ali também.

**Problema:**

## 2.7 Tabela alterada

- **A:** `dice: 1d1+[[Validação Tabelas#Preco]]`

1. Veja que a rolagem mostra 6.
2. Abra [[Validação Tabelas#Preco]] e troque o 5 por 8.
3. Volte para cá e clique na rolagem.

O que deve acontecer:

- [ ] A rolagem passou a mostrar 9.

**Problema:**

## 2.8 Janela Roll dice

Ponha o cursor na linha vazia abaixo de "Inserir aqui" e rode o comando **Roll dice…**.

- [ ] `1d6+[[Validação Tabelas#Dano|2]]` rola e dá de 6 a 11.
- [ ] **Insert roll** põe a rolagem nesta nota.
- [ ] **Insert result** põe só o número.
- [ ] Role uma tabela e feche a janela logo em seguida: nada quebra.

**Inserir aqui:**



**Problema:**

## 2.9 Celular ou tablet, quando puder

- [ ] Esta nota aparece igual, e um toque na rolagem rola de novo.
- [ ] Um toque no link da seção 1.2 abre a nota.
- [ ] O histórico e a janela cabem na tela.

**Problema:**

---

# Apoio

Esta tabela é usada pelas rolagens acima. Não há nada para conferir aqui.

## Encontros

| Quantos | O quê |
| --- | --- |
| 3 | Lobos perto de [[Validação Tabelas]] |
| 3 | Ursos perto de [[Validação Tabelas]] |
~~~

### Nota `Validação Escrita`

~~~markdown
# Validação: escrever na nota

Esta nota é só para o item **1.4** da nota [[Validação]]. As caixas ficam lá, e não aqui, porque o Ctrl+Z desta nota desfaria as marcas.

**Passo a passo**

1. Deixe a nota no modo de edição e **não clique** nos três códigos ainda.
2. Abra a paleta de comandos (Ctrl+P) e rode **Write the results of dice-mod rolls in this note**.
3. Os três códigos devem virar texto de uma vez. O texto mostra a fórmula, os dados e o resultado.
4. Aperte Ctrl+Z **uma vez**. Os três códigos devem voltar.
5. Clique só no primeiro. Só ele deve virar texto. Aperte Ctrl+Z para trazê-lo de volta.

**Os três códigos**

- Dados narrativos: `dice-mod: 2g1y1p`
- Texto de uma tabela: `dice-mod: repeat(2, [[Validação Tabelas#Dano|3]])`
- Número de uma tabela: `dice-mod: 1d1+[[Validação Tabelas#Dano|2]]`

Se sair a mensagem "This note has no dice-mod rolls", os códigos já foram trocados por texto. Aperte Ctrl+Z até eles voltarem.
~~~

### Nota `Validação Tabelas`

~~~markdown
# Validação: tabelas

Estas tabelas são usadas pela nota [[Validação]]. Não mude nada aqui, a não ser a tabela **Preco**, quando o item 2.7 pedir.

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

## Nomes

| Item |
| --- |
| Ouro |
| Prata |
| Cobre |
| Ferro |
| Bronze |
| Estanho |
| Chumbo |
| Latão |

## Figura

| Imagem |
| --- |
| ![[imagem.png]] |

## Preco

| Valor |
| --- |
| 5 |
~~~

## Depois

Com tudo certo, apague as três notas e as fórmulas salvas de teste. O que falta está na [tarefa 13b](engines-tasks.md#13b-com-o-usuário).
