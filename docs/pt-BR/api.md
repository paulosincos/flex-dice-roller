# Para outros plugins e scripts

Um plugin, um modelo do [Templater](https://github.com/SilentVoid13/Templater) ou um bloco DataviewJS pode rolar com `window.FlexDiceRoller`. Isso está na [promessa](promise.md) da 1.0. Para TypeScript, copie o arquivo de tipos: [flex-dice-roller.d.ts](https://github.com/paulosincos/flex-dice-roller/blob/main/docs/flex-dice-roller.d.ts).

## Rolar

```js
const roll = await FlexDiceRoller.roll('2d20kh1+5', { label: 'Ataque' });
if (roll.ok) console.log(roll.total, roll.breakdown);
else console.log(roll.error);
```

`roll` nunca lança uma exceção. Uma fórmula que não pode ser rolada devolve `{ ok: false, error }`, com o texto que uma pessoa veria. Quando funciona:

| | O que é |
| --- | --- |
| `total` | O número de uma rolagem com um resultado; `null` para vários resultados, um texto ou símbolos. |
| `results` | Uma lista com cada resultado: o seu `label`, o seu `value` (um número, ou `null`) e o seu `text`. Uma [moeda](dice-3d.md#a-moeda) tem a palavra em `text`, e 1 ou 2 em `value`. |
| `text` | Os resultados como o plugin os escreve: `22`. |
| `breakdown` | Os resultados com os seus dados: `[17]+5 → 22`. Um dado que não conta fica entre `~~`. |
| `highlight` | `'max'`, `'min'` ou `'mixed'` quando um dado mostra a maior face, a menor, ou há as duas; `null` nos outros casos, e com vários resultados. |

As opções, todas opcionais:

| Opção | O que ela faz | Sem ela |
| --- | --- | --- |
| `source` | O caminho da nota em que os nomes e os links da fórmula são procurados. | A nota aberta. |
| `notation` | `'avrae'`, `'basic'`, `'diceroller'`, `'fvtt'`, `'roll20'`, `'rollem'` ou `'rpgdiceroller'`, para uma fórmula sem marcador. | A das configurações. |
| `label` | O rótulo do cartão no histórico. | Nenhum. |
| `history` | Adiciona a rolagem ao histórico. | Ela não é adicionada. |
| `dice3d` | Lança os dados 3D, se as configurações os têm ativados. A resposta vem quando eles param. | Eles não são lançados. |

Uma fórmula também pode ser uma [tabela, uma lista ou uma tag](tables.md), como em `roll('[[Rumores]]')`.

## Verificar uma fórmula

`FlexDiceRoller.check('1d20+')` devolve `{ ok: false, error }`, ou `{ ok: true }`, sem rolar. Ele não lê outras notas, então um link para uma tabela que não existe só é descoberto por `roll`.

## Desenhar uma rolagem que pode ser clicada

```js
await FlexDiceRoller.render(el, 'dice: 1d20+des|label(Esquiva)', { component, source: 'Personagens/Ana.md' });
```

Isso põe a rolagem dentro do elemento `el`, como em uma nota. `component` é um `Component` do Obsidian, e a rolagem para de funcionar quando ele é descarregado. Se o código não começar com `dice:`, ele é acrescentado. Um código que escreve na nota, como `dice-mod:`, não é desenhado, e `dice+:` rola sem guardar o resultado.

## Eventos

São eventos do workspace:

```js
this.registerEvent(this.app.workspace.on('flex-dice-roller:rolled', (roll) => {
  console.log(roll.formula, roll.text);
}));
```

- **`flex-dice-roller:loaded`** quando a API está pronta. O seu plugin pode carregar antes, então verifique `window.FlexDiceRoller` e, se ele não estiver lá, espere por este evento.
- **`flex-dice-roller:rolled`** para cada rolagem que vai para o histórico, também as de uma pessoa. Ele tem o que `roll` devolve, e também `formula`, `label` e `source` (o caminho da nota, ou `null`).

## Exemplos

Pontos de vida de um monstro novo, com o Templater:

```md
<%*
const pv = await FlexDiceRoller.roll('4d8+8');
tR += pv.ok ? `Pontos de vida: ${pv.total}` : pv.error;
%>
```

Um ataque para cada criatura de uma pasta, em um bloco `dataviewjs`:

```js
for (const page of dv.pages('"Monstros"').where((p) => p.ataque)) {
  const line = dv.el('p', `${page.file.name}: `);
  await FlexDiceRoller.render(line, page.ataque, { component: this.component, source: page.file.path });
}
```

## Initiative Tracker e Fantasy Statblocks

Estes dois plugins rolam pela API do Dice Roller. Quando um deles está ativado e o Dice Roller não, este plugin responde no lugar dele, então eles rolam como antes: iniciativas, pontos de vida, quantidades de criaturas, e os dados dentro de um bloco de estatísticas. As fórmulas deles são lidas na [notação Dice Roller](notation.md#as-notações).

Só o que esses dois usam está disponível, e isso pode mudar com eles, então não está na promessa da 1.0. Para um plugin seu, use `FlexDiceRoller`. A configuração é **No lugar do Dice Roller**, em [Integrações](settings.md#integrações).
