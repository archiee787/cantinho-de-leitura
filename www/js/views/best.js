import * as S from '../store.js';
import * as G from '../game.js';
import { esc, cover, starsHTML, toast } from '../ui.js';

// Melhor livro de cada mês: escolher + explicar o porquê
export default function best(el, month) {
  const st = S.state;
  const months = [...new Set(st.books.filter((b) => b.status === 'lido').map((b) => S.monthKey(b.finishedAt)))].sort().reverse();
  const target = month || S.pendingBestMonth();
  const goal = G.MONTHLY_GOALS.find((g) => g.id === 'melhor');

  const picker = (mk) => {
    const books = S.monthStats(mk).finished.sort((a, b) => b.score - a.score);
    const cur = st.monthlyBest[mk];
    let chosen = cur?.bookId || books[0]?.id;
    el.innerHTML = `
      <div class="card ornate">
        <h2>Melhor de ${S.monthLabel(mk)}</h2>
        <p class="muted small" style="margin-top:0">Qual livro mais te marcou neste mês? ${cur ? '' : `Escolher vale <b>+${goal.xp} XP e ${goal.coins} 🪙</b>.`}</p>
        <div class="results" id="list">${books.map((b) => `<button class="result ${b.id === chosen ? 'on' : ''}" data-id="${b.id}">${cover(b, 52)}
          <div class="grow"><b style="font-family:var(--serif)">${esc(b.title)}</b><div>${starsHTML(b.stars)}</div></div></button>`).join('')}</div>
        <label class="field" style="margin-top:14px"><span>Por que ele foi o melhor?</span><textarea id="why" placeholder="Os personagens, o final, como me senti...">${esc(cur?.why || '')}</textarea></label>
        <button class="btn block" style="margin-top:12px" id="ok">Guardar escolha</button>
      </div>
      <a href="#/melhor-do-mes/lista" class="btn ghost block" style="margin-top:14px">Ver todos os meses</a>`;
    el.querySelector('#list').onclick = (e) => {
      const b = e.target.closest('[data-id]'); if (!b) return;
      chosen = b.dataset.id;
      el.querySelectorAll('#list .result').forEach((x) => { x.classList.toggle('on', x.dataset.id === chosen); });
    };
    el.querySelector('#ok').onclick = () => {
      const why = el.querySelector('#why').value.trim();
      if (!chosen) return;
      if (!why) return toast('Conte rapidinho por que ele foi o melhor 💬');
      S.setMonthlyBest(mk, chosen, why);
      location.hash = '#/melhor-do-mes/lista';
    };
  };

  if (target && target !== 'lista' && months.includes(target)) return picker(target);

  el.innerHTML = `
    <div class="titulo-pagina"><div class="greet">Melhores do mês</div><div class="small muted">Um campeão por mês, com o motivo</div></div>
    ${months.length ? months.map((mk) => {
      const pick = st.monthlyBest[mk];
      const b = pick && S.getBook(pick.bookId);
      return `<div class="month-head">${S.monthLabel(mk)}</div>
        ${b ? `<a class="memory" href="#/melhor-do-mes/${mk}">${cover(b, 70)}<div class="grow"><b style="font-family:var(--serif)">${esc(b.title)}</b><div class="small muted">${esc(b.author)}</div>
          <div class="quote">“${esc(pick.why)}”</div></div></a>`
        : `<a class="btn soft block" href="#/melhor-do-mes/${mk}">Escolher o melhor deste mês (+${goal.xp} XP)</a>`}`;
    }).join('') : '<div class="empty florido">Quando você terminar livros, no fim de cada mês escolhe o melhor e conta por quê.</div>'}`;
}
