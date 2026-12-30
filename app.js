"use strict";
const G = window.Gerador, D = window.DADOS.jogos, $ = (id) => document.getElementById(id);
const CHAVE = "palpite-em-familia";
const real = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const inteiro = (v) => Math.round(v).toLocaleString("pt-BR");
const dois = (n) => String(n).padStart(2, "0");
const pct = (v, casas = 0) => (v * 100).toLocaleString("pt-BR", { maximumFractionDigits: casas }) + "%";
const milhoes = (v) => v >= 1e9 ? `R$ ${(v / 1e9).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} ${v >= 2e9 ? "bilhões" : "bilhão"}`
  : v >= 1e6 ? `R$ ${(v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${v >= 2e6 ? "milhões" : "milhão"}` : real(v);
const umEm = (x) => x <= 1.0000001 ? "100%" : x < 10 ? `1 em ${x.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}` : `1 em ${inteiro(x)}`;
const BASES = [["ganhou", "Só concursos com ganhador"], ["todos", "Todos os concursos"]];
const NIVEIS = [["pouco", "Pouco"], ["medio", "Médio"], ["muito", "Muito"]];

const EXPLICA = { pouco: "Quase um sorteio comum, com um empurrãozinho para os que mais saíram.",
  medio: "Os que mais saíram aparecem mais, mas os outros ainda entram.",
  muito: "Os jogos se concentram nos que mais saíram e ficam parecidos entre si." };
const ROTA = { megasena: "mega-sena", quina: "quina", lotofacil: "lotofacil" };

let est = { jogo: "megasena", porJogo: {} };
try { const s = JSON.parse(localStorage.getItem(CHAVE)); if (s && G.JOGOS[s.jogo] && s.porJogo) est = s; } catch { /* começa do zero */ }
function valido(id, s) { // o que veio do aparelho só entra se fizer sentido
  const j = G.JOGOS[id], ok = s && typeof s === "object" ? s : {};
  const int = (v, a, b, p) => (Number.isInteger(v) && v >= a && v <= b ? v : p);
  const lista = Array.isArray(ok.jogos) ? ok.jogos.filter((g) => Array.isArray(g) && g.length >= j.k && g.length <= j.max && g.every((x) => Number.isInteger(x) && x >= 1 && x <= j.total)).slice(0, 100) : [];
  return { qtd: int(ok.qtd, 5, 100, 10), n: int(ok.n, j.k, j.max, j.k), base: BASES.some((b) => b[0] === ok.base) ? ok.base : "ganhou",
    nivel: G.FORCA[ok.nivel] ? ok.nivel : "medio", jogos: lista, feitos: Array.isArray(ok.feitos) ? ok.feitos.filter((i) => Number.isInteger(i) && i >= 0 && i < lista.length) : [],
    visto: int(ok.visto, 0, Math.max(0, lista.length - 1), 0), cobrir: int(ok.cobrir, j.k, j.total, j.total) };
}
for (const id in G.JOGOS) est.porJogo[id] = valido(id, est.porJogo[id]);
const J = () => G.JOGOS[est.jogo], S = () => est.porJogo[est.jogo], E = () => D[est.jogo][S().base];
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(est)); } catch { /* navegação privada */ } };

function avisar(t) { const a = $("aviso"); a.textContent = t; a.classList.add("on"); clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove("on"), 2600); }
function no(tag, props = {}, ...filhos) { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; }
function data(d) { const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(d || ""); return m ? new Date(+m[3], m[2] - 1, +m[1]) : null; }
function proximo(id) { // null só quando a data guardada já passou e a CAIXA ainda não informou a nova
  const p = D[id].proximo, d = data(p && p.data), h = new Date(); h.setHours(0, 0, 0, 0);
  return d && d >= h ? p : null;
}
function quando(t) {
  const d = data(t), h = new Date(); h.setHours(0, 0, 0, 0);
  const dias = Math.round((d - h) / 864e5);
  return (dias === 0 ? "hoje" : dias === 1 ? "amanhã" : ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][d.getDay()]) + ", " + t.slice(0, 5);
}

function abas() {
  $("abas").replaceChildren(...Object.entries(G.JOGOS).map(([id, j]) => {
    const p = proximo(id), b = no("button", { type: "button" }, no("b", { textContent: j.nome }));
    b.dataset.id = id; b.setAttribute("aria-pressed", id === est.jogo);
    if (p && p.premio) b.append(no("strong", { textContent: milhoes(p.premio) }));
    b.append(no("small", { textContent: "Próximo sorteio:" }), no("small", { className: "dia", textContent: p ? quando(p.data) : "aguardando a CAIXA" }));
    b.onclick = () => { est.jogo = id; guardar(); tudo(); };
    return b;
  }));
}
function opcoes(alvo, itens, atual, escolher) {
  alvo.replaceChildren(...itens.map(([v, t]) => {
    const b = no("button", { type: "button", textContent: t, onclick: () => { escolher(v); guardar(); tudo(); const i = itens.findIndex((x) => x[0] === v); alvo.children[i].focus(); } });
    b.setAttribute("aria-pressed", v === atual); return b;
  }));
}
function painel() {
  const j = J(), s = S(), mult = G.comb(s.n, j.k), preco = G.precoAposta(j, s.n);
  $("qtd").textContent = s.qtd; $("menos").disabled = s.qtd <= 5; $("mais").disabled = s.qtd >= 100;
  opcoes($("tamanhos"), Array.from({ length: j.max - j.k + 1 }, (_, i) => [j.k + i, String(j.k + i)]), s.n, (v) => { s.n = v; });
  $("ajudaTamanho").textContent = mult === 1 ? `Jogo normal, ${real(preco)} cada.` : `${real(preco)} cada. Vale por ${inteiro(mult)} jogos normais.`;
  opcoes($("bases"), BASES, s.base, (v) => { s.base = v; });
  opcoes($("niveis"), NIVEIS, s.nivel, (v) => { s.nivel = v; });
  $("ajudaNivel").textContent = EXPLICA[s.nivel];
  $("custo").textContent = real(preco * s.qtd);
  $("chance").textContent = (mult > 1 ? "até " : "") + umEm(G.combinacoes(j) / (mult * s.qtd));
  $("gerar").textContent = `Gerar ${s.qtd} jogos`;
}
const RISCOS = ["M12 82 L22 16 L34 84 L46 14 L58 86 L70 15 L80 83 L89 20", "M14 14 L88 22 L12 34 L87 45 L14 57 L88 68 L13 79 L86 88", "M10 74 L24 13 L32 87 L48 12 L55 85 L72 17 L78 88 L90 26"];
function volante() {
  const j = J(), s = S(), f = E().freq, min = Math.min(...f), max = Math.max(...f), jogo = s.jogos[s.visto];
  $("volTitulo").textContent = jogo ? `Jogo ${s.visto + 1} no volante` : `Volante da ${j.nome}`;
  $("volLegenda").textContent = `Quanto mais escuro o quadrinho, mais vezes o número saiu ${s.base === "ganhou" ? `nos ${inteiro(E().n)} concursos com ganhador` : `nos ${inteiro(E().n)} concursos`}.`;
  $("grade").style.setProperty("--col", j.colunas);
  $("grade").replaceChildren(...f.map((q, i) => {
    const n = i + 1, c = no("div", { className: "cel", title: `${dois(n)} saiu ${inteiro(q)} vezes` }, no("span", { textContent: dois(n) }));
    c.style.setProperty("--calor", (0.02 + 0.46 * (q - min) / (max - min || 1)).toFixed(3));
    const pos = jogo ? jogo.indexOf(n) : -1;
    if (pos >= 0) {
      c.classList.add("marcado"); c.style.setProperty("--d", pos * 0.09 + "s");
      c.insertAdjacentHTML("afterbegin", `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="${RISCOS[n % 3]}"/></svg>`);
    }
    return c;
  }));
}
function resultado() {
  const s = S(), j = J(); $("resultado").hidden = !s.jogos.length;
  if (!s.jogos.length) return;
  const n = s.jogos[0].length, total = G.precoAposta(j, n) * s.jogos.length;
  $("resTitulo").textContent = `${s.jogos.length} jogos de ${n} números`;
  $("resResumo").textContent = `${j.nome}, total ${real(total)}` + (s.feitos.length ? `. ${s.feitos.length} já apostado${s.feitos.length > 1 ? "s" : ""}.` : "");
  $("jogos").replaceChildren(...s.jogos.map((g, i) => {
    const feito = s.feitos.includes(i);
    const ver = no("button", { type: "button", className: "ver", onclick: () => { s.visto = i; guardar(); volante(); marcarVisto(); if (matchMedia("(max-width:820px)").matches) $("volante").scrollIntoView({ block: "center" }); } },
      no("small", { textContent: `Jogo ${i + 1}` }), no("span", { className: "dezenas" }, ...g.map((x) => no("span", { textContent: dois(x) }))));
    const cx = no("input", { type: "checkbox", checked: feito, onchange: () => { s.feitos = cx.checked ? [...s.feitos, i] : s.feitos.filter((x) => x !== i); guardar(); resultado(); $("jogos").children[i].querySelector("input").focus(); } });
    return no("li", { className: (feito ? "feito " : "") + (n > 8 ? "longo" : "") }, ver, no("label", {}, cx, no("span", { textContent: "Apostei" })));
  }));
  marcarVisto();
}
function marcarVisto() { [...$("jogos").children].forEach((li, i) => li.classList.toggle("visto", i === S().visto)); }

function tempo(seg) {
  const u = [[31557600, "ano", "anos"], [86400, "dia", "dias"], [3600, "hora", "horas"], [60, "minuto", "minutos"], [1, "segundo", "segundos"]].find((x) => seg >= x[0]);
  if (seg >= 31557600 && seg < 315576000) { // "1 ano e 7 meses"
    const m = Math.round(seg / 2629800), a = Math.floor(m / 12), r = m % 12;
    return `${a} ano${a > 1 ? "s" : ""}` + (r ? ` e ${r} ${r > 1 ? "meses" : "mês"}` : "");
  }
  const v = seg / u[0], t = v < 10 ? Math.round(v * 10) / 10 : Math.round(v);
  return `${t.toLocaleString("pt-BR")} ${t < 2 ? u[1] : u[2]}`;
}
function cobrir() {
  const j = J(), s = S(), n = s.cobrir, c = G.cobertura(j, n), tudo_ = n === j.total, p = proximo(est.jogo);
  $("cobIntro").textContent = `Escolha quantos dos números mais sorteados você quer fechar, dos ${j.k} primeiros até os ${j.total} do volante.`;
  const f = $("faixa"); f.min = j.k; f.max = j.total; f.value = n;
  $("cobRotulo").textContent = tudo_ ? `Todos os ${n} números: cobre qualquer resultado` : `Os ${n} números mais sorteados`;
  $("cobJogos").textContent = inteiro(c.jogos); $("cobCusto").textContent = c.custo >= 1e6 ? "R$ " + inteiro(c.custo) : real(c.custo);
  $("cobChance").textContent = umEm(c.umEm); $("cobTempo").textContent = tempo(c.jogos);
  $("cobNota").textContent = tudo_
    ? `Com todos os jogos feitos, o prêmio principal é certo${p && p.premio ? `, e o próximo está estimado em ${milhoes(p.premio)}` : ""}. Mas ele é dividido com quem mais acertar, e não há como registrar tantos jogos a tempo.`
    : n <= j.max && n > j.k ? `Dá para fazer isso numa aposta só, marcando ${n} números. O preço é o mesmo.`
    : n === j.k ? "É um único jogo normal." : `Passa do limite de ${j.max} números por aposta, então seria preciso dividir em várias.`;
  $("cobLista").textContent = tudo_ ? "" : "Números: " + G.maisSorteados(E(), n).sort((a, b) => a - b).map(dois).join(" ");
}
function historico() {
  const j = J(), d = D[est.jogo], e = E(), ord = G.maisSorteados(e, j.total);
  const jg = (n) => `${inteiro(n)} vezes`;
  $("hisIntro").textContent = `${inteiro(d.todos.n)} concursos da ${j.nome} até ${d.ultimo.data}. Em ${inteiro(d.ganhou.n)} deles alguém levou o prêmio principal: ${inteiro(d.ganhadores)} apostas ganhadoras no total. As listas abaixo seguem a base escolhida lá em cima (${S().base === "ganhou" ? "só concursos com ganhador" : "todos os concursos"}).`;
  const bloco = (titulo, linhas) => no("div", {}, no("h3", { textContent: titulo }), no("table", {}, no("tbody", {}, ...linhas.map(([a, b]) => no("tr", {}, no("td", { textContent: a }), no("td", { textContent: b }))))));
  const grupos = (l) => l.map((x) => [x.slice(0, -1).map(dois).join("  "), jg(x[x.length - 1])]);
  const par = Object.entries(e.qtdPares).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([p, q]) => [`${p} ${p === "1" ? "par" : "pares"} e ${j.k - p} ${j.k - p === 1 ? "ímpar" : "ímpares"}`, pct(q / e.n)]);
  $("hisColunas").replaceChildren(
    bloco("Mais saíram", ord.slice(0, 5).map((n) => [dois(n), jg(e.freq[n - 1])])),
    bloco("Menos saíram", ord.slice(-5).reverse().map((n) => [dois(n), jg(e.freq[n - 1])])),
    bloco("Duplas que mais saíram juntas", grupos(e.topPares)),
    bloco("Trios que mais saíram juntos", grupos(e.topTrios)),
    bloco("Números seguidos que mais saíram", grupos(e.topSeguidos)),
    bloco("Pares e ímpares", [...par, ["Com números seguidos", pct(e.comSeguidos)]]),
    bloco("Estados com mais ganhadores", d.estados.map(([uf, q]) => [uf, inteiro(q)])),
    bloco(`Último sorteio (${d.ultimo.data})`, [[d.ultimo.dezenas.slice(0, 8).map(dois).join("  "), ""], ...(j.k > 8 ? [[d.ultimo.dezenas.slice(8).map(dois).join("  "), ""]] : []), ["Ganhadores", inteiro(d.ultimo.ganhadores)]]));
  $("hisColunas").lastElementChild.className = "ultimo";
}
function verdade() {
  const p = D[est.jogo].passado, n = (x) => x.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  $("verTeste").textContent = `Fizemos o teste: em ${inteiro(p.n)} concursos da ${J().nome}, jogar sempre os números que mais tinham saído até a véspera acertou em média ${n(p.maisSorteados)} números por jogo. Na sorte pura, o esperado é ${n(p.sorte)}. Ou seja, deu no mesmo.`;
  $("verTeste").hidden = Math.abs(p.maisSorteados - p.sorte) > p.margem;
}
function virada() {
  const lim = new Date("2026-12-31T22:00:00-03:00");
  $("virada").textContent = est.jogo === "megasena" && new Date() < lim ? "Mega da Virada: apostas até 31/12 às 22h, no horário de Brasília. O sorteio é em 01/01 às 11h. A lotérica pode fechar mais cedo." : "";
}
function tudo() {
  document.documentElement.dataset.jogo = est.jogo;
  document.querySelector("meta[name=theme-color]").content = getComputedStyle(document.documentElement).getPropertyValue("--tinta").trim();
  document.querySelectorAll(".nomeJogo").forEach((x) => { x.textContent = J().nome; });
  // endereço que a própria CAIXA registrou para abrir o aplicativo no iPhone e no Android
  document.querySelectorAll(".caixa,.irCaixa").forEach((a) => {
    a.href = "https://www.loteriasonline.caixa.gov.br/silce-web/#/" + ROTA[est.jogo];
    if (matchMedia("(hover:hover) and (pointer:fine)").matches) { a.target = "_blank"; a.rel = "noopener"; } // no celular, aba nova atrapalha a abertura do aplicativo
  });
  abas(); painel(); volante(); resultado(); cobrir(); historico(); verdade(); virada();
}
function texto() {
  const s = S(), j = J(), n = s.jogos[0].length;
  return [`${j.nome}: ${s.jogos.length} jogos de ${n} números (${real(G.precoAposta(j, n) * s.jogos.length)})`, "", ...s.jogos.map((g, i) => `Jogo ${i + 1}: ${g.map(dois).join(" ")}`)].join("\n");
}

$("menos").onclick = () => { S().qtd = Math.max(5, S().qtd - 5); guardar(); painel(); };
$("mais").onclick = () => { S().qtd = Math.min(100, S().qtd + 5); guardar(); painel(); };
$("faixa").oninput = (ev) => { S().cobrir = +ev.target.value; guardar(); cobrir(); };
$("form").onsubmit = (ev) => {
  ev.preventDefault(); const s = S();
  if (s.feitos.length && !gerarOk()) return;
  s.jogos = G.gerar(J(), E(), { quantidade: s.qtd, numeros: s.n, nivel: s.nivel }); s.feitos = []; s.visto = 0;
  guardar(); resultado(); volante();
  $("resultado").scrollIntoView({ block: matchMedia("(max-width:820px)").matches ? "start" : "nearest" });
};
let pediuTroca = 0;
function gerarOk() { // não apaga sem aviso uma lista que já tem aposta marcada
  if (Date.now() - pediuTroca < 6000) { pediuTroca = 0; return true; }
  pediuTroca = Date.now(); avisar("Você já marcou apostas nesta lista. Toque de novo para trocar por jogos novos."); return false;
}
$("copiar").onclick = async () => { try { await navigator.clipboard.writeText(texto()); avisar("Jogos copiados"); } catch { avisar("Não deu para copiar. Use Imprimir ou WhatsApp."); } };
$("zap").onclick = () => window.open("https://wa.me/?text=" + encodeURIComponent(texto()), "_blank", "noopener");
$("imprimir").onclick = () => window.print();
$("atualizado").textContent = `Histórico atualizado em ${new Date(window.DADOS.atualizado).toLocaleDateString("pt-BR")}.`;
tudo();

// explicações do "?": passar o mouse, tocar ou usar o teclado
const dicas = [...document.querySelectorAll(".dica")];
function balao(b, abrir) { dicas.forEach((x) => { const v = x === b && abrir; x.setAttribute("aria-expanded", v); $(x.getAttribute("aria-controls")).hidden = !v; }); }
let fixo = null; // aberto por toque ou clique: só fecha com outro toque
dicas.forEach((b) => {
  b.onclick = (ev) => { ev.stopPropagation(); fixo = fixo === b ? null : b; balao(b, fixo === b); };
  b.onpointerenter = (ev) => { if (ev.pointerType === "mouse" && !fixo) balao(b, true); };
  b.onpointerleave = (ev) => { if (ev.pointerType === "mouse" && !fixo) balao(b, false); };
});
const fecharDica = () => { fixo = null; balao(null, false); };
document.addEventListener("click", (ev) => { if (!ev.target.closest(".balao")) fecharDica(); });
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") fecharDica(); });

// resultados novos, direto da CAIXA: ao abrir, ao voltar para a página e a cada 10 minutos
const buscar = (url) => fetch(url, { cache: "no-store", signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
function traduzir(d) { // as duas fontes no mesmo formato
  const f = (d.listaRateioPremio || d.premiacoes || [])[0] || {};
  return { concurso: d.numero || d.concurso, data: d.dataApuracao || d.data, dezenas: (d.listaDezenas || d.dezenas || []).map(Number).sort((a, b) => a - b),
    ganhadores: f.numeroDeGanhadores ?? f.ganhadores ?? 0,
    proximo: { concurso: d.numeroConcursoProximo || d.proximoConcurso, data: d.dataProximoConcurso, premio: +d.valorEstimadoProximoConcurso || 0 } };
}
const consultar = (id, n) => buscar("https://servicebus2.caixa.gov.br/portaldeloterias/api/" + id + (n ? "/" + n : ""))
  .catch(() => buscar("https://loteriascaixa-api.herokuapp.com/api/" + id + "/" + (n || "latest"))).then(traduzir);
const completo = (id, r) => { const j = G.JOGOS[id]; return Number.isInteger(r.concurso) && new Set(r.dezenas).size === j.k && r.dezenas.every((x) => Number.isInteger(x) && x >= 1 && x <= j.total); };
async function conferir(id) {
  const r = await consultar(id), u = D[id].ultimo;
  if (!Number.isInteger(r.concurso) || r.concurso < u.concurso) return false;
  if (data(r.proximo.data)) D[id].proximo = r.proximo;
  if (r.concurso === u.concurso || r.concurso - u.concurso > 15 || !completo(id, r)) return false;
  const faltam = await Promise.all(Array.from({ length: r.concurso - u.concurso - 1 }, (_, i) => consultar(id, u.concurso + 1 + i)));
  const novos = [...faltam, r];
  if (!novos.every((x, i) => completo(id, x) && x.concurso === u.concurso + 1 + i)) return false;
  for (const x of novos) {
    G.somar(G.JOGOS[id], D[id].todos, x.dezenas);
    if (x.ganhadores > 0) { G.somar(G.JOGOS[id], D[id].ganhou, x.dezenas); D[id].ganhadores += x.ganhadores; }
  }
  D[id].ultimo = { concurso: r.concurso, data: r.data, dezenas: r.dezenas, ganhadores: r.ganhadores };
  return true;
}
let ultimaConferida = 0, conferindo = false;
async function conferirTudo() {
  if (conferindo) return;
  conferindo = true; ultimaConferida = Date.now();
  const ids = Object.keys(G.JOGOS), res = await Promise.allSettled(ids.map(conferir));
  conferindo = false;
  if (res[ids.indexOf(est.jogo)].value === true) { volante(); historico(); }
  abas(); cobrir();
  if (res.every((x) => x.status === "fulfilled")) $("conferido").textContent = `Datas e prêmios conferidos na CAIXA às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.`;
}
conferirTudo();
setInterval(() => { if (!document.hidden) conferirTudo(); }, 600000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - ultimaConferida > 60000) conferirTudo(); });
