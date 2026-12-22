"use strict";
/* E-mail da VM — app leve, sem senha.
   Na instalação/primeira abertura, o agente do Muse procura
   automaticamente todos os e-mails logados nos navegadores do Muse
   (sem ler senha/código) e entrega a lista ao app; o dono confirma
   quais contas sincronizar — nada sincroniza sem esse consentimento.
   Contas somente editoriais e configuráveis por usuário. Sincronização
   AUTOMÁTICA e periódica das contas confirmadas: o agente do Muse de
   cada usuário lê/envia na sessão já logada do navegador interno do
   Muse (sem senha no app, sem conector externo) e entrega as
   mensagens sozinho para este app — via arquivo mensagens-agente.json
   ao lado do app (importado automaticamente) ou via
   window.EmailVM.entregarMensagens(json). Pedidos entram sozinhos na
   fila do agente (window.EmailVM.obterFila()).
   Se a sessão pedir senha/código ou for de outra conta, o agente PARA
   sem ler nem enviar nada e avisa o dono. */

const CONTAS_PADRAO = [
  { id: "o-sul-catarinense", nome: "O Sul Catarinense", email: "redacao.osulcatarinense@gmail.com", confirmada: false },
  { id: "the-radar-ledger", nome: "The Radar Ledger", email: "theradarledger@gmail.com", confirmada: false }
];
const PASTAS = [
  ["entrada", "📥 Caixa de entrada"], ["enviados", "📤 Enviados"],
  ["arquivo", "🗄️ Arquivo"], ["spam", "🚫 Spam"], ["lixeira", "🗑️ Lixeira"]
];
const CHAVE = "email-vm-v1";

let estado = carregar();
let contaAtiva = estado.contas[0]?.id || null;
let pastaAtiva = "entrada";
let mensagemAberta = null;
let rascunho = null;

function carregar() {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE) || "null");
    if (bruto && Array.isArray(bruto.contas) && Array.isArray(bruto.mensagens)) {
      bruto.filaAgente = Array.isArray(bruto.filaAgente) ? bruto.filaAgente : [];
      bruto.descoberta = { pedidaEm: null, feitaEm: null, contasEncontradas: [],
        ...(bruto.descoberta || {}) };
      if (!Array.isArray(bruto.descoberta.contasEncontradas)) bruto.descoberta.contasEncontradas = [];
      // Conta antiga já com mensagens sincronizadas conta como confirmada;
      // exemplo nunca sincronizado aguarda descoberta + confirmação do dono.
      for (const c of bruto.contas) {
        if (c.confirmada === undefined)
          c.confirmada = bruto.mensagens.some((m) => m.contaId === c.id);
      }
      bruto.sync = { auto: true, intervaloMin: 15, ultimaEm: bruto.sincronizadoEm || null,
        proximaEm: null, estado: "aguardando", ...(bruto.sync || {}) };
      return bruto;
    }
  } catch (_) { /* estado novo abaixo */ }
  return { contas: CONTAS_PADRAO.slice(), mensagens: [], filaAgente: [], sincronizadoEm: null,
    descoberta: { pedidaEm: null, feitaEm: null, contasEncontradas: [] },
    sync: { auto: true, intervaloMin: 15, ultimaEm: null, proximaEm: null, estado: "aguardando" } };
}
function salvar() { localStorage.setItem(CHAVE, JSON.stringify(estado)); }
const $ = (id) => document.getElementById(id);
const escapar = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function naoLidos(contaId, pasta) {
  return estado.mensagens.filter((m) => m.contaId === contaId && m.pasta === pasta && !m.lida).length;
}

function renderContas() {
  $("lista-contas").innerHTML = estado.contas.map((c) => `
    <li><button type="button" data-conta="${escapar(c.id)}" class="${c.id === contaAtiva ? "ativo" : ""}">
      <span>${escapar(c.nome)}<br><small>${escapar(c.email)}${c.confirmada ? "" : " · aguardando sua confirmação"}</small></span>
      ${naoLidos(c.id, "entrada") ? `<span class="badge">${naoLidos(c.id, "entrada")}</span>` : ""}
    </button></li>`).join("");
  document.querySelectorAll("[data-conta]").forEach((b) =>
    b.addEventListener("click", () => { contaAtiva = b.dataset.conta; mensagemAberta = null; render(); }));
  $("campo-conta").innerHTML = estado.contas.filter((c) => c.confirmada).map((c) =>
    `<option value="${escapar(c.id)}">${escapar(c.nome)} — ${escapar(c.email)}</option>`).join("");
  renderDescoberta();
}

function renderPastas() {
  $("lista-pastas").innerHTML = PASTAS.map(([id, rotulo]) => `
    <li><button type="button" data-pasta="${id}" class="${id === pastaAtiva ? "ativo" : ""}">
      <span>${rotulo}</span>${naoLidos(contaAtiva, id) ? `<span class="badge">${naoLidos(contaAtiva, id)}</span>` : ""}
    </button></li>`).join("");
  document.querySelectorAll("[data-pasta]").forEach((b) =>
    b.addEventListener("click", () => { pastaAtiva = b.dataset.pasta; mensagemAberta = null; render(); }));
}

function filtradas() {
  const q = $("busca").value.trim().toLowerCase();
  return estado.mensagens
    .filter((m) => m.contaId === contaAtiva && m.pasta === pastaAtiva)
    .filter((m) => !$("so-nao-lidos").checked || !m.lida)
    .filter((m) => !q || [m.de, m.assunto, m.texto].join(" ").toLowerCase().includes(q))
    .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")));
}

function renderMensagens() {
  const lista = filtradas();
  const s = estado.sync;
  $("status").textContent = s.ultimaEm
    ? `${lista.length} mensagem(ns) · última sincronização automática: ${s.ultimaEm}` +
      (s.auto ? ` · próxima em até ${s.intervaloMin} min` : " · automática desligada")
    : "Ainda não sincronizou: a sincronização automática roda sozinha pelo agente do Muse na sessão logada do navegador interno. Nenhuma mensagem é inventada aqui.";
  renderSync();
  $("lista-mensagens").innerHTML = lista.length ? lista.map((m) => `
    <li><button type="button" class="mensagem ${m.lida ? "" : "nao-lida"}" data-msg="${escapar(m.id)}">
      <span class="assunto">${m.estrela ? "★ " : ""}${escapar(m.assunto || "(sem assunto)")}</span>
      <small>${escapar(m.de || "")} · ${escapar(m.data || "")}</small>
      <small>${escapar((m.texto || "").slice(0, 110))}</small>
    </button></li>`).join("")
    : `<li class="nota">Nada nesta pasta com os filtros atuais.</li>`;
  document.querySelectorAll("[data-msg]").forEach((b) =>
    b.addEventListener("click", () => abrir(b.dataset.msg)));
}

function abrir(id) {
  const m = estado.mensagens.find((x) => x.id === id);
  if (!m) return;
  mensagemAberta = id;
  m.lida = true; salvar();
  $("leitura").className = "cartao";
  $("leitura").innerHTML = `
    <h2>${escapar(m.assunto || "(sem assunto)")}</h2>
    <p class="meta">De: ${escapar(m.de || "")}<br>Para: ${escapar(m.para || "")}<br>Data: ${escapar(m.data || "")}</p>
    <pre>${escapar(m.texto || "")}</pre>
    <div class="acoes">
      <button type="button" id="btn-estrela">${m.estrela ? "★ Desmarcar" : "☆ Estrela"}</button>
      <button type="button" id="btn-arquivar">Arquivar</button>
      <button type="button" id="btn-lixeira">Lixeira</button>
      <button type="button" id="btn-responder" class="primario">Responder</button>
    </div>`;
  $("btn-estrela").onclick = () => { m.estrela = !m.estrela; salvar(); abrir(id); renderMensagens(); };
  $("btn-arquivar").onclick = () => mover(m, "arquivo");
  $("btn-lixeira").onclick = () => mover(m, "lixeira");
  $("btn-responder").onclick = () => escrever({
    contaId: m.contaId, para: m.deEmail || "",
    assunto: (m.assunto || "").startsWith("Re:") ? m.assunto : `Re: ${m.assunto || ""}`,
    texto: `\n\n— Em resposta a ${m.de || ""} (${m.data || ""}):\n> ${(m.texto || "").split("\n").join("\n> ")}`
  });
  renderContas(); renderPastas(); renderMensagens();
}
function mover(m, pasta) { m.pasta = pasta; salvar(); mensagemAberta = null; render(); }

function render() { renderContas(); renderPastas(); renderMensagens(); }

function enfileirar(pedido) {
  estado.filaAgente.push({ id: `pedido-${Date.now()}`, criadoEm: new Date().toISOString(), ...pedido });
  salvar();
  $("status").textContent = "Pedido na fila automática do agente: ele executa sozinho na sessão logada do navegador interno.";
}

/* ---- Descoberta automática das contas logadas nos navegadores ---- */
const INSTRUCAO_DESCOBERTA = "Descoberta de contas (instalação/primeira abertura): varrer as sessões logadas dos navegadores do Muse e listar TODAS as contas de e-mail logadas encontradas (e-mail, nome exibido, provedor e em qual navegador/sessão), SEM ler senha, código ou conteúdo de mensagens. Não sincronizar, ler nem enviar nada ainda: entregar só a lista ao app (arquivo contas-descobertas.json ao lado do app ou window.EmailVM.entregarContasDescobertas) em JSON {contasEncontradas:[{email,nome,provedor,origem}]} para o dono confirmar quais contas são dele e devem sincronizar. Se alguma sessão pedir senha/código, pular essa conta e avisar, sem tentar entrar.";

function pedirDescoberta(motivo) {
  if (!estado.filaAgente.some((p) => p.tipo === "descobrir-contas")) {
    estado.filaAgente.push({ id: `pedido-${Date.now()}`, criadoEm: new Date().toISOString(),
      tipo: "descobrir-contas", motivo, instrucao: INSTRUCAO_DESCOBERTA });
  }
  estado.descoberta.pedidaEm = new Date().toLocaleString("pt-BR");
  salvar(); renderDescoberta();
}

function entregarContasDescobertas(dados) {
  const lista = Array.isArray(dados) ? dados : dados?.contasEncontradas;
  if (!Array.isArray(lista)) return 0;
  const validas = lista.filter((c) => c && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email || ""));
  const porEmail = new Map(estado.descoberta.contasEncontradas.map((c) => [c.email.toLowerCase(), c]));
  for (const c of validas) {
    const chave = c.email.toLowerCase();
    const anterior = porEmail.get(chave);
    porEmail.set(chave, { email: c.email, nome: c.nome || anterior?.nome || c.email,
      provedor: c.provedor || anterior?.provedor || "", origem: c.origem || anterior?.origem || "",
      confirmada: anterior?.confirmada || estado.contas.some((x) => x.email.toLowerCase() === chave && x.confirmada) });
  }
  estado.descoberta.contasEncontradas = [...porEmail.values()];
  estado.descoberta.feitaEm = new Date().toLocaleString("pt-BR");
  estado.filaAgente = estado.filaAgente.filter((p) => p.tipo !== "descobrir-contas");
  salvar(); renderDescoberta();
  return validas.length;
}

function confirmarContas(emails) {
  const escolhidas = new Set((emails || []).map((e) => String(e).toLowerCase()));
  let confirmadas = 0;
  for (const encontrada of estado.descoberta.contasEncontradas) {
    if (!escolhidas.has(encontrada.email.toLowerCase())) continue;
    encontrada.confirmada = true;
    const existente = estado.contas.find((c) => c.email.toLowerCase() === encontrada.email.toLowerCase());
    if (existente) { existente.confirmada = true; }
    else estado.contas.push({ id: encontrada.email.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      nome: encontrada.nome || encontrada.email, email: encontrada.email, confirmada: true });
    confirmadas++;
  }
  // Conta de exemplo confirmada manualmente na lista também entra.
  for (const c of estado.contas) if (escolhidas.has(c.email.toLowerCase()) && !c.confirmada) { c.confirmada = true; confirmadas++; }
  salvar(); render();
  if (confirmadas && estado.sync.auto) { pedirSync("contas confirmadas pelo dono"); importarDoAgente(); }
  return confirmadas;
}

function renderDescoberta() {
  const lista = $("lista-descobertas"), estadoEl = $("descoberta-estado"), btn = $("btn-confirmar-contas");
  if (!lista || !estadoEl) return;
  const d = estado.descoberta;
  const pendentes = d.contasEncontradas.filter((c) => !c.confirmada);
  estadoEl.textContent = d.feitaEm
    ? `Procura feita em ${d.feitaEm}: ${d.contasEncontradas.length} conta(s) logada(s) encontrada(s)` +
      (pendentes.length ? `, ${pendentes.length} aguardando sua confirmação.` : ", todas confirmadas.")
    : d.pedidaEm
      ? "Procurando automaticamente os e-mails logados nos navegadores do Muse… a lista aparece aqui para você confirmar."
      : "A procura automática roda na primeira abertura.";
  lista.innerHTML = d.contasEncontradas.map((c) => `
    <li><label class="filtro"><input type="checkbox" data-descoberta="${escapar(c.email)}"
      ${c.confirmada ? "checked disabled" : ""}> ${escapar(c.nome)}<br>
      <small>${escapar(c.email)}${c.provedor ? ` · ${escapar(c.provedor)}` : ""}${c.origem ? ` · ${escapar(c.origem)}` : ""}${c.confirmada ? " · sincronizando" : ""}</small></label></li>`).join("");
  if (btn) btn.hidden = !pendentes.length;
}

/* ---- Sincronização automática com o login do navegador interno ---- */
const INSTRUCAO_SYNC = "Sincronizar automaticamente SOMENTE as contas confirmadas pelo dono: ler caixa de entrada e enviados de cada uma na sessão já logada do navegador interno do Muse, sem conector externo e sem senha no app. Conta encontrada mas não confirmada não é lida nem sincronizada. Se a sessão for de outra conta ou pedir senha/código, PARAR sem ler nem enviar nada e avisar o dono. Entregar as mensagens sozinho ao app de e-mail (arquivo mensagens-agente.json ao lado do app ou window.EmailVM.entregarMensagens) em JSON {mensagens:[{id,contaId,pasta,de,deEmail,para,assunto,texto,data,lida}]} e executar os envios pendentes da fila exatamente como confirmados.";

function renderSync() {
  const s = estado.sync;
  const el = $("sync-estado");
  if (el) el.textContent =
    `Automática: ${s.auto ? `ligada, a cada ${s.intervaloMin} min` : "desligada"} · ` +
    `última: ${s.ultimaEm || "nunca"} · estado: ${s.estado}` +
    (estado.filaAgente.length ? ` · ${estado.filaAgente.length} pedido(s) na fila do agente` : "");
  const auto = $("sync-auto"), intervalo = $("sync-intervalo"), livre = $("sync-intervalo-livre");
  if (auto) auto.checked = !!s.auto;
  if (intervalo?.options && [...intervalo.options].some((o) => o.value === String(s.intervaloMin)))
    intervalo.value = String(s.intervaloMin);
  if (livre && document.activeElement !== livre) livre.value = String(s.intervaloMin);
}

function pedirSync(motivo) {
  // Um pedido de sincronização pendente por vez: a fila não incha sozinha.
  if (!estado.filaAgente.some((p) => p.tipo === "sincronizar")) {
    estado.filaAgente.push({ id: `pedido-${Date.now()}`, criadoEm: new Date().toISOString(),
      tipo: "sincronizar", motivo, contas: estado.contas.filter((c) => c.confirmada).map((c) => c.email),
      intervaloMin: estado.sync.intervaloMin, instrucao: INSTRUCAO_SYNC });
  }
  estado.sync.estado = "aguardando o agente";
  estado.sync.proximaEm = new Date(Date.now() + estado.sync.intervaloMin * 60000).toLocaleString("pt-BR");
  salvar(); renderSync();
}

function entregarMensagens(dados) {
  const novas = Array.isArray(dados) ? dados : dados?.mensagens;
  if (!Array.isArray(novas)) return 0;
  const ids = new Set(estado.mensagens.map((m) => m.id));
  let adicionadas = 0;
  for (const m of novas) {
    if (!m.id || ids.has(m.id)) continue;
    estado.mensagens.push({ pasta: "entrada", lida: false, estrela: false, ...m });
    adicionadas++;
  }
  estado.sincronizadoEm = estado.sync.ultimaEm = new Date().toLocaleString("pt-BR");
  estado.sync.estado = "sincronizado";
  estado.filaAgente = estado.filaAgente.filter((p) => p.tipo !== "sincronizar");
  salvar(); render();
  return adicionadas;
}

async function importarDoAgente() {
  // O agente do Muse grava contas-descobertas.json e mensagens-agente.json
  // ao lado do app; o app importa sozinho, sem clique.
  try {
    const r = await fetch("contas-descobertas.json", { cache: "no-store" });
    if (r.ok) entregarContasDescobertas(await r.json());
  } catch (_) { /* descoberta ainda não entregue */ }
  try {
    const r = await fetch("mensagens-agente.json", { cache: "no-store" });
    if (r.ok) entregarMensagens(await r.json());
  } catch (_) { /* sem arquivo ainda: estado honesto permanece */ }
}

let temporizadorSync = null;
function agendarSync() {
  clearInterval(temporizadorSync);
  if (!estado.sync.auto) { renderSync(); return; }
  const ms = Math.max(1, estado.sync.intervaloMin) * 60000;
  temporizadorSync = setInterval(() => { pedirSync("automático"); importarDoAgente(); }, ms);
  renderSync();
}

$("btn-sync").addEventListener("click", () => { pedirSync("manual"); importarDoAgente();
  $("status").textContent = "Sincronização pedida ao agente; ela também roda sozinha no intervalo configurado."; });
$("sync-auto").addEventListener("change", (ev) => {
  estado.sync.auto = ev.target.checked; salvar(); agendarSync();
  if (estado.sync.auto) { pedirSync("automática ligada"); importarDoAgente(); }
});
function definirIntervalo(minutos) {
  const valor = Math.min(1440, Math.max(1, Math.round(Number(minutos) || 15)));
  estado.sync.intervaloMin = valor;
  salvar(); agendarSync(); renderSync();
  return valor;
}
$("sync-intervalo").addEventListener("change", (ev) => definirIntervalo(ev.target.value));
$("sync-intervalo-livre").addEventListener("change", (ev) => definirIntervalo(ev.target.value));

/* Ponte para o agente do Muse de cada usuário (sem senha, sem conector). */
window.EmailVM = {
  obterFila: () => estado.filaAgente.slice(),
  contasEditoriais: () => estado.contas.map((c) => ({ ...c })),
  contasConfirmadas: () => estado.contas.filter((c) => c.confirmada).map((c) => ({ ...c })),
  contasEncontradas: () => estado.descoberta.contasEncontradas.map((c) => ({ ...c })),
  entregarContasDescobertas,
  confirmarContas,
  pedirDescoberta: () => pedirDescoberta("pedida pelo agente"),
  definirIntervaloSync: definirIntervalo,
  entregarMensagens,
  concluirPedido: (id) => { estado.filaAgente = estado.filaAgente.filter((p) => p.id !== id); salvar(); renderSync(); },
  estadoSync: () => ({ ...estado.sync })
};

$("btn-add-conta").addEventListener("click", () => {
  const email = prompt("E-mail editorial (nunca pessoal):");
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return;
  const nome = prompt("Nome da editora/projeto:", email) || email;
  estado.contas.push({ id: email.toLowerCase().replace(/[^a-z0-9]+/g, "-"), nome, email, confirmada: true });
  salvar(); render();
});

function escrever(pre = {}) {
  $("titulo-escrever").textContent = pre.assunto ? "Responder" : "Nova mensagem";
  $("campo-conta").value = pre.contaId || contaAtiva;
  $("campo-para").value = pre.para || "";
  $("campo-assunto").value = pre.assunto || "";
  $("campo-texto").value = pre.texto || "";
  $("dlg-escrever").showModal();
}
$("btn-novo").addEventListener("click", () => escrever());

$("form-escrever").addEventListener("submit", (ev) => {
  if (ev.submitter?.value !== "revisar") return;
  ev.preventDefault();
  const conta = estado.contas.find((c) => c.id === $("campo-conta").value);
  rascunho = { tipo: "enviar", conta: conta?.email, para: $("campo-para").value.trim(),
    assunto: $("campo-assunto").value.trim(), texto: $("campo-texto").value };
  $("confirmacao-texto").textContent =
    `De: ${rascunho.conta}\nPara: ${rascunho.para}\nAssunto: ${rascunho.assunto}\n\n${rascunho.texto}`;
  $("dlg-escrever").close();
  $("dlg-confirmar").showModal();
});
$("btn-voltar").addEventListener("click", () => { $("dlg-confirmar").close(); $("dlg-escrever").showModal(); });
$("btn-confirmar-envio").addEventListener("click", () => {
  if (rascunho) enfileirar({ ...rascunho,
    instrucao: "Enviar exatamente este texto, da conta editorial indicada, na sessão já logada. Se pedir senha ou a sessão for de outra conta, parar e avisar." });
  rascunho = null;
  $("dlg-confirmar").close();
});

$("btn-exportar-fila").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ filaAgente: estado.filaAgente }, null, 2)],
    { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "fila-agente-email-vm.json"; a.click();
  URL.revokeObjectURL(a.href);
});

$("importar").addEventListener("change", async (ev) => {
  const arquivo = ev.target.files[0];
  if (!arquivo) return;
  try {
    const adicionadas = entregarMensagens(JSON.parse(await arquivo.text()));
    $("status").textContent = `Importadas ${adicionadas} mensagem(ns) devolvidas pelo agente.`;
  } catch (_) {
    $("status").textContent = "Arquivo inválido: esperado JSON {mensagens:[...]} devolvido pelo agente.";
  }
  ev.target.value = "";
});

$("btn-descobrir").addEventListener("click", () => { pedirDescoberta("manual"); importarDoAgente(); });
$("btn-confirmar-contas").addEventListener("click", () => {
  const selecionadas = [...document.querySelectorAll("[data-descoberta]:checked:not(:disabled)")]
    .map((el) => el.dataset.descoberta);
  if (!selecionadas.length) { $("descoberta-estado").textContent = "Selecione ao menos uma conta encontrada para confirmar."; return; }
  confirmarContas(selecionadas);
});

$("busca").addEventListener("input", renderMensagens);
$("so-nao-lidos").addEventListener("change", renderMensagens);
render();
agendarSync();
// Instalação/primeira abertura: procura automática das contas logadas.
if (!estado.descoberta.feitaEm && !estado.descoberta.pedidaEm) pedirDescoberta("primeira abertura");
importarDoAgente();
if (estado.sync.auto && estado.contas.some((c) => c.confirmada)) pedirSync("abertura do app");
