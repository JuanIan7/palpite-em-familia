# Palpite em Família

Gera jogos para Mega-Sena, Quina e Lotofácil com base nos números que já saíram, mostra o custo e a chance, e ensina a levar para o site da CAIXA. É uma brincadeira de família: não aumenta a chance de ganhar, não vende nem registra apostas e não tem ligação com a CAIXA.

- `gerador.js`: regras, preços (conferidos em 29/12/2026) e sorteio. **Mudou o preço na CAIXA? Troque `preco` aqui e a tabela em `testes/gerador.test.js`.**
- `scripts/atualizar.py`: baixa os concursos novos e refaz `dados/dados.js`. Roda sozinho todo dia às 10h pelo GitHub Actions.
- Testar: `node testes/gerador.test.js`. Abrir: `index.html` direto no navegador.

Fonte dos resultados: API da CAIXA, com loteriascaixa-api como reserva. Fontes tipográficas: Barlow (SIL OFL 1.1).

Desenvolvido por [JuanIan7](https://github.com/JuanIan7). © 2026 Juan Carlos Silva de Araujo. Todos os direitos reservados.
