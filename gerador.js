/* Regras, preços e gerador. Funciona no navegador e no Node (testes). */
(function (raiz, fabrica) {
  const m = fabrica();
  if (typeof module === "object" && module.exports) module.exports = m; else raiz.Gerador = m;
})(this, function () {
  // Preços e limites conferidos em loterias.caixa.gov.br em 29/12/2026.
  const JOGOS = {
    megasena: { nome: "Mega-Sena", total: 60, k: 6, max: 20, preco: 6, colunas: 10, dias: "terça, quinta e domingo" },
    quina: { nome: "Quina", total: 80, k: 5, max: 15, preco: 3, colunas: 10, dias: "segunda a sexta e domingo" },
    lotofacil: { nome: "Lotofácil", total: 25, k: 15, max: 20, preco: 3.5, colunas: 5, dias: "" },
  };
  const FORCA = { pouco: 0.3, medio: 0.7, muito: 1.4 };

  function comb(n, k) {
    if (k < 0 || k > n) return 0;
    let r = 1;
    for (let i = 1; i <= k; i++) r = Math.round((r * (n - k + i)) / i);
    return r;
  }
  const precoAposta = (j, n) => comb(n, j.k) * j.preco;
  const combinacoes = (j) => comb(j.total, j.k);

  function sorteio() {
    const c = (typeof crypto !== "undefined" && crypto.getRandomValues) ? crypto : null;
    if (!c) return Math.random();
    return c.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  }
  const indicePar = (total, a, b) => { // posição de (a,b), a<b, na lista de pares
    return ((a - 1) * (2 * total - a)) / 2 + (b - a - 1);
  };
  function notas(freq) {
    const m = freq.reduce((s, x) => s + x, 0) / freq.length;
    const dp = Math.sqrt(freq.reduce((s, x) => s + (x - m) ** 2, 0) / freq.length) || 1;
    return freq.map((x) => (x - m) / dp);
  }

  function umJogo(j, est, n, forca, zNum, zPar, rnd) {
    const jogo = [];
    const livres = Array.from({ length: j.total }, (_, i) => i + 1);
    while (jogo.length < n) {
      const pesos = livres.map((x) => {
        let par = 0;
        for (const y of jogo) par += zPar[indicePar(j.total, Math.min(x, y), Math.max(x, y))];
        if (jogo.length) par /= jogo.length;
        return Math.exp(forca * (zNum[x - 1] + 0.35 * par));
      });
      let alvo = rnd() * pesos.reduce((s, p) => s + p, 0), i = 0;
      while (i < pesos.length - 1 && (alvo -= pesos[i]) >= 0) i++;
      jogo.push(livres.splice(i, 1)[0]);
    }
    return jogo.sort((a, b) => a - b);
  }
  function formatoComum(jogo, est) {
    const media = jogo.reduce((s, x) => s + x, 0) / jogo.length;
    const pares = jogo.filter((x) => x % 2 === 0).length / jogo.length;
    return media >= est.media[0] && media <= est.media[1] &&
      pares >= est.fracPares[0] - 0.001 && pares <= est.fracPares[1] + 0.001;
  }
  function gerar(j, est, { quantidade, numeros, nivel = "medio", rnd = sorteio }) {
    const zNum = notas(est.freq), zPar = notas(est.pares), forca = FORCA[nivel];
    const feitos = new Set(), jogos = [];
    let tentativas = 0;
    while (jogos.length < quantidade) {
      const g = umJogo(j, est, numeros, forca, zNum, zPar, rnd);
      const chave = g.join("-");
      tentativas++;
      if (feitos.has(chave)) { if (tentativas > quantidade * 500) throw new Error("Sem jogos diferentes suficientes"); continue; }
      if (!formatoComum(g, est) && tentativas < quantidade * 60) continue;
      feitos.add(chave); jogos.push(g);
    }
    return jogos;
  }
  const maisSorteados = (est, n) => est.freq.map((f, i) => [i + 1, f]).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, n).map((x) => x[0]);
  function cobertura(j, n) { // cobrir todas as combinações de n números
    const jogos = comb(n, j.k);
    return { jogos, custo: jogos * j.preco, umEm: combinacoes(j) / jogos };
  }
  return { JOGOS, FORCA, comb, precoAposta, combinacoes, indicePar, gerar, formatoComum, maisSorteados, cobertura };
});
