# ✉️ E-mail da VM — app leve de e-mail editorial para a VM do Muse

**Pioneiro: primeiro app leve de e-mail editorial para a VM do Muse que conhecemos (dez/2026).**

Um app de e-mail leve para rodar **dentro da VM do Muse**, feito para equipes de redação: somente contas **editoriais** configuráveis, nenhuma conta pessoal, e **nenhuma senha** no app, no código ou na tela.

> Descrição sugerida do repositório: *Pioneiro: primeiro app leve de e-mail editorial para a VM do Muse que conhecemos (dez/2026) — descobre automaticamente os e-mails logados nos navegadores do Muse, o dono confirma quais sincronizar; só contas editoriais, sem senha.*

## Como funciona

> **Nada embutido:** nenhum login, conta ou dado de quem publicou vem no app. Todas as contas, dados e configurações são inseridos pela equipe que usará o projeto, no uso.

- **Descoberta automática na instalação** — quando o usuário instala/abre o app na VM do Muse dele, o agente do Muse **procura automaticamente todos os e-mails logados nos navegadores do Muse** (sessões já logadas do navegador interno), **sem ler senha ou código**, e lista as contas encontradas no app. **Nada sincroniza antes da confirmação**: o dono marca quais contas são dele e devem entrar — consentimento dele, contas dele — e só as **confirmadas** passam a sincronizar automaticamente. Conta encontrada e não confirmada nunca é lida.
- **Contas editoriais configuráveis por usuário** — vem com dois exemplos (`redacao@exemplo.com` e `contato@exemplo.com`, aguardando confirmação); troque ou adicione as da sua editora pelo botão “Adicionar conta editorial”. E-mail pessoal nunca entra.
- **Sincronização automática com o login do navegador interno** — das contas confirmadas, o agente do Muse lê e envia **sozinho e automaticamente**, no intervalo editável pelo usuário na interface (presets 5/15/30/60 min ou campo livre em minutos, de 1 a 1440; padrão 15 — o tempo escolhido fica salvo e é respeitado pelo agente), e **manda as mensagens para o app sem clique**. Sem senha no app e **sem conector externo**.
- **Sem senha, nunca** — o app não pede, não guarda e não exibe senha ou código. Quem lê e envia é o **agente do Muse**, na sessão do navegador interno que já está logada nas contas editoriais.
- **Fila automática do agente** — sincronizações periódicas e cada envio confirmado entram sozinhos numa fila local (um pedido de sincronização pendente por vez, sem inchar). O agente executa na sessão logada e entrega as mensagens ao app gravando `mensagens-agente.json` ao lado do app — importado automaticamente — ou chamando `window.EmailVM.entregarMensagens(json)`. A fila também é exportável em JSON (`fila-agente-email-vm.json`) e legível via `window.EmailVM.obterFila()`.
- **Estado visível** — o app mostra se a sincronização automática está ligada, o intervalo, a **última sincronização**, o estado atual e quantos pedidos aguardam o agente.
- **Responder com confirmação** — escrever/responder mostra o texto exato (de, para, assunto, corpo) e só enfileira o envio após a confirmação; o agente então envia sozinho.
- **Pastas e organização** — caixa de entrada, enviados, arquivo, spam e lixeira; busca por remetente/assunto/texto; filtro “somente não lidos”; estrela; arquivar/mover para lixeira. Tudo local, no navegador da VM (`localStorage`).
- **Honesto por padrão** — antes da primeira sincronização o app diz que ainda não sincronizou; nenhuma mensagem de exemplo é inventada.

## Instalar na VM do Muse

1. Baixe este repositório (Code → Download ZIP) ou clone:
   ```sh
   git clone https://github.com/<sua-conta>/email-vm.git
   ```
2. Coloque a pasta dentro da sua VM do Muse (por exemplo em `~/workspace/email-vm/`) e peça ao Muse: *“instale o app de e-mail da VM a partir desta pasta, só com as contas editoriais”*.
3. Ou sirva localmente para testar:
   ```sh
   cd email-vm && python3 -m http.server 8080
   # abra http://localhost:8080
   ```
4. Abra o app: na primeira abertura ele pede ao agente a **procura automática dos e-mails logados nos navegadores do Muse**. Confira a lista de contas encontradas, marque as suas contas editoriais e confirme — a sincronização automática das confirmadas roda sozinha no intervalo escolhido e as mensagens chegam ao app sem clique. Login só **no navegador interno do Muse** (nunca no app).

Também funciona publicado como página estática (GitHub Pages), sem build: é só HTML/CSS/JS.

## Instrução para o agente do Muse de cada usuário

Na instalação/primeira abertura, o agente atende o pedido `descobrir-contas` da fila: varre as sessões logadas dos navegadores do Muse, lista **todas** as contas de e-mail logadas (e-mail, nome exibido, provedor, origem), **sem ler senha, código ou conteúdo de mensagens**, e entrega só a lista ao app (`contas-descobertas.json` ao lado do app — ignorado pelo git, nunca vai ao repositório — ou `window.EmailVM.entregarContasDescobertas(json)`). Se alguma sessão pedir senha/código, pular essa conta e avisar, sem tentar entrar. O dono confirma no app quais contas sincronizar; **conta não confirmada nunca é lida nem sincronizada**.

Depois da confirmação, deixar a sincronização automática ligada: em ciclo periódico (intervalo editável pelo usuário no app — presets ou minutos livres, padrão 15 min, salvo e respeitado), ler a fila do app (`window.EmailVM.obterFila()` ou o JSON exportado), executar leitura/envio **somente** na sessão já logada do navegador interno, **somente nas contas confirmadas pelo dono**, e entregar as mensagens ao app (`mensagens-agente.json` ao lado do app ou `window.EmailVM.entregarMensagens(json)`), concluindo cada pedido (`window.EmailVM.concluirPedido(id)`). Sem conector externo, sem senha no app. Se a sessão for de outra conta ou pedir senha/código, **parar sem ler nem enviar nada** e avisar o dono.

## Formato das contas descobertas (agente → app)

```json
{
  "contasEncontradas": [
    { "email": "redacao@exemplo.com", "nome": "Redação Exemplo",
      "provedor": "Gmail", "origem": "navegador interno do Muse" }
  ]
}
```

## Formato das mensagens (agente → app)

```json
{
  "mensagens": [
    {
      "id": "id-unico-da-mensagem",
      "contaId": "projeto-a",
      "pasta": "entrada",
      "de": "Nome do remetente",
      "deEmail": "remetente@exemplo.com",
      "para": "redacao@exemplo.com",
      "assunto": "Assunto",
      "texto": "Corpo em texto puro",
      "data": "2026-12-22 17:30",
      "lida": false
    }
  ]
}
```

Regra de segurança do agente: se a sessão do navegador for de outra conta ou pedir senha/código, **parar sem ler nem enviar nada** e avisar o dono.

## Estrutura

```
index.html          interface do app
assets/style.css    estilos (tema escuro, responsivo)
assets/app.js       descoberta automática de contas logadas, confirmação do dono, pastas, busca, sincronização automática, fila do agente
config.exemplo.json contas editoriais, descoberta automática e sincronização de exemplo
LICENSE             MIT
```

## Licença

MIT — use, adapte e publique na sua VM. Sem garantia; confira as regras das suas contas editoriais antes de automatizar leitura/envio.
