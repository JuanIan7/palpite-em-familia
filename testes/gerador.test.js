const assert = require("assert"), fs = require("fs"), path = require("path");
const G = require("../gerador.js");
global.window = {};
eval(fs.readFileSync(path.join(__dirname, "../dados/dados.js"), "utf8"));
const D = window.DADOS.jogos;

// tabelas oficiais da CAIXA
const PRECO = {
  megasena: { 6: 6, 7: 42, 8: 168, 9: 504, 10: 1260, 11: 2772, 12: 5544, 13: 10296, 14: 18018, 15: 30030, 16: 48048, 17: 74256, 18: 111384, 19: 162792, 20: 232560 },
  quina: { 5: 3, 6: 18, 7: 63, 8: 168, 9: 378, 10: 756, 11: 1386, 12: 2376, 13: 3861, 14: 6006, 15: 9009 },
  lotofacil: { 15: 3.5, 16: 56, 17: 476, 18: 2856, 19: 13566, 20: 54264 },
};
const UM_EM = { megasena: { 6: 50063860, 7: 7151980, 10: 238399, 20: 1292 }, quina: { 5: 24040016, 8: 429286, 15: 8005 }, lotofacil: { 15: 3268760, 17: 24035, 20: 211 } };
for (const [id, j] of Object.entries(G.JOGOS)) {
  assert.deepEqual(Object.keys(PRECO[id]).map(Number), Array.from({ length: j.max - j.k + 1 }, (_, i) => j.k + i), id + " tamanhos");
  for (const [n, p] of Object.entries(PRECO[id])) assert.equal(G.precoAposta(j, +n), p, `${id} ${n}`);
  for (const [n, p] of Object.entries(UM_EM[id])) assert(Math.abs(G.cobertura(j, +n).umEm - p) <= 1, `${id} chance ${n}`);
  assert.equal(G.cobertura(j, j.total).umEm, 1);
  let i = 0; for (let a = 1; a <= j.total; a++) for (let b = a + 1; b <= j.total; b++) assert.equal(G.indicePar(j.total, a, b), i++);
  for (const base of ["todos", "ganhou"]) {
    const e = D[id][base];
    assert.equal(e.freq.length, j.total); assert.equal(e.pares.length, i);
    assert.equal(e.freq.reduce((s, x) => s + x, 0), e.n * j.k);
    for (const nivel of ["pouco", "medio", "muito"]) for (let n = j.k; n <= j.max; n++) {
      const js = G.gerar(j, e, { quantidade: n === j.k ? 100 : 15, numeros: n, nivel });
      assert.equal(new Set(js.map(String)).size, js.length, "repetido");
      for (const g of js) { assert.equal(g.length, n); assert.equal(new Set(g).size, n); assert(g[0] >= 1 && g[n - 1] <= j.total); assert(g.every((x, k) => !k || x > g[k - 1])); }
    }
    // quanto mais força, mais os números muito sorteados aparecem
    const media = (nivel) => { const js = G.gerar(j, e, { quantidade: 200, numeros: j.k, nivel }).flat(); return js.reduce((s, x) => s + e.freq[x - 1], 0) / js.length; };
    const normal = e.freq.reduce((s, x) => s + x, 0) / j.total;
    assert(media("muito") > media("pouco") && media("medio") > normal, `${id} ${base} viés`);
  }
}
// somar sorteio a sorteio no navegador dá o mesmo que o cálculo do servidor
for (const [id, j] of Object.entries(G.JOGOS)) {
  const h = JSON.parse(fs.readFileSync(path.join(__dirname, `../dados/historico-${id}.json`), "utf8")).slice(-150);
  const e = D[id].todos, base = { n: 0, freq: Array(j.total).fill(0), pares: Array(e.pares.length).fill(0), qtdPares: {}, comSeguidos: 0, topTrios: [] };
  // parte da estatística completa menos os últimos 150 e soma de volta
  const tirar = structuredClone(base); for (const c of h) G.somar(j, tirar, c[3]);
  const s = structuredClone(e); s.n -= 150; s.freq = s.freq.map((x, i) => x - tirar.freq[i]); s.pares = s.pares.map((x, i) => x - tirar.pares[i]);
  for (const k in tirar.qtdPares) s.qtdPares[k] -= tirar.qtdPares[k];
  for (const c of h) G.somar(j, s, c[3]);
  for (const k of ["n", "freq", "pares", "qtdPares", "topPares", "topSeguidos"]) assert.deepEqual(s[k], e[k], id + " " + k);
}
console.log("ok: preços, chances e gerador conferidos");
