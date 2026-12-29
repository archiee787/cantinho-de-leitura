import * as S from '../store.js';
import { CATALOG, TIERS, WALL_COLORS, itemById } from '../room/catalog.js';
import { esc, fmt, modal, toast, confirmBox, confetti } from '../ui.js';

// =====================================================================
//  Sala 3D
// =====================================================================
export function roomView(el) {
  const room = S.state.room;
  el.innerHTML = `
    <div class="room-wrap">
      <div class="room-canvas" id="cv"></div>
      <div class="room-ui top">
        <div class="room-tip" id="tip">☝️ 1 dedo gira · 🤏 2 dedos aproximam e arrastam · toque num móvel para mexer nele</div>
        <div class="row" style="flex-direction:column;align-items:flex-end;gap:8px;margin-left:auto">
          <button class="fab ${room.nightMode ? 'on' : ''}" id="night">${room.nightMode ? '🌙 Noite' : '☀️ Dia'}</button>
          <button class="fab" id="wall">🎨 Parede</button>
          <a class="fab" href="#/loja" style="text-decoration:none">🪙 Loja</a>
        </div>
      </div>
      <div class="room-ui bottom" id="bottom"></div>
      <div class="empty" id="loading" style="position:absolute;inset:0;display:grid;place-items:center">Montando sua sala...</div>
    </div>`;

  let r3d = null;
  let selected = null;
  const persist = () => S.save();

  const bottom = () => {
    const box = el.querySelector('#bottom');
    if (selected) {
      const item = itemById(selected.itemId);
      box.innerHTML = `<div class="sel-bar"><span style="font-size:1.6rem">${item.emoji}</span><b class="grow" style="font-size:.92rem;line-height:1.2">${esc(item.name)}</b>
        <button class="btn small soft" id="rot">${item.mount === 'wall' ? '↔ Parede' : '⟳ Girar'}</button>
        <button class="btn small ghost" id="store" title="Guardar">📦</button>
        <button class="btn small" id="done">✔</button></div>
        <div class="room-nota meio">Arraste o móvel com o dedo para mudar de lugar</div>`;
      box.querySelector('#rot').onclick = () => r3d.rotateSelected();
      box.querySelector('#done').onclick = () => r3d.select(null);
      box.querySelector('#store').onclick = () => {
        room.placed = room.placed.filter((p) => p.uid !== selected.uid);
        r3d.placed = room.placed;
        r3d.select(null);
        r3d.sync();
        persist();
      };
      return;
    }
    const inv = CATALOG.filter((i) => S.availableCount(i.id) > 0);
    box.innerHTML = inv.length
      ? `<div class="room-nota">Itens guardados: toque para colocar na sala</div>
         <div class="inv">${inv.map((i) => `<button data-id="${i.id}"><span class="e">${i.emoji}</span><small>${esc(i.name)}</small><small class="muted">x${S.availableCount(i.id)}</small></button>`).join('')}</div>`
      : room.placed.length ? '' : `<a class="sel-bar" href="#/loja" style="text-decoration:none;color:inherit"><span style="font-size:1.6rem">🛍️</span><span class="grow"><b>Sua sala está vazia</b><br><small class="muted">Compre móveis na lojinha com suas moedas</small></span></a>`;
    box.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => {
      r3d.addPlaced({ uid: S.uid(), itemId: b.dataset.id });
      persist();
    }));
  };

  import('../room/room3d.js').then(({ Room3D }) => {
    el.querySelector('#loading')?.remove();
    r3d = new Room3D(el.querySelector('#cv'), {
      placed: room.placed,
      wall: room.wall,
      night: room.nightMode,
      onChange: persist,
      onSelect: (p) => { selected = p; bottom(); },
    });
    window.__sala = r3d; // ajuda a depurar pelo console
    bottom();
  }).catch((e) => {
    console.error(e);
    el.querySelector('#loading').innerHTML = 'Não consegui abrir a sala 3D neste aparelho. 😢';
  });

  setTimeout(() => el.querySelector('#tip')?.remove(), 7000);
  el.querySelector('#night').onclick = (e) => {
    room.nightMode = !room.nightMode;
    e.currentTarget.classList.toggle('on', room.nightMode);
    e.currentTarget.textContent = room.nightMode ? '🌙 Noite' : '☀️ Dia';
    r3d?.setNight(room.nightMode);
    persist();
  };
  el.querySelector('#wall').onclick = () => {
    const m = modal(`<h3>Cor da parede</h3><div class="shop">${WALL_COLORS.map((c) => `<button class="it" data-c="${c.id}" style="cursor:pointer;${c.id === room.wall ? 'border-color:var(--wine)' : ''}"><div class="e" style="background:${c.id};border-radius:var(--mao)"></div><div class="n">${c.name}</div></button>`).join('')}</div>`);
    m.el.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { room.wall = b.dataset.c; r3d?.setWall(room.wall); persist(); m.close(); }));
  };

  return () => r3d?.dispose();
}

// =====================================================================
//  Lojinha
// =====================================================================
export function shopView(el) {
  let filter = 'todos';
  const draw = () => {
    const coins = S.state.coins;
    const list = CATALOG.filter((i) => filter === 'todos' || i.tier === filter);
    el.innerHTML = `
      <div class="card wallet"><span class="icone-manchado w3" style="font-size:2rem">🪙</span><div class="grow"><div class="big">${fmt(coins)}</div><div class="small muted">moedas para gastar</div></div><a class="btn small soft" href="#/sala">Ver sala</a></div>
      <p class="small muted">Ganhe moedas subindo de nível, cumprindo metas e vencendo desafios. Quanto melhor o item, mais caro! ✨</p>
      <div class="seg" style="margin:10px 0 14px">${['todos', ...Object.keys(TIERS)].map((t) => `<button data-t="${t}" class="${t === filter ? 'on' : ''}">${t === 'todos' ? 'Todos' : TIERS[t].label}</button>`).join('')}</div>
      <div class="shop">${list.map((i) => {
        const owned = S.state.room.owned[i.id] || 0;
        const can = coins >= i.price;
        return `<div class="it"><div class="tier" style="color:${TIERS[i.tier].color}">${TIERS[i.tier].label}</div><div class="e">${i.emoji}</div>
          <div class="n">${esc(i.name)}</div>
          ${owned ? `<div class="small muted">Você tem ${owned}</div>` : ''}
          <button class="btn small ${can ? '' : 'ghost'}" data-buy="${i.id}" ${can ? '' : 'disabled'}>🪙 ${fmt(i.price)}</button></div>`;
      }).join('')}</div>`;
    el.querySelector('.seg').onclick = (e) => { const b = e.target.closest('button'); if (b) { filter = b.dataset.t; draw(); } };
    el.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = async () => {
      const item = itemById(b.dataset.buy);
      if (!(await confirmBox(`Comprar ${esc(item.name)} por ${fmt(item.price)} moedas?`, 'Comprar'))) return;
      if (S.buyItem(item)) {
        confetti(1200);
        const m = modal(`<div class="center"><div style="font-size:3.5rem">${item.emoji}</div><h3>${esc(item.name)} é seu!</h3><p class="muted">Ele está guardado. Coloque na sala quando quiser.</p>
          <div class="row"><button class="btn ghost grow" data-close>Continuar comprando</button><a class="btn grow" href="#/sala" data-close>Ir para a sala</a></div></div>`);
        m.el.querySelector('a').addEventListener('click', () => m.close());
        draw();
      } else toast('Moedas insuficientes 😅');
    }));
  };
  draw();
}
