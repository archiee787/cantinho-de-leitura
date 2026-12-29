# Balanceamento de XP (simulação de 1 ano)

Gerado por `node tools/simulacao.mjs`, que usa as mesmas regras do app (`www/js/game.js`).

**Premissas:** livros de 180 a 480 páginas (média ~330); dias de leitura por mês = 10 + 4 × livros
(2 livros ≈ 18 dias, 3 ≈ 22, 4 ≈ 26); metas mensais automáticas; escolha do melhor livro todo mês.
O cenário "entre 2 e 4" sorteia a quantidade de livros a cada mês (média de 200 anos simulados).

## Regras
- Terminar livro: **40 XP + 1 XP por página**
- Dia de leitura marcado: **10 XP**
- Metas do mês: 60 a 250 XP (e 15 a 50 moedas)
- Desafios literários: **1.500 a 3.000 XP cada** + bônus de 2.700 XP por completar os 15
- Custo de cada nível: `80 + 5,1 × (nível − 1)` XP (sobe devagar). Nível máximo: 150
- Moedas por nível: `10 + 3 × (nível ÷ 5)`, +40 a cada 10 níveis

| Cenário (12 meses) | Livros | Páginas | XP sem desafios | Nível | XP com os 15 desafios | Nível | Moedas (com desafios) |
|---|---|---|---|---|---|---|---|
| 2 livros/mês | 24 | 7528 | 16168 | **66** | 48068 | **123** | 10628 |
| 3 livros/mês | 36 | 11783 | 22583 | **81** | 54483 | **132** | 11679 |
| 4 livros/mês | 48 | 15153 | 33513 | **101** | 65413 | **146** | 14334 |
| Entre 2 e 4 (sorteado a cada mês) | 36 | 11849 | 24339 | **84** | 56239 | **135** | 12250 |

- XP para o nível 84: 23995 | nível 100: 32660 | nível 135: 56166 | nível 150: 68153
- XP de todos os desafios + bônus: 31900
- Custo de 1 nível: nível 2 = 80 XP, nível 50→51 = 330 XP, nível 84→85 = 504 XP

## Mês a mês (3 livros/mês, sem desafios)

| Mês | Nível | XP |
|---|---|---|
| 1 | 15 | 1656 |
| 2 | 26 | 3684 |
| 3 | 34 | 5402 |
| 4 | 40 | 7085 |
| 5 | 46 | 8869 |
| 6 | 51 | 10567 |
| 7 | 57 | 12363 |
| 8 | 61 | 14066 |
| 9 | 65 | 15703 |
| 10 | 70 | 17768 |
| 11 | 75 | 19864 |
| 12 | 80 | 22157 |
