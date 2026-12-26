# O que continua funcionando

A partir da versão 1.0, o que você escreve nas suas notas funciona igual em toda versão 1.x. Se alguma coisa aqui deveria ser diferente, [abra uma issue](https://github.com/paulosincos/flex-dice-roller/issues).

## Nas suas notas

- **Os códigos:** `dice:`, `dice-:`, `dice+:` e `dice-mod:`.
- **As fórmulas** da [notação Roll20](notation.md), do [Foundry VTT, do Dice Roller e do RPG Dice Roller](notation.md#as-notações), e os [dados narrativos](notation.md#dados-narrativos). Com os mesmos dados, uma fórmula dá o mesmo resultado.
- **As tabelas:** `dice: [[Nota^bloco]]`, com uma coluna, com uma quantidade de linhas, e dentro de uma fórmula.
- **[Listas, linhas, blocos e tags](tables.md):** as palavras depois de um link e depois de uma tag. Essas palavras definem de onde o sorteio é feito, e isso não muda.
- **O [bloco `dice`](block.md):** uma rolagem em cada linha, com o seu nome, os seus títulos e as suas linhas divisórias.
- **Os [marcadores](flags.md),** também os que são só para notas do Dice Roller.
- **O que `dice+:` mantém:** o resultado depois da seta, como está escrito. Uma nota com `` `dice+: 1d20+5|signed → [17]+5 → +22` `` sempre mostra +22, e também uma com `=` antes do resultado. Uma versão futura pode escrever mais coisas ali, e continua lendo este formato.

## No Obsidian

- **Os [comandos](settings.md#comandos)** mantêm os seus identificadores, então um atalho continua com o seu comando.
- **As [variáveis CSS](look.md).** As classes não entram na promessa: elas podem mudar com a aparência.
- **A [API](api.md)** para outros plugins e scripts: as suas funções, as opções delas, o que elas devolvem, e os dois eventos. Mais coisas podem ser acrescentadas.
- **As suas configurações, fórmulas salvas e histórico.** Uma versão nova os lê, e não perde uma rolagem.

## O que pode mudar

- A aparência: cores, ícones, espaços, textos da interface, e a ordem de um menu.
- O valor inicial de uma configuração, para quem nunca a mudou. O changelog avisa.
- Os [outros plugins](api.md#initiative-tracker-e-fantasy-statblocks) com que este funciona, e como: ele segue o que eles fazem.
- Uma fórmula que é um erro hoje pode rolar em uma versão futura.
- Um resultado errado pelas regras da sua notação é um defeito. Ele é corrigido, e o changelog diz o que estava errado.
- A versão mínima do Obsidian, que hoje é a 1.4.4. Um Obsidian mais antigo fica com a última versão do plugin que funciona nele.

Os testes garantem esta página: `tests/promise.test.ts` tem os códigos, os marcadores, os textos, os comandos, as variáveis e a API, e `tests/data` tem arquivos salvos que precisam ser lidos.
