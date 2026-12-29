import * as S from '../store.js';
import * as G from '../game.js';
import { esc, cover, modal, toast, starsHTML, bindStars, scoreLabel, rosas } from '../ui.js';

// Avaliar os livros lidos: cada nota são rosas a lápis que ganham cor.
export default function avaliar(el, tab) {
  const lidos = () => S.state.books.filter((b) => b.status === 'lido');
  if (!tab) tab = lidos().some((b) => !b.stars) || !lidos().length ? 'esperando' : 'avaliados';

  const draw = () => {
    const todos = lidos();
    const esperando = todos.filter((b) => !b.stars).sort((a, b) => (b.finishedAt || '').localeCompare(a.finishedAt || ''));
    const avaliados = todos.filter((b) => b.stars).sort((a, b) => b.stars - a.stars || (b.finishedAt || '').localeCompare(a.finishedAt || ''));
    const total = avaliados.reduce((s, b) => s + b.stars, 0);
    const item = (b) => `<button class="memory" data-id="${b.id}">${cover(b, 78)}
      <span class="grow"><span class="nome">${esc(b.title)}</span><br><span class="small muted">${esc(b.author)}</span>
        <span style="display:block;margin-top:8px">${starsHTML(b.stars)}</span>
        ${b.stars ? scoreLabel(b.stars) : '<span class="small" style="color:var(--wine)">Toque para avaliar</span>'}
        ${b.review ? `<span class="quote" style="display:block">“${esc(b.review.slice(0, 140))}${b.review.length > 140 ? '…' : ''}”</span>` : ''}</span></button>`;
    const vazio = !todos.length ? 'Quando terminar um livro, ele aparece aqui para você avaliar.'
      : tab === 'esperando' ? 'Tudo avaliado! Seu jardim está em dia.' : 'Nenhum livro avaliado ainda. Comece pelos que estão esperando.';
    const lista = tab === 'esperando' ? esperando : avaliados;
    el.innerHTML = `
      <div class="titulo-pagina"><div class="greet">Seu jardim de leituras</div>
        <div class="muted small">${total ? `${rosas(total)} em ${avaliados.length} ${avaliados.length === 1 ? 'livro' : 'livros'}` : 'Cada livro ganha até cinco rosas'}</div></div>
      <div class="seg"><button data-t="esperando" class="${tab === 'esperando' ? 'on' : ''}">Esperando (${esperando.length})</button><button data-t="avaliados" class="${tab === 'avaliados' ? 'on' : ''}">Avaliados (${avaliados.length})</button></div>
      ${lista.map(item).join('') || `<div class="empty florido" style="margin-top:20px">${vazio}</div>`}
      <div class="jardim" aria-hidden="true"></div>`;
    el.querySelector('.seg').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; draw(); } };
    el.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => abrirAvaliacao(b.dataset.id, draw)));
  };
  draw();
}

export function abrirAvaliacao(id, depois) {
  const b = S.getBook(id);
  let valor = b.stars || 0;
  const m = modal(`<div class="center"><div style="width:104px;margin:0 auto 12px">${cover(b)}</div><h2>${esc(b.title)}</h2>
      <p class="muted small" style="margin:0 0 14px">Toque nas rosas para dar cor. Na metade esquerda, pinta meia rosa.</p>
      ${starsHTML(valor, { big: true, interactive: true })}<div id="palavra" style="min-height:32px;margin-top:8px">${scoreLabel(valor)}</div></div>
    <label class="field" style="margin-top:10px"><span>O que ficou desta leitura?</span><textarea id="rev" placeholder="Uma frase, um sentimento, um trecho que marcou...">${esc(b.review)}</textarea></label>
    <button class="btn block" id="ok" style="margin-top:14px" ${valor ? '' : 'disabled'}>Guardar avaliação</button>`);
  const ok = m.el.querySelector('#ok');
  bindStars(m.el.querySelector('.stars'), (v) => { valor = v; ok.disabled = !v; m.el.querySelector('#palavra').innerHTML = scoreLabel(v); });
  ok.onclick = () => {
    S.updateBook(id, { stars: valor, score: G.starsToScore(valor), review: m.el.querySelector('#rev').value.trim() });
    m.close();
    toast('Avaliação guardada 🌸');
    depois?.();
  };
}
