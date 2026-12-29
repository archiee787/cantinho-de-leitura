// =====================================================================
//  Cantinho de Leitura — app principal (roteador, menu, eventos)
// =====================================================================
import * as S from './store.js';
import * as G from './game.js';
import { $, $$, esc, fmt, modal, toast, confetti, levelBadge } from './ui.js';
import { icone } from './icons.js';

import home from './views/home.js';
import { shelfView, addView, bookView } from './views/books.js';
import avaliar from './views/avaliar.js';
import memories from './views/memories.js';
import calendar from './views/calendar.js';
import { goalsView, challengesView } from './views/goals.js';
import level from './views/level.js';
import { roomView, shopView } from './views/room.js';
import suggestions from './views/suggestions.js';
import best from './views/best.js';
import settings from './views/settings.js';

export const ROUTES = {
  inicio:       { title: 'Cantinho de Leitura', icon: 'casa', label: 'Início',          sect: 'Leituras', view: home },
  estante:      { title: 'Minha estante',       icon: 'estante', label: 'Minha estante',   sect: 'Leituras', view: shelfView },
  novo:         { title: 'Novo livro',          icon: 'mais', label: 'Adicionar livro', sect: 'Leituras', view: addView },
  avaliar:      { title: 'Avaliar livros',      icon: 'rosa', label: 'Avaliar livros',    sect: 'Leituras', view: avaliar },
  lembrancas:   { title: 'Lembranças',          icon: 'carta', label: 'Lembranças',      sect: 'Leituras', view: memories },
  'melhor-do-mes': { title: 'Melhor do mês',    icon: 'medalha', label: 'Melhor do mês',   sect: 'Leituras', view: best },
  calendario:   { title: 'Calendário',          icon: 'calendario', label: 'Calendário',      sect: 'Progresso', view: calendar },
  metas:        { title: 'Metas',               icon: 'alvo', label: 'Metas',           sect: 'Progresso', view: goalsView },
  desafios:     { title: 'Desafios 2027',       icon: 'trofeu', label: 'Desafios 2027',   sect: 'Progresso', view: challengesView },
  nivel:        { title: 'Meu nível',           icon: 'coroa', label: 'Meu nível e XP',  sect: 'Progresso', view: level },
  sala:         { title: 'Minha sala',          icon: 'poltrona', label: 'Sala 3D',         sect: 'Meu cantinho', view: roomView, full: true },
  loja:         { title: 'Lojinha',             icon: 'sacola', label: 'Lojinha',         sect: 'Meu cantinho', view: shopView },
  sugestoes:    { title: 'Sugestões',           icon: 'pena', label: 'Sugestões de leitura', sect: 'Descobrir', view: suggestions },
  ajustes:      { title: 'Ajustes',             icon: 'engrenagem', label: 'Ajustes e backup', sect: 'Outros', view: settings },
  livro:        { title: 'Livro', hidden: true, view: bookView },
};
const TABS = ['inicio', 'estante', 'avaliar', 'novo', 'calendario', 'sala'];

let cleanup = null;

export function go(path) { location.hash = '#/' + path; }

function parse() {
  const [name, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  return { name: ROUTES[name] ? name : 'inicio', params: rest.map(decodeURIComponent) };
}

function render() {
  const { name, params } = parse();
  const r = ROUTES[name];
  cleanup?.();
  cleanup = null;
  $('#modalRoot').innerHTML = '';
  const view = $('#view');
  view.className = 'view fade-in' + (r.full ? ' full' : '');
  view.innerHTML = '';
  $('#pageTitle').textContent = r.title;
  window.scrollTo(0, 0);
  const out = r.view(view, ...params);
  if (typeof out === 'function') cleanup = out;
  renderChrome(name);
  closeDrawer();
}

function renderChrome(active = parse().name) {
  $('#coinChip b').textContent = fmt(S.state.coins);
  const lp = G.levelProgress(S.state.xp);
  const t = G.titleFor(lp.level);
  $('#drawerHead').innerHTML = `
    <div class="logo">Cantinho de Leitura</div>
    <div class="row" style="margin-top:12px">${levelBadge(lp.level, 66)}
      <div class="grow"><b>${esc(S.state.profile.name || 'Leitora')}</b><div class="small muted">${t.icon} ${t.name}</div>
      <div class="bar thin gold" style="margin-top:6px"><i style="width:${lp.pct * 100}%"></i></div></div></div>`;
  let sect = '';
  let nav = '';
  let n = 0;
  const pendingBest = S.pendingBestMonth();
  const semNota = S.state.books.filter((b) => b.status === 'lido' && !b.stars).length;
  for (const [k, r] of Object.entries(ROUTES)) {
    if (r.hidden) continue;
    if (r.sect !== sect) { sect = r.sect; nav += `<div class="sect">${sect}</div>`; }
    const badge = k === 'melhor-do-mes' && pendingBest ? '<span class="badge">1</span>' : k === 'avaliar' && semNota ? `<span class="badge">${semNota}</span>` : '';
    nav += `<a href="#/${k}" class="${k === active ? 'active' : ''}"><span class="ic w${n++ % 5}">${icone(r.icon)}</span>${r.label}${badge}</a>`;
  }
  $('#drawerNav').innerHTML = nav;
  $('#tabbar').innerHTML = TABS.map((k) => `<a href="#/${k}" class="${k === active ? 'active' : ''} ${k === 'novo' ? 'add' : ''}"><span class="ic">${icone(ROUTES[k].icon)}</span>${k === 'novo' ? 'Novo' : ROUTES[k].label.replace('Minha estante', 'Estante').replace(' livros', '').replace(' 3D', '')}${k === 'avaliar' && semNota ? `<span class="badge">${semNota}</span>` : ''}</a>`).join('');
}

// ---------- menu ----------
const openDrawer = () => { $('#drawer').classList.add('open'); $('#scrim').classList.add('show'); };
const closeDrawer = () => { $('#drawer').classList.remove('open'); $('#scrim').classList.remove('show'); };
$('#menuBtn').addEventListener('click', openDrawer);
$('#scrim').addEventListener('click', closeDrawer);
$('#drawerNav').addEventListener('click', (e) => { if (e.target.closest('a')) closeDrawer(); });

// ---------- recompensas: toasts e subida de nível ----------
function flushEvents() {
  const evs = S.takeEvents();
  if (!evs.length) return;
  const rewards = evs.filter((e) => e.type === 'reward');
  rewards.slice(0, 4).forEach((e, i) => setTimeout(() => toast(`${e.icon} ${esc(e.label)} <b>+${fmt(e.xp)} XP</b>${e.coins ? ` <b>+${e.coins} 🪙</b>` : ''}`), i * 450));
  const lv = evs.filter((e) => e.type === 'level');
  if (lv.length) {
    const last = lv[lv.length - 1];
    const coins = lv.reduce((s, e) => s + e.coins, 0);
    const newTitle = [...lv].reverse().find((e) => e.newTitle)?.newTitle;
    setTimeout(() => {
      confetti();
      const m = modal(`<div class="levelup">
        <h2>Subiu de nível!</h2>
        ${levelBadge(last.level)}
        ${newTitle ? `<p>Novo título: <b>${newTitle.icon} ${newTitle.name}</b><br><span class="muted">${newTitle.desc}</span></p>` : `<p class="muted">${G.titleFor(last.level).icon} ${G.titleFor(last.level).name}</p>`}
        <p>Você ganhou <b>${coins} 🪙</b> para gastar na sua sala.</p>
        <div class="row"><a class="btn ghost grow" href="#/loja" data-close>Ir à lojinha</a><button class="btn grow" data-close>Oba!</button></div></div>`);
      m.el.querySelectorAll('a[data-close]').forEach((a) => a.addEventListener('click', () => m.close()));
    }, rewards.length ? 900 : 0);
  }
}

S.subscribe(() => { renderChrome(); setTimeout(flushEvents, 50); });
window.addEventListener('hashchange', render);

// ---------- primeira vez ----------
function onboarding() {
  const m = modal(`<div class="center">
      <div class="livro-florido"></div>
      <div class="greet" style="font-size:2.9rem">Bem-vinda!</div>
      <p>Este é o seu <b>Cantinho de Leitura</b>: registre seus livros, ganhe XP, suba de nível e decore sua sala com as moedas que conquistar.</p>
      <label class="field" style="text-align:left"><span>Como posso te chamar?</span><input id="obName" placeholder="Seu nome" autocomplete="given-name"></label>
      <p class="small muted">A inicial do seu nome é usada no desafio "autor com a sua inicial".</p>
      <button class="btn block" id="obGo">Começar a ler 📖</button></div>`);
  m.el.querySelector('#obGo').onclick = () => {
    S.state.profile.name = m.el.querySelector('#obName').value.trim();
    S.award('welcome', 0, 100, 'Presente de boas-vindas', '🎁');
    S.save();
    m.close();
    render();
  };
}

// ---------- início ----------
S.reconcile();
S.takeEvents(); // na abertura não mostra avisos antigos
S.save();
render();
if (!S.state.profile.name && !S.state.rewards.welcome) onboarding();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
