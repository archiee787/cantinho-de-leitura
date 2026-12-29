import * as S from '../store.js';
import { esc, cover, starsHTML } from '../ui.js';

export default function memories(el) {
  let onlyFav = false;
  const draw = () => {
    let list = S.state.books.filter((b) => b.status === 'lido').sort((a, b) => (b.finishedAt || '').localeCompare(a.finishedAt || ''));
    const total = list.length;
    if (onlyFav) list = list.filter((b) => b.score >= 9);
    const bestIds = new Map(Object.entries(S.state.monthlyBest).map(([m, v]) => [v.bookId, m]));
    let html = '';
    let cur = '';
    for (const b of list) {
      const mk = S.monthKey(b.finishedAt);
      if (mk !== cur) { cur = mk; html += `<div class="month-head">${S.monthLabel(mk)}</div>`; }
      const best = bestIds.get(b.id);
      html += `<a class="memory" href="#/livro/${b.id}">
        ${cover(b, 78)}
        <div class="grow">
          ${best ? '<div class="ribbon">🏅 Melhor do mês</div>' : ''}
          <div style="font-family:var(--serif);font-weight:600;font-size:1.05rem;line-height:1.2">${esc(b.title)}</div>
          <div class="small muted">${esc(b.author)}</div>
          <div class="row" style="margin-top:4px">${starsHTML(b.stars)}</div>
          <div class="small muted">Terminado em ${S.fmtDate(b.finishedAt)}</div>
          ${b.review ? `<div class="quote">“${esc(b.review.slice(0, 160))}${b.review.length > 160 ? '…' : ''}”</div>` : ''}
          ${best && S.state.monthlyBest[best].why ? `<div class="quote" style="color:var(--gold)">Por que foi o melhor: ${esc(S.state.monthlyBest[best].why.slice(0, 120))}</div>` : ''}
        </div></a>`;
    }
    el.innerHTML = `
      <div class="titulo-pagina"><div class="greet">Lembranças</div>
        <div class="muted small">${total} ${total === 1 ? 'livro lido' : 'livros lidos'} guardados com carinho</div></div>
      <div class="seg" style="margin-bottom:6px"><button class="${!onlyFav ? 'on' : ''}" data-f="0">Todas</button><button class="${onlyFav ? 'on' : ''}" data-f="1">Favoritas</button></div>
      ${html || `<div class="empty florido">Quando terminar um livro, ele aparece aqui com suas rosas e o que você sentiu.</div>`}`;
    el.querySelector('.seg').onclick = (e) => { const b = e.target.closest('button'); if (b) { onlyFav = b.dataset.f === '1'; draw(); } };
  };
  draw();
}
