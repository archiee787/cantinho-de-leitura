import * as S from '../store.js';
import { getSuggestions, tasteProfile } from '../suggest.js';
import { esc, cover, toast } from '../ui.js';

export default function suggestions(el) {
  const p = tasteProfile();
  const hasAI = !!S.state.settings.openaiKey;
  const draw = (data, loading) => {
    el.innerHTML = `
      <div class="card ornate center">
        <h2>O que ler agora?</h2>
        <p class="muted small" style="margin:0">${p.read.length ? `Baseado ${p.read.length === 1 ? 'no livro que você leu' : `nos seus ${p.read.length} livros lidos`} e nas rosas que você deu.` : 'Termine alguns livros e as sugestões ficam com a sua cara!'}</p>
        <button class="btn gold" style="margin-top:12px" id="go" ${loading ? 'disabled' : ''}>${loading ? 'Pensando...' : data ? 'Me sugira outros' : 'Me sugira livros'}</button>
        <div class="small muted" style="margin-top:8px">${hasAI ? '🤖 Usando inteligência artificial (OpenAI)' : 'Modo livreira do app · <a href="#/ajustes">ligar IA</a>'}</div>
      </div>
      ${data?.source === 'local-erro' ? '<p class="small muted center">A IA não respondeu agora, então usei as sugestões do próprio app.</p>' : ''}
      <div class="stack" style="margin-top:14px">${(data?.list || []).map((s, i) => `
        <div class="sug">${cover(s, 80)}<div class="grow">
          <div style="font-family:var(--serif);font-weight:600;font-size:1.05rem">${esc(s.title)}</div>
          <div class="small muted">${esc(s.author)}${s.pages ? ' · ' + s.pages + ' pág.' : ''}</div>
          <p class="small" style="margin:6px 0">${esc(s.reason)}</p>
          ${data.source === 'ia' ? '<span class="ai-badge">IA</span> ' : ''}
          <button class="btn small soft" data-add="${i}">🔖 Quero ler</button></div></div>`).join('')}</div>`;
    el.querySelector('#go').onclick = run;
    el.querySelectorAll('[data-add]').forEach((b) => (b.onclick = () => {
      const s = data.list[b.dataset.add];
      if (S.state.books.some((x) => x.title.toLowerCase() === s.title.toLowerCase())) return toast('Este já está na sua estante 🙂');
      S.addBook({ title: s.title, author: s.author, cover: s.cover || '', pages: s.pages || 0, year: s.year || '', categories: s.categories || [], status: 'quero', startedAt: '' });
      b.textContent = '✔ Na lista';
      b.disabled = true;
      toast(`🔖 "${esc(s.title)}" foi para "Quero ler"`);
    }));
  };
  async function run() {
    draw(S.state.suggestionsCache, true);
    try {
      const data = await getSuggestions();
      S.state.suggestionsCache = data;
      S.save();
      draw(data);
    } catch (e) {
      console.error(e);
      draw(S.state.suggestionsCache);
      toast('Não consegui buscar sugestões agora.');
    }
  }
  draw(S.state.suggestionsCache);
}
