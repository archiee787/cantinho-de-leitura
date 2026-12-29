import * as S from '../store.js';
import * as G from '../game.js';
import { esc, fmt, cover, levelBadge, starsHTML } from '../ui.js';
import { openProgress, openFinish } from './books.js';
import { icone } from '../icons.js';

export default function home(el) {
  const st = S.state;
  const lp = G.levelProgress(st.xp);
  const t = G.titleFor(lp.level);
  const h = new Date().getHours();
  const hello = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const reading = st.books.filter((b) => b.status === 'lendo');
  const year = String(new Date().getFullYear());
  const yearBooks = st.books.filter((b) => b.status === 'lido' && (b.finishedAt || '').startsWith(year));
  const avg = yearBooks.filter((b) => b.score).reduce((s, b, _, a) => s + b.score / a.length, 0);
  const mk = S.monthKey(S.today());
  const ms = S.monthStats(mk);
  const readToday = !!st.readingDays[S.today()];
  const streak = S.streak();
  const pend = S.pendingBestMonth();
  const ch = S.challengeStatus();
  const goals = G.MONTHLY_GOALS.map((g) => ({ ...g, cur: ms[g.stat], done: !!st.rewards[`goal:${mk}:${g.id}`] }));
  const nextGoals = goals.filter((g) => !g.done).slice(0, 3);
  const semNota = st.books.filter((b) => b.status === 'lido' && !b.stars).length;
  const lastMem = st.books.filter((b) => b.status === 'lido').sort((a, b) => (b.finishedAt || '').localeCompare(a.finishedAt || '')).slice(0, 8);

  el.innerHTML = `
    <div class="boas-vindas"><div class="greet">${hello}${st.profile.name ? ',<br>' + esc(st.profile.name) : ''}!</div></div>

    <a class="card hero" href="#/nivel" style="display:block;text-decoration:none">
      <div class="row">${levelBadge(lp.level)}
        <div class="grow">
          <h2>${t.icon} ${t.name}</h2>
          <div class="muted small">${fmt(lp.into)} / ${fmt(lp.need)} XP para o nível ${Math.min(lp.level + 1, G.MAX_LEVEL)}</div>
          <div class="bar gold" style="margin-top:8px"><i style="width:${lp.pct * 100}%"></i></div>
        </div>
      </div>
      <div class="resumo">
        <span>🔥 ${streak} ${streak === 1 ? 'dia seguido' : 'dias seguidos'}</span><span>🪙 ${fmt(st.coins)} moedas</span><span>🏆 ${ch.filter((c) => c.done).length}/${ch.length}</span>
      </div>
    </a>

    <div style="margin:14px 0">
      <button class="btn block ${readToday ? 'soft' : 'gold'}" id="today">${readToday ? '✔ Hoje já li! (toque para desfazer)' : `📖 Marcar que li hoje (+${G.XP.readingDay} XP)`}</button>
    </div>

    ${pend ? `<a class="card tint atalho" href="#/melhor-do-mes/${pend}" style="margin:0 0 14px">
      <span class="icone-manchado w3">${icone('medalha')}</span><div class="grow"><b>Hora de escolher o melhor livro de ${S.monthLabel(pend).split(' de ')[0]}!</b><div class="small muted">Conte por que ele foi o melhor e ganhe XP.</div></div></a>`
      : ''}

    ${semNota ? `<a class="card atalho" href="#/avaliar" style="margin:0 0 14px"><span class="icone-manchado w0">${icone('rosa')}</span><div class="grow"><b>${semNota === 1 ? 'Um livro lido espera' : semNota + ' livros lidos esperam'} sua avaliação</b><div class="small muted">Pinte as rosas e conte o que achou.</div></div></a>` : ''}

    <div class="card stack">
      <div class="card-title"><h3>Lendo agora</h3><a href="#/novo">+ adicionar</a></div>
      ${reading.length ? reading.map((b) => {
        const pct = b.pages ? Math.min(1, (b.currentPage || 0) / b.pages) : 0;
        return `<div class="reading-now">
          <a href="#/livro/${b.id}">${cover(b, 84)}</a>
          <div class="grow">
            <div style="font-family:var(--serif);font-weight:600;font-size:1.05rem">${esc(b.title)}</div>
            <div class="muted small">${esc(b.author)}</div>
            <div class="small muted" style="margin-top:6px">Desde ${S.fmtDate(b.startedAt)} · pág. ${b.currentPage || 0}${b.pages ? ' de ' + b.pages : ''}</div>
            <div class="bar thin" style="margin:6px 0 10px"><i style="width:${pct * 100}%"></i></div>
            <div class="row"><button class="btn small soft" data-prog="${b.id}">Atualizar página</button><button class="btn small" data-fin="${b.id}">Terminei! 🎉</button></div>
          </div></div>`;
      }).join('') : `<div class="empty florido">Nenhum livro em andamento.<br><a class="btn" style="margin-top:12px" href="#/novo">Começar um livro</a></div>`}
    </div>

    <div class="card" style="margin-top:14px">
      <div class="card-title"><h3>Seu ${year}</h3></div>
      <div class="stats">
        <div><div class="n">${yearBooks.length}</div><div class="l">livros</div></div>
        <div><div class="n">${fmt(yearBooks.reduce((s, b) => s + (Number(b.pages) || 0), 0))}</div><div class="l">páginas</div></div>
        <div><div class="n">${avg ? (avg / 2).toFixed(1).replace('.', ',') : '–'}</div><div class="l">rosas, em média</div></div>
        <div><div class="n">${Object.keys(st.readingDays).filter((d) => d.startsWith(year)).length}</div><div class="l">dias lidos</div></div>
      </div>
    </div>

    <div class="card" style="margin-top:14px">
      <div class="card-title"><h3>Metas do mês</h3><a href="#/metas">ver todas</a></div>
      ${nextGoals.length ? nextGoals.map((g) => `<div class="goal"><div class="ic">${icone('alvo')}</div><div class="grow"><div class="name">${g.name}</div>
        <div class="bar thin" style="margin-top:6px"><i style="width:${Math.min(1, g.cur / g.target) * 100}%"></i></div>
        <div class="small muted">${fmt(Math.min(g.cur, g.target))} / ${fmt(g.target)}</div></div><div class="reward">+${g.xp} XP<br>+${g.coins} 🪙</div></div>`).join('')
        : '<div class="empty">Todas as metas do mês cumpridas! 👏</div>'}
    </div>

    ${lastMem.length ? `<div class="card" style="margin-top:14px">
      <div class="card-title"><h3>Lembranças recentes</h3><a href="#/lembrancas">ver todas</a></div>
      <div class="h-scroll">${lastMem.map((b) => `<a href="#/livro/${b.id}" style="width:96px;text-decoration:none;color:inherit">${cover(b, 96)}<div style="margin-top:6px;font-size:.8rem">${starsHTML(b.stars)}</div></a>`).join('')}</div>
    </div>` : ''}

    <a class="card atalho" href="#/sala">
      <span class="icone-manchado w2">${icone('poltrona')}</span><div class="grow"><b>Sua sala de leitura</b><div class="small muted">Gaste suas moedas e deixe o cantinho do seu jeito.</div></div></a>
    <div class="jardim" aria-hidden="true"></div>
  `;

  el.querySelector('#today').onclick = () => S.markDay(S.today(), !readToday) || home(el);
  el.querySelectorAll('[data-prog]').forEach((b) => (b.onclick = () => openProgress(b.dataset.prog, () => home(el))));
  el.querySelectorAll('[data-fin]').forEach((b) => (b.onclick = () => openFinish(b.dataset.fin, () => home(el))));
}
