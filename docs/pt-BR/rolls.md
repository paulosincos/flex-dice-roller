# Rolagens nas notas

Uma rolagem é um texto entre crases que começa com `dice:`. Ela mostra a fórmula, e um clique rola os dados. Nada é rolado antes do seu clique.

Funciona no modo de edição (Live Preview) e no modo de leitura. Passe o mouse sobre um resultado, ou toque e segure, para ver [cada dado rolado e mais ações](#detalhes-e-menu). Ponha o cursor dentro de uma rolagem para editar a fórmula. Uma rolagem mantém o resultado enquanto você edita em volta dela, e também quando você fecha a nota e abre de novo, até o Obsidian fechar. Para guardar um resultado de vez, use [`dice+:`](#manter-um-resultado-na-nota).

Um resultado é **verde** quando um dado que conta mostra a sua maior face, **vermelho** quando um mostra a menor face, e **azul** quando acontecem as duas coisas. Onde os dados aparecem, cada um deles também tem um sinal: ▲ para a maior face e ▼ para a menor. Um dado descartado fica ~~riscado~~.

| Você escreve | Você recebe |
| --- | --- |
| `dice: 1d20+5` | Um dado de vinte faces mais 5. |
| `dice: 4d6dl1` | Quatro dados de seis faces, descartando o menor. |
| `dice: 2d20kh1` | Dois d20, mantendo o maior (vantagem). `kl1` mantém o menor (desvantagem). |
| `dice: 5d10>7` | Cinco d10, contando os dados que mostram 7 ou mais. |
| `dice: 1d20+5 Iniciativa` | Uma rolagem com um comentário depois dela. |
| `dice: repeat(6, 4d6dl1)` | Seis valores de atributo de uma vez, como `9, 15, 6, 11, 18, 9`. |
| `dice: each({1d20+5[Ataque], 2d6+3[Dano]})` | Um ataque e o seu dano, como `Ataque: 13, Dano: 10`. |
| `dice: 2g1y1p` | [Dados narrativos](notation.md#dados-narrativos), como em Genesys e Star Wars. |
| `dice: [[Rumores]]` | Uma [linha de uma tabela, um item de uma lista ou um bloco](tables.md) sorteado de uma nota. `dice: #npc` sorteia das notas com uma tag. |
| `dice: 1d6+[[Armas#Dano\|2]]` | Um dado mais um valor sorteado de uma [tabela](tables.md) do seu cofre. |

Para ter várias rolagens juntas, como as de um personagem, escreva-as em um [bloco](block.md).

Uma fórmula que não pode ser rolada continua visível, sublinhada, com o motivo nos detalhes.

## Detalhes e menu

| | Rolar | Detalhes | Menu |
| --- | --- | --- | --- |
| **Mouse** | clique | passar por cima | botão direito |
| **Toque** | toque | tocar e segurar | junto com os detalhes |
| **Teclado** | Enter ou Espaço | Shift+Enter | tecla de menu, ou **…** nos detalhes |

<img src="../images/details.png" width="204" alt="Os detalhes de seis valores de atributo: cada resultado com os seus quatro dados, e o menor deles riscado.">

Os detalhes mostram cada resultado com os seus dados. O menu tem só as ações que valem para aquela rolagem:

- **Rolar com vantagem** ou **com desvantagem**, para uma rolagem com um `1d20`, e **Alterar e rolar…**, que abre a fórmula para editar. Elas valem uma vez: a nota não muda, e o próximo clique rola a fórmula que está nela. Até lá, um pequeno lápis em um quadrado depois do resultado indica que ele não veio da fórmula da nota.
- **Rolar na segunda tela** mostra a rolagem também para os seus [jogadores](second-screen.md), quando isso está configurado.
- **Desfazer** volta ao resultado anterior, até 10 vezes, até o Obsidian fechar.
- **Editar esta rolagem** muda a rolagem e mantém os dados: veja [Editar uma rolagem](history.md#editar-uma-rolagem).
- **Copiar**, **Substituir pelo resultado**, **Editar a fórmula na nota**, **Abrir no histórico** e **Abrir a tabela**, ou a nota de onde um texto veio. Ctrl+clique (Cmd+clique em um Mac) também a abre.

Se você rola sem querer, configure **Ao clicar em uma rolagem** para abrir os detalhes, em todo lugar ou só em celulares e tablets. Os detalhes passam a ter um botão para rolar, e Shift+Enter rola.

No Live Preview, a tecla Tab pertence ao editor. Dois [comandos](settings.md#comandos) rolam, ou mostram os detalhes, da rolagem onde está o cursor.

## Manter um resultado na nota

`dice+:` rola como `dice:`, e um clique também escreve o resultado no código, depois de uma seta:

```markdown
`dice+: 1d20+5|signed → [17]+5 → +22`
```

A nota mostra a fórmula e +22 com um pequeno alfinete, e continua mostrando depois que o Obsidian é fechado, em qualquer aparelho. Um novo clique troca o resultado, e **Desfazer** traz o último de volta. Os marcadores vão antes da seta. Para recomeçar sem resultado, apague a seta e o que vem depois dela.

## Trocar uma rolagem pelo resultado

`dice-mod: 3d8 + 12` mostra a fórmula com um lápis. Clique, e o código é trocado pelo resultado:

```markdown
3d8 + 12 → [5, 2, 7] + 12 → 26
```

Um aviso com **Desfazer** aparece por 10 segundos, e põe o código de volta se o texto ainda estiver lá. Com `|noform`, só o resultado é escrito; `|rolls` e `|norolls` fazem o mesmo com os dados. As configurações **Escrever a fórmula** e **Escrever os dados rolados** escolhem o que é escrito quando não há marcador. `dice-:` rola como `dice:`.

## Nomes e fórmulas salvas

Um nome representa um número ou uma fórmula salva, sozinho (`dice: ataque`) ou dentro de uma fórmula (`dice: ataque + 2`).

- **Uma fórmula salva:** adicione com a estrela do [rolador](tray.md#o-rolador), ou em **Configurações → Flex Dice Roller → Fórmulas salvas**. O botão dela pode ter qualquer texto, como `Ataque furtivo`. O nome usado em uma nota é uma palavra só que não se lê como dados, como `Ataque_furtivo`.
- **Um número da nota:** uma propriedade no início da nota (`des: 2`) ou um campo no texto (`des:: 2`), como em `dice: 1d20+des`.

Um nome depois de um espaço é um comentário: `1d20 des` rola `1d20`. Na [notação Foundry VTT](notation.md#foundry-vtt), um nome leva um `@` antes: `1d20 + @des`.
