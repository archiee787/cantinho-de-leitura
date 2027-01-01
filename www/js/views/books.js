import * as S from '../store.js';
import * as G from '../game.js';
import { searchBooks, findCovers, searchAmazon, amazonDetails, matches } from '../books-api.js';
import { hasAI, searchWithAI, readAmazonLink, amazonCover } from '../ai-search.js';
import { esc, fmt, cover, modal, toast, starsHTML, bindStars, scoreLabel, confirmBox, $, $$ } from '../ui.js';
import { icone } from '../icons.js';

const STATUS = { lendo: 'Lendo', quero: 'Quero ler', lido: 'Lido' };

// =====================================================================
//  Estante
// =====================================================================
export function shelfView(el, tab = 'lendo') {
  let q = '';
  const draw = () => {
    const all = S.state.books;
    let list = tab === 'todos' ? all : all.filter((b) => b.status === tab);
    if (q) {
      const n = q.toLowerCase();
      list = list.filter((b) => (b.title + ' ' + b.author).toLowerCase().includes(n));
    }
    if (tab === 'lido') list = [...list].sort((a, b) => (b.finishedAt || '').localeCompare(a.finishedAt || ''));
    const count = (s) => (s === 'todos' ? all.length : all.filter((b) => b.status === s).length);
    // separa em "prateleiras" de 3
    let shelf = '';
    list.forEach((b, i) => {
      shelf += `<a class="book" href="#/livro/${b.id}">${cover(b)}<div class="t">${esc(b.title)}</div><div class="a">${esc(b.author)}</div>
        ${b.status === 'lido' ? starsHTML(b.stars) : b.status === 'lendo' && b.pages ? `<div class="bar thin" style="margin-top:4px"><i style="width:${Math.min(100, ((b.currentPage || 0) / b.pages) * 100)}%"></i></div>` : ''}</a>`;
      if ((i + 1) % 3 === 0) shelf += '<div class="shelf-wood"></div>';
    });
    el.querySelector('#shelf').innerHTML = list.length ? shelf + (list.length % 3 ? '<div class="shelf-wood"></div>' : '')
      : `<div class="empty florido" style="grid-column:1/-1">${q ? 'Nada encontrado.' : 'Nenhum livro aqui ainda.'}<br><a class="btn" style="margin-top:12px" href="#/novo">Adicionar livro</a></div>`;
    el.querySelector('.seg').innerHTML = ['lendo', 'quero', 'lido', 'todos'].map((s) => `<button data-t="${s}" class="${s === tab ? 'on' : ''}">${s === 'todos' ? 'Todos' : STATUS[s]} (${count(s)})</button>`).join('');
  };
  el.innerHTML = `<div class="seg" style="margin-bottom:12px"></div>
    <div class="search-box" style="margin-bottom:18px">${icone('lupa')}<input id="q" placeholder="Procurar na estante..." /></div>
    <div class="shelf" id="shelf"></div>`;
  el.querySelector('.seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; draw(); } });
  el.querySelector('#q').addEventListener('input', (e) => { q = e.target.value; draw(); });
  draw();
}

// =====================================================================
//  Adicionar livro
// =====================================================================
function bookForm(b = {}) {
  return `
    <div class="row" style="align-items:flex-start;gap:14px">
      <div style="width:96px" id="fCoverBox">${cover(b, 96)}<button type="button" class="btn small ghost" id="fCoverBtn" style="margin-top:8px;width:100%;padding:6px">Trocar capa</button></div>
      <div class="grow stack">
        <label class="field"><span>Título</span><input id="fTitle" value="${esc(b.title)}" required></label>
        <label class="field"><span>Autor(a)</span><input id="fAuthor" value="${esc(b.author)}"></label>
      </div>
    </div>
    <div class="grid2">
      <label class="field"><span>Páginas</span><input id="fPages" type="number" inputmode="numeric" min="0" value="${b.pages || ''}"></label>
      <label class="field"><span>Ano de publicação</span><input id="fYear" type="number" inputmode="numeric" value="${esc(b.year)}"></label>
    </div>
    <div class="grid2">
      <label class="field"><span>Idioma em que vai ler</span><select id="fLang">
        ${[['pt', 'Português'], ['en', 'Inglês'], ['es', 'Espanhol'], ['fr', 'Francês'], ['it', 'Italiano'], ['outro', 'Outro']].map(([v, l]) => `<option value="${v}" ${(b.language || 'pt').startsWith(v) ? 'selected' : ''}>${l}</option>`).join('')}
      </select></label>
      <label class="field"><span>Gênero</span><input id="fCat" value="${esc((b.categories || []).slice(0, 2).join(', '))}" placeholder="ex.: romance"></label>
    </div>
    <input type="hidden" id="fCover" value="${esc(b.cover)}">`;
}

function readForm(root) {
  const v = (id) => root.querySelector('#' + id).value.trim();
  return {
    title: v('fTitle'), author: v('fAuthor'), pages: Number(v('fPages')) || 0, year: v('fYear'),
    language: v('fLang'), categories: v('fCat') ? v('fCat').split(',').map((s) => s.trim()).filter(Boolean) : [], cover: v('fCover'),
  };
}

function bindCoverPicker(root, getTitle) {
  root.querySelector('#fCoverBtn').onclick = async () => {
    const { title, author } = getTitle();
    const m = modal(`<h3>Escolha a capa</h3><p class="muted small">Buscando capas para "${esc(title)}"...</p><div class="shelf" id="cv"></div>
      <label class="field" style="margin-top:14px"><span>Ou cole o link de uma imagem</span><input id="cvUrl" placeholder="https://..."></label>
      <button class="btn block" style="margin-top:10px" id="cvOk">Usar este link</button>`);
    m.el.querySelector('#cvOk').onclick = () => { setCover(m.el.querySelector('#cvUrl').value.trim()); m.close(); };
    const setCover = (url) => {
      root.querySelector('#fCover').value = url;
      root.querySelector('#fCoverBox .cover').outerHTML = cover({ ...readForm(root), cover: url }, 96);
    };
    try {
      const list = await findCovers(title, author);
      m.el.querySelector('p').textContent = list.length ? 'Toque na capa certa:' : 'Não achei capas. Tente colar um link.';
      m.el.querySelector('#cv').innerHTML = list.map((u) => `<button class="result" style="padding:0" data-u="${esc(u)}">${cover({ cover: u, title })}</button>`).join('');
      m.el.querySelectorAll('[data-u]').forEach((b) => (b.onclick = () => { setCover(b.dataset.u); m.close(); }));
    } catch { m.el.querySelector('p').textContent = 'Sem internet agora. Tente colar um link.'; }
  };
}

export function addView(el) {
  el.innerHTML = `
    <div class="card stack">
      <h3>Qual livro você vai ler?</h3>
      <div class="search-box">${icone('lupa')}<input id="q" placeholder="Título, autor ou link da Amazon" enterkeyhint="search" autocomplete="off"></div>
      <div class="small muted" id="msg">A capa e as informações vêm da internet automaticamente. ✨</div>
      <div class="results" id="res"></div>
      <iframe id="gsug" class="hidden" title="Pesquisas no Google" sandbox="allow-popups allow-popups-to-escape-sandbox" style="border:0;width:100%;height:64px"></iframe>
      <button class="btn soft small hidden" id="ai">Não achou? Procurar com IA ✨</button>
      <button class="btn ghost small" id="manual">Prefiro preencher à mão</button>
    </div>
    <div id="formBox"></div>`;
  const q = el.querySelector('#q');
  let timer, seq = 0;
  const run = async () => {
    const text = q.value.trim();
    if (text.length < 3) return;
    const my = ++seq;
    el.querySelector('#ai').classList.add('hidden');
    el.querySelector('#gsug').classList.add('hidden');
    const link = readAmazonLink(text);
    if (link) {
      el.querySelector('#res').innerHTML = '';
      if (!link.asin && !link.title) { el.querySelector('#msg').textContent = 'Esse link é curtinho e não diz qual é o livro. Abra no navegador e copie o endereço completo.'; return; }
      el.querySelector('#msg').textContent = 'Lendo o link da Amazon...';
      const cov = link.asin ? await amazonCover(link.asin) : '';
      if (my !== seq) return;
      el.querySelector('#msg').textContent = 'Peguei o que dava do link. Complete o título, a autora e as páginas aqui embaixo. 🌷';
      showForm({ title: link.title, cover: cov });
      return;
    }
    el.querySelector('#msg').textContent = 'Procurando...';
    try {
      let list = await searchBooks(text);
      if (my !== seq) return;
      if (!list.some((b) => matches(text, b))) {
        // espera ela terminar de digitar, porque a cota da Amazon é contada por pesquisa
        el.querySelector('#msg').textContent = 'Procurando na Amazon... ✨';
        show(list);
        await new Promise((ok) => setTimeout(ok, 1500));
        if (my !== seq) return;
        const more = await searchAmazon(text);
        if (my !== seq) return;
        list = [...more, ...list];
      }
      el.querySelector('#msg').textContent = list.length ? 'Toque no livro certo:' : 'Não encontrei. 🌷 Livros que só existem no Kindle às vezes não aparecem aqui. Cole aqui o link do livro na Amazon (é de graça), tente com a IA ou preencha à mão.';
      show(list);
    } catch {
      if (my !== seq) return;
      el.querySelector('#msg').textContent = 'Sem internet? Você pode preencher à mão.';
    }
    el.querySelector('#ai').classList.remove('hidden');
  };
  const show = (list) => {
    el.querySelector('#res').innerHTML = list.map((b, i) => `<button class="result" data-i="${i}">${cover(b, 52)}<div class="grow"><b style="font-family:var(--serif)">${esc(b.title)}</b><div class="small muted">${esc(b.author)}${b.year ? ' · ' + b.year : ''}${b.pages ? ' · ' + b.pages + ' pág.' : ''}</div></div></button>`).join('');
      el.querySelectorAll('.result').forEach((r) => (r.onclick = () => pick(list[r.dataset.i])));
  };
  const pick = async (b) => {
    if (!b.asin) return showForm(b);
    const my = ++seq;
    el.querySelector('#res').innerHTML = '';
    el.querySelector('#ai').classList.add('hidden');
    el.querySelector('#msg').textContent = 'Preenchendo os dados do livro... ✨';
    const full = await amazonDetails(b);
    if (my !== seq) return;
    el.querySelector('#msg').textContent = full.author && full.pages ? 'Prontinho! Confira e guarde na estante. 🌷' : 'Quase tudo pronto. Complete o que faltou. 🌷';
    showForm(full);
  };
  el.querySelector('#ai').onclick = async () => {
    const text = q.value.trim(), msg = el.querySelector('#msg'), btn = el.querySelector('#ai');
    if (text.length < 3) return;
    if (!hasAI()) { msg.innerHTML = 'Para usar a IA, cole uma chave do Gemini ou da OpenAI em <a href="#/ajustes">Ajustes</a>.'; return; }
    clearTimeout(timer);
    const my = ++seq;
    btn.classList.add('hidden');
    el.querySelector('#res').innerHTML = '';
    msg.textContent = 'A IA está procurando na internet. Pode levar até um minuto... ✨';
    try {
      const { list, suggestions, queries } = await searchWithAI(text);
      if (my !== seq) return;
      msg.textContent = list.length ? 'A IA achou isto. Confira os dados e toque no livro certo:' : 'A IA também não encontrou. Dica: copie o link do livro na Amazon e cole aqui na busca. 🌷';
      if (queries.length) msg.innerHTML += `<br><small>A IA pesquisou: ${queries.map(esc).join(' · ')}</small>`;
      show(list);
      // o Google pede para mostrar as pesquisas dele junto com a resposta
      if (suggestions) { const g = el.querySelector('#gsug'); g.srcdoc = `<base target="_blank">${suggestions}`; g.classList.remove('hidden'); }
    } catch (e) {
      console.warn(e);
      if (my !== seq) return;
      msg.textContent = e.status === 401 ? 'A chave da IA não foi aceita. Confira em Ajustes.'
        : [403, 404, 429].includes(e.status) ? 'A IA recusou: limite, falta de crédito ou faturamento desligado na conta da chave. Preencha à mão por enquanto.'
          : 'A IA não conseguiu procurar agora. Tente de novo ou preencha à mão.';
      btn.classList.remove('hidden');
    }
  };
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 500); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(timer); run(); } });
  el.querySelector('#manual').onclick = () => showForm({ title: q.value.trim() });
  setTimeout(() => q.focus(), 200);

  function showForm(data) {
    el.querySelector('#res').innerHTML = '';
    const box = el.querySelector('#formBox');
    box.innerHTML = `<div class="card stack" style="margin-top:14px">
      ${bookForm(data)}
      <div><span class="small muted" style="font-weight:700">Situação</span>
        <div class="seg" id="stat" style="margin-top:6px"><button data-s="lendo" class="on">Comecei a ler</button><button data-s="quero">Quero ler</button><button data-s="lido">Já li</button></div></div>
      <label class="field" id="startBox"><span>Dia em que comecei</span><input id="fStart" type="date" value="${S.today()}" max="${S.today()}"></label>
      <button class="btn block" id="save">Guardar na estante 📚</button></div>`;
    let status = 'lendo';
    box.querySelector('#stat').onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      status = b.dataset.s;
      box.querySelectorAll('#stat button').forEach((x) => x.classList.toggle('on', x === b));
      box.querySelector('#startBox').classList.toggle('hidden', status === 'quero');
      box.querySelector('#startBox span').textContent = status === 'lido' ? 'Dia em que comecei (se lembrar)' : 'Dia em que comecei';
      if (status === 'lido') box.querySelector('#fStart').value = '';
    };
    bindCoverPicker(box, () => readForm(box));
    box.querySelector('#save').onclick = () => {
      const f = readForm(box);
      if (!f.title) return toast('Coloque o título do livro 🙂');
      const book = S.addBook({ ...f, description: data.description || '', isbn: data.isbn || '', status: status === 'lido' ? 'lendo' : status, startedAt: status === 'quero' ? '' : box.querySelector('#fStart').value || (status === 'lido' ? '' : S.today()) });
      if (status === 'lido') {
        location.hash = '#/livro/' + book.id;
        setTimeout(() => openFinish(book.id), 300);
      } else {
        toast(status === 'lendo' ? `📖 Boa leitura! "${esc(book.title)}" está em andamento.` : '🔖 Guardado na lista de desejos.');
        location.hash = '#/livro/' + book.id;
      }
    };
    box.scrollIntoView({ behavior: 'smooth' });
  }
}

// =====================================================================
//  Progresso e "Terminei!"
// =====================================================================
export function openProgress(id, after) {
  const b = S.getBook(id);
  const m = modal(`<h3>Em que página você está?</h3><p class="muted small">${esc(b.title)}</p>
    <label class="field"><span>Página atual${b.pages ? ' (de ' + b.pages + ')' : ''}</span><input id="pg" type="number" inputmode="numeric" value="${b.currentPage || ''}"></label>
    <p class="small muted">Atualizar a página também marca hoje como dia de leitura. 📅</p>
    <button class="btn block" id="ok">Salvar</button>`);
  const inp = m.el.querySelector('#pg');
  setTimeout(() => inp.focus(), 100);
  m.el.querySelector('#ok').onclick = () => {
    const p = Math.max(0, Number(inp.value) || 0);
    m.close();
    if (b.pages && p >= b.pages) return openFinish(id, after);
    S.updateBook(id, { currentPage: p });
    S.markDay(S.today(), true);
    after?.();
  };
}

export function openFinish(id, after) {
  const b = S.getBook(id);
  const sugg = S.suggestChallenges({ ...b, finishedAt: S.today() });
  const status = S.challengeStatus();
  const m = modal(`
    <div class="center"><h2>Terminou! 🎉</h2><p class="muted">${esc(b.title)}</p></div>
    <label class="field"><span>Dia em que terminei</span><input id="fin" type="date" value="${S.today()}" max="${S.today()}" min="${b.startedAt || ''}"></label>
    <div class="center" style="margin:16px 0 6px">
      <div class="small muted" style="margin-bottom:6px">Quantas rosas ele merece? (toque na metade para meia rosa)</div>
      <div id="st">${starsHTML(b.stars || 0, { big: true, interactive: true })}</div>
      <div id="sl" style="margin-top:6px">${scoreLabel(b.stars || 0)}</div>
    </div>
    <label class="field"><span>O que achou? (vai para as Lembranças)</span><textarea id="rev" placeholder="Uma frase, um sentimento, um trecho que marcou...">${esc(b.review)}</textarea></label>
    <details style="margin-top:12px" ${sugg.length ? 'open' : ''}><summary style="font-weight:700;color:var(--wine);cursor:pointer">🏆 Conta para algum desafio de 2027?</summary>
      <div class="check-list" style="margin-top:6px">${status.map((c) => `<label><input type="checkbox" value="${c.id}" ${(b.challenges || []).includes(c.id) || sugg.includes(c.id) ? 'checked' : ''}>
        <span>${c.icon} ${c.name}${c.needs > 1 ? ` <small class="muted">(${c.books.length}/${c.needs})</small>` : ''}${c.done && !(b.challenges || []).includes(c.id) ? ' <small class="muted">✔ já feito</small>' : ''}</span>
        ${sugg.includes(c.id) ? '<span class="hint">sugerido</span>' : ''}</label>`).join('')}</div></details>
    <div class="small muted" style="margin:12px 0">Você vai ganhar <b>${fmt(G.bookXp(b.pages))} XP</b> por este livro${b.pages ? ` (${b.pages} páginas)` : ''}.</div>
    <button class="btn block" id="ok">Guardar nas Lembranças 💌</button>`);
  let stars = b.stars || 0;
  bindStars(m.el.querySelector('.stars'), (v) => { stars = v; m.el.querySelector('#sl').innerHTML = scoreLabel(v); });
  m.el.querySelector('#ok').onclick = () => {
    const challenges = $$('.check-list input:checked', m.el).map((i) => i.value);
    S.finishBook(id, { finishedAt: m.el.querySelector('#fin').value || S.today(), stars, review: m.el.querySelector('#rev').value.trim(), challenges });
    m.close();
    after ? after() : (location.hash = '#/livro/' + id);
    if (!after) window.dispatchEvent(new HashChangeEvent('hashchange'));
  };
}

// =====================================================================
//  Página do livro
// =====================================================================
export function bookView(el, id) {
  const b = S.getBook(id);
  if (!b) { el.innerHTML = '<div class="empty">Livro não encontrado.</div>'; return; }
  const rerender = () => bookView(el, id);
  const pct = b.pages ? Math.min(1, (b.currentPage || 0) / b.pages) : 0;
  const days = b.startedAt && b.finishedAt ? Math.round((new Date(b.finishedAt) - new Date(b.startedAt)) / 864e5) + 1 : null;
  const chs = G.CHALLENGES.filter((c) => (b.challenges || []).includes(c.id));
  const bestOf = Object.entries(S.state.monthlyBest).find(([, v]) => v.bookId === id);

  el.innerHTML = `
    <div class="card ornate" style="text-align:center">
      <div style="width:150px;margin:6px auto 14px">${cover(b)}</div>
      <h2>${esc(b.title)}</h2>
      <div class="muted">${esc(b.author)}${b.year ? ' · ' + esc(b.year) : ''}${b.pages ? ' · ' + b.pages + ' páginas' : ''}</div>
      <div style="margin-top:8px"><span class="pill ${b.status === 'lido' ? 'green' : b.status === 'quero' ? 'gold' : ''}">${STATUS[b.status]}</span>
        ${bestOf ? `<span class="pill gold">🏅 Melhor de ${S.monthLabel(bestOf[0]).split(' de ')[0]}</span>` : ''}</div>
      ${b.status === 'lido' ? `<div style="margin-top:12px">${starsHTML(b.stars, { big: true })}<div style="margin-top:6px">${b.stars ? scoreLabel(b.stars) : '<span class="muted small">Ainda sem avaliação</span>'}</div></div>` : ''}
    </div>

    ${b.status === 'lendo' ? `<div class="card stack" style="margin-top:14px">
      <div class="row spread"><span>Começou em <b>${S.fmtDate(b.startedAt)}</b></span><span class="muted small">pág. ${b.currentPage || 0}${b.pages ? '/' + b.pages : ''}</span></div>
      <div class="bar"><i style="width:${pct * 100}%"></i></div>
      <div class="row"><button class="btn soft grow" id="prog">Atualizar página</button><button class="btn grow" id="fin">Terminei! 🎉</button></div></div>` : ''}

    ${b.status === 'quero' ? `<div class="card" style="margin-top:14px"><button class="btn block" id="start">Comecei a ler hoje 📖</button></div>` : ''}

    ${b.status === 'lido' ? `<div class="card stack" style="margin-top:14px">
      <div class="row spread"><span>📅 ${S.fmtDate(b.startedAt)} → ${S.fmtDate(b.finishedAt)}</span>${days ? `<span class="pill">${days} ${days === 1 ? 'dia' : 'dias'}</span>` : ''}</div>
      ${b.review ? `<blockquote style="margin:0;font-family:var(--serif);font-style:italic;color:var(--brown-light);border-left:3px solid var(--rose);padding-left:12px">“${esc(b.review)}”</blockquote>` : ''}
      ${chs.length ? `<div class="row wrap">${chs.map((c) => `<span class="pill gold">${c.icon} ${c.name}</span>`).join('')}</div>` : ''}
      <button class="btn soft" id="fin">${b.stars ? 'Editar avaliação e desafios' : 'Avaliar este livro'}</button></div>` : ''}

    ${b.description ? `<div class="card" style="margin-top:14px"><h3>Sinopse</h3><p class="small" style="margin:0;white-space:pre-line">${esc(b.description)}</p></div>` : ''}

    <div class="row" style="margin-top:14px"><button class="btn ghost grow" id="edit">✏️ Editar</button><button class="btn ghost grow" id="del">🗑️ Excluir</button></div>`;

  el.querySelector('#prog')?.addEventListener('click', () => openProgress(id, rerender));
  el.querySelector('#fin')?.addEventListener('click', () => openFinish(id, rerender));
  el.querySelector('#start')?.addEventListener('click', () => { S.updateBook(id, { status: 'lendo', startedAt: S.today() }); S.markDay(S.today(), true); rerender(); });
  el.querySelector('#del').onclick = async () => {
    if (await confirmBox(`Excluir "${esc(b.title)}"?${b.status === 'lido' ? ' O XP deste livro será removido.' : ''}`, 'Excluir')) { S.deleteBook(id); location.hash = '#/estante'; }
  };
  el.querySelector('#edit').onclick = () => {
    const m = modal(`<h3>Editar livro</h3><div class="stack">${bookForm(b)}
      ${b.status !== 'quero' ? `<label class="field"><span>Dia em que comecei</span><input id="fStart" type="date" value="${b.startedAt}"></label>` : ''}
      <button class="btn block" id="ok">Salvar</button></div>`);
    bindCoverPicker(m.el, () => readForm(m.el));
    m.el.querySelector('#ok').onclick = () => {
      const f = readForm(m.el);
      if (!f.title) return;
      const st = m.el.querySelector('#fStart');
      S.updateBook(id, { ...f, ...(st ? { startedAt: st.value } : {}) });
      m.close();
      rerender();
    };
  };
}
