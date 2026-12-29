// =====================================================================
//  Pincel de aquarela: pinta flores, folhas e manchas num <canvas>.
//  Cada pétala vira uma mancha com borda irregular, pigmento acumulado
//  na beirada, variação de água e granulação do papel.
//  Usado só para gerar as imagens de www/img (ver pintar.mjs).
// =====================================================================
let seed = 1;
export const semente = (s) => { seed = s; };
export const R = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const rr = (a, b) => a + R() * (b - a);
const TAU = Math.PI * 2;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// ruído suave em ladrilho 256
const N = new Float32Array(65536).map(() => { let x = Math.sin((seed += 7.13)) * 43758.5453; return x - Math.floor(x); });
const at = (x, y) => N[((y & 255) << 8) | (x & 255)];
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
}
export const fbm = (x, y) => (noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.17);

export function deform(pts, amt, it = 3) {
  for (let k = 0; k < it; k++) {
    const o = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const g = (R() + R() + R() - 1.5) * amt * d;
      const nx = -(b[1] - a[1]) / (d || 1), ny = (b[0] - a[0]) / (d || 1);
      o.push(a, [(a[0] + b[0]) / 2 + nx * g, (a[1] + b[1]) / 2 + ny * g]);
    }
    pts = o; amt *= 0.8;
  }
  return pts;
}

/** Pinta uma mancha. o: { c1, c2, dens, borda, agua, grad:[x0,y0,x1,y1,d0,d1], desfoque } */
export function mancha(ctx, pts, o) {
  const { c1, c2 = c1, dens = 0.5, borda = 0.5, agua = 0.6, grad, blur = 0.8, larg = 5 } = o;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const pad = 6 + larg * 2;
  x0 = Math.max(0, Math.floor(x0 - pad)); y0 = Math.max(0, Math.floor(y0 - pad));
  x1 = Math.min(ctx.canvas.width, Math.ceil(x1 + pad)); y1 = Math.min(ctx.canvas.height, Math.ceil(y1 + pad));
  const w = x1 - x0, h = y1 - y0; if (w < 2 || h < 2) return;
  const mk = (f) => {
    const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.filter = f ? `blur(${f}px)` : 'none'; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x - x0, y - y0) : g.moveTo(x - x0, y - y0)));
    g.closePath(); g.fill(); return g.getImageData(0, 0, w, h).data;
  };
  const m = mk(blur), b = mk(larg), A = hex(c1), B = hex(c2);
  const img = ctx.getImageData(x0, y0, w, h), D = img.data;
  const ox = R() * 200, oy = R() * 200, sc = 1 / (o.escala || 38);
  let gx, gy, gl; if (grad) { gx = grad[2] - grad[0]; gy = grad[3] - grad[1]; gl = gx * gx + gy * gy || 1; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, ma = m[i + 3] / 255; if (ma < 0.004) continue;
    const X = x + x0, Y = y + y0;
    const dentro = b[i + 3] / 255;                      // 0,5 na beira → 1 no miolo
    const e = Math.max(0, 1 - Math.max(0, dentro - 0.42) / 0.45);
    const n = fbm(X * sc + ox, Y * sc + oy);
    let d = dens * (1 - agua * 0.5 + agua * n * 1.1) + borda * dens * e * e * 0.9;
    if (grad) { const t = Math.max(0, Math.min(1, ((X - grad[0]) * gx + (Y - grad[1]) * gy) / gl)); d *= grad[4] + (grad[5] - grad[4]) * t; }
    d += (at(X, Y) * 0.5 + at(X >> 1, Y >> 1) * 0.5 - 0.5) * 0.10 * dens;  // granulação
    const a = Math.max(0, Math.min(0.97, d * ma));
    const k = Math.max(0, Math.min(1, (fbm(X * sc * 1.4 + oy, Y * sc * 1.4 + ox) - 0.3) * 2.2));
    const Da = D[i + 3] / 255, oa = a + Da * (1 - a);
    for (let c = 0; c < 3; c++) {
      const p = A[c] + (B[c] - A[c]) * k, u = D[i + c];
      const mult = (p * u) / 255;                       // camadas transparentes se somam
      const col = Da ? p * (1 - Da * 0.55) + mult * Da * 0.55 : p;
      D[i + c] = (col * a + u * Da * (1 - a)) / (oa || 1);
    }
    D[i + 3] = oa * 255;
  }
  ctx.putImageData(img, x0, y0);
}

// ---------------------------------------------------------------- formas
const rot = (pts, x, y, a, s = 1) => pts.map(([u, v]) => [x + (u * Math.cos(a) - v * Math.sin(a)) * s, y + (u * Math.sin(a) + v * Math.cos(a)) * s]);
export function bolha(x, y, rx, ry = rx, wob = 0.12, n = 14) {
  const f = R() * TAU, p = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = 1 + Math.sin(a * 2 + f) * wob * 0.5 + (R() - 0.5) * wob; p.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]); }
  return deform(p, 0.1, 3);
}
// pétala apontando para -y, base em 0,0
function petala(larg, comp, fenda = 0.08) {
  const p = []; const n = 22;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = Math.PI * (1.5 - 0) * 0 + t * TAU;
    const s = Math.sin(a / 2);                          // 0 na base, 1 na ponta
    const w = Math.sin(a) * larg * 0.5 * (0.55 + 0.6 * s);
    let l = -comp * Math.pow(s, 1.15); if (Math.abs(t - 0.5) < 0.07) l += comp * fenda;
    p.push([-w, l]);
  }
  p.pop(); return p;
}
export const ROSA = { claro: '#f0bcc0', medio: '#dc8f9b', forte: '#bd5f74', miolo: '#a34a60' };
export const PESSEGO = { claro: '#f7d3bf', medio: '#eeb097', forte: '#d98a74', miolo: '#b9685a' };
export const LILAS = { claro: '#d9cdea', medio: '#b6a3d2', forte: '#8d78b3', miolo: '#6d5a94' };
export const CREME = { claro: '#f8e8d6', medio: '#f0d2b8', forte: '#dba98c', miolo: '#c08466' };
export const AZUL = { claro: '#c9dde8', medio: '#9dbdd0', forte: '#7196b0', miolo: '#547a96' };
export const VERDES = [['#a3b896', '#7f9a78'], ['#b7c4a0', '#8ba182'], ['#93ae9d', '#6f9084'], ['#c0c79c', '#97a878']];

/** Tira a tinta de baixo antes de pintar uma flor, como quem reserva o papel. */
function reservar(ctx, x, y, r) {
  ctx.save(); ctx.globalCompositeOperation = ctx.opaco ? 'source-over' : 'destination-out'; ctx.globalAlpha = ctx.opaco ? 0.6 : 0.9;
  ctx.filter = `blur(${r * 0.05}px)`; ctx.fillStyle = '#fffaf6'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.restore();
}
export function rosaSilvestre(ctx, x, y, r, P = ROSA, giro = R() * TAU, dens = 0.62) {
  reservar(ctx, x, y, r * 0.84);
  const ord = [0, 2, 4, 1, 3];
  for (const i of ord) {
    const a = giro + (i / 5) * TAU + rr(-0.08, 0.08), c = r * rr(0.94, 1.06);
    const pts = deform(rot(petala(r * 1.0, c, 0.1), x, y, a), 0.09, 2);
    mancha(ctx, pts, { c1: P.claro, c2: P.medio, dens, borda: 0.75, agua: 0.85, larg: Math.max(2, r * 0.07), escala: r * 0.5,
      grad: [x + Math.sin(a) * c, y - Math.cos(a) * c, x, y, 1.05, 0.7] });
    // pigmento que escorre do miolo
    mancha(ctx, deform(rot(petala(r * 0.34, c * 0.6, 0), x, y, a), 0.12, 2), { c1: P.forte, c2: P.medio, dens: dens * 0.62, borda: 0.1, blur: Math.max(1, r * 0.05), larg: 3, escala: r * 0.3,
      grad: [x + Math.sin(a) * c * 0.6, y - Math.cos(a) * c * 0.6, x, y, 0.1, 1.1] });
  }
  mancha(ctx, bolha(x, y, r * 0.15), { c1: '#c9b05e', c2: '#a9a55c', dens: 0.85, borda: 0.5, larg: 3 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + rr(-0.15, 0.15), d = r * rr(0.2, 0.33); ponto(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, r * rr(0.018, 0.034), R() < 0.6 ? '#b07f3c' : '#9a5a4c', 0.85); }
}
export const ponto = (ctx, x, y, r, c, d = 0.7) => mancha(ctx, bolha(x, y, Math.max(1.2, r), Math.max(1.2, r), 0.25, 7), { c1: c, dens: d, borda: 0.4, blur: 0.5, larg: 2, agua: 0.3 });

/** Rosa de jardim cheia (peônia): anéis de pétalas em concha, do claro para o escuro. */
export function peonia(ctx, x, y, r, P = ROSA, dens = 0.5) {
  const aneis = [[8, 1, 0.98, P.claro, P.medio, 1], [7, 0.8, 0.86, P.claro, P.medio, 1.05], [6, 0.6, 0.72, P.medio, P.claro, 1.05], [5, 0.42, 0.6, P.medio, P.forte, 1.0], [4, 0.26, 0.44, P.forte, P.medio, 1.05]];
  reservar(ctx, x, y, r * 0.86);
  let g = R() * TAU;
  for (const [n, k, l, c1, c2, d] of aneis) {
    g += 0.5;
    for (let i = 0; i < n; i++) {
      const a = g + (i / n) * TAU + rr(-0.1, 0.1), c = r * k * rr(0.92, 1.08);
      const cx = x + Math.sin(a) * r * k * 0.04, cy = y - Math.cos(a) * r * k * 0.04;
      const pts = deform(rot(petala(r * l * 1.15, c, rr(0.02, 0.12)), cx, cy, a), 0.13, 2);
      mancha(ctx, pts, { c1, c2, dens: dens * d, borda: 0.95, agua: 0.9, larg: Math.max(2, r * 0.045), escala: r * 0.4,
        grad: [x + Math.sin(a) * c, y - Math.cos(a) * c, x, y, 0.8, 1.15] });
    }
  }
  mancha(ctx, bolha(x, y, r * 0.13, r * 0.11, 0.3), { c1: P.miolo, c2: P.forte, dens: 0.7, borda: 0.5, larg: 3 });
  for (let i = 0; i < 5; i++) { const a = rr(0, TAU), d = r * rr(0.1, 0.2); mancha(ctx, risco(x + Math.cos(a) * d, y + Math.sin(a) * d, a + 1.5, r * 0.2, r * 0.028, 0.6), { c1: P.miolo, dens: 0.5, blur: 0.7, larg: 2 }); }
}
export function botao(ctx, x, y, r, a, P = ROSA) {
  const p = (w, c, da, d, c1, c2) => mancha(ctx, deform(rot(petala(w * r, c * r, 0), x, y, a + da), 0.08, 2), { c1, c2, dens: d, borda: 0.7, agua: 0.8, larg: Math.max(2, r * 0.07), escala: r * 0.5 });
  p(0.95, 1.5, 0, 0.62, P.medio, P.claro); p(0.65, 1.42, -0.22, 0.5, P.claro, P.medio); p(0.6, 1.35, 0.24, 0.55, P.medio, P.forte);
  const V = VERDES[0];
  for (const da of [-0.6, 0, 0.6]) mancha(ctx, deform(rot(petala(0.34 * r, 0.8 * r, 0), x, y, a + da), 0.08, 1), { c1: V[1], c2: V[0], dens: 0.75, borda: 0.5, larg: 2 });
}
function risco(x, y, a, len, w, curva = 0) {
  const L = [], Rr = []; const n = 10;
  for (let i = 0; i <= n; i++) { const t = i / n, b = a + curva * (t - 0.5); x += Math.sin(b) * len / n; y -= Math.cos(b) * len / n; const k = w * (1 - t * 0.6) * rr(0.8, 1.2) / 2; L.push([x - Math.cos(b) * k, y - Math.sin(b) * k]); Rr.unshift([x + Math.cos(b) * k, y + Math.sin(b) * k]); }
  return [...L, ...Rr];
}
/** Folha em duas metades, com a nervura clara do papel no meio. */
export function folha(ctx, x, y, len, a, V = VERDES[(R() * 4) | 0], larg = 0.42, dens = 0.66) {
  for (const s of [-1, 1]) {
    const p = [], n = 12;
    for (let i = 0; i <= n; i++) { const t = i / n; p.push([s * len * 0.012, -len * t]); }
    for (let i = n; i >= 0; i--) { const t = i / n; p.push([s * (len * 0.02 + Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 1.1) * len * larg * 0.5), -len * t]); }
    const pts = deform(rot(p, x, y, a + s * 0.02), 0.05, 1);
    mancha(ctx, pts, { c1: V[0], c2: V[1], dens: dens * (s < 0 ? 0.8 : 1.12), borda: 0.6, agua: 0.9, larg: Math.max(2, len * 0.035), escala: len * 0.3 });
  }
}
/** Ramo: haste curva com folhas aos pares. tipo: 'folha' | 'eucalipto' */
export function ramo(ctx, x, y, a, len, { curva = 0.6, tipo = 'folha', V = VERDES[(R() * 4) | 0], n = 6, tam = 0.3, ponta = true } = {}) {
  const st = 26; let px = x, py = y; const P = [];
  for (let i = 0; i <= st; i++) { const b = a + curva * (i / st - 0.3); P.push([px, py, b]); px += Math.sin(b) * len / st; py -= Math.cos(b) * len / st; }
  const w = Math.max(1.6, len * 0.012);
  const L = P.map(([X, Y, b], i) => [X - Math.cos(b) * w * (1 - i / st * 0.7), Y - Math.sin(b) * w * (1 - i / st * 0.7)]), Q = P.map(([X, Y, b], i) => [X + Math.cos(b) * w * (1 - i / st * 0.7), Y + Math.sin(b) * w * (1 - i / st * 0.7)]).reverse();
  mancha(ctx, [...L, ...Q], { c1: V[1], c2: '#a08a72', dens: 0.75, borda: 0.3, blur: 0.6, larg: 2 });
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 0.6), [X, Y, b] = P[Math.round(t * st)], s = len * tam * (1.1 - t * 0.55);
    for (const k of [-1, 1]) {
      if (tipo === 'eucalipto') { const q = b + k * rr(0.95, 1.2); mancha(ctx, bolha(X + Math.sin(q) * s * 0.42, Y - Math.cos(q) * s * 0.42, s * 0.36, s * 0.4, 0.1), { c1: V[0], c2: V[1], dens: rr(0.42, 0.7), borda: 0.7, agua: 0.9, larg: Math.max(2, s * 0.06), escala: s * 0.5 }); }
      else folha(ctx, X, Y, s * rr(0.85, 1.1), b + k * rr(0.6, 0.9), V);
    }
  }
  if (ponta) { const [X, Y, b] = P[st]; tipo === 'eucalipto' ? mancha(ctx, bolha(X, Y, len * tam * 0.16), { c1: V[0], c2: V[1], dens: 0.6, borda: 0.7, larg: 3 }) : folha(ctx, X, Y, len * tam * 0.6, b, V); }
  return P;
}
export function lavanda(ctx, x, y, a, len, P = LILAS) {
  const H = risco(x, y, a, len, Math.max(2, len * 0.014), 0.25); mancha(ctx, H, { c1: '#8fa386', dens: 0.75, blur: 0.6, larg: 2 });
  for (let i = 0; i < 11; i++) { const t = 0.48 + i * 0.05, X = x + Math.sin(a) * len * t, Y = y - Math.cos(a) * len * t, s = len * 0.045 * (1.25 - i * 0.06);
    for (const k of [-1, 1]) mancha(ctx, bolha(X + Math.cos(a) * k * s * 0.8, Y + Math.sin(a) * k * s * 0.8, s * 0.72, s * 0.95, 0.2, 8), { c1: i % 2 ? P.medio : P.claro, c2: P.forte, dens: rr(0.5, 0.85), borda: 0.5, larg: 2, escala: 9 }); }
}
export function mosquitinho(ctx, x, y, a, len, cor = CREME) {
  for (let i = 0; i < 7; i++) { const b = a + (i - 3) * 0.17 + rr(-0.05, 0.05), l = len * rr(0.7, 1);
    mancha(ctx, risco(x, y, b, l, 2.4, rr(-0.2, 0.2)), { c1: '#a3b093', dens: 0.6, blur: 0.5, larg: 2 });
    for (let j = 0; j < 4; j++) mancha(ctx, bolha(x + Math.sin(b) * l + rr(-1, 1) * len * 0.07, y - Math.cos(b) * l + rr(-1, 1) * len * 0.07, len * 0.034, len * 0.034, 0.3, 8), { c1: cor.claro, c2: cor.forte, dens: 0.75, borda: 0.8, larg: 2, escala: 8 }); }
}
/** Mancha solta de fundo (aguada). */
export function aguada(ctx, x, y, rx, ry, c1, c2, dens = 0.3, extra = {}) {
  for (let i = 0; i < 3; i++) mancha(ctx, deform(bolha(x + rr(-1, 1) * rx * 0.06, y + rr(-1, 1) * ry * 0.06, rx * rr(0.86, 1), ry * rr(0.86, 1), 0.16, 12), 0.16, 1), { c1, c2, dens: dens * 0.5, borda: 0.4, agua: 1.1, larg: Math.max(4, Math.min(rx, ry) * 0.06), escala: Math.max(rx, ry) * 0.4, blur: 1.4, ...extra });
}
export const tela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
