# ✉️ E-mail da VM — app leve de e-mail editorial para a VM do Muse

**Pioneiro: primeiro app leve de e-mail editorial para a VM do Muse que conhecemos (dez/2026).**

Um app de e-mail leve para rodar **dentro da VM do Muse**, feito para equipes de redação: somente contas **editoriais** configuráveis, nenhuma conta pessoal, e **nenhuma senha** no app, no código ou na tela.

> Descrição sugerida do repositório: *Pioneiro: primeiro app leve de e-mail editorial para a VM do Muse que conhecemos (dez/2026) — só contas editoriais, sem senha; sincronização automática pelo agente na sessão já logada do navegador interno.*

## Como funciona

- **Contas editoriais configuráveis por usuário** — vem com dois exemplos (`redacao.osulcatarinense@gmail.com` e `theradarledger@gmail.com`); troque ou adicione as da sua editora pelo botão “Adicionar conta editorial”. E-mail pessoal nunca entra.
- **Sincronização automática com o login do navegador interno** — o app fica sincronizado com a sessão já logada no **navegador interno do Muse** de cada usuário: o agente do Muse lê e envia **sozinho e automaticamente**, no intervalo configurável (5/15/30/60 min, padrão 15), e **manda as mensagens para o app sem clique**. Sem senha no app e **sem conector externo**.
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
4. Configure suas contas editoriais no app e faça login nelas **no navegador interno do Muse** (nunca no app). Pronto: a sincronização automática roda sozinha no intervalo escolhido e as mensagens chegam ao app sem clique.

Também funciona publicado como página estática (GitHub Pages), sem build: é só HTML/CSS/JS.

## Instrução para o agente do Muse de cada usuário

Ao instalar, o Muse deve deixar a sincronização automática ligada: em ciclo periódico (intervalo configurado no app, padrão 15 min), ler a fila do app (`window.EmailVM.obterFila()` ou o JSON exportado), executar leitura/envio **somente** na sessão já logada do navegador interno, nas contas editoriais configuradas, e entregar as mensagens ao app (`mensagens-agente.json` ao lado do app ou `window.EmailVM.entregarMensagens(json)`), concluindo cada pedido (`window.EmailVM.concluirPedido(id)`). Sem conector externo, sem senha no app. Se a sessão for de outra conta ou pedir senha/código, **parar sem ler nem enviar nada** e avisar o dono.

## Formato das mensagens (agente → app)

```json
{
  "mensagens": [
    {
      "id": "id-unico-da-mensagem",
      "contaId": "o-sul-catarinense",
      "pasta": "entrada",
      "de": "Nome do remetente",
      "deEmail": "remetente@exemplo.com",
      "para": "redacao.osulcatarinense@gmail.com",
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
assets/app.js       contas, pastas, busca, sincronização automática, fila do agente, importar/exportar
config.exemplo.json contas editoriais e sincronização automática de exemplo
LICENSE             MIT
```

## Licença

MIT — use, adapte e publique na sua VM. Sem garantia; confira as regras das suas contas editoriais antes de automatizar leitura/envio.
