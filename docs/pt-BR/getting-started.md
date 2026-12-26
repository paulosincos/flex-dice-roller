# Primeiros passos

## Instalar

1. No Obsidian, abra **Configurações → Plugins não oficiais**. Se ele pedir, ative os plugins da comunidade.
2. Escolha **Procurar**, e busque por [Flex Dice Roller](https://community.obsidian.md/plugins/flex-dice-roller).
3. Escolha **Instalar**, e depois **Ativar**.

Há outras duas formas:

- **À mão:** baixe `main.js`, `manifest.json` e `styles.css` da [última versão](https://github.com/paulosincos/flex-dice-roller/releases/latest) para `.obsidian/plugins/flex-dice-roller` no seu cofre, e ative o plugin em **Configurações → Plugins não oficiais**.
- **[BRAT](https://github.com/TfTHacker/obsidian42-brat),** para testar os betas das próximas versões: adicione o plugin beta `paulosincos/flex-dice-roller`.

Até agora ele foi usado no Windows, em um celular Android, em um tablet Android e em um iPhone, e não no macOS, no Linux ou em um iPad. Se você tem um desses, as [verificações à mão](manual-checks.md) dizem o que olhar.

## Sua primeira rolagem

1. **Escreva.** Em qualquer nota, digite `` `dice: 1d20+5` ``, com as crases. O texto vira uma caixinha com a fórmula.
2. **Clique.** Os dados são rolados, e o resultado aparece depois da fórmula. Os dados também atravessam a janela. Outro clique rola de novo.
3. **Veja os dados.** Passe o mouse sobre o resultado, ou toque e segure. Os detalhes mostram cada dado, e o menu, no botão direito, tem o que mais a rolagem pode fazer.

Para mudar a fórmula, ponha o cursor dentro do código.

### No celular

A crase é difícil de achar no teclado de um celular, e há três formas de não precisar dela. Abra a nota para escrever, e ponha o cursor onde a rolagem vai ficar:

- **O comando Inserir uma rolagem na nota** escreve `` `dice: 1d20` `` com a fórmula selecionada, pronta para a sua. Nas configurações do Obsidian, ele pode ser adicionado à barra de ferramentas que fica acima do teclado.
- **A bandeja de dados:** escreva a fórmula com os botões, e escolha **Inserir esta fórmula na nota** no **…** do topo.
- **O comando Rolar dados…** tem o botão **Inserir rolagem**.

Se você for digitar, o acento agudo (`´`) e o apóstrofo (`'`) parecem uma crase, mas não são.

## Sem uma nota

O comando **Abrir a bandeja de dados** abre um painel na lateral, com botões para os dados e todas as rolagens que você fez. No **…** dele, escolha o [template](tray.md#templates) do seu jogo. O comando **Rolar dados…** tem os mesmos botões em uma janela, e pode escrever a rolagem na nota.

## Para onde ir agora

- **O seu jogo:** [o que escrever em cada um](games.md).
- **O que uma fórmula pode ter:** [a notação](notation.md) e os [marcadores](flags.md).
- **Tabelas aleatórias:** [linhas, itens e textos sorteados das suas notas](tables.md).
- **Várias rolagens juntas:** [um bloco com uma rolagem em cada linha](block.md).
- **Você usava o Dice Roller:** o [guia de migração](migration.md).
- **Algo deu errado:** [problemas e dúvidas](help.md).

## Idioma

A interface segue o idioma configurado no Obsidian: English, 简体中文, 日本語, 한국어, Español, Deutsch, Français, Português (Brasil) e Русский.
