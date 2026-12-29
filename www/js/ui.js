// Pequenos ajudantes de interface: escapar texto, toasts, modal, estrelas, confete.
import * as G from './game.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');

export function toast(html) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = html;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 3700);
}

/** Abre uma folha (modal) e devolve { el, close }. */
export function modal(html, { onClose } = {}) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal" role="dialog"><div class="grab"></div>${html}</div>`;
  const close = () => { back.remove(); onClose?.(); };
  back.addEventListener('click', (e) => { if (e.target === back) close(); });
  back.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  $('#modalRoot').appendChild(back);
  return { el: back.querySelector('.modal'), close };
}

export function confirmBox(msg, okLabel = 'Sim') {
  return new Promise((res) => {
    const m = modal(`<h3>${msg}</h3><div class="row" style="margin-top:16px"><button class="btn ghost grow" data-no>Cancelar</button><button class="btn grow" data-yes>${okLabel}</button></div>`, { onClose: () => res(false) });
    m.el.querySelector('[data-no]').onclick = () => m.close();
    m.el.querySelector('[data-yes]').onclick = () => { res(true); m.el.parentElement.remove(); };
  });
}

/** Capa do livro com reserva bonita se a imagem falhar. */
export function cover(book, width) {
  const ph = `<div class="ph"><b>${esc((book.title || '').slice(0, 60))}</b><small>${esc(book.author || '')}</small></div>`;
  const img = book.cover ? `<img src="${esc(book.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  const tom = [...(book.title || '')].reduce((s, c) => s + c.charCodeAt(0), 0) % 5; // capa pintada de reserva
  return `<div class="cover c${tom}" ${width ? `style="width:${width}px"` : ''}>${ph}${img}</div>`;
}

// ---------- avaliação em rosas (de meia em meia) ----------
// Os dados continuam em `stars` (0 a 5): cada unidade é uma rosa colorida.
export const rosas = (n) => (n ? `${String(n).replace('.', ',')} ${n > 1 ? 'rosas' : 'rosa'}` : 'Ainda sem avaliação');
export function starsHTML(stars, { big = false, interactive = false } = {}) {
  let h = `<div class="stars ${big ? 'big' : ''} ${interactive ? '' : 'static'}" data-stars="${stars}" ${interactive ? 'role="slider" tabindex="0" aria-label="Avaliação em rosas" aria-valuemin="0" aria-valuemax="5"' : 'role="img"'} ${interactive ? `aria-valuenow="${stars}" aria-valuetext="${rosas(stars)}"` : `aria-label="${rosas(stars)}"`}>`;
  for (let i = 0; i < 5; i++) {
    const f = Math.max(0, Math.min(1, stars - i));
    h += `<span class="s" data-i="${i}"><span class="fill" style="width:${f * 100}%"></span></span>`;
  }
  return h + '</div>';
}

/** Liga as rosas: toque na metade esquerda = meia rosa. Setas do teclado também funcionam. */
export function bindStars(el, onChange) {
  const update = (v) => {
    el.dataset.stars = v;
    el.setAttribute('aria-valuenow', v);
    el.setAttribute('aria-valuetext', rosas(v));
    $$('.s', el).forEach((s, i) => { s.firstElementChild.style.width = Math.max(0, Math.min(1, v - i)) * 100 + '%'; });
    onChange(v);
  };
  const pick = (e) => {
    const s = e.target.closest('.s');
    if (!s) return;
    const r = s.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
    let v = Number(s.dataset.i) + (x < r.width / 2 ? 0.5 : 1);
    if (v === Number(el.dataset.stars) && e.type === 'click') v = 0; // tocar de novo zera
    update(v);
  };
  el.addEventListener('click', pick);
  el.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[e.key];
    if (d) { e.preventDefault(); update(Math.max(0, Math.min(5, Number(el.dataset.stars) + d))); }
  });
  return update;
}

export function scoreLabel(stars) {
  if (!stars) return '<span class="muted small">Toque nas rosas para dar cor</span>';
  const n = G.starsToScore(stars);
  const words = ['Não gostei', 'Péssimo', 'Ruim', 'Fraco', 'Mais ou menos', 'Ok', 'Bom', 'Gostei', 'Muito bom', 'Excelente', 'Favorito da vida!'];
  return `<span class="score-word">${words[n]}</span>`;
}

// ---------- confete ----------
export function confetti(ms = 2200) {
  const c = document.createElement('canvas');
  c.className = 'confetti';
  document.body.appendChild(c);
  const x = c.getContext('2d');
  const W = (c.width = innerWidth), H = (c.height = innerHeight);
  const colors = ['#e8a3ab', '#f2cbcd', '#cdbfe0', '#f6d3bd', '#bccbad', '#cf7485'];
  const parts = Array.from({ length: 140 }, () => ({
    x: Math.random() * W, y: -20 - Math.random() * H * 0.5, r: 4 + Math.random() * 6,
    vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3,
    c: colors[(Math.random() * colors.length) | 0], petal: Math.random() < 0.9,
  }));
  const t0 = performance.now();
  (function f(t) {
    x.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.x += p.vx + Math.sin((t + p.a * 100) / 400); p.y += p.vy; p.a += p.va;
      x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c;
      if (p.petal) { x.beginPath(); x.ellipse(0, 0, p.r, p.r / 2, 0, 0, Math.PI * 2); x.fill(); } else x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      x.restore();
    }
    if (t - t0 < ms) requestAnimationFrame(f); else c.remove();
  })(t0);
}

export function levelBadge(level, size) {
  return `<div class="level-badge ${size < 80 ? 'mini' : ''}" ${size ? `style="width:${size}px;height:${size}px"` : ''}><div><small>nível</small><b>${level}</b></div></div>`;
}
