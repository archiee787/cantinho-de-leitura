import * as S from '../store.js';
import * as G from '../game.js';
import { esc, fmt, modal, toast, confirmBox } from '../ui.js';
import { icone } from '../icons.js';

export function goalsView(el) {
  const draw = () => {
    const mk = S.monthKey(S.today());
    const ms = S.monthStats(mk);
    const goals = G.MONTHLY_GOALS.map((g) => ({ ...g, cur: ms[g.stat], done: !!S.state.rewards[`goal:${mk}:${g.id}`] }));
    const doneCount = goals.filter((g) => g.done).length;
    const pg = S.state.personalGoals;
    el.innerHTML = `
      <div class="card">
        <div class="card-title"><h3>Metas de ${S.monthLabel(mk).split(' de ')[0]}</h3><span class="pill">${doneCount}/${goals.length}</span></div>
        <p class="small muted" style="margin-top:0">Se renovam todo mês e se completam sozinhas conforme você lê.</p>
        ${goals.map((g) => `<div class="goal ${g.done ? 'done' : ''}"><div class="ic">${icone(g.done ? 'certo' : 'alvo')}</div>
          <div class="grow"><div class="name">${g.name}</div><div class="small muted">${g.desc}</div>
          ${g.done ? '' : `<div class="bar thin" style="margin-top:6px"><i style="width:${Math.min(1, g.cur / g.target) * 100}%"></i></div><div class="small muted">${fmt(Math.min(g.cur, g.target))} / ${fmt(g.target)}</div>`}</div>
          <div class="reward">+${g.xp} XP<br>+${g.coins} 🪙</div></div>`).join('')}
      </div>

      <div class="card" style="margin-top:14px">
        <div class="card-title"><h3>Minhas metas</h3><button class="btn small" id="add">+ Nova meta</button></div>
        <p class="small muted" style="margin-top:0">Crie suas próprias metas (ex.: "ler 20 minutos antes de dormir a semana toda"). Quanto mais difícil, mais XP.</p>
        ${pg.length ? pg.map((g) => {
          const lv = G.PERSONAL_GOAL_LEVELS[g.diff];
          return `<div class="goal ${g.done ? 'done' : ''}"><div class="ic">${icone(g.done ? 'certo' : 'pena')}</div>
            <div class="grow"><div class="name">${esc(g.title)}</div><div class="small muted">${lv.label}${g.done ? ' · concluída em ' + S.fmtDate(g.doneAt) : ''}</div></div>
            ${g.done ? `<button class="btn small ghost" data-del="${g.id}">🗑️</button>` : `<div class="row" style="gap:6px"><button class="btn small" data-done="${g.id}">Cumpri!</button><button class="btn small ghost" data-del="${g.id}">✕</button></div>`}
            </div>`;
        }).join('') : '<div class="empty">Nenhuma meta pessoal ainda.</div>'}
      </div>
      <a class="card atalho" href="#/desafios">
        <span class="icone-manchado w3">${icone('trofeu')}</span><div class="grow"><b>Desafios literários 2027</b><div class="small muted">Valem muito mais XP e moedas!</div></div></a>`;

    el.querySelector('#add').onclick = () => {
      const m = modal(`<h3>Nova meta</h3><div class="stack">
        <label class="field"><span>Qual é a meta?</span><input id="t" placeholder="Ex.: Ler um clássico até o fim do mês"></label>
        <div><span class="small muted" style="font-weight:700">Dificuldade</span><div class="seg" id="d" style="margin-top:6px">
          ${Object.entries(G.PERSONAL_GOAL_LEVELS).map(([k, v], i) => `<button data-k="${k}" class="${i === 1 ? 'on' : ''}">${v.label}<br><small>+${v.xp} XP · ${v.coins}🪙</small></button>`).join('')}</div></div>
        <button class="btn block" id="ok">Criar meta</button></div>`);
      let diff = 'media';
      m.el.querySelector('#d').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; diff = b.dataset.k; m.el.querySelectorAll('#d button').forEach((x) => x.classList.toggle('on', x === b)); };
      m.el.querySelector('#ok').onclick = () => { const t = m.el.querySelector('#t').value.trim(); if (!t) return; S.addPersonalGoal(t, diff); m.close(); draw(); };
    };
    el.querySelectorAll('[data-done]').forEach((b) => (b.onclick = () => { S.completePersonalGoal(b.dataset.done); draw(); }));
    el.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => { if (await confirmBox('Apagar esta meta?', 'Apagar')) { S.deletePersonalGoal(b.dataset.del); draw(); } }));
  };
  draw();
}

export function challengesView(el) {
  const list = S.challengeStatus();
  const done = list.filter((c) => c.done).length;
  const totalXp = list.reduce((s, c) => s + c.xp, 0) + G.ALL_CHALLENGES_BONUS.xp;
  el.innerHTML = `
    <div class="card ornate center">
      <h2 style="font-size:1.7rem">Desafios literários ${G.CHALLENGE_YEAR}</h2>
      <div class="muted small">Leia mais!!</div>
      <div class="bar gold" style="margin:14px 0 6px"><i style="width:${(done / list.length) * 100}%"></i></div>
      <div><b>${done}</b> de ${list.length} concluídos</div>
      <p class="small muted" style="margin-bottom:0">Ao terminar um livro, marque os desafios que ele cumpre (o app sugere alguns sozinho). Completando todos você ganha mais <b>${fmt(G.ALL_CHALLENGES_BONUS.xp)} XP</b> e <b>${G.ALL_CHALLENGES_BONUS.coins} 🪙</b> de bônus. Ao todo são ${fmt(totalXp)} XP!</p>
    </div>
    <div class="challenges-grid" style="margin-top:14px">
      ${list.map((c, i) => `<div class="challenge ${c.done ? 'done' : ''}">
        <div class="ic w${i % 5}">${c.icon}</div>
        <div class="grow"><b>${c.name}</b>
          ${c.books.length ? `<div class="small">${c.books.map((b) => `<a href="#/livro/${b.id}">${esc(b.title)}</a>`).join(', ')}</div>` : ''}
          ${c.needs > 1 ? `<div class="small muted">${c.books.length}/${c.needs} livros</div>` : ''}
          <div class="reward">+${fmt(c.xp)} XP · +${c.coins} 🪙</div></div>
        ${c.done ? '<div class="seal" role="img" aria-label="Concluído"></div>' : ''}
      </div>`).join('')}
    </div>
    <p class="small muted center" style="margin-top:16px">Para marcar um livro já lido num desafio: abra o livro → "Editar avaliação e desafios".</p>`;
}
