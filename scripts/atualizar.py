#!/usr/bin/env python3
"""Baixa os concursos que faltam e recalcula dados/dados.js.
Uso: atualizar.py [--semente PASTA]   (PASTA com <jogo>-alt.json, só na primeira carga)
Fonte principal: API da CAIXA. Reserva: loteriascaixa-api (mesmo conteúdo)."""
import json, math, sys, time, urllib.request
from collections import Counter
from datetime import datetime, timezone
from itertools import combinations
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DADOS = RAIZ / "dados"
JOGOS = {"megasena": (60, 6), "quina": (80, 5), "lotofacil": (25, 15)}
CAIXA = "https://servicebus2.caixa.gov.br/portaldeloterias/api/"
RESERVA = "https://loteriascaixa-api.herokuapp.com/api/"


def baixar(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)


def ler_caixa(d):
    faixa = (d.get("listaRateioPremio") or [{}])[0]
    ufs = [[g.get("uf") or "--", g.get("ganhadores") or 0] for g in d.get("listaMunicipioUFGanhadores") or []]
    return ([d["numero"], d["dataApuracao"], faixa.get("numeroDeGanhadores", 0), sorted(map(int, d["listaDezenas"])), ufs],
            {"concurso": d.get("numeroConcursoProximo"), "data": d.get("dataProximoConcurso"), "premio": d.get("valorEstimadoProximoConcurso")})


def ler_reserva(d):
    faixa = (d.get("premiacoes") or [{}])[0]
    ufs = [[g.get("uf") or "--", g.get("ganhadores") or 0] for g in d.get("localGanhadores") or []]
    return ([d["concurso"], d["data"], faixa.get("ganhadores", 0), sorted(map(int, d["dezenas"])), ufs],
            {"concurso": d.get("proximoConcurso"), "data": d.get("dataProximoConcurso"), "premio": d.get("valorEstimadoProximoConcurso")})


def buscar(jogo, numero=None):
    erro = None
    for base, ler, ultimo in ((CAIXA, ler_caixa, ""), (RESERVA, ler_reserva, "/latest")):
        for tentativa in range(2):
            try:
                return ler(baixar(f"{base}{jogo}" + (f"/{numero}" if numero else ultimo)))
            except Exception as e:  # rede instável: tenta de novo e depois troca de fonte
                erro = e
                time.sleep(1 + tentativa)
    raise RuntimeError(f"{jogo} {numero or 'último'}: {erro}")


def validar(jogo, h):
    total, k = JOGOS[jogo]
    assert [c[0] for c in h] == list(range(1, len(h) + 1)), f"{jogo}: falta concurso"
    for c in h:
        assert len(c[3]) == k and len(set(c[3])) == k and 1 <= min(c[3]) and max(c[3]) <= total, f"{jogo}: {c}"


def estatistica(sorteios, total, k):
    n = len(sorteios)
    freq, pares, trios, seguidos = Counter(), Counter(), Counter(), Counter()
    npares, medias, com_seq = Counter(), [], 0
    for d in sorteios:
        freq.update(d)
        pares.update(combinations(d, 2))
        trios.update(combinations(d, 3))
        s = [(a, b) for a, b in zip(d, d[1:]) if b == a + 1]
        seguidos.update(s)
        com_seq += bool(s)
        npares[sum(x % 2 == 0 for x in d)] += 1
        medias.append(sum(d) / k)
    medias.sort()
    ordem = sorted(v for v, q in npares.items() for _ in range(q))
    q = lambda l, p: l[min(len(l) - 1, int(p * len(l)))]
    top = lambda c, m: [[*map(int, a), q_] for a, q_ in sorted(c.items(), key=lambda i: (-i[1], i[0]))[:m]]
    return {"n": n, "freq": [freq[i] for i in range(1, total + 1)],
            "pares": [pares[p] for p in combinations(range(1, total + 1), 2)],
            "topPares": top(pares, 5), "topTrios": top(trios, 5), "topSeguidos": top(seguidos, 5),
            "comSeguidos": round(com_seq / n, 4), "qtdPares": {str(i): npares[i] for i in sorted(npares)},
            "media": [round(q(medias, .05), 2), round(q(medias, .95), 2)],
            "fracPares": [round(q(ordem, .05) / k, 3), round(q(ordem, .95) / k, 3)]}


def teste_do_passado(h, total, k, inicio=300):
    """A cada concurso, joga os k mais sorteados até a véspera e conta os acertos."""
    f, acertos, n = [0] * (total + 1), 0, 0
    for i, c in enumerate(h):
        if i >= inicio:
            topo = set(sorted(range(1, total + 1), key=lambda x: (-f[x], x))[:k])
            acertos += len(topo & set(c[3]))
            n += 1
        for x in c[3]:
            f[x] += 1
    p = k / total
    desvio = math.sqrt(k * p * (1 - p) * (total - k) / (total - 1) / n)
    return {"n": n, "maisSorteados": round(acertos / n, 3), "sorte": round(k * k / total, 3), "margem": round(2 * desvio, 3)}


def main():
    semente = Path(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[1] == "--semente" else None
    saida = {}
    for jogo, (total, k) in JOGOS.items():
        arq = DADOS / f"historico-{jogo}.json"
        if semente:
            h = sorted((ler_reserva(x)[0] for x in json.loads((semente / f"{jogo}-alt.json").read_text())), key=lambda c: c[0])
        else:
            h = json.loads(arq.read_text())
        ultimo, proximo = buscar(jogo)
        if len(set(ultimo[3])) != k:  # resultado ainda sendo lançado: fica para a próxima rodada
            print(jogo, "resultado incompleto, aguardando")
            ultimo = h[-1]
        if ultimo[0] > h[-1][0]:  # o anterior pode ter ganho os ganhadores depois
            h[-1] = buscar(jogo, h[-1][0])[0]
        for num in range(h[-1][0] + 1, ultimo[0]):
            h.append(buscar(jogo, num)[0])
        if ultimo[0] > h[-1][0]:
            h.append(ultimo)
        elif ultimo[0] == h[-1][0]:
            h[-1] = ultimo  # a CAIXA às vezes completa os ganhadores depois
        validar(jogo, h)
        arq.write_text("[\n" + ",\n".join(json.dumps(c, ensure_ascii=False, separators=(",", ":")) for c in h) + "\n]\n")
        ganhos = [c for c in h if c[2] > 0]
        uf = Counter()
        for c in ganhos:
            for sigla, q in c[4]:
                uf[sigla] += q
        saida[jogo] = {"ultimo": {"concurso": h[-1][0], "data": h[-1][1], "dezenas": h[-1][3], "ganhadores": h[-1][2]},
                       "proximo": proximo, "ganhadores": sum(c[2] for c in ganhos),
                       "estados": [[s, q] for s, q in uf.most_common() if s not in ("--", "BR", "XX", "")][:5],
                       "todos": estatistica([c[3] for c in h], total, k),
                       "ganhou": estatistica([c[3] for c in ganhos], total, k),
                       "passado": teste_do_passado(h, total, k)}
        print(jogo, h[-1][0], h[-1][1], "próximo", proximo, saida[jogo]["passado"])
    destino = DADOS / "dados.js"
    if destino.exists() and json.loads(destino.read_text()[len("window.DADOS="):].rstrip(";\n"))["jogos"] == json.loads(json.dumps(saida)):
        print("nada mudou")
        return
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    destino.write_text("window.DADOS=" + json.dumps({"atualizado": agora, "jogos": saida}, ensure_ascii=False, separators=(",", ":")) + ";\n")


if __name__ == "__main__":
    main()
