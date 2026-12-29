import * as S from '../store.js';
import * as G from '../game.js';
import { esc, cover, toast, starsHTML } from '../ui.js';

const DOW = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

export default function calendar(el) {
  const now = new Date();
  let y = now.getFullYear(), m = now.getMonth();

  const draw = () => {
    const mk = `${y}-${String(m + 1).padStart(2, '0')}`;
    const first = new Date(y, m, 1).getDay();
    const days = new Date(y, m + 1, 0).getDate();
    const today = S.today();
    const startedUsing = [S.state.profile.createdAt, ...Object.keys(S.state.readingDays)].filter(Boolean).sort()[0] || today;
    const finishedByDay = {};
    S.state.books.filter((b) => b.status === 'lido').forEach((b) => { (finishedByDay[b.finishedAt] ||= []).push(b); });

    let cells = DOW.map((d) => `<div class="dow">${d}</div>`).join('');
    for (let i = 0; i < first; i++) cells += '<div></div>';
    let read = 0, missed = 0, best = 0, run = 0;
    for (let d = 1; d <= days; d++) {
      const iso = `${mk}-${String(d).padStart(2, '0')}`;
      const isRead = !!S.state.readingDays[iso];
      const future = iso > today;
      const isMissed = !isRead && !future && iso >= startedUsing && iso !== today;
      if (isRead) { read++; run++; best = Math.max(best, run); } else if (!future) run = 0;
      if (isMissed) missed++;
      cells += `<button class="d ${isRead ? 'read' : ''} ${isMissed ? 'missed' : ''} ${iso === today ? 'today' : ''} ${future ? 'future' : ''} ${finishedByDay[iso] ? 'finish' : ''}" data-d="${iso}" ${future ? 'disabled' : ''}>${d}</button>`;
    }
    const finished = S.monthStats(mk).finished;
    el.innerHTML = `
      <div class="card">
        <div class="row spread" style="margin-bottom:12px">
          <button class="btn small ghost" id="prev">‹</button>
          <h3 style="margin:0">${S.monthLabel(mk)}</h3>
          <button class="btn small ghost" id="next" ${y > now.getFullYear() || (y === now.getFullYear() && m >= now.getMonth()) ? 'disabled' : ''}>›</button>
        </div>
        <div class="cal">${cells}</div>
        <div class="legend" style="margin-top:12px"><span><i class="w0"></i>li</span><span><i class="nao"></i>não li</span><span><i style="background-image:url(img/rosa.webp)"></i>terminei um livro</span></div>
        <p class="small muted" style="margin:10px 0 0">Toque num dia para marcar ou desmarcar a leitura. Cada dia lido vale <b>+${G.XP.readingDay} XP</b>.</p>
      </div>
      <div class="card" style="margin-top:14px">
        <div class="stats">
          <div><div class="n">${read}</div><div class="l">dias lidos</div></div>
          <div><div class="n">${missed}</div><div class="l">sem leitura</div></div>
          <div><div class="n">${best}</div><div class="l">maior sequência</div></div>
          <div><div class="n">${S.streak()}</div><div class="l">sequência atual</div></div>
        </div>
      </div>
      ${finished.length ? `<div class="card" style="margin-top:14px"><h3>Terminados neste mês</h3>${finished.map((b) => `<a class="book-row" href="#/livro/${b.id}">${cover(b, 50)}<div class="grow"><div class="t">${esc(b.title)}</div><div class="a">${S.fmtDate(b.finishedAt)} </div>${starsHTML(b.stars)}</div></a>`).join('')}</div>` : ''}`;

    el.querySelector('#prev').onclick = () => { m--; if (m < 0) { m = 11; y--; } draw(); };
    el.querySelector('#next').onclick = () => { m++; if (m > 11) { m = 0; y++; } draw(); };
    el.querySelectorAll('.d[data-d]').forEach((b) => (b.onclick = () => {
      const iso = b.dataset.d;
      const was = !!S.state.readingDays[iso];
      S.markDay(iso, !was);
      if (was) toast(`Desmarcado ${S.fmtDate(iso)}`);
      draw();
    }));
  };
  draw();
}
