# Flex Dice Roller

[English](README.md) · **Português (Brasil)** · [Español](README.es.md)

Role dados dentro das suas notas do Obsidian, para o jogo que você joga. Escreva `dice:` e uma fórmula entre crases, e clique nela.

```markdown
O ogro gira o porrete: `dice: 1d20+6` contra a sua armadura, e depois `dice: 2d8+4`.
Valores de atributo: `dice: repeat(6, 4d6dl1)`
Savage Worlds: `dice: wild(1d8!, 1d6!)+2`
```

<img src="docs/images/roll.gif" width="732" alt="Duas rolagens de uma nota são clicadas, uma depois da outra. Dados 3D atravessam a janela, param perto de cada uma, e o resultado aparece.">

**[Leia a documentação](https://paulosincos.github.io/flex-dice-roller/pt-BR/)**, ou as mesmas páginas [aqui no repositório](docs/pt-BR/getting-started.md). Elas estão em inglês, português e espanhol.

- **[Ele conhece o seu jogo.](#ele-conhece-o-seu-jogo)** Vantagem, dado selvagem, dados de Fome, Esperança e Medo, dados de bônus, dados narrativos e paradas de dados têm seus próprios botões.
- **[Uma rolagem pode ser corrigida.](#uma-rolagem-pode-ser-corrigida)** Esqueceu um bônus, ou rolou um dado a mais? Corrija só isso, e os outros dados ficam como estão.
- **[Dados 3D com as suas cores](#dados-3d-com-as-suas-cores)** atravessam a nota, e podem ir para uma segunda tela, para os seus jogadores.
- **[Suas notas são as tabelas aleatórias.](#suas-notas-são-as-tabelas-aleatórias)** Linhas, itens de uma lista, parágrafos ou notas com uma tag, sem nenhum outro plugin.
- **[Funciona onde você joga:](#funciona-onde-você-joga)** em um computador, celular ou tablet, sem internet, em nove idiomas.
- **[Você vem do Dice Roller?](#vindo-do-dice-roller)** A notação dele também está aqui, e as suas fórmulas salvas podem ser importadas.

## O que ele faz

### Ele conhece o seu jogo

<img src="docs/images/panel.png" width="300" alt="A bandeja de dados com os botões de D&D: fórmulas salvas, o campo, vantagem e desvantagem, os dados e os cartões do histórico.">

A [bandeja de dados](docs/pt-BR/tray.md) tem os botões de D&D, Savage Worlds, Call of Cthulhu, Vampiro, Daggerheart, Fate, Genesys, Star Wars, jogos de 2d6 e jogos que contam sucessos. Você também pode [fazer os seus](docs/pt-BR/tray.md#um-template-seu).

As regras também estão nas fórmulas: [dados que explodem, rerrolagens, sucessos e grupos](docs/pt-BR/notation.md#modificadores), [dados narrativos](docs/pt-BR/notation.md#dados-narrativos), `wild` para o dado selvagem, `hunger` para os dados de Fome de Vampiro, e `bonus` e `penalty` para as dezenas de um d100.

### Uma rolagem pode ser corrigida

<img src="docs/images/edit.png" width="560" alt="O editor de 4d6+5: uma linha para cada parte, com os seus dados. Um dado foi tirado e tem um novo no lugar, e o bônus é +6.">

[Edite uma rolagem que já foi feita](docs/pt-BR/history.md#editar-uma-rolagem): mude o bônus, acrescente um dado, ou role de novo só um deles. Os outros dados ficam como caíram, e a primeira rolagem continua no histórico, marcada como editada.

[O histórico](docs/pt-BR/history.md) guarda as suas rolagens com as notas de onde vieram, em sessões, e também pode ser escrito em uma nota.

### Dados 3D com as suas cores

<img src="docs/images/dice.png" width="732" alt="Uma nota depois de um clique em 4d6dl1+1d20. Cinco dados 3D estão logo abaixo da rolagem, com as faces do resultado, e o menor d6 está esmaecido.">

[Os dados](docs/pt-BR/dice-3d.md) param no resultado, perto da rolagem. [Regras que você cria](docs/pt-BR/dice-3d.md#cores-dos-dados-3d) dão cores a eles: o dado selvagem, o dano de fogo, um 20 natural. Um dado que explodiu tem uma chama, e um `1d2` é [uma moeda](docs/pt-BR/dice-3d.md#a-moeda) que pode responder sim ou não.

Em um computador, você pode enviar uma rolagem para [a tela dos seus jogadores](docs/pt-BR/second-screen.md), com dados grandes e nunca com a fórmula. Para isso, é preciso o plugin TTRPG Tools - Player Screen.

### Suas notas são as tabelas aleatórias

- `dice: [[Rumores]]` sorteia uma linha de uma tabela ou um item de uma lista, e `dice: 3d[[Tesouro]]` sorteia três.
- `dice: #npc|-` sorteia de uma das notas com uma tag.
- `dice: 1d6+[[Armas#Bônus|2]]` usa uma tabela dentro de uma fórmula.

Uma tabela pode ter um dado com faixas, como `1-3` e `4-6`. [Tabelas, listas e tags](docs/pt-BR/tables.md) explica tudo.

### Todas as rolagens de um personagem juntas

<img src="docs/images/block.png" width="464" alt="Um bloco com o título Wolf e o botão de rolar tudo, e quatro rolagens com nomes, fórmulas e resultados: iniciativa, mordida, dano da mordida e percepção.">

[Um bloco `dice`](docs/pt-BR/block.md) tem uma rolagem em cada linha, e um botão que rola todas.

### Funciona onde você joga

- **Celulares e tablets:** testado em um iPhone, e em um celular e um tablet com Android. A bandeja de dados pode escrever a rolagem na nota, então você não precisa procurar a crase no teclado.
- **Sem internet:** o plugin [não envia nada para fora do seu cofre](docs/pt-BR/help.md#ele-envia-alguma-coisa-para-fora-do-meu-cofre).
- **Acessível:** funciona com o teclado e com leitores de tela, e reduz as animações quando o seu sistema está configurado para isso.
- **Nove idiomas:** English, 简体中文, 日本語, 한국어, Español, Deutsch, Français, Português (Brasil) e Русский.
- **Markdown puro:** uma nota só muda quando você pede, como para [manter um resultado nela](docs/pt-BR/rolls.md#manter-um-resultado-na-nota).

### E também

- [Detalhes de cada dado, desfazer, e vantagem pelo menu](docs/pt-BR/rolls.md#detalhes-e-menu)
- [Fórmulas salvas, e números das propriedades da nota](docs/pt-BR/rolls.md#nomes-e-fórmulas-salvas)
- [Rótulos, médias, arredondamento e outros marcadores](docs/pt-BR/flags.md)
- [Várias notações: Roll20, Foundry VTT, Dice Roller, RPG Dice Roller, e os bots Avrae e Rollem](docs/pt-BR/notation.md#as-notações)
- [Initiative Tracker e Fantasy Statblocks](docs/pt-BR/api.md#initiative-tracker-e-fantasy-statblocks), e [uma API](docs/pt-BR/api.md) para Templater, DataviewJS e outros plugins
- [Comandos e configurações](docs/pt-BR/settings.md), e [variáveis CSS para temas](docs/pt-BR/look.md)

## Instalar

No Obsidian, abra **Configurações → Plugins não oficiais → Procurar**, busque por [Flex Dice Roller](https://community.obsidian.md/plugins/flex-dice-roller), instale e ative. [Primeiros passos](docs/pt-BR/getting-started.md#instalar) tem as outras formas, como a instalação manual.

O que você escreve nas suas notas [continua funcionando](docs/pt-BR/promise.md) em toda versão 1.x.

## Sua primeira rolagem

1. Digite `` `dice: 1d20+5` `` em uma nota, com as crases.
2. Clique. Outro clique rola de novo.
3. Passe o mouse sobre o resultado, ou toque e segure, para ver os dados e mais ações.

Para os botões e o histórico, use o comando **Abrir a bandeja de dados**.

## O que escrever no seu jogo

| Jogo | Por exemplo |
| --- | --- |
| D&D, Pathfinder | `dice: 2d20kh1+5` é uma vantagem, e `dice: 4d6dl1` um valor de atributo. |
| Savage Worlds | `dice: wild(1d8!, 1d6!)+2` é um teste com o dado selvagem. |
| Fate | `dice: 4dF+2` |
| Call of Cthulhu | `dice: 1d100`, ou `dice: bonus(1)` com um dado de bônus. |
| Vampiro (V5) | `dice: hunger(4d10>=6, 2d10>=6)` é uma parada de seis dados, dois deles de Fome. |
| Powered by the Apocalypse, Traveller | `dice: 2d6+1` |
| Daggerheart | `dice: 1d12[Esperança]+1d12[Medo]+2` |
| Genesys, Star Wars | `dice: 2g1y2p` |
| Shadowrun, Year Zero e outros que contam sucessos | `dice: 12d6>=5` |

Há [mais para cada jogo](docs/pt-BR/games.md). Os nomes pertencem aos seus donos, e este plugin não é feito nem aprovado por eles.

## Vindo do Dice Roller

O plugin importa as suas fórmulas salvas, e um comando lista as rolagens do cofre que dão resultados diferentes aqui. Acrescente `|diceroller` a uma rolagem, ou escolha essa notação nas configurações, e ela rola como antes. O [guia de migração](docs/pt-BR/migration.md) explica o passo a passo.

## O que pode vir depois

Estas são ideias para depois da 1.0, e não promessas. As [anotações](IDEAS.md) de cada uma estão em inglês.

- **Uma sessão de rolagens na rede local:** pessoas na mesma mesa compartilham as rolagens dos seus próprios aparelhos, com todos ou em particular.
- **Fórmulas no texto puro,** sem crases.
- **Aparências prontas para os dados 3D.**
- **Templates da bandeja de dados compartilhados como texto,** e funções de dados feitas por outros plugins.

## Ajuda

- **[Problemas e dúvidas](docs/pt-BR/help.md)** responde às perguntas mais comuns.
- **Alguma coisa está errada?** [Me conte](https://github.com/paulosincos/flex-dice-roller/issues/new/choose), em português ou em inglês, com a fórmula e o aparelho.
- **Para ajudar,** veja [como contribuir](docs/pt-BR/contributing.md). O [roadmap](ROADMAP.md) diz o que foi decidido e o que pode vir, e o [changelog](CHANGELOG.md) o que mudou, os dois em inglês.

## Créditos

Inspirado no [Dice Rolls](https://github.com/perezamadorluisenrique-gif/dice-rolls), de Siulved54. O plugin está sob a [licença MIT](LICENSE). A notação segue a [referência de dados do Roll20](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference), a do Foundry VTT segue a [documentação pública](https://foundryvtt.com/article/dice/) dele, as do Avrae e do Rollem seguem a documentação pública do [d20](https://d20.readthedocs.io/en/latest/start.html) e do [Rollem](https://rollem.rocks/docs/v1-syntax), e a notação Dice Roller é a do [Dice Roller](https://github.com/javalent/dice-roller). A ideia dos dados 3D veio do [Dice Tray](https://github.com/WickedCreativeSystems/dice-tray), de Bananafest Destiny. O motor é o [diceglot](https://github.com/paulosincos/diceglot), também MIT. A licença de cada motor está nas primeiras linhas do `main.js`.

Este plugin não é feito, endossado nem patrocinado por Roll20, Foundry Gaming LLC, Dice Roller, RPG Dice Roller, Avrae, D&D Beyond, Wizards of the Coast ou Rollem. Os nomes deles só indicam qual notação é aceita.
