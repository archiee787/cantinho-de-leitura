// =====================================================================
//  Estado do app + persistência local (localStorage) + recompensas.
//  Toda recompensa passa por award(), que usa uma "chave" única para
//  nunca pagar a mesma coisa duas vezes.
// =====================================================================
import * as G from './game.js';

const KEY = 'cantinho-leitura-v1';
const listeners = new Set();

export const today = () => toISO(new Date());
export function toISO(d) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
export const monthKey = (iso) => (iso || '').slice(0, 7);
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

function blank() {
  return {
    version: 1,
    profile: { name: '', createdAt: today() },
    books: [],
    readingDays: {},          // { '2027-01-03': true }
    rewards: {},              // chave -> { xp, coins, t }
    ledger: [],               // histórico de ganhos
    xp: 0,
    coins: 0,
    monthlyBest: {},          // { '2027-01': { bookId, why, t } }
    personalGoals: [],        // { id, title, diff, done, doneAt }
    room: { owned: {}, placed: [], wall: '#f3dcdc', floor: 'madeira', nightMode: false },
    settings: { openaiKey: '', openaiModel: 'gpt-5.4-mini', openaiEndpoint: 'https://api.openai.com/v1/chat/completions', googleKey: '', geminiKey: '' },
    suggestionsCache: null,
  };
}

export let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blank();
    const s = JSON.parse(raw);
    const b = blank();
    return { ...b, ...s, room: { ...b.room, ...(s.room || {}) }, settings: { ...b.settings, ...(s.settings || {}) }, profile: { ...b.profile, ...(s.profile || {}) } };
  } catch (e) {
    console.warn('Falha ao ler dados, começando do zero', e);
    return blank();
  }
}

export function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((fn) => fn(state));
}
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));

export function exportData() {
  const copy = { ...state, settings: { ...state.settings, openaiKey: '', geminiKey: '' } };
  return JSON.stringify(copy, null, 2);
}
export function importData(json) {
  const s = JSON.parse(json);
  if (!s || !Array.isArray(s.books)) throw new Error('Arquivo inválido');
  const { openaiKey, geminiKey } = state.settings;
  state = { ...blank(), ...s };
  state.settings.openaiKey = state.settings.openaiKey || openaiKey;
  state.settings.geminiKey = state.settings.geminiKey || geminiKey;
  save();
}
export function resetAll() { state = blank(); save(); }

// ---------------------------------------------------------------------
//  Recompensas
// ---------------------------------------------------------------------
const eventQueue = [];
export const takeEvents = () => eventQueue.splice(0);

export function award(key, xp, coins, label, icon = '✨') {
  if (state.rewards[key]) return false;
  const before = G.levelFromXp(state.xp);
  state.rewards[key] = { xp, coins, t: Date.now() };
  state.xp += xp;
  state.coins += coins;
  state.ledger.unshift({ t: Date.now(), label, xp, coins, icon });
  state.ledger = state.ledger.slice(0, 300);
  eventQueue.push({ type: 'reward', label, xp, coins, icon });
  const after = G.levelFromXp(state.xp);
  for (let L = before + 1; L <= after; L++) {
    const c = G.levelCoins(L);
    if (!state.rewards['level:' + L]) {
      state.rewards['level:' + L] = { xp: 0, coins: c, t: Date.now() };
      state.coins += c;
      state.ledger.unshift({ t: Date.now(), label: `Subiu para o nível ${L}`, xp: 0, coins: c, icon: '⬆️' });
    }
    eventQueue.push({ type: 'level', level: L, coins: c, newTitle: G.titleFor(L).name !== G.titleFor(L - 1).name ? G.titleFor(L) : null });
  }
  return true;
}

export function revoke(key, label) {
  const r = state.rewards[key];
  if (!r) return;
  delete state.rewards[key];
  state.xp = Math.max(0, state.xp - r.xp);
  state.coins = Math.max(0, state.coins - r.coins);
  if (label) state.ledger.unshift({ t: Date.now(), label, xp: -r.xp, coins: -r.coins, icon: '↩️' });
}

// ---------------------------------------------------------------------
//  Livros
// ---------------------------------------------------------------------
export const getBook = (id) => state.books.find((b) => b.id === id);

export function addBook(data) {
  const book = {
    id: uid(), title: '', author: '', pages: 0, cover: '', year: '', language: '', categories: [],
    description: '', status: 'lendo', startedAt: today(), finishedAt: '', currentPage: 0,
    stars: 0, score: 0, review: '', challenges: [], createdAt: Date.now(), ...data,
  };
  state.books.unshift(book);
  if (book.status === 'lendo' && book.startedAt) markDay(book.startedAt, true, false);
  save();
  return book;
}

export function updateBook(id, patch) {
  const b = getBook(id);
  if (!b) return;
  Object.assign(b, patch);
  if (b.status === 'lido') settleBook(b);
  checkGoals();
  save();
}

export function finishBook(id, { finishedAt, stars, review, challenges }) {
  const b = getBook(id);
  b.status = 'lido';
  b.finishedAt = finishedAt || today();
  b.stars = stars;
  b.score = G.starsToScore(stars);
  b.review = review || '';
  b.challenges = challenges || [];
  b.currentPage = b.pages || b.currentPage;
  markDay(b.finishedAt, true, false);
  settleBook(b);
  checkGoals();
  save();
}

function settleBook(b) {
  award('book:' + b.id, G.bookXp(b.pages), 0, `Terminou "${b.title}"`, '📕');
  checkChallenges();
}

export function deleteBook(id) {
  const b = getBook(id);
  if (!b) return;
  revoke('book:' + id, `Removeu "${b.title}"`);
  state.books = state.books.filter((x) => x.id !== id);
  for (const m in state.monthlyBest) if (state.monthlyBest[m].bookId === id) delete state.monthlyBest[m];
  save();
}

/** Confere se tudo que já foi feito foi pago (útil após restaurar backup). */
export function reconcile() {
  for (const d of Object.keys(state.readingDays)) award('day:' + d, G.XP.readingDay, 0, `Leu no dia ${d.split('-').reverse().join('/')}`, '📅');
  for (const b of state.books) if (b.status === 'lido') award('book:' + b.id, G.bookXp(b.pages), 0, `Terminou "${b.title}"`, '📕');
  checkChallenges();
  checkGoals();
}

// ---------------------------------------------------------------------
//  Calendário
// ---------------------------------------------------------------------
export function markDay(iso, read = true, persist = true) {
  if (iso > today()) return;
  if (read) {
    state.readingDays[iso] = true;
    award('day:' + iso, G.XP.readingDay, 0, `Leu no dia ${iso.split('-').reverse().join('/')}`, '📅');
  } else {
    delete state.readingDays[iso];
    revoke('day:' + iso);
  }
  checkGoals();
  if (persist) save();
}

export function streak() {
  let n = 0;
  const d = new Date();
  if (!state.readingDays[toISO(d)]) d.setDate(d.getDate() - 1); // hoje ainda pode ler
  while (state.readingDays[toISO(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ---------------------------------------------------------------------
//  Metas
// ---------------------------------------------------------------------
export function monthStats(mk) {
  const finished = state.books.filter((b) => b.status === 'lido' && monthKey(b.finishedAt) === mk);
  return {
    books: finished.length,
    pages: finished.reduce((s, b) => s + (Number(b.pages) || 0), 0),
    days: Object.keys(state.readingDays).filter((d) => monthKey(d) === mk).length,
    best: state.monthlyBest[mk] ? 1 : 0,
    finished,
  };
}

export function checkGoals() {
  const months = new Set([monthKey(today())]);
  state.books.forEach((b) => b.finishedAt && months.add(monthKey(b.finishedAt)));
  Object.keys(state.readingDays).forEach((d) => months.add(monthKey(d)));
  Object.keys(state.monthlyBest).forEach((m) => months.add(m));
  for (const mk of months) {
    const st = monthStats(mk);
    for (const g of G.MONTHLY_GOALS) {
      if (st[g.stat] >= g.target) award(`goal:${mk}:${g.id}`, g.xp, g.coins, `Meta "${g.name}" (${monthLabel(mk)})`, '🎯');
    }
  }
}

export function addPersonalGoal(title, diff) {
  state.personalGoals.unshift({ id: uid(), title, diff, done: false, createdAt: today() });
  save();
}
export function completePersonalGoal(id) {
  const g = state.personalGoals.find((x) => x.id === id);
  if (!g || g.done) return;
  g.done = true; g.doneAt = today();
  const lv = G.PERSONAL_GOAL_LEVELS[g.diff];
  award('pgoal:' + id, lv.xp, lv.coins, `Meta pessoal: ${g.title}`, '🎯');
  save();
}
export function deletePersonalGoal(id) {
  state.personalGoals = state.personalGoals.filter((x) => x.id !== id);
  save();
}

// ---------------------------------------------------------------------
//  Desafios
// ---------------------------------------------------------------------
export function challengeStatus() {
  return G.CHALLENGES.map((c) => {
    const books = state.books.filter((b) => b.status === 'lido' && (b.challenges || []).includes(c.id));
    const needs = c.needs || 1;
    return { ...c, books, needs, done: books.length >= needs };
  });
}

export function checkChallenges() {
  const st = challengeStatus();
  st.forEach((c) => { if (c.done) award('challenge:' + c.id, c.xp, c.coins, `Desafio: ${c.name}`, '🏆'); });
  if (st.every((c) => c.done)) award('challenge:all', G.ALL_CHALLENGES_BONUS.xp, G.ALL_CHALLENGES_BONUS.coins, 'Todos os desafios literários!', '👑');
}

export function suggestChallenges(book) {
  const ctx = { books: state.books, initial: (state.profile.name || '').trim()[0] || '' };
  return G.CHALLENGES.filter((c) => { try { return c.auto(book, ctx); } catch { return false; } }).map((c) => c.id);
}

// ---------------------------------------------------------------------
//  Melhor do mês
// ---------------------------------------------------------------------
export function setMonthlyBest(mk, bookId, why) {
  state.monthlyBest[mk] = { bookId, why, t: Date.now() };
  checkGoals();
  save();
}

/** Mês que está esperando a escolha do melhor livro (o mês passado, ou o atual nos últimos 3 dias). */
export function pendingBestMonth() {
  const d = new Date();
  const cur = monthKey(today());
  const prev = toISO(new Date(d.getFullYear(), d.getMonth() - 1, 1)).slice(0, 7);
  if (!state.monthlyBest[prev] && monthStats(prev).books > 0) return prev;
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  if (d.getDate() >= last - 2 && !state.monthlyBest[cur] && monthStats(cur).books > 0) return cur;
  return null;
}

// ---------------------------------------------------------------------
//  Loja e sala
// ---------------------------------------------------------------------
export function buyItem(item) {
  if (state.coins < item.price) return false;
  state.coins -= item.price;
  state.room.owned[item.id] = (state.room.owned[item.id] || 0) + 1;
  state.ledger.unshift({ t: Date.now(), label: `Comprou ${item.name}`, xp: 0, coins: -item.price, icon: '🛍️' });
  save();
  return true;
}
export const placedCount = (itemId) => state.room.placed.filter((p) => p.itemId === itemId).length;
export const availableCount = (itemId) => (state.room.owned[itemId] || 0) - placedCount(itemId);

// ---------------------------------------------------------------------
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const MONTH_NAMES = MONTHS;
export function monthLabel(mk) {
  const [y, m] = mk.split('-');
  const n = MONTHS[Number(m) - 1];
  return `${n[0].toUpperCase()}${n.slice(1)} de ${y}`;
}
export function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
