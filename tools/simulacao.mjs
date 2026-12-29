// Simulação de 1 ano de leitura para conferir a curva de XP.
// Rode com:  node tools/simulacao.mjs
// Usa exatamente as regras do app (www/js/game.js).
import * as G from '../www/js/game.js';

function rng(seed) { // mulberry32, para o resultado ser sempre igual
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function simulateYear({ booksPerMonth, withChallenges, seed = 7 }) {
  const r = rng(seed);
  let xp = 0, coins = 0, level = 1, books = 0, pages = 0;
  const monthly = [];
  const gain = (x, c = 0) => {
    xp += x; coins += c;
    while (level < G.MAX_LEVEL && xp >= G.xpForLevel(level + 1)) { level++; coins += G.levelCoins(level); }
  };
  for (let m = 0; m < 12; m++) {
    const b = typeof booksPerMonth === 'function' ? booksPerMonth(r) : booksPerMonth;
    const days = Math.min(28, 10 + b * 4);           // 2 livros ≈ 18 dias, 3 ≈ 22, 4 ≈ 26
    let monthPages = 0;
    for (let i = 0; i < b; i++) {
      const p = Math.round(180 + r() * 300);         // livros de 180 a 480 páginas (média ~330)
      monthPages += p; gain(G.bookXp(p));
    }
    books += b; pages += monthPages;
    gain(days * G.XP.readingDay);
    const stats = { books: b, pages: monthPages, days, best: b > 0 ? 1 : 0 };
    for (const g of G.MONTHLY_GOALS) if (stats[g.stat] >= g.target) gain(g.xp, g.coins);
    if (withChallenges) {
      // espalha os 15 desafios ao longo do ano (os livros dos desafios já estão contados acima)
      G.CHALLENGES.forEach((c, i) => { if (i % 12 === m) gain(c.xp, c.coins); });
    }
    monthly.push({ mes: m + 1, level, xp });
  }
  if (withChallenges) gain(G.ALL_CHALLENGES_BONUS.xp, G.ALL_CHALLENGES_BONUS.coins);
  return { xp, coins, level, books, pages, monthly };
}

const scenarios = [
  ['2 livros/mês', 2],
  ['3 livros/mês', 3],
  ['4 livros/mês', 4],
  ['Entre 2 e 4 (sorteado a cada mês)', (r) => 2 + Math.floor(r() * 3)],
];

const pad = (s, n) => String(s).padEnd(n);
const out = [];
out.push('| Cenário (12 meses) | Livros | Páginas | XP sem desafios | Nível | XP com os 15 desafios | Nível | Moedas (com desafios) |');
out.push('|---|---|---|---|---|---|---|---|');
for (const [name, bpm] of scenarios) {
  // média de 200 anos sorteados para o cenário aleatório
  const runs = typeof bpm === 'function' ? 200 : 1;
  let a = { xp: 0, level: 0, books: 0, pages: 0 }, c = { xp: 0, level: 0, coins: 0 };
  for (let s = 0; s < runs; s++) {
    const x = simulateYear({ booksPerMonth: bpm, withChallenges: false, seed: s + 1 });
    const y = simulateYear({ booksPerMonth: bpm, withChallenges: true, seed: s + 1 });
    a.xp += x.xp; a.level += x.level; a.books += x.books; a.pages += x.pages;
    c.xp += y.xp; c.level += y.level; c.coins += y.coins;
  }
  const f = (v) => Math.round(v / runs);
  out.push(`| ${name} | ${f(a.books)} | ${f(a.pages)} | ${f(a.xp)} | **${f(a.level)}** | ${f(c.xp)} | **${f(c.level)}** | ${f(c.coins)} |`);
}

const totalChallengeXp = G.CHALLENGES.reduce((s, c) => s + c.xp, 0) + G.ALL_CHALLENGES_BONUS.xp;
const lines = [
  '# Simulação de 1 ano', '',
  ...out, '',
  `- XP para o nível 84: ${G.xpForLevel(84)} | nível 100: ${G.xpForLevel(100)} | nível 135: ${G.xpForLevel(135)} | nível 150: ${G.xpForLevel(150)}`,
  `- XP de todos os desafios + bônus: ${totalChallengeXp}`,
  `- Custo de 1 nível: nível 2 = ${G.xpForLevel(2)} XP, nível 50→51 = ${G.xpForLevel(51) - G.xpForLevel(50)} XP, nível 84→85 = ${G.xpForLevel(85) - G.xpForLevel(84)} XP`,
  '',
  '## Mês a mês (3 livros/mês, sem desafios)', '',
  '| Mês | Nível | XP |', '|---|---|---|',
  ...simulateYear({ booksPerMonth: 3, withChallenges: false }).monthly.map((m) => `| ${m.mes} | ${m.level} | ${m.xp} |`),
];
console.log(lines.join('\n'));
