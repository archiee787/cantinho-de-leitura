import * as S from '../store.js';
import * as G from '../game.js';
import { fmt, esc, levelBadge } from '../ui.js';

export default function level(el) {
  const st = S.state;
  const lp = G.levelProgress(st.xp);
  const t = G.titleFor(lp.level);
  // projeção simples: ritmo de XP desde o primeiro registro
  const first = Math.min(...Object.values(st.rewards).map((r) => r.t).filter(Boolean), Date.now());
  const daysUsing = Math.max(14, (Date.now() - first) / 864e5);
  const perDay = st.xp / daysUsing;
  const endYear = new Date(new Date().getFullYear(), 11, 31);
  const projXp = st.xp + perDay * Math.max(0, (endYear - Date.now()) / 864e5);
  const projLevel = G.levelFromXp(projXp);

  let prev = 0;
  const ladder = G.TITLES.map((r) => {
    const from = prev + 1; prev = r.upTo;
    const cls = lp.level >= from && lp.level <= r.upTo ? 'cur' : lp.level < from ? 'locked' : '';
    return `<div class="rank ${cls}"><div class="ic">${r.icon}</div><div class="grow"><b>${r.name}</b><div class="small muted">Níveis ${from} a ${r.upTo} · ${r.desc}</div></div>
      ${cls === 'cur' ? '<span class="pill">você</span>' : lp.level > r.upTo ? '✔' : '🔒'}</div>`;
  }).join('');

  el.innerHTML = `
    <div class="card hero center">
      <div style="display:flex;justify-content:center">${levelBadge(lp.level, 190)}</div>
      <h2 style="margin-top:12px">${t.icon} ${t.name}</h2>
      <div class="muted small">${t.desc}</div>
      <div class="bar gold" style="margin:14px 0 6px"><i style="width:${lp.pct * 100}%"></i></div>
      <div class="small">${fmt(lp.into)} / ${fmt(lp.need)} XP para o nível ${Math.min(lp.level + 1, G.MAX_LEVEL)}</div>
      <div class="small muted" style="margin-top:4px">XP total: ${fmt(st.xp)}</div>
    </div>

    ${st.xp > 300 ? `<div class="card" style="margin-top:14px"><b>🔮 No seu ritmo</b> você deve chegar ao <b>nível ${projLevel}</b> (${G.titleFor(projLevel).name}) até 31 de dezembro.</div>` : ''}

    <div class="card" style="margin-top:14px">
      <h3>Como ganhar XP</h3>
      <div class="ledger">
        <div class="it">📕 Terminar um livro<span class="v">${G.XP.bookBase} + 1 por página</span></div>
        <div class="it">📅 Cada dia de leitura<span class="v">+${G.XP.readingDay}</span></div>
        <div class="it">🎯 Metas do mês<span class="v">+60 a +250</span></div>
        <div class="it">⭐ Metas pessoais<span class="v">+60 a +250</span></div>
        <div class="it">🏆 Desafios literários<span class="v">+1.500 a +3.000</span></div>
        <div class="it">⬆️ Cada nível novo dá moedas<span class="v">${G.levelCoins(lp.level + 1)} 🪙 no próximo</span></div>
      </div>
    </div>

    <div class="card" style="margin-top:14px"><h3>Títulos de leitora</h3><div class="ladder">${ladder}</div></div>

    <div class="card" style="margin-top:14px"><h3>Histórico</h3>
      <div class="ledger">${st.ledger.slice(0, 40).map((l) => `<div class="it"><span>${l.icon}</span><span class="grow">${esc(l.label)}<br><small class="muted">${new Date(l.t).toLocaleDateString('pt-BR')}</small></span>
        <span class="v">${l.xp ? `<span class="${l.xp > 0 ? 'plus' : 'minus'}">${l.xp > 0 ? '+' : ''}${fmt(l.xp)} XP</span><br>` : ''}${l.coins ? `<span class="${l.coins > 0 ? 'plus' : 'minus'}">${l.coins > 0 ? '+' : ''}${fmt(l.coins)} 🪙</span>` : ''}</span></div>`).join('') || '<div class="empty">Ainda nada por aqui.</div>'}</div>
    </div>`;
}
