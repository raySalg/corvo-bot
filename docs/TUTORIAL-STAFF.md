# 🐦‍⬛ Guia da Staff — Corvo de Três Olhos

Este guia é para a Staff do **Dragon's Legacy ᴿᴾ**. Você não precisa saber programar para usar o bot. Basta seguir os passos.

---

## 📑 Índice

1. [Palavras que você vai ver](#-palavras-que-você-vai-ver)
2. [Primeira configuração (fazer só uma vez)](#-primeira-configuração-fazer-só-uma-vez)
3. [Como funciona para o jogador](#-como-funciona-para-o-jogador)
4. [Aprovar ou reprovar uma ficha](#-aprovar-ou-reprovar-uma-ficha)
5. [Lista de comandos](#-lista-de-comandos)
6. [Corrigir problemas com /gerenciar-ficha](#-corrigir-problemas-com-gerenciar-ficha)
7. [Como usar o site](#-como-usar-o-site)
8. [Perguntas frequentes](#-perguntas-frequentes)

---

## 📖 Palavras que você vai ver

| Palavra | O que quer dizer |
|---|---|
| **chat-peticao** | Canal com o **quadro de vagas**. É onde o jogador escolhe a Casa clicando em um botão. |
| **chat_registro** | Canal onde o bot abre um **tópico privado** para cada jogador montar a ficha. |
| **Tópico privado** | Uma conversa escondida dentro do chat_registro. Só o jogador, o bot e quem aprova fichas conseguem ver. |
| **Cargo aprovador** | O cargo da Staff que pode aprovar e reprovar fichas. O bot marca esse cargo quando uma ficha fica pronta. |
| **Vaga** | Um lugar livre em uma Casa. Cada Casa tem um número máximo de vagas. |
| **Lorde Soberano** | O líder da Casa. Cada Casa tem **uma** vaga de Lorde Soberano. |
| **Casa indisponível** | Casa que **não aparece** como botão nas petições. Só a Staff coloca alguém nela, usando um comando. |
| **Ficha pública** | A ficha de história que o jogador posta no canal de registro **depois** de ser aprovado. |

### 🟢🟡🔴 As bolinhas do quadro de vagas

| Bolinha | O que quer dizer |
|---|---|
| 🟢 | Tem vaga **e** o posto de Lorde Soberano está livre. |
| 🟡 | Tem vaga, mas **já existe** um Lorde Soberano. |
| 🔴 | A Casa está **lotada**. O botão fica cinza e não pode ser clicado. |

---

## ⚙️ Primeira configuração (fazer só uma vez)

> [!IMPORTANT]
> Só quem é **administrador** ou **gerencia cargos** no servidor consegue usar estes comandos.

### Passo 1 — Ligar o sistema

Digite no Discord:

```
/configurar-fichas sistema
```

Preencha as opções:

| Opção | O que colocar |
|---|---|
| `chat_peticao` | O canal do quadro de vagas. |
| `chat_registro` | O canal onde os tópicos privados serão abertos. |
| `cargo_aprovador` | O cargo da Staff que aprova as fichas. |
| `cargo_aguardando` *(opcional)* | Cargo que o jogador recebe enquanto monta a ficha. |
| `cargo_ativo` *(opcional)* | Cargo geral de "personagem ativo", entregue na aprovação. |
| `ttl_horas` *(opcional)* | Quantas horas a vaga fica reservada antes de expirar. |

> [!TIP]
> Também dá para usar `/setup-servidor`. Ele cria os canais para você, caso eles ainda não existam.

### Passo 2 — Ligar cada Casa a um cargo

Quando um jogador é aprovado, ele ganha o cargo da Casa dele. Há duas formas de configurar isso:

- **Pelo site** (mais fácil): veja [Configurações de RP → Casas](#aba-casas).
- **Pelo Discord**: `/configurar-fichas cargo-casa casa:<nome da casa> cargo:<cargo>`

### Passo 3 — Cargo de Lorde Soberano

No site, abra **Configurações de RP → Cargos** e escolha um cargo para **Soberano/Soberana**. O bot entrega esse cargo sozinho ao aprovar um Lorde.

### Passo 4 — Conferir se está tudo certo

```
/configurar-fichas status
```

Esse comando mostra a configuração atual e atualiza o quadro de vagas no chat-peticao.

---

## 🧭 Como funciona para o jogador

```mermaid
flowchart TD
    A["Jogador abre o chat-peticao"] --> B["Clica no botão da Casa"]
    B --> C["Vaga reservada e quadro atualizado"]
    C --> D["Bot abre um tópico privado no chat_registro"]
    D --> E["Jogador preenche Atributos, Habilidades, Bênção e Segredos"]
    E --> F["Jogador clica em Concluir ficha"]
    F --> G["Bot marca o cargo aprovador no tópico"]
    G --> H{"Staff lê a ficha"}
    H -->|"/aprovado"| I["Jogador recebe o cargo da Casa e o tópico é travado"]
    H -->|"/reprovado"| J["Vaga liberada e tópico fechado"]
    I --> K["Jogador posta a ficha pública no canal de registro"]
```

### Passo a passo do jogador

1. **Escolher a Casa.** No `chat-peticao`, o jogador clica no botão da Casa que quer.
   - Aparecem **até 5 Casas por vez**.
   - Para ver as outras, ele clica em **Mais** (ou em **◀ Anterior** para voltar).
   - O contador (exemplo: `2/4`) mostra em qual página ele está.
2. **Vaga reservada.** O número de vagas muda na hora, no Discord e no site.
3. **Tópico privado.** O bot cria um tópico só para ele no `chat_registro`. Nesse tópico aparece um painel com botões:
   - **Nome** → o jogador informa o nome do personagem (esse nome aparece na página da Casa e em **Lorde Atual** caso ele seja o Lorde Soberano).
   - **Atributos** → o jogador dá uma classificação para cada um dos 5 atributos: *Excelente, Ótimo, Bom, Mediano e Péssimo*. Cada classificação só pode ser usada **uma vez**.
   - **Habilidades** → o jogador escolhe **5 habilidades**. Não pode escolher habilidades do atributo marcado como *Péssimo*.
   - **Bênção Inicial** → o jogador escolhe **1 bênção** entre as 5 categorias (Mãe, Sete, Magia, Conhecimento e Valíria). Bênçãos lotadas aparecem como *(Lotada)*.
   - **Segredos** → abre uma caixa de texto para coisas que outros jogadores não devem saber. Exemplos: bastardia oculta, crimes antigos, contatos. **Nada fora da realidade.** O jogador pode mudar os segredos até a ficha ser aprovada.
   - **Lorde Soberano** *(opcional)* → só aparece se o posto estiver livre (🟢).
4. **Concluir ficha.** Quando tudo estiver preenchido, o jogador clica em **Concluir ficha**. O bot marca o **cargo aprovador** dentro do próprio tópico.
5. **Esperar a Staff.** O jogador aguarda o `/aprovado` ou o `/reprovado`.
6. **Depois de aprovado.** O jogador recebe o cargo da Casa. O tópico continua visível, mas fica travado e não pode mais ser editado. O bot também avisa o jogador para postar a **ficha pública** no canal de registro.

> [!NOTE]
> Se o jogador não terminar a ficha em **24 horas**, ele recebe um aviso no privado (DM). Se o prazo (`ttl_horas`) acabar, a vaga é liberada sozinha.

> [!TIP]
> O jogador pode usar `/meu-personagem` a qualquer momento para ver a ficha e o link do tópico dele.

---

## ✅ Aprovar ou reprovar uma ficha

Quando o bot marcar o seu cargo dentro de um tópico:

1. Entre no tópico e leia a ficha toda.
2. Escolha uma opção:

### Aprovar

```
/aprovado
```

- Use **dentro do tópico**. O bot descobre sozinho de quem é a ficha.
- Ele aparece como uma mensagem de confirmação.
- O jogador recebe o **cargo da Casa**. Se for Lorde, recebe também o cargo de **Soberano/Soberana**.
- O tópico é **travado** para edição.

### Reprovar

```
/reprovado motivo:<explique o motivo>
```

- O jogador **sai da vaga** e a vaga volta para o quadro.
- O tópico é **fechado**.

> [!TIP]
> Também dá para usar `/aprovado jogador:@fulano` fora do tópico. Para ver todas as fichas esperando avaliação, use `/fila-pendente`.

---

## 📋 Lista de comandos

### Sistema de fichas

| Comando | Para que serve | Quem usa |
|---|---|---|
| `/configurar-fichas sistema` | Define canais, cargo aprovador e prazos. | Admin |
| `/configurar-fichas cargo-casa` | Liga uma Casa a um cargo do Discord. | Admin |
| `/configurar-fichas vaga-bencao` | Define quantas pessoas podem ter uma bênção (`-1` = sem limite, `0` = fechada). | Admin |
| `/vagas-bencaos` | Publica e mantém atualizado o quadro de vagas de bênçãos em uma postagem (fórum), tópico ou chat. | Admin |
| `/configurar-fichas status` | Mostra a configuração e atualiza o quadro de vagas. | Admin |
| `/configurar-fichas resetar` | Apaga o vínculo de um jogador. Pede confirmação. | Admin |
| `/configurar-fichas encerrar` | Arquiva um personagem (por morte em RP ou aposentadoria) e libera a vaga. | Admin |
| `/setup-servidor` | Cria ou liga os canais do sistema. | Admin |
| `/aprovado` | Aprova a ficha. | Cargo aprovador |
| `/reprovado` | Reprova a ficha. | Cargo aprovador |
| `/fila-pendente` | Lista as fichas esperando avaliação. | Cargo aprovador |
| `/reparar-sistema` | Refaz o quadro de vagas, ajusta os cargos e recria tópicos perdidos. | Admin |
| `/meu-personagem` | Mostra a ficha do próprio jogador. | Todos |

### Outros comandos do bot

| Comando | Para que serve |
|---|---|
| `/embed` | Publica uma mensagem bonita (embed) no canal. |
| `/autorole` | Cria um painel de botões onde as pessoas pegam ou tiram cargos. |
| `/definir-ticket` | Cria um painel de tickets de suporte. |
| `/analisar-ia` | Roda agora a análise de IA configurada no site. |

---

## 🛠️ Corrigir problemas com /gerenciar-ficha

Use estes comandos quando algo der errado ou precisar de ajuste manual.

| Situação | Comando |
|---|---|
| O jogador precisa mudar algo na ficha **já travada** | `/gerenciar-ficha desbloquear jogador:@fulano etapa:<Tudo/Atributos/...>` |
| Travar a ficha de novo | `/gerenciar-ficha bloquear jogador:@fulano` |
| Colocar alguém em uma Casa, **inclusive Casas indisponíveis** | `/gerenciar-ficha adicionar-vaga jogador:@fulano casa:<casa>` |
| Tirar alguém de uma vaga | `/gerenciar-ficha remover-vaga jogador:@fulano` |
| Mudar o jogador de Casa | `/gerenciar-ficha trocar-casa jogador:@fulano nova_casa:<casa>` |
| Mudar o número de vagas de uma Casa | `/gerenciar-ficha definir-vagas-casa casa:<casa> vagas:<número>` |
| Corrigir atributos | `/gerenciar-ficha editar-atributos` |
| Adicionar ou remover habilidades | `/gerenciar-ficha editar-habilidades` |
| Trocar ou tirar a bênção | `/gerenciar-ficha editar-bencao` |
| Editar os segredos | `/gerenciar-ficha editar-segredos` |
| Dar ou tirar o posto de Lorde Soberano | `/gerenciar-ficha editar-soberano` |

> [!NOTE]
> Quando você usa `adicionar-vaga` em uma **Casa indisponível**, o bot coloca o jogador na Casa e já abre o tópico privado. O jogador só pula a etapa de clicar no botão.

---

## 🌐 Como usar o site

**Endereço:** https://sete-bot.onrender.com

> [!NOTE]
> O site gratuito "dorme" quando ninguém usa. Se ele demorar para abrir, espere uns 30 segundos e recarregue a página.

### Entrar no site

Clique em **Entrar com Discord**. As áreas de Staff só aparecem para quem é **administrador** no servidor.

### Abas que todo mundo vê

| Aba | O que tem nela |
|---|---|
| **Mapa** | Mapa de Westeros e Essos. Clique numa região para ver as Casas. Use a lupa para pesquisar. |
| **Casas** | As Casas jogáveis. Clique numa Casa para ver a descrição, o lorde, as vagas em tempo real e os membros. |
| **Sistemas** | As regras do RP (dados, bônus, combate e outras), separadas em abas. |
| **História** | As crônicas do servidor. |

### Gestão de Jogadores (só admin)

Mostra **todos os jogadores com ficha pendente** e há quanto tempo cada um está esperando.

- Cartões em **vermelho** estão esperando há mais de 24 horas.
- Clique no **ID** para copiá-lo.
- Clique em **Abrir Tópico** para ir direto ao tópico do jogador.
- Use os filtros e a busca para achar alguém rápido.

### Configurações de RP (só admin)

Clique no botão de **Configurações de RP**. A janela tem 5 abas:

#### Aba Casas

- **Para criar** uma Casa, preencha o formulário e clique em **Salvar Casa**.
- **Para editar**, clique em **Editar** na lista lá embaixo. Use o filtro para achar a Casa.
- Campos importantes:
  - **Número de vagas**: `0` quer dizer sem limite.
  - **Cargo Discord da Casa**: escolha na lista. Esse cargo é entregue na aprovação.
  - **Descrição**: aparece na página da Casa. Todas as Casas já vêm com uma descrição baseada na Wiki de Gelo e Fogo.
  - **Casa soberana da região**: marque se ela governa a região.
  - **Casa jogável**: marque para ela aparecer nas petições.
  - **Indisponível em petições**: a Casa **não ganha botão**. Só entra alguém nela por `/gerenciar-ficha adicionar-vaga`.

#### Aba História

Escreva o título e o texto da História do servidor. Depois clique em **Salvar História**.

#### Aba Cargos

Ligue cada **título ou classe social** a um cargo do Discord. Aqui também fica o cargo de **Soberano/Soberana**.

#### Aba Bênçãos

Defina o limite de vagas de cada bênção:

| Valor | O que acontece |
|---|---|
| Vazio | Sem limite. |
| `0` | Bênção fechada. Ninguém pode escolher. |
| Um número | Esse é o limite máximo de pessoas. |

A lista mostra quantas pessoas já usam cada bênção.

#### Aba Opções Globais

> [!CAUTION]
> **Resetar todas as fichas** arquiva **todas** as fichas do servidor, zera as vagas, tira os cargos e fecha os tópicos. **Não dá para desfazer.**
>
> - Só a conta autorizada pelo dono do servidor pode usar este botão.
> - Para outras pessoas, o botão aparece bloqueado.
> - Para confirmar, é preciso marcar a caixa **e** digitar `RESETAR TODAS AS FICHAS`.

---

## ❓ Perguntas frequentes

**O quadro de vagas sumiu ou está com números errados.**
Use `/reparar-sistema` ou `/configurar-fichas status`.

**O bot não abriu o tópico do jogador.**
Confira se o bot tem permissão para **criar tópicos privados** e **gerenciar tópicos** no `chat_registro`. Depois use `/reparar-sistema`.

**Apareceu "O aplicativo não respondeu a tempo".**
O site estava dormindo. Espere uns segundos e tente de novo.

**O jogador quer trocar de Casa antes da aprovação.**
Use `/gerenciar-ficha trocar-casa`.

**O jogador aprovado precisa corrigir um atributo.**
Use `/gerenciar-ficha desbloquear etapa:Atributos`. Ele corrige, e depois você usa `/gerenciar-ficha bloquear`.

**Um jogador saiu do servidor.**
Se a ficha dele ainda não estava aprovada, o bot libera a vaga sozinho.

---

*Dúvidas que este guia não responde? Fale com a administração do servidor.* 🐉
