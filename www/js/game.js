// =====================================================================
//  Regras do jogo: XP, níveis, títulos, moedas, metas e desafios.
//  Este arquivo NÃO depende do navegador, então também é usado pela
//  simulação em tools/simulacao.mjs. Mexa nos números aqui e rode a
//  simulação de novo para ver como a curva muda.
// =====================================================================

export const MAX_LEVEL = 150;

// ---- Curva de níveis ------------------------------------------------
// Custo para ir do nível L para L+1 = BASE + STEP * (L - 1)
// Ou seja: cada nível custa um pouquinho mais que o anterior.
export const CURVE = { BASE: 80, STEP: 5.1 };

/** XP total acumulado necessário para ESTAR no nível L (nível 1 = 0 XP). */
export function xpForLevel(L) {
  const x = Math.max(0, Math.min(L, MAX_LEVEL) - 1);
  return Math.round(CURVE.BASE * x + (CURVE.STEP * x * (x - 1)) / 2);
}

export function levelFromXp(xp) {
  let L = 1;
  while (L < MAX_LEVEL && xp >= xpForLevel(L + 1)) L++;
  return L;
}

export function levelProgress(xp) {
  const level = levelFromXp(xp);
  const cur = xpForLevel(level);
  const next = level >= MAX_LEVEL ? cur : xpForLevel(level + 1);
  const pct = next === cur ? 1 : (xp - cur) / (next - cur);
  return { level, cur, next, into: xp - cur, need: next - cur, pct };
}

// ---- XP por ação ----------------------------------------------------
export const XP = {
  bookBase: 40,      // por terminar qualquer livro
  perPage: 1,        // + 1 XP por página
  readingDay: 10,    // por dia marcado como lido no calendário
};

export function bookXp(pages) {
  return XP.bookBase + Math.round((Number(pages) || 0) * XP.perPage);
}

// ---- Moedas ---------------------------------------------------------
/** Moedas ganhas ao ALCANÇAR o nível L. Níveis altos rendem mais. */
export function levelCoins(L) {
  let c = 10 + Math.floor(L / 5) * 3;
  if (L % 10 === 0) c += 40; // bônus a cada 10 níveis
  return c;
}

// ---- Títulos por faixa de nível --------------------------------------
export const TITLES = [
  { upTo: 5,   name: 'Leitora Iniciante',          icon: '🌱', desc: 'Os primeiros passos entre as páginas.' },
  { upTo: 10,  name: 'Aprendiz das Páginas',       icon: '📖', desc: 'O hábito está nascendo.' },
  { upTo: 20,  name: 'Leitora Curiosa',            icon: '🔎', desc: 'Cada livro puxa o próximo.' },
  { upTo: 30,  name: 'Devoradora de Capítulos',    icon: '🍰', desc: '"Só mais um capítulo" virou lema.' },
  { upTo: 40,  name: 'Colecionadora de Histórias', icon: '🗝️', desc: 'Uma estante cheia de mundos.' },
  { upTo: 55,  name: 'Guardiã da Estante',         icon: '🕯️', desc: 'Os livros confiam em você.' },
  { upTo: 70,  name: 'Bibliófila de Coração',      icon: '💌', desc: 'Ler já faz parte de quem você é.' },
  { upTo: 84,  name: 'Sábia das Letras',           icon: '🦉', desc: 'Meta do ano: chegar aqui!' },
  { upTo: 100, name: 'Mestra dos Livros',          icon: '👑', desc: 'Poucas leitoras chegam tão longe.' },
  { upTo: 120, name: 'Lenda da Biblioteca',        icon: '🏛️', desc: 'Contam histórias sobre você.' },
  { upTo: 135, name: 'Imortal da Literatura',      icon: '🌹', desc: 'Todos os desafios vencidos.' },
  { upTo: 150, name: 'Musa das Mil Páginas',       icon: '✨', desc: 'Além de qualquer estante.' },
];

export function titleFor(level) {
  return TITLES.find((t) => level <= t.upTo) || TITLES[TITLES.length - 1];
}

// ---- Metas mensais automáticas ---------------------------------------
// stats = { books, pages, days, best }
export const MONTHLY_GOALS = [
  { id: 'livro1',   name: 'Leitora do mês',       desc: 'Terminar 1 livro no mês',        xp: 100, coins: 20, target: 1,    stat: 'books' },
  { id: 'livros2',  name: 'Dose dupla',           desc: 'Terminar 2 livros no mês',       xp: 150, coins: 25, target: 2,    stat: 'books' },
  { id: 'livros4',  name: 'Maratonista',          desc: 'Terminar 4 livros no mês',       xp: 250, coins: 50, target: 4,    stat: 'books' },
  { id: 'dias15',   name: 'Constância',           desc: 'Ler em 15 dias do mês',          xp: 150, coins: 30, target: 15,   stat: 'days' },
  { id: 'dias25',   name: 'Dia sim, dia também',  desc: 'Ler em 25 dias do mês',          xp: 200, coins: 40, target: 25,   stat: 'days' },
  { id: 'pag1000',  name: 'Mil páginas',          desc: 'Somar 1.000 páginas lidas no mês', xp: 200, coins: 40, target: 1000, stat: 'pages' },
  { id: 'melhor',   name: 'Crítica literária',    desc: 'Escolher o melhor livro do mês', xp: 60,  coins: 15, target: 1,    stat: 'best' },
];

// ---- Metas pessoais (ela mesma cria) ----------------------------------
export const PERSONAL_GOAL_LEVELS = {
  facil:   { label: 'Fácil',   xp: 60,  coins: 15 },
  media:   { label: 'Média',   xp: 120, coins: 30 },
  dificil: { label: 'Difícil', xp: 250, coins: 60 },
};

// ---- Desafios literários 2027 ----------------------------------------
// xp/coins maiores que tudo: são o "chefão" do ano.
// auto(book, ctx) => true quando o app consegue sugerir sozinho.
export const CHALLENGE_YEAR = 2027;
const COLORS = /\b(azul|azuis|vermelh[oa]s?|verde[s]?|amarel[oa]s?|roxo|roxa|rosa|preto|preta|negr[oa]|branc[oa]s?|cinza|dourad[oa]|prata|lilás|laranja|marrom|violeta|escarlate|carmesim|púrpura|anil|turquesa|blue|red|green|yellow|black|white|purple|pink|gold|golden|silver|grey|gray|orange|scarlet|crimson|violet)\b/i;
const NUMBERS = /(\d|\b(um|uma|dois|duas|três|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|cem|cento|mil|milhão|primeir[oa]|segund[oa]|terceir[oa]|one|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|first|second|third)\b)/i;

export const CHALLENGES = [
  { id: 'c600',      name: 'Livro com mais de 600 páginas', xp: 2600, coins: 260, icon: '🧱',
    auto: (b) => (b.pages || 0) > 600 },
  { id: 'cnumero',   name: 'Livro com números no título', xp: 1700, coins: 170, icon: '🔢',
    auto: (b) => NUMBERS.test(b.title || '') },
  { id: 'cautornovo', name: 'Livro de um autor que você nunca leu', xp: 1500, coins: 150, icon: '🆕',
    auto: (b, ctx) => !!b.author && !ctx.books.some((o) => o.id !== b.id && o.status === 'lido' && sameAuthor(o.author, b.author) && (o.finishedAt || '') < (b.finishedAt || '9999')) },
  { id: 'cumdia',    name: 'Livro que você termine em um dia', xp: 2200, coins: 220, icon: '⚡',
    auto: (b) => !!b.startedAt && b.startedAt === b.finishedAt },
  { id: 'cinicial',  name: 'Livro com um autor com a sua inicial', xp: 1700, coins: 170, icon: '🔤',
    auto: (b, ctx) => !!ctx.initial && !!b.author && b.author.trim()[0]?.toUpperCase() === ctx.initial.toUpperCase() },
  { id: 'cidioma',   name: 'Livro em outro idioma', xp: 2500, coins: 250, icon: '🌍',
    auto: (b) => !!b.language && !/^pt/i.test(b.language) },
  { id: 'cesquecido', name: 'Aquele livro esquecido na estante', xp: 1700, coins: 170, icon: '🕸️',
    auto: () => false },
  { id: 'ctrilogia', name: 'Uma trilogia', xp: 3000, coins: 300, icon: '📚', needs: 3,
    auto: () => false },
  { id: 'ccriticado', name: 'Livro muito criticado', xp: 1700, coins: 170, icon: '🗯️',
    auto: () => false },
  { id: 'cfantasia', name: 'Livro de fantasia', xp: 1500, coins: 150, icon: '🐉',
    auto: (b) => (b.categories || []).some((c) => /fantas/i.test(c)) },
  { id: 'ccapa',     name: 'Livro que você julgou pela capa', xp: 1500, coins: 150, icon: '🎨',
    auto: () => false },
  { id: 'ccor',      name: 'Livro com uma cor no título', xp: 1700, coins: 170, icon: '🌈',
    auto: (b) => COLORS.test(b.title || '') },
  { id: 'creal',     name: 'Livro baseado em fatos reais', xp: 1900, coins: 190, icon: '📰',
    auto: (b) => (b.categories || []).some((c) => /biograf|hist[oó]r|true crime|memoir|mem[oó]ri/i.test(c)) },
  { id: 'c50anos',   name: 'Livro com mais de 50 anos', xp: 2100, coins: 210, icon: '🕰️',
    auto: (b) => !!b.year && Number(b.year) <= CHALLENGE_YEAR - 50 },
  { id: 'c2027',     name: 'Livro que lançou esse ano (2027)', xp: 1900, coins: 190, icon: '🆙',
    auto: (b) => String(b.year || '') === String(CHALLENGE_YEAR) },
];

/** Bônus por completar TODOS os desafios do ano. */
export const ALL_CHALLENGES_BONUS = { xp: 2700, coins: 500 };

export function sameAuthor(a, b) {
  const n = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z ]/g, '').trim();
  return n(a) === n(b);
}

/** Estrelas (0–5, meia em meia) -> nota 0–10. 3,5 estrelas = 7. */
export const starsToScore = (s) => Math.round(s * 2);
export const scoreToStars = (n) => n / 2;
