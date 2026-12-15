# Sintaxe do novo motor

Especificação do motor novo, baseada na [Dice Reference do Roll20](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference). A regra é **100% de paridade**: toda fórmula documentada pelo Roll20 funciona aqui e dá o resultado dele. O que é nosso está marcado como **extensão** e só usa escritas que o Roll20 não entende. Ver [Paridade com o Roll20](#paridade-com-o-roll20).

Onde a referência do Roll20 é omissa, o comportamento foi observado na caixa de testes da própria página, em 15/12/2026.

A versão executável deste documento são os casos de [plans/engine-cases.json](plans/engine-cases.json) e de [plans/engine-parity-roll20.json](plans/engine-parity-roll20.json). Se um caso e o texto divergirem, pare e pergunte; não escolha um lado.

## Gramática

```
fórmula     := expr [separador texto] FIM
expr        := termo (('+' | '-') termo)*
termo       := unário (('*' | '/' | '%') unário)*
unário      := ('+' | '-') unário | potência
potência    := rotulado ('**' unário)?                  associa à direita; -2**2 = -4
rotulado    := rótulo* primário rótulo*
rótulo      := '[' [texto] ']'
separador   := espaços | [espaços] '\' | (',' | ';' | ':' | '.') espaços
primário    := dado | grupo | chamada | nome | número | '(' expr ')'
chamada     := função '(' [arg (',' arg)*] ')'
grupo       := '{' arg (',' arg)* '}' modGrupo*
arg         := expr
dado        := [quantidade] 'd' faces modDado*
quantidade  := inteiro | '(' expr ')'
faces       := inteiro | '%' | 'F' | '(' expr ')'
nome        := [A-Za-z_][A-Za-z0-9_]*
função      := nome ('.' nome)*
número      := dígitos ['.' dígitos] | '.' dígitos

modDado     := '!' [cp] | '!!' [cp] | '!p' [cp]
             | 'r' [cp] | 'ro' [cp]
             | 'cs' cp | 'cf' cp
             | 's' | 'sa' | 'sd'
             | 'm' [inteiro] [cpOp] | 'mt' [inteiro] [cpOp]
             | modGrupo
modGrupo    := ('k' | 'kh' | 'kl' | 'd' | 'dh' | 'dl') [inteiro]
             | cpOp                                     sucesso
             | 'f' cp                                   falha, só junto com sucesso
cp          := [op] alvo
cpOp        := op alvo
op          := '=' | '>' | '<' | '>=' | '<='
alvo        := número | '(' expr ')'
```

Regras de leitura:

- **Espaços** são livres entre números, operadores, parênteses, vírgulas e rótulos. Um modificador fica **colado** no dado ou no grupo: `2d6kh1`. Dentro de um dado (`2 d6`), de um número ou entre o modificador e o argumento também não há espaço.
- **Maiúsculas e minúsculas** não fazem diferença no `d`, no `F` e nos modificadores (`2D6KH1`, `4df`). Fazem em nomes e funções.
- **`d` no início** é dado quando vem seguido de dígito, `%`, `(`, de `F` sem letra, dígito ou `_` depois, ou de nada que forme uma palavra. Caso contrário é nome: `dex` é nome e `d20` é dado. Um `d` sozinho dá `error.missingFaces`.
- **Nome seguido de `(`** é função. Uma fórmula salva chamada `max` convive com `max(...)`.
- **Modificadores** são lidos pelo mais longo primeiro: `!!` e `!p` antes de `!`, `ro` antes de `r`, `mt` antes de `m`, `kh` antes de `k`, `sa`/`sd` antes de `s`.
- **`>` e `<` são inclusivos**, como no Roll20. `>=` e `<=` são sinônimos (**extensão**).
- **Sem operador, o alvo é "igual a":** `!3`, `r1`, `cs20`. Em `m`/`mt`, o número sem operador é a quantidade de iguais.
- **Depois de um alvo, `d` é sempre descarte:** `5d6!3d1` explode no 3 e descarta o menor, e `5d6>1d6` descarta 6 dados. Um alvo rolado (**extensão**) vai entre parênteses: `5d6>(1d6)`.

### Texto livre

Depois da fórmula pode vir um texto, como no Roll20: `1d20+5 Iniciativa`. Ele não muda o resultado e aparece no detalhamento.

- **Onde começa:** depois de um espaço, de `,`, `;`, `:` ou `.` com espaço, ou de uma barra invertida. A barra encerra a fórmula mesmo antes de um sinal: `1d20+5 \ +5 de bônus`.
- **Um nome depois da fórmula também é texto:** `1d20 dex` vale `1d20`. Para somar, escreva `1d20+dex`.
- **Texto com cara de notação é erro** (`error.textLooksLikeDice`), a não ser depois da barra. O Roll20 ignora o `kh3` de `4d6 kh3` sem avisar e soma os quatro dados; aqui a mensagem diz o que fazer. O texto é recusado quando começa, sem diferenciar maiúsculas, com:
  - `+ - * / % ^ < > = ! { } ] )`, ou `(` seguido de um número;
  - um número que não faz parte de uma palavra: `10` é recusado, e `2nd` não;
  - um dado (`d4`, `2d6`, `d%`, `dF`);
  - um modificador com número (`kh3`, `r<2`), ou `kh`, `kl`, `dh`, `dl`, `ro` e `mt` sozinhos.
- **Numa fórmula salva,** o texto é descartado quando ela é usada por nome.

Como expressão regular, com as flags `iu`:

```
^(?:[-+*\/%^<>=!{}\])]|\(\s*[\d.]|\.\d|\d+(?:[.,]\d+)?(?![\p{L}\w])|\d*d(?:\d|%|f\b|\()|(?:kh|kl|k|dh|dl|ro|r|cs|cf|f|mt|m)[<>=]*\d|(?:kh|kl|dh|dl|ro|mt)\b)
```

## Dados

| Escrita | Significado |
| --- | --- |
| `NdX`, `dX` | N dados de X faces; sem N, um dado |
| `Nd%` | o mesmo que `Nd100` (**extensão**) |
| `NdF` | dados Fate: -1, 0 ou 1 |
| `(N+Y)dX`, `Nd(X+Y)` | quantidade e faces calculadas, arredondadas como `round` |

- Com quantidade 0 ou negativa, nenhum dado é rolado e a soma é 0. O Roll20 usa `0d0` para transformar um número fixo em rolagem: `{1d6, 5 + 0d0}kh1`.
- Escrita direto, a quantidade precisa ser inteira: `1.5d6` é erro.
- As faces precisam ser 1 ou mais, a não ser que a quantidade seja 0.

## Modificadores de dado

A ordem de aplicação é fixa, **não importa a ordem em que foram escritos**:

1. **Explosão e rerrolagem**, um dado por vez, até o fim da cadeia:
   1. sorteia uma face;
   2. se ela explode, o dado fica e um extra é sorteado (volta ao passo 1). **A explosão vence a rerrolagem:** em `3d3!r3`, o 3 explode e não é rerrolado;
   3. se não explode, mas cai num alvo de `r` ou `ro`, ela é trocada por outro sorteio (volta ao passo 1);
   4. senão, o dado fica e a cadeia acaba.
2. **`cs`/`cf`**, pelo valor final do dado.
3. **Manter** (`k`, `kh`, `kl`) e, entre os mantidos, **descartar** (`d`, `dl`, `dh`). `4d6d1kh3` e `4d6kh3d1` são iguais: ficam dois dados.
4. **Sucessos, falhas ou `m`/`mt`**, só nos dados mantidos.
5. **Ordenação**, só na exibição.

| Modificador | Efeito | Padrão sem alvo |
| --- | --- | --- |
| `!` | rola um dado a mais, independente, enquanto o alvo se repetir | maior face |
| `!!` | igual, mas soma tudo no mesmo dado | maior face |
| `!p` | igual a `!`, com -1 em todo sorteio da cadeia depois do primeiro | maior face |
| `r` | rerrola até sair do alvo; pode repetir (`r1r3`) | menor face |
| `ro` | rerrola no máximo uma vez por dado escrito, contando a cadeia inteira dele | menor face |
| `k`/`kh`, `kl` | mantém os N maiores ou menores | N = 1 |
| `d`/`dl`, `dh` | descarta os N menores ou maiores | N = 1 |
| `>N`, `<N`, `=N` | conta sucessos no lugar da soma | — |
| `fN` | cada falha subtrai um sucesso | alvo obrigatório |
| `cs`, `cf` | crítico de exibição; não muda o total; pode repetir | alvo obrigatório |
| `s`/`sa`, `sd` | ordem crescente ou decrescente | — |
| `m` | marca os valores que se repetem; não muda o total | 2 iguais |
| `mt` | o total vira a quantidade de **valores** que se repetem | 2 iguais |

- **Com `!!`**, a face que decide a rerrolagem é a última, e o dado inteiro é rolado de novo: em `1d4!!r1`, 4 e depois 1 recomeça do zero.
- **Explosão e rerrolagem** olham a face natural, sem o -1 do `!p`. Os passos seguintes olham o valor final.
- **Explosão, sucesso, ordenação e `m`/`mt`** só podem aparecer uma vez por dado (`error.repeatedModifier`). A explosão conta como uma só entre `!`, `!!` e `!p`.
- **Vários `k` ou vários `d`** no mesmo dado (`4d6dh1dl1`) são **extensão**. Valem na ordem em que foram escritos, e os de manter sempre antes dos de descartar.
- **Sucesso com `mt`:** o total é o de `mt`.
- **Um dado que é sucesso e falha** conta nos dois: o efeito é zero.
- **Com `!`, cada dado extra é independente** para manter, descartar e contar. Com `!!`, há um dado só.
- **Empate ao manter ou descartar:** é escolhido o primeiro da esquerda, seja para ficar ou para sair. Em `2d6kh1` com dois 4, fica o primeiro; em `2d6dl1`, sai o primeiro. Só muda a marca, nunca o total.
- **Alvo rolado** é rolado uma vez por dado escrito, e não para cada face. Os alvos de explosão, rerrolagem, `cs` e `cf` são rolados antes dos dados; os de sucesso, falha e `m`/`mt`, depois.

## Grupos

Um grupo junta rolagens para manter, descartar ou contar. Sem modificador, ele soma.

| Conteúdo | Sobre o que os modificadores atuam |
| --- | --- |
| várias expressões, `{4d6+2d8, 3d20+3}` | o total de cada expressão |
| uma expressão que produz uma lista | cada resultado da lista |
| uma expressão com dados, `{4d6+3d8}k4` | cada dado |
| uma expressão sem dados próprios, `{max(1d8, 1d6)+2}` | o total dela |

Na expressão única com dados:

- **Manter e descartar** comparam os dados de todos os termos, pela face, sem a conta em volta. Depois a conta é refeita só com os que ficaram: `{2d6+3}kh1`, `{3d6*2}kh1`, `{2d4+1d4*2}k1`.
- **Contar** faz a conta **para cada dado**, como se ele fosse o único do termo, e compara o resultado com o alvo. `{3d20+5}>21` conta os dados com 16 ou mais, e `{10-3d6}>5`, os com 5 ou menos. Vale qualquer conta, inclusive `floor`, `ceil`, `round` e `abs`: `{floor(3d6/2)}>2`.
- **Contar exige um só termo com dados.** `{3d6+2d4}>4` dá `error.groupShape`, e o Roll20 também recusa. Separe por vírgula ou conte em cada dado.
- **Manter antes, contar depois:** `{3d6+1}k2>4` conta só entre os dois mantidos.
- **Uma contagem dentro do grupo** é refeita ao manter (`{3d6>3}kh1`) e trocada pela de fora ao contar (`{3d6>3}>1` conta os dados com 1 ou mais).

**Extensões:** misturar número e dado (`{1d6, 5}kh1`) ou contagem e soma (`{3d6>3, 2d8}`), que o Roll20 recusa.

## Nomes e rótulos

- **Nome** (**extensão**): fórmula salva ou campo numérico da nota. Vale o que a fórmula devolver, inclusive uma lista.
- **Nome desconhecido** só dá erro ao rolar. `check` não confere nomes, porque os campos dependem da nota.
- **Rótulo** `[texto]`: comentário que aparece no detalhamento, antes ou depois do valor. Pode ser vazio, e não pode conter `]`.
- **Rótulo no fim de um argumento** de função ou de grupo dá nome aos resultados desse argumento: `each({1d20+5[Ataque], 2d6+3[Dano]})` mostra `Ataque: 25, Dano: 10`.

## Listas de resultados

**Extensão.** Uma expressão pode produzir vários resultados. A lista segue aberta pelo resto da fórmula, e cada operação vale para cada resultado. No fim, a rolagem tem N resultados, a menos que um agregador os reduza.

```
wild(3d4!, 1d6!)          →  3, 2, 5
wild(3d4!, 1d6!)+2        →  5, 4, 7       o +2 vale para cada um
{wild(3d4!, 1d6!)+2}kh1   →  7             o grupo reduz a um
{wild(3d4!, 1d6!)+2}>4    →  3             quantos passaram de 4 ou mais
```

1. **Lista com número:** a conta vale para cada resultado, nos dois sentidos.
2. **Cada dado escrito é rolado uma vez.** Em `repeat(3, 1d6)+1d4`, o mesmo `1d4` é somado aos três. Para rolar um por resultado, escreva `repeat(3, 1d6+1d4)`.
3. **Lista com lista:** do mesmo tamanho, combina par a par; de tamanhos diferentes, `error.listSizes`.
4. **`floor`, `ceil`, `round`, `abs` e o sinal `-`** valem para cada resultado.
5. **Agregadores:** qualquer grupo `{...}`, `max` e `min`. Um grupo com vários elementos abre as listas que recebe e trata cada resultado como um elemento.
6. **Não há lista dentro de lista.** `repeat(2, each(2d6))` dá quatro resultados.
7. **Uma lista de um só resultado é um número.** Assim, a mesma fórmula serve para um ataque ou vários.
8. **Onde só cabe um número** (quantidade, faces, alvo), uma lista dá `error.listHere`.
9. **Limite:** 100 resultados.

## Funções

| Função | Origem | Efeito |
| --- | --- | --- |
| `floor(x)`, `ceil(x)`, `round(x)`, `abs(x)` | Roll20 | para cada resultado. `round(2.5)` é 3 e `round(-2.5)` é -2. |
| `max(x, ...)`, `min(x, ...)` | extensão | o maior ou menor resultado entre todos os argumentos; no empate, o primeiro |
| `each(x)` | extensão | abre `x` em vários resultados |
| `repeat(n, x)` | extensão | rola `x` de novo `n` vezes (1 a 100), um resultado por vez |
| `wild(traço, selvagem)` | extensão | teste de Savage Worlds |

### `each(x)`: abrir em vários resultados

É o inverso do grupo. O que conta como parte de `x`:

| `x` | Partes |
| --- | --- |
| uma lista | os próprios resultados |
| um grupo com vários elementos, sem contagem de sucessos | cada elemento **mantido**: `each({1d20, 1d12, 1d8}kh2)` |
| dados, com ou sem grupo, sem bônus | cada dado mantido; um dado com `!` ou `!p` vem junto com os seus extras |
| um valor sem dados próprios (número, função, contagem) | o próprio valor |
| dados com bônus, em outra conta ou dentro de `floor`, `ceil`, `round` e `abs`: `each(3d6+2)` | erro `error.notParts`: o bônus vai fora, `each(3d6)+2` |

### `wild(traço, selvagem)`: Savage Worlds

`wild(3d8!, 1d6!)+2` é um ataque com Cadência de Tiro 3 e bônus 2, com três resultados. `wild(1d8!, 1d6!)+2` é um teste comum, com um resultado.

- **Partes:** cada argumento é dividido como em `each`. Cada dado de traço é um ataque, e o selvagem precisa ser um dado só (`error.oneWildDie`).
- **Resultado:** com N dados de traço, ficam os N maiores entre os de traço e o selvagem. Sai o menor; no empate, o primeiro. A ordem é a dos dados, com o selvagem no fim.
- **Falha crítica:** mais da metade dos dados de traço com 1 natural **e** o selvagem com 1 natural. Todos os resultados ficam com destaque de falha, e o texto ganha a nota "Falha crítica" (`result.criticalFailure`). Dados extras de explosão não contam.
- **Convicção e bônus vão fora da função:** `wild(1d8!, 1d6!)+1d6!+2`. Assim, o dado de Convicção não conta para a falha crítica.
- **Sem falha crítica,** o teste não tem destaque.

Só com o Roll20, `each({3d8!!+1d6!!}kh3)+2` dá os mesmos resultados, sem a regra da falha crítica. Nessa forma é preciso usar `!!`, porque com `!` cada dado extra disputaria uma vaga.

## Destaque

Cada resultado tem o seu: `max` (verde), `min` (vermelho), `mixed` (azul) ou nenhum. A regra é a do Roll20: **basta um dado crítico**. Só contam os dados mantidos que entram naquele resultado.

1. **Sucesso crítico:** o valor final do dado é a maior face ou, se ele tem `cs`, atende a algum `cs`.
2. **Falha crítica:** o valor final é a menor face ou, se ele tem `cf`, atende a algum `cf`.
3. Só sucessos dão `max`; só falhas dão `min`; os dois, no mesmo dado ou em dados diferentes, dão `mixed`.

- **`cs` substitui o crítico padrão,** e `cf`, a falha padrão. Em `1d20cs10`, o 20 não é crítico, mas o 1 continua sendo falha.
- **Um dado Fate** só é crítico com `cs` ou `cf`.
- **Com `!!`**, vale a soma: `1d6!!` com 6 e 5 vale 11 e não é crítico.
- **Contagens** (`>`, `f`, `mt`) também têm destaque, pelos dados.
- **Uma função pode definir o destaque** (**extensão**), inclusive "sem destaque", como `wild`. Aí só contam as marcas de funções daquele resultado, e não os dados.

Numa lista, o resultado inteiro só tem destaque quando todos os itens têm o mesmo.

## Média (`|avg`)

Cada dado vale a média das suas faces. Explosão, rerrolagem, `cs`/`cf` e `m` são ignorados; manter, descartar e as funções funcionam. Sucessos e `mt` dão `error.noAverage`. Não há destaque nem falha crítica.

## Detalhamento

O texto da fórmula, com cada parte rolada trocada pelo que saiu. Espaços, sinais, rótulos e o texto livre ficam como foram escritos.

| Parte | Como aparece |
| --- | --- |
| dado, com os modificadores | `[5, 2d, 6, 3]` |
| modificadores de grupo | somem: `{[3d], [6!, 2]}` |
| campo da nota | o valor |
| fórmula salva | o detalhamento dela; entre parênteses se for uma conta (`+ - * / % **` ou sinal) e não estiver sozinha |
| argumento rolado várias vezes | uma rolagem por vez, separadas por `; ` |
| dados que a função rola por conta própria | `[...]` depois do `)` |

Marcas depois do valor, na ordem em que acontecem: `r` rerrolado, `!` explodiu, `d` descartado, `*` sucesso, `-` falha, `m` igual a outro. Um dado que uma função não usou no resultado também recebe `d`. Um dado usado por vários resultados só recebe `d` se nenhum dos mantidos o usar. Quando um grupo conta, as marcas `*` e `-` de dentro dele dão lugar às da contagem de fora. Uma face trocada por rerrolagem não aparece.

Num grupo que compara **totais**, a marca `*` ou `-` só aparece quando o elemento tem um único dado mantido.

## Limites

| Limite | Valor | Erro |
| --- | --- | --- |
| dados por fórmula, com explosões, rerrolagens e fórmulas salvas. Cada argumento rolado e cada fórmula salva usada também contam 1. | 10.000 | `error.tooManyDice` |
| resultados numa lista | 100 | `error.tooManyResults` |
| tamanho da fórmula | 1.000 caracteres | `error.tooLong` |
| expressões dentro de expressões | 100 | `error.tooDeep` |
| nomes dentro de nomes | 10 | `error.selfRef` |
| número escrito | 1.000.000.000 | `error.tooLarge` |

Um resultado que não é um número finito dá `error.notFinite`.

## Paridade com o Roll20

### A regra

1. **Toda fórmula documentada pelo Roll20** funciona aqui, com o mesmo total, os mesmos dados mantidos e o mesmo destaque.
2. **Nunca um valor diferente, fora das extensões.** Se o Roll20 dá um valor e nós não damos o mesmo, o resultado aqui é um erro claro, e a escrita está na tabela de [recusas](#o-que-o-roll20-aceita-e-aqui-é-erro).
3. **Extensão só onde o Roll20 não entende a escrita:** ele recusa a fórmula ou a corta no meio e ignora o resto. Nenhuma extensão muda o sentido de algo que funciona lá.

Antes de acrescentar sintaxe, teste a escrita na [página de referência](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference) e registre a resposta em `extensions`, em [plans/engine-parity-roll20.json](plans/engine-parity-roll20.json).

### Extensões e por que não conflitam

| Extensão | O que o Roll20 faz com a mesma escrita |
| --- | --- |
| `each`, `repeat`, `wild`, `min`, `max` e as funções futuras | recusa; no meio de uma conta, corta antes do nome |
| nomes: `dex`, `1d20+dex` | recusa no começo; `1d20+dex` vira `1d20` |
| `d%`, `1d%` | recusa; corta em `1` |
| `>=`, `<=` | corta: `3d6>=3` vale 3 |
| alvo, quantidade ou faces rolados: `5d6>(1d6)`, `(1d4)d6` | corta |
| N opcional: `4d6kh` | corta: vale 4 |
| vários `k` ou `d`: `4d6dh1dl1` | recusa |
| vários `f`: `3d6>3f1f2` | corta |
| tipos misturados: `{1d6, 5}kh1`, `4d6>3+1d6`, `{5}>3` | recusa |
| sinal antes de parênteses, espaço antes de `(`: `-(1d6)`, `floor (5.5)` | recusa |
| flags depois de `\|` | são do plugin e nunca chegam ao motor |

"Corta" quer dizer que ele rola só o começo e descarta o resto em silêncio. Isso não é um recurso documentado, e sim o que acontece com uma escrita inválida.

Um nome **depois de um espaço** é o caso que poderia conflitar, porque o Roll20 documenta texto ali. Por isso `1d20+5 dex` é texto também aqui.

### O que o Roll20 aceita e aqui é erro

Nada disto é sintaxe documentada. São escritas que o Roll20 corta em silêncio, e o resultado quase sempre surpreende.

| Escrita | Roll20 | Aqui |
| --- | --- | --- |
| `4d6 kh3`, `4d6 >3`, `1d20 d4`, `1d20+5 > 10` | ignora o que vem depois do espaço | `error.textLooksLikeDice` |
| `2d6+`, `2d6)`, `2(3)`, `1,5+2`, `2d6u`, `1.5d6`, `3d` | corta no ponto em que deixa de entender | o erro de cada caso |
| `1d20 + fogo`, com `fogo` desconhecido | rola só `1d20` | `error.unknownName` |
| `6d4!!3!` (duas explosões) | aceita | `error.repeatedModifier` |
| `1e3` | 1000 | `error.unexpected` |
| `1d0` | 0 | `error.noFaces`; a própria referência pede 1 face ou mais |
| `1/0`, `5%0`, `(0-1)**0.5` | `Infinity` ou `NaN` | `error.divZero`, `error.notFinite` |
| explosão ou rerrolagem sem fim | para sozinho | `error.tooManyDice` |

**Dois defeitos do Roll20 não foram copiados,** e são a única exceção à regra 2: `5--2` dá 0 lá e 7 aqui, e `-2**2` dá 0 lá e -4 aqui.

### Fora do escopo

Recursos da mesa virtual, não da notação: `[[...]]`, `?{...}`, `@{...}`, `%{...}`, `#macro`, `&{...}`, `/roll`, `/gmroll` e roll templates.

### O que não deu para observar

A caixa de testes marca os críticos de cada dado, mas não a cor do resultado. A regra das cores vem do texto da referência, que não diz se um dado **descartado** conta. Aqui não conta: em `2d20kh1` com 17 e 1, não há destaque.
