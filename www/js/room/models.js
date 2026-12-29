// =====================================================================
//  Modelos 3D simples feitos em código (placeholders).
//  Cada função devolve um THREE.Group com a base no chão (y = 0)
//  e centralizado em x/z. Itens de parede ficam com as costas em z = 0
//  e virados para +z. Quando o Arthur colocar um .glb no catálogo,
//  o modelo de verdade substitui estes.
// =====================================================================
import * as THREE from 'three';

const M = {};
function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!M[k]) M[k] = new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...opts });
  return M[k];
}
const WOOD = 0x7a4a2b, WOOD_DARK = 0x4e2e1b, WOOD_LIGHT = 0xa8754a, ROSE = 0xc98b8b, ROSE_DARK = 0xa86a6e;
const GOLD = () => mat(0xc9a24a, { metalness: 0.7, roughness: 0.35 });
const CREAM = 0xf3e6cf, WINE = 0x8e2c3a, GREEN = 0x6f8a52, BRASS = () => mat(0xb8893f, { metalness: 0.6, roughness: 0.4 });

function add(g, mesh, x = 0, y = 0, z = 0) {
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}
const box = (g, w, h, d, m, x, y, z) => add(g, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z);
const cyl = (g, rt, rb, h, m, x, y, z, seg = 24) => add(g, new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m), x, y, z);
const sph = (g, r, m, x, y, z) => add(g, new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m), x, y, z);

const BOOK_COLORS = [0x8e2c3a, 0x5a3a26, 0x6f8a52, 0xb8893f, 0x3f4f6b, 0xc98b8b, 0x7a4a2b, 0x2f4a3a];
function bookRow(g, width, y, z, depth = 0.22, maxH = 0.3) {
  let x = -width / 2 + 0.02;
  let i = 0;
  while (x < width / 2 - 0.05) {
    const w = 0.03 + Math.random() * 0.04;
    const h = maxH * (0.7 + Math.random() * 0.3);
    const b = box(g, w, h, depth * (0.8 + Math.random() * 0.2), mat(BOOK_COLORS[i++ % BOOK_COLORS.length]), x + w / 2, y + h / 2, z);
    if (Math.random() < 0.08) b.rotation.z = 0.15;
    x += w + 0.004;
  }
}

export const BUILDERS = {
  tapeteRedondo() {
    const g = new THREE.Group();
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.02, 48), mat(ROSE)), 0, 0.01, 0);
    add(g, new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.035, 8, 48), mat(CREAM)), 0, 0.022, 0).rotation.x = Math.PI / 2;
    add(g, new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 8, 48), mat(WINE)), 0, 0.022, 0).rotation.x = Math.PI / 2;
    return g;
  },
  tapetePersa() {
    const g = new THREE.Group();
    box(g, 2.4, 0.02, 1.6, mat(WINE), 0, 0.01, 0);
    box(g, 2.1, 0.022, 1.3, mat(0xb8893f), 0, 0.012, 0);
    box(g, 1.9, 0.024, 1.1, mat(0x6b1f2b), 0, 0.013, 0);
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.026, 6), mat(CREAM)), 0, 0.014, 0);
    return g;
  },
  vasoPlanta() {
    const g = new THREE.Group();
    cyl(g, 0.17, 0.12, 0.3, mat(0xb8654a), 0, 0.15, 0);
    for (let i = 0; i < 9; i++) {
      const leaf = sph(g, 0.14, mat(i % 2 ? GREEN : 0x587042), 0, 0, 0);
      leaf.scale.set(0.55, 1.4, 0.3);
      const a = (i / 9) * Math.PI * 2;
      leaf.position.set(Math.cos(a) * 0.1, 0.5 + (i % 3) * 0.08, Math.sin(a) * 0.1);
      leaf.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5);
    }
    return g;
  },
  pilhaLivros() {
    const g = new THREE.Group();
    let y = 0;
    for (let i = 0; i < 4; i++) {
      const h = 0.05 + Math.random() * 0.03;
      const b = box(g, 0.32 - i * 0.02, h, 0.22 - i * 0.01, mat(BOOK_COLORS[(i * 3) % BOOK_COLORS.length]), 0, y + h / 2, 0);
      b.rotation.y = (Math.random() - 0.5) * 0.4;
      y += h;
    }
    return g;
  },
  xicara() {
    const g = new THREE.Group();
    cyl(g, 0.1, 0.1, 0.012, mat(0xfaf3e6, { roughness: 0.3 }), 0, 0.006, 0, 32);
    cyl(g, 0.06, 0.04, 0.07, mat(0xfaf3e6, { roughness: 0.3 }), 0, 0.047, 0, 32);
    cyl(g, 0.055, 0.055, 0.005, mat(0x7a4a2b), 0, 0.08, 0, 32);
    const handle = add(g, new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 8, 16), GOLD()), 0.065, 0.05, 0);
    handle.rotation.y = 0;
    add(g, new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.004, 6, 32), mat(ROSE)), 0, 0.075, 0).rotation.x = Math.PI / 2;
    return g;
  },
  cestoLa() {
    const g = new THREE.Group();
    cyl(g, 0.24, 0.2, 0.28, mat(0xc9a06a, { roughness: 1 }), 0, 0.14, 0);
    [ROSE, CREAM, WINE, GREEN].forEach((c, i) => sph(g, 0.09, mat(c, { roughness: 1 }), Math.cos(i * 1.6) * 0.1, 0.3, Math.sin(i * 1.6) * 0.1));
    return g;
  },
  cadeira() {
    const g = new THREE.Group();
    const w = mat(WOOD);
    [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([x, z]) => box(g, 0.05, 0.45, 0.05, w, x, 0.225, z));
    box(g, 0.48, 0.05, 0.48, w, 0, 0.47, 0);
    box(g, 0.44, 0.04, 0.44, mat(ROSE), 0, 0.51, 0);
    [-0.2, 0.2].forEach((x) => box(g, 0.05, 0.55, 0.05, w, x, 0.77, -0.21));
    box(g, 0.45, 0.25, 0.04, w, 0, 0.88, -0.21);
    return g;
  },
  mesinha() {
    const g = new THREE.Group();
    cyl(g, 0.32, 0.32, 0.04, mat(WOOD), 0, 0.58, 0, 32);
    cyl(g, 0.04, 0.06, 0.56, mat(WOOD_DARK), 0, 0.28, 0);
    for (let i = 0; i < 3; i++) {
      const f = box(g, 0.4, 0.04, 0.06, mat(WOOD_DARK), 0, 0.03, 0);
      f.rotation.y = (i / 3) * Math.PI;
    }
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.005, 32), mat(0xfaf3e6)), 0, 0.603, 0);
    return g;
  },
  abajur(night) {
    const g = new THREE.Group();
    cyl(g, 0.09, 0.11, 0.04, BRASS(), 0, 0.02, 0);
    cyl(g, 0.015, 0.015, 0.32, BRASS(), 0, 0.2, 0);
    sph(g, 0.07, mat(ROSE_DARK), 0, 0.12, 0);
    const shade = cyl(g, 0.1, 0.18, 0.2, mat(0xf0d9b5, { emissive: 0xffc77a, emissiveIntensity: night ? 0.9 : 0.05, side: THREE.DoubleSide }), 0, 0.42, 0, 32);
    shade.material = shade.material.clone();
    shade.userData.glow = true;
    g.userData.light = { y: 0.42, intensity: 2.2, distance: 4 };
    return g;
  },
  luminariaChao(night) {
    const g = new THREE.Group();
    cyl(g, 0.18, 0.2, 0.04, BRASS(), 0, 0.02, 0);
    cyl(g, 0.02, 0.02, 1.45, BRASS(), 0, 0.75, 0);
    const shade = cyl(g, 0.16, 0.28, 0.3, mat(0xecc9c3, { emissive: 0xffc77a, emissiveIntensity: night ? 0.9 : 0.05, side: THREE.DoubleSide }), 0, 1.55, 0, 32);
    shade.material = shade.material.clone();
    shade.userData.glow = true;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      sph(g, 0.015, GOLD(), Math.cos(a) * 0.28, 1.39, Math.sin(a) * 0.28);
    }
    g.userData.light = { y: 1.5, intensity: 3.5, distance: 6 };
    return g;
  },
  poltrona() {
    const g = new THREE.Group();
    const f = mat(ROSE, { roughness: 0.95 });
    box(g, 0.9, 0.35, 0.8, f, 0, 0.32, 0);
    box(g, 0.7, 0.12, 0.65, mat(0xd9a5a0, { roughness: 0.95 }), 0, 0.55, 0.05);
    const back = box(g, 0.9, 0.7, 0.18, f, 0, 0.8, -0.33);
    back.rotation.x = -0.12;
    [-0.42, 0.42].forEach((x) => { box(g, 0.14, 0.35, 0.78, f, x, 0.62, 0); cyl(g, 0.08, 0.08, 0.78, f, x, 0.8, 0).rotation.x = Math.PI / 2; });
    [[-0.38, -0.32], [0.38, -0.32], [-0.38, 0.32], [0.38, 0.32]].forEach(([x, z]) => cyl(g, 0.03, 0.02, 0.15, mat(WOOD_DARK), x, 0.075, z));
    for (let i = -1; i <= 1; i++) sph(g, 0.02, GOLD(), i * 0.25, 1.0, -0.26);
    return g;
  },
  sofa() {
    const g = new THREE.Group();
    const f = mat(WINE, { roughness: 0.6 });
    box(g, 2.0, 0.38, 0.85, f, 0, 0.32, 0);
    box(g, 2.0, 0.6, 0.22, f, 0, 0.8, -0.32);
    [-0.95, 0.95].forEach((x) => { box(g, 0.2, 0.3, 0.85, f, x, 0.62, 0); cyl(g, 0.12, 0.12, 0.85, f, x, 0.8, 0).rotation.x = Math.PI / 2; });
    [-0.45, 0.45].forEach((x) => box(g, 0.88, 0.12, 0.62, mat(0x9e3a48, { roughness: 0.6 }), x, 0.57, 0.06));
    for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) sph(g, 0.018, GOLD(), -0.8 + i * 0.2, 0.75 + j * 0.2, -0.2);
    [[-0.9, -0.35], [0.9, -0.35], [-0.9, 0.35], [0.9, 0.35]].forEach(([x, z]) => cyl(g, 0.04, 0.03, 0.13, mat(WOOD_DARK), x, 0.065, z));
    sph(g, 0.17, mat(0xecc9c3), -0.7, 0.75, -0.1).scale.set(1, 1, 0.45);
    return g;
  },
  estante() {
    const g = new THREE.Group();
    const w = mat(WOOD_DARK);
    box(g, 1.2, 2.0, 0.05, w, 0, 1.0, -0.15);
    [-0.58, 0.58].forEach((x) => box(g, 0.05, 2.0, 0.35, w, x, 1.0, 0));
    for (let i = 0; i < 5; i++) box(g, 1.15, 0.04, 0.33, w, 0, 0.05 + i * 0.47, 0);
    box(g, 1.3, 0.08, 0.4, w, 0, 2.02, 0);
    for (let i = 0; i < 4; i++) bookRow(g, 1.1, 0.07 + i * 0.47, 0.02, 0.24, 0.36);
    return g;
  },
  vitrola() {
    const g = new THREE.Group();
    box(g, 0.8, 0.6, 0.5, mat(WOOD), 0, 0.3, 0);
    box(g, 0.74, 0.5, 0.02, mat(WOOD_LIGHT), 0, 0.3, 0.255);
    [[-0.36, -0.22], [0.36, -0.22], [-0.36, 0.22], [0.36, 0.22]].forEach(([x, z]) => cyl(g, 0.03, 0.02, 0.15, mat(WOOD_DARK), x, -0.0, z));
    g.children.forEach((c) => { c.position.y += 0.12; });
    cyl(g, 0.2, 0.2, 0.02, mat(0x1a1a1a, { roughness: 0.3 }), -0.1, 0.85, 0, 40);
    cyl(g, 0.06, 0.06, 0.022, mat(WINE), -0.1, 0.852, 0);
    const horn = add(g, new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 32, 1, true), mat(0xc9a24a, { metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide })), 0.18, 1.25, -0.05);
    horn.rotation.z = 0.9;
    cyl(g, 0.02, 0.02, 0.35, BRASS(), 0.25, 0.98, -0.05);
    return g;
  },
  gato() {
    const g = new THREE.Group();
    const fur = mat(0xd9893f, { roughness: 1 });
    const body = sph(g, 0.22, fur, 0, 0.14, 0); body.scale.set(1.2, 0.6, 1);
    const head = sph(g, 0.12, fur, 0.22, 0.17, 0.1);
    [-0.05, 0.05].forEach((dz) => { const e = add(g, new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 4), fur), 0.24, 0.29, 0.1 + dz); e.rotation.z = -0.2; });
    const tail = add(g, new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 24, Math.PI), fur), -0.02, 0.06, 0.08);
    tail.rotation.x = Math.PI / 2;
    [-0.04, 0.04].forEach((dz) => box(g, 0.035, 0.006, 0.006, mat(0x3b2418), 0.32, 0.18, 0.1 + dz));
    head.scale.set(1, 0.9, 1);
    return g;
  },
  lareira(night) {
    const g = new THREE.Group();
    const stone = mat(0xe9dcc6, { roughness: 0.9 });
    box(g, 1.6, 1.15, 0.45, stone, 0, 0.575, 0);
    box(g, 1.8, 0.1, 0.55, mat(WOOD_DARK), 0, 1.2, 0.02);
    box(g, 0.9, 0.7, 0.3, mat(0x2a1a12), 0, 0.4, 0.09);
    const fire = sph(g, 0.18, mat(0xff8a3d, { emissive: 0xff6a1a, emissiveIntensity: night ? 2 : 0.8 }), 0, 0.22, 0.12);
    fire.scale.set(1.4, 1.2, 0.6);
    fire.userData.glow = true; fire.userData.fire = true;
    [-0.15, 0.15].forEach((x) => { const l = cyl(g, 0.05, 0.05, 0.5, mat(WOOD), x, 0.1, 0.12); l.rotation.z = Math.PI / 2; l.rotation.y = x * 2; });
    [-0.6, 0.6].forEach((x) => box(g, 0.12, 1.15, 0.5, mat(0xd9c9ad), x, 0.575, 0.02));
    // enfeites em cima
    cyl(g, 0.05, 0.06, 0.25, BRASS(), -0.6, 1.37, 0.05);
    sph(g, 0.05, mat(0xfff3d6, { emissive: 0xffd28a, emissiveIntensity: night ? 1 : 0.1 }), -0.6, 1.53, 0.05);
    g.userData.light = { y: 0.4, z: 0.4, intensity: 4, distance: 6, color: 0xff9a50 };
    return g;
  },
  piano() {
    const g = new THREE.Group();
    const w = mat(0x2b1a12, { roughness: 0.25 });
    box(g, 1.5, 1.25, 0.55, w, 0, 0.625, -0.05);
    box(g, 1.5, 0.08, 0.35, w, 0, 0.72, 0.35);
    box(g, 1.38, 0.03, 0.18, mat(0xfaf6ee, { roughness: 0.3 }), 0, 0.775, 0.32);
    for (let i = 0; i < 30; i++) if (i % 7 !== 2 && i % 7 !== 6) box(g, 0.025, 0.03, 0.1, mat(0x111111), -0.66 + i * 0.046, 0.8, 0.28);
    [-0.68, 0.68].forEach((x) => box(g, 0.08, 0.72, 0.1, w, x, 0.36, 0.45));
    box(g, 0.5, 0.35, 0.02, mat(0xfaf3e6), 0, 1.05, 0.24).rotation.x = -0.2;
    cyl(g, 0.05, 0.06, 0.2, BRASS(), 0.55, 1.35, 0);
    return g;
  },
  // ---------- itens de parede (costas em z=0, virados para +z) ----------
  quadroFlores() {
    const g = new THREE.Group();
    box(g, 0.8, 1.0, 0.05, GOLD(), 0, 0, 0.025);
    box(g, 0.66, 0.86, 0.02, mat(0xf3e6cf), 0, 0, 0.055);
    [[0, 0.1, ROSE], [-0.12, -0.05, 0xd9a5a0], [0.13, -0.08, WINE], [0, -0.22, 0xecc9c3]].forEach(([x, y, c]) => {
      const s = sph(g, 0.1, mat(c), x, y, 0.07); s.scale.z = 0.25;
    });
    [[-0.2, 0.2], [0.2, 0.18], [0.05, -0.32]].forEach(([x, y]) => { const s = sph(g, 0.06, mat(GREEN), x, y, 0.068); s.scale.set(1.6, 0.7, 0.2); });
    return g;
  },
  relogio() {
    const g = new THREE.Group();
    cyl(g, 0.28, 0.28, 0.06, BRASS(), 0, 0, 0.03, 40).rotation.x = Math.PI / 2;
    cyl(g, 0.24, 0.24, 0.02, mat(0xfaf3e6), 0, 0, 0.065, 40).rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; box(g, 0.015, 0.04, 0.01, mat(0x3b2418), Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0.08).rotation.z = -a; }
    const h = box(g, 0.02, 0.12, 0.01, mat(0x3b2418), 0, 0.05, 0.085); h.userData.hand = 'h';
    const m = box(g, 0.012, 0.18, 0.01, mat(0x3b2418), 0, 0.08, 0.09); m.userData.hand = 'm';
    sph(g, 0.02, GOLD(), 0, 0, 0.09);
    return g;
  },
  prateleira() {
    const g = new THREE.Group();
    box(g, 1.2, 0.05, 0.28, mat(WOOD), 0, 0, 0.14);
    [-0.45, 0.45].forEach((x) => { const s = box(g, 0.04, 0.2, 0.04, BRASS(), x, -0.1, 0.12); s.rotation.x = 0.6; });
    bookRow(g, 0.8, 0.025, 0.14, 0.2, 0.26);
    g.children.forEach((c) => { if (c.position.x > 0.25 && c.position.y > 0.05) c.visible = false; });
    cyl(g, 0.06, 0.05, 0.14, mat(0xb8654a), 0.45, 0.095, 0.14);
    const l = sph(g, 0.09, mat(GREEN), 0.45, 0.22, 0.14); l.scale.y = 0.7;
    return g;
  },
  cortinas() {
    const g = new THREE.Group();
    cyl(g, 0.025, 0.025, 2.2, BRASS(), 0, 0.95, 0.12).rotation.z = Math.PI / 2;
    [-0.85, 0.85].forEach((x) => {
      for (let i = 0; i < 4; i++) {
        const p = cyl(g, 0.07, 0.11, 1.9, mat(WINE, { roughness: 1 }), x + (x < 0 ? -1 : 1) * i * 0.06, 0, 0.1);
        p.position.y = 0;
      }
      box(g, 0.32, 0.06, 0.2, GOLD(), x, -0.1, 0.13);
    });
    box(g, 2.0, 0.3, 0.06, mat(0x7a2533, { roughness: 1 }), 0, 0.82, 0.14);
    return g;
  },
};

/** Vista da janela: céu lavado, colinas e um canteiro de flores, de dia ou de noite. */
function paisagem(night) {
  const c = document.createElement('canvas'); c.width = 420; c.height = 450;
  const x = c.getContext('2d');
  const ceu = x.createLinearGradient(0, 0, 0, 330);
  (night ? ['#4d4a7c', '#7a6d9f', '#b497b4'] : ['#bcd6e6', '#dbe6ea', '#f8e2da']).forEach((k, i) => ceu.addColorStop(i / 2, k));
  x.fillStyle = ceu; x.fillRect(0, 0, 420, 450);
  x.filter = 'blur(9px)'; x.fillStyle = night ? 'rgba(214,196,226,.28)' : 'rgba(255,255,255,.75)';
  [[90, 90, 60, 18], [140, 105, 70, 16], [300, 150, 80, 17], [250, 60, 48, 12]].forEach(([a, b, w, h]) => { x.beginPath(); x.ellipse(a, b, w, h, 0, 0, 7); x.fill(); });
  x.filter = 'blur(2px)';
  (night ? ['#6f6c95', '#5f6b84', '#54667a'] : ['#c9d3dc', '#c3d2bd', '#adc3a2']).forEach((k, i) => { x.fillStyle = k; x.beginPath(); x.moveTo(0, 450); for (let a = 0; a <= 420; a += 20) x.lineTo(a, 285 + i * 38 + Math.sin(a / (70 - i * 9) + i * 2) * 20); x.lineTo(420, 450); x.fill(); });
  x.filter = 'none';
  const cores = night ? ['#a98bb0', '#9187bd', '#b894a4'] : ['#e3a3ae', '#c3b2dc', '#f0c0a4', '#fff6ef'];
  for (let i = 0; i < 90; i++) { x.globalAlpha = 0.75; x.fillStyle = cores[i % cores.length]; const a = (i * 97) % 420, b = 385 + ((i * 53) % 62), r = 4 + (i % 4) * 1.6; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(a + Math.cos(k * 1.257) * r * 0.7, b + Math.sin(k * 1.257) * r * 0.7, r * 0.6, 0, 7); x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Moldura da janela (faz parte da sala, não é item). */
export function buildWindow(night) {
  const g = new THREE.Group();
  const frame = mat(0xfffaf6);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.5), new THREE.MeshBasicMaterial({ map: paisagem(night), toneMapped: false }));
  sky.position.z = 0.01;
  sky.userData.sky = true;
  g.add(sky);
  if (night) {
    const moon = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), new THREE.MeshBasicMaterial({ color: 0xfff6d6 }));
    moon.position.set(0.35, 0.4, 0.015);
    g.add(moon);
  }
  box(g, 1.55, 0.08, 0.12, frame, 0, 0.78, 0.05);
  box(g, 1.55, 0.08, 0.12, frame, 0, -0.78, 0.05);
  box(g, 0.08, 1.6, 0.12, frame, -0.74, 0, 0.05);
  box(g, 0.08, 1.6, 0.12, frame, 0.74, 0, 0.05);
  box(g, 0.04, 1.5, 0.06, frame, 0, 0, 0.04);
  box(g, 1.4, 0.04, 0.06, frame, 0, 0.15, 0.04);
  box(g, 1.75, 0.06, 0.25, frame, 0, -0.84, 0.1);
  return g;
}
