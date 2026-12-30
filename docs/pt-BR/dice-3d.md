# Dados 3D

**Lançar dados 3D,** nas configurações, faz os dados de uma rolagem atravessarem a janela e pararem perto dela, no resultado, que aparece quando eles pousam. Começa ativado. As outras opções são **Só no computador** e desativado.

<img src="../images/dice.png" width="732" alt="Uma nota depois de um clique em 4d6dl1+1d20. Cinco dados 3D estão logo abaixo da rolagem, com as faces do resultado, e o menor d6 está esmaecido.">

- **Os dados são só uma animação.** Os números são sorteados no clique, exatamente como com os dados 3D desativados, e os dados não influenciam o sorteio.
- **Clique de novo** para ver o resultado na hora. Isso não rola de novo.
- **Onde:** em toda rolagem que você pede, em uma nota, na bandeja de dados, na janela de rolagem ou em um cartão. Nunca para uma média, nem para o dado que escolhe a linha de uma tabela. Depois de [uma edição](history.md#editar-uma-rolagem), só os dados novos são lançados.
- **Quais dados:** d4, d6, d8, d10, d12, d20, d100 (dois d10), dados Fate e os dados narrativos. O `d66%` da notação Dice Roller são dois d6, as dezenas e depois as unidades. Com mais de 20 dados, o resultado aparece direto.
- **Um d2 é uma moeda,** que [diz o que você quiser](#a-moeda).
- **Qualquer outro dado é um pião,** como um d3, um d7 ou um d30. Ele entra girando, com um número borrado, e o resultado é o único que ele mostra quando para.
- Um dado descartado pousa esmaecido, e uma explosão pousa depois dos outros.
- **Uma chama marca cada dado que explodiu.** A ponta dela surge por trás do dado quando ele para. **Marcar os dados que explodiram,** nas configurações, a desativa.
- **Cores dos dados** abre uma janela com as [cores](#cores-dos-dados-3d).

**Quando o seu sistema está configurado para reduzir animações,** nada é lançado, e **Lançar dados 3D,** nas configurações, informa isso. **Lançar mesmo assim,** ao lado, lança os dados nesse aparelho. O ícone de uma rolagem também não gira: ao clicar, o resultado antigo some, e o novo aparece um momento depois. A Área de Trabalho Remota muitas vezes desliga as animações do Windows, e a economia de bateria de um celular também pode fazer isso, então os dados podem sumir só por um tempo.

**Em um aparelho lento** os dados são desativados sozinhos: quando a animação trava em dois lançamentos seguidos, esse aparelho passa a mostrar só os resultados, e um aviso informa isso. O botão do aviso, ou **Lançar aqui** nas configurações, volta a lançá-los sempre. Nada muda nos seus outros aparelhos.

Os dados também podem aparecer [na janela dos seus jogadores](second-screen.md).

## A moeda

Um `1d2` lança uma moeda. As faces dela são 1 e 2, e um marcador pode trocá-las:

| Marcador | Faces |
| --- | --- |
| `\|coin(yn)` | Sim e Não, no idioma do plugin. Sim é o 2. |
| `\|coin(+-)` | + e −. O + é o 2. |
| `\|coin(ht)` | Cara e coroa: a moeda 3D tem um retrato e uma coroa. Cara é o 2. |
| `\|coin(Esquerda, Direita)` | Dois textos quaisquer, com uma vírgula entre eles. Um emoji também funciona. |
| `\|coin(1, 2)` | Os números. |

Nas demais, a primeira face é o 1, e a segunda é o 2. O 2 é a maior face, então é ele que explode: um `1d2!|coin(yn)` rola de novo a cada Sim. O resultado é só o texto da face, como `Sim`, sem número e sem cor de crítico. No lugar da fórmula fica a moeda que foi lançada, como em `Moeda: Sim / Não`, ou `sorte: Sim / Não` para uma fórmula salva: na nota, no histórico e no que é copiado. Uma moeda que explode mostra todas as faces, na ordem em que vieram: `1d2!: Sim / Não → Sim, Sim, Não`. Isso vale para uma moeda sozinha: em `3d2` ou `1d2+1`, o resultado é um número, e as moedas 3D ainda mostram as suas faces.

O marcador funciona em um código de uma nota, no campo da [bandeja de dados](tray.md#o-botão-da-moeda) e da janela de rolagem, e em uma fórmula salva, que traz a sua moeda quando é rolada sozinha. O histórico guarda as faces de cada rolagem, então uma rolagem refeita tem as mesmas.

## Cores dos dados 3D

<img src="../images/colors.png" width="560" alt="A janela das cores: a cor padrão, as regras com as suas setas, e uma fórmula para testar, cujos dados têm as cores das regras.">

A cor de um dado é decidida na ordem de uma lista, de cima para baixo. Ela começa pela **cor padrão,** que é a cor de destaque do seu tema até você escolher outra. Depois, cada regra que se aplica ao dado substitui a cor das anteriores, então vale a última que se aplicar. As setas mudam a ordem.

Quatro regras estão lá desde o começo, e podem ser mudadas ou excluídas:

- **A moeda,** que é um d2. Ela é dourada, ou prateada quando os dados já são quase dourados. É a primeira regra, então qualquer outra tem prioridade sobre ela.
- **Os dados de Fome** de [Vampiro](notation.md#vampiro), que são a segunda parte de `hunger(4d10, 2d10)`. Eles são vermelhos, ou azuis quando os dados já são quase vermelhos.
- **Os dados de uma explosão.** Eles são laranja, ou azuis quando os dados já são quase laranja.
- **O dado selvagem** de [Savage Worlds](notation.md#savage-worlds), que é o último de `wild(1d8!, 1d6!)`, e as explosões dele. Ele é verde, ou rosa quando o verde fica perto demais dos outros.

**Nova regra** cria uma sua, com uma cor, um nome se você quiser, e até três condições que precisam ser todas verdadeiras:

| Condição | O que ela pode ser |
| --- | --- |
| Tipo de dado | d2 a d100, dF, ou qualquer outro dado, que é um pião. |
| Face | A maior ou a menor, um número, ou no mínimo ou no máximo um número. |
| Dentro de uma função | Como `wild()` ou `max()`, e em que parte dela: qualquer uma, a primeira, a última, ou um número a partir do começo ou do fim. As partes são o que as vírgulas separam, então os três dados de `wild(3d8!, 1d6!)` são a primeira. |
| Rótulo | O texto depois dos dados, como `fogo` em `2d6[fogo]`. |
| Fórmula salva | Os dados que vêm dela, como em `ataque+1d6`. |
| Lugar na fórmula | Dentro de um grupo `{ }` ou de uma rolagem embutida `[[ ]]`, subtraído do total, ou de uma tabela. |
| Modificador dos dados | Explode, rola de novo, mantém ou descarta, conta sucessos, ou marca valores repetidos. |
| O que aconteceu com o dado | Como criado por uma explosão, descartado, um sucesso ou um crítico. |

- Para usar "ou" em vez de "e", crie duas regras com a mesma cor.
- Uma regra que depende do resultado só pinta o dado quando ele para, então a cor não revela o resultado antes da hora.
- **Testar uma fórmula,** no fim da janela, mostra os dados dela com as cores das regras.
- **Restaurar o padrão** traz de volta as quatro regras iniciais e exclui as suas.

As regras valem só para os dados 3D, e não para o texto de um resultado. Os dados narrativos sempre mantêm as próprias cores.
