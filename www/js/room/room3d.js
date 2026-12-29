// =====================================================================
//  Sala 3D (three.js)
//  - 1 dedo: gira a câmera | 2 dedos: zoom e arrastar a câmera
//  - Toque num móvel: seleciona. Arraste o móvel selecionado para mover.
// =====================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/meshopt/meshopt_decoder.js';
import { BUILDERS, buildWindow } from './models.js';
import { itemById } from './catalog.js';

const HALF = 3;          // sala de 6 x 6 metros
const WALL_H = 3.1;
const gltfCache = new Map();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// partes que se mexem nos .glb: nome do nó -> ponto em torno do qual ele gira/estica
const PIVOTS = { hand_h: [0, 0, 0], hand_m: [0, 0, 0], fire: [0, 0.2, 0], breath: [0, 0.082, 0] };

function loadGLB(url) {
  if (!gltfCache.has(url)) {
    const p = new Promise((res, rej) => loader.load(url, (g) => res(g.scene), undefined, rej));
    p.catch(() => gltfCache.delete(url)); // se falhou, tenta de novo na próxima vez
    gltfCache.set(url, p);
  }
  return gltfCache.get(url).then((s) => s.clone(true));
}

function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 4;
  return t;
}

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = {}; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt)));
  return '#' + c.getHexString();
}

export class Room3D {
  constructor(container, { placed, wall, night, onChange, onSelect }) {
    this.container = container;
    this.placed = placed;          // array do estado (é alterado aqui dentro)
    this.onChange = onChange;
    this.onSelect = onSelect;
    this.night = !!night;
    this.objects = new Map();      // uid -> Object3D
    this.lights = [];
    this.selected = null;

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true }));
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.NeutralToneMapping;
    r.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(r.domElement);
    r.domElement.style.touchAction = 'none';

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    this.camera.position.set(6.2, 4.6, 6.2);

    const c = (this.controls = new OrbitControls(this.camera, r.domElement));
    c.target.set(-0.3, 0.9, -0.3);
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.minDistance = 2.5;
    c.maxDistance = 13;
    c.maxPolarAngle = Math.PI * 0.47;
    c.minPolarAngle = 0.25;
    c.minAzimuthAngle = -0.15;
    c.maxAzimuthAngle = Math.PI / 2 + 0.15;
    c.screenSpacePanning = true;
    c.addEventListener('change', () => {
      c.target.x = THREE.MathUtils.clamp(c.target.x, -HALF + 0.3, HALF);
      c.target.z = THREE.MathUtils.clamp(c.target.z, -HALF + 0.3, HALF);
      c.target.y = THREE.MathUtils.clamp(c.target.y, 0.2, 2.5);
    });

    this.buildRoom(wall);
    this.setupLights();
    this.sync();
    this.setupPointer();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    this.clock = new THREE.Clock();
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      this.tick();
    };
    loop();
  }

  // ------------------------------------------------------------ sala
  buildRoom(wallColor) {
    const s = this.scene;
    this.roomGroup?.removeFromParent();
    const g = (this.roomGroup = new THREE.Group());
    s.add(g);

    const floorTex = canvasTex(512, 512, (x, w, h) => {
      const planks = 6;
      for (let i = 0; i < planks; i++) {
        const base = ['#dcc7b1', '#d2bba4', '#e2d0bd', '#d8c0a8'][i % 4];
        x.fillStyle = base;
        x.fillRect(0, (i * h) / planks, w, h / planks);
        for (let k = 0; k < 40; k++) {
          x.strokeStyle = `rgba(150,112,92,${Math.random() * 0.22})`;
          x.beginPath();
          const y = (i * h) / planks + Math.random() * (h / planks);
          x.moveTo(0, y); x.bezierCurveTo(w / 3, y + 3, (2 * w) / 3, y - 3, w, y);
          x.stroke();
        }
        x.fillStyle = 'rgba(140,104,90,.45)';
        x.fillRect(0, (i * h) / planks, w, 2);
        x.fillRect(((i * 137) % w), (i * h) / planks, 2, h / planks);
      }
    }, [3, 3]);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.userData.floor = true;
    g.add(floor);
    this.floor = floor;

    // papel de parede: aguada suave com raminhos de flores pintados
    const wallTex = canvasTex(1024, 1024, (x, w, h) => {
      x.fillStyle = wallColor; x.fillRect(0, 0, w, h);
      const claro = shade(wallColor, 0.035), escuro = shade(wallColor, -0.03);
      for (let i = 0; i < 26; i++) {
        const cx = Math.random() * w, cy = Math.random() * h, r = 90 + Math.random() * 130;
        for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
          const g = x.createRadialGradient(cx + dx, cy + dy, 0, cx + dx, cy + dy, r);
          g.addColorStop(0, i % 2 ? claro : escuro); g.addColorStop(1, (i % 2 ? claro : escuro) + '00');
          x.globalAlpha = 0.5; x.fillStyle = g; x.fillRect(cx + dx - r, cy + dy - r, r * 2, r * 2);
        }
      }
      const petalas = (cx, cy, r, cor, giro) => {
        for (let k = 0; k < 5; k++) {
          x.save(); x.translate(cx, cy); x.rotate(giro + (k / 5) * Math.PI * 2);
          x.globalAlpha = 0.5; x.fillStyle = cor;
          x.beginPath(); x.ellipse(0, -r * 0.56, r * 0.4, r * 0.5, 0, 0, Math.PI * 2); x.fill();
          x.globalAlpha = 0.35; x.strokeStyle = cor; x.lineWidth = 2; x.stroke(); x.restore();
        }
        x.globalAlpha = 0.8; x.fillStyle = '#d9b36c'; x.beginPath(); x.arc(cx, cy, r * 0.15, 0, Math.PI * 2); x.fill();
      };
      const raminho = (cx, cy, giro, cor) => {
        x.save(); x.translate(cx, cy); x.rotate(giro);
        x.globalAlpha = 0.6; x.strokeStyle = '#94a888'; x.lineWidth = 3;
        x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(16, 55, -4, 112); x.stroke();
        x.fillStyle = '#a5b897'; x.globalAlpha = 0.55;
        [[8, 34, 0.9], [2, 48, -0.9], [8, 70, 0.8], [-2, 84, -0.8]].forEach(([a, b, t]) => { x.beginPath(); x.ellipse(a + Math.sin(t) * 18, b - 8, 8, 19, t, 0, Math.PI * 2); x.fill(); });
        x.restore();
        petalas(cx, cy, 40, cor, giro);
      };
      const cores = ['#d98d9b', '#b7a3d0', '#e5a88d', '#d98d9b'];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) raminho(i * 256 + (j % 2 ? 200 : 72), j * 256 + 70, (i + j) % 2 ? 0.5 : -0.5, cores[(i + j * 2) % 4]);
      x.globalAlpha = 1;
    }, [2, 1]);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 });
    const lowerMat = new THREE.MeshStandardMaterial({ color: shade(wallColor, 0.045), roughness: 0.9 });
    const trim = new THREE.MeshStandardMaterial({ color: 0xfffaf6, roughness: 0.8 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe3cdb6, roughness: 0.8 }); // roda-meio de madeira clara

    const back = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, WALL_H), wallMat);
    back.position.set(0, WALL_H / 2, -HALF);
    back.receiveShadow = true;
    back.userData.wall = 'back';
    const left = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, WALL_H), wallMat);
    left.rotation.y = Math.PI / 2;
    left.position.set(-HALF, WALL_H / 2, 0);
    left.receiveShadow = true;
    left.userData.wall = 'left';
    g.add(back, left);
    this.walls = [back, left];

    const strip = (len, h, y, m, depth, along) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(along === 'x' ? len : depth, h, along === 'x' ? depth : len), m);
      b.receiveShadow = true;
      return b;
    };
    // lambri (parte de baixo), roda-meio dourado e rodapé
    const lb = strip(HALF * 2, 0.9, 0, lowerMat, 0.04, 'x'); lb.position.set(0, 0.45, -HALF + 0.02); g.add(lb);
    const ll = strip(HALF * 2, 0.9, 0, lowerMat, 0.04, 'z'); ll.position.set(-HALF + 0.02, 0.45, 0); g.add(ll);
    const rb = strip(HALF * 2, 0.05, 0, gold, 0.07, 'x'); rb.position.set(0, 0.92, -HALF + 0.035); g.add(rb);
    const rl = strip(HALF * 2, 0.05, 0, gold, 0.07, 'z'); rl.position.set(-HALF + 0.035, 0.92, 0); g.add(rl);
    const bb = strip(HALF * 2, 0.14, 0, trim, 0.08, 'x'); bb.position.set(0, 0.07, -HALF + 0.04); g.add(bb);
    const bl = strip(HALF * 2, 0.14, 0, trim, 0.08, 'z'); bl.position.set(-HALF + 0.04, 0.07, 0); g.add(bl);
    const cb = strip(HALF * 2, 0.12, 0, trim, 0.1, 'x'); cb.position.set(0, WALL_H - 0.06, -HALF + 0.05); g.add(cb);
    const cl = strip(HALF * 2, 0.12, 0, trim, 0.1, 'z'); cl.position.set(-HALF + 0.05, WALL_H - 0.06, 0); g.add(cl);
    // quina
    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.12, WALL_H, 0.12), trim);
    corner.position.set(-HALF + 0.06, WALL_H / 2, -HALF + 0.06);
    g.add(corner);

    // janela na parede da esquerda
    this.windowGroup = buildWindow(this.night);
    this.windowGroup.position.set(-HALF + 0.01, 1.75, 0.6);
    this.windowGroup.rotation.y = Math.PI / 2;
    g.add(this.windowGroup);
  }

  setWall(color) {
    this.buildRoom(color);
    this.sync(true);
  }

  setupLights() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight(0xfffaf7, 0xd9c2bd, 1.2);
    s.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d0, 2.2);
    this.sun.position.set(-1, 6, 3);
    this.sun.target.position.set(0.5, 0, -0.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
    this.sun.shadow.bias = -0.0008;
    s.add(this.sun, this.sun.target);
    this.windowLight = new THREE.PointLight(0xdbeeff, 3, 7);
    this.windowLight.position.set(-2.3, 1.8, 0.6);
    s.add(this.windowLight);
    this.applyNight();
  }

  applyNight() {
    const n = this.night;
    this.scene.background = new THREE.Color(n ? 0x5a5070 : 0xf9eeec);
    this.hemi.intensity = n ? 0.95 : 2.15;
    this.hemi.color.set(n ? 0xc9c0ea : 0xfffaf7);
    this.sun.intensity = n ? 0.45 : 1.35;
    this.sun.color.set(n ? 0xa9a6e0 : 0xfff1e2);
    this.windowLight.intensity = n ? 0.6 : 1.4;
    this.windowLight.color.set(n ? 0x9a9ee0 : 0xfff3ea);
    this.renderer.toneMappingExposure = 1.0;
  }

  setNight(n) {
    this.night = n;
    this.applyNight();
    const old = this.windowGroup;
    this.windowGroup = buildWindow(n);
    this.windowGroup.position.copy(old.position);
    this.windowGroup.rotation.copy(old.rotation);
    old.removeFromParent();
    this.roomGroup.add(this.windowGroup);
    this.sync(true);
  }

  // ------------------------------------------------------------ itens
  async makeObject(p) {
    const item = itemById(p.itemId);
    if (!item) return null;
    let obj = null;
    if (item.model) {
      try {
        obj = await loadGLB(item.model);
        if (item.size) { // modelo de fora: ajusta o tamanho e centraliza
          const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
          obj.scale.multiplyScalar(item.size / (size.y || 1));
          if (item.rotY) obj.rotation.y = THREE.MathUtils.degToRad(item.rotY);
          const b2 = new THREE.Box3().setFromObject(obj);
          const c = b2.getCenter(new THREE.Vector3());
          obj.position.x -= c.x;
          obj.position.y -= b2.min.y - (item.yOffset || 0);
          obj.position.z -= item.mount === 'wall' ? b2.min.z : c.z;
        }
        obj.traverse((m) => {
          if (!m.isMesh) return;
          m.castShadow = true; m.receiveShadow = true;
          if (m.material.map) m.material.map.anisotropy = 8;
          const kind = /^(glow|fire)/.exec(m.material.name)?.[1];
          if (kind) {
            if (kind === 'fire') m.material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); // chama tem luz própria
            else {
              m.material = m.material.clone();
              m.material.emissiveIntensity = this.night ? 2 : 1;
              if (this.night) m.material.color.set(0xffdcb4);
            }
            m.castShadow = false;
          }
        });
        const wrap = new THREE.Group();
        wrap.add(obj);
        wrap.userData.anim = {};
        if (!item.size) for (const [name, at] of Object.entries(PIVOTS)) {
          const node = obj.getObjectByName(name);
          if (!node) continue;
          const pivot = new THREE.Group();
          pivot.position.set(...at);
          wrap.add(pivot);
          pivot.attach(node);
          wrap.userData.anim[name] = pivot;
        }
        if (item.lamp) wrap.userData.light = item.lamp;
        obj = wrap;
      } catch (e) {
        console.warn('Não carregou', item.model, '— usando modelo simples', e);
        obj = null;
      }
    }
    if (!obj) obj = BUILDERS[item.builder](this.night);
    if (this.night) obj.traverse((m) => { if (m.userData?.glow) m.material.emissiveIntensity = m.userData.fire ? 2 : 0.9; });
    obj.userData.uid = p.uid;
    obj.userData.item = item;
    obj.traverse((m) => { m.userData.ownerUid = p.uid; });
    return obj;
  }

  place(obj, p) {
    this.renderer.shadowMap.needsUpdate = true;
    const item = itemById(p.itemId);
    if (item.mount === 'wall') {
      if (p.wall === 'left') { obj.position.set(-HALF + 0.005, p.y, p.u); obj.rotation.set(0, Math.PI / 2, 0); }
      else { obj.position.set(p.u, p.y, -HALF + 0.005); obj.rotation.set(0, 0, 0); }
    } else {
      obj.position.set(p.x, p.y || 0, p.z);
      obj.rotation.set(0, THREE.MathUtils.degToRad(p.rot || 0), 0);
    }
  }

  /** Recria a sala a partir de this.placed. */
  async sync(force = false) {
    const token = (this.syncToken = (this.syncToken || 0) + 1);
    // as sombras só são recalculadas quando algo muda de lugar (poupa bateria)
    this.renderer.shadowMap.autoUpdate = false;
    const want = new Set(this.placed.map((p) => p.uid));
    for (const p of this.placed) { // baixa todos os modelos ao mesmo tempo
      const url = itemById(p.itemId)?.model;
      if (url) loadGLB(url).catch(() => {});
    }
    for (const [uid, obj] of this.objects) {
      if (!want.has(uid) || force) { obj.removeFromParent(); this.objects.delete(uid); }
    }
    for (const p of this.placed) {
      let obj = this.objects.get(p.uid);
      if (!obj) {
        obj = await this.makeObject(p);
        if (token !== this.syncToken || !obj) return;
        this.objects.set(p.uid, obj);
        this.scene.add(obj);
      }
      this.place(obj, p);
    }
    this.refreshLights();
    this.renderer.shadowMap.needsUpdate = true;
    if (this.selected && !this.objects.has(this.selected)) this.select(null);
    else if (this.selected) this.select(this.selected);
  }

  refreshLights() {
    this.lights.forEach((l) => l.removeFromParent());
    this.lights = [];
    if (!this.night) return;
    let n = 0;
    for (const obj of this.objects.values()) {
      const L = obj.userData.light || obj.children[0]?.userData?.light;
      const item = obj.userData.item;
      if ((!L && !item.light) || n >= 6) continue;
      const cfg = L || { y: 0.5, intensity: 2.5, distance: 5 };
      const light = new THREE.PointLight(cfg.color || 0xffc27a, cfg.intensity, cfg.distance, 1.6);
      light.position.set(0, cfg.y, cfg.z || 0);
      obj.add(light);
      light.userData.base = cfg.intensity;
      this.lights.push(light);
      n++;
    }
  }

  select(uid) {
    this.selected = uid;
    this.helper?.removeFromParent();
    this.helper = null;
    if (uid && this.objects.get(uid)) {
      this.helper = new THREE.BoxHelper(this.objects.get(uid), 0xc9a24a);
      this.helper.material.linewidth = 2;
      this.scene.add(this.helper);
    }
    this.onSelect?.(uid ? this.placed.find((p) => p.uid === uid) : null);
  }

  rotateSelected() {
    const p = this.placed.find((x) => x.uid === this.selected);
    if (!p) return;
    const item = itemById(p.itemId);
    if (item.mount === 'wall') {
      p.wall = p.wall === 'left' ? 'back' : 'left';
    } else p.rot = ((p.rot || 0) + 45) % 360;
    this.place(this.objects.get(p.uid), p);
    this.helper?.update();
    this.onChange?.();
  }

  /** Coloca um item novo perto do centro da visão. */
  addPlaced(p) {
    const item = itemById(p.itemId);
    if (item.mount === 'wall') {
      const used = this.placed.filter((x) => itemById(x.itemId)?.mount === 'wall').length;
      Object.assign(p, { wall: used % 2 ? 'left' : 'back', u: used % 2 ? -1.2 : 0.8 - (used % 3) * 0.6, y: item.wallY || 1.6 });
      if (p.wall === 'left' && Math.abs(p.u - 0.6) < 1.1) p.u = -1.6; // não cobrir a janela
    } else {
      const t = this.controls.target;
      Object.assign(p, { x: THREE.MathUtils.clamp(t.x + 0.4, -2.4, 2.4), z: THREE.MathUtils.clamp(t.z + 0.4, -2.4, 2.4), y: 0, rot: 0 });
    }
    this.placed.push(p);
    this.sync().then(() => this.select(p.uid));
    this.onChange?.();
  }

  // ------------------------------------------------------------ toque / arrastar
  setupPointer() {
    const el = this.renderer.domElement;
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let down = null;
    let dragging = false;
    const pointers = new Set();

    const cast = (e, targets) => {
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, this.camera);
      return ray.intersectObjects(targets, true);
    };
    const itemMeshes = () => [...this.objects.values()];

    el.addEventListener('pointerdown', (e) => {
      pointers.add(e.pointerId);
      if (pointers.size > 1) { dragging = false; this.controls.enabled = true; return; }
      down = { x: e.clientX, y: e.clientY };
      if (this.selected) {
        const hit = cast(e, [this.objects.get(this.selected)])[0];
        if (hit) {
          dragging = true;
          this.controls.enabled = false;
          el.setPointerCapture(e.pointerId);
        }
      }
    });

    el.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const p = this.placed.find((x) => x.uid === this.selected);
      const obj = this.objects.get(this.selected);
      if (!p || !obj) return;
      const item = itemById(p.itemId);
      if (item.mount === 'wall') {
        const hit = cast(e, this.walls)[0];
        if (!hit) return;
        p.wall = hit.object.userData.wall;
        p.u = THREE.MathUtils.clamp(p.wall === 'left' ? hit.point.z : hit.point.x, -HALF + 0.5, HALF - 0.4);
        p.y = THREE.MathUtils.clamp(hit.point.y, 0.5, WALL_H - 0.45);
      } else {
        const others = item.mount === 'top' ? itemMeshes().filter((o) => o !== obj && !o.userData.item.flat) : [];
        const hits = cast(e, [...others, this.floor]);
        const hit = hits.find((h) => h.object.userData.floor || (h.face && h.face.normal.clone().transformDirection(h.object.matrixWorld).y > 0.6));
        if (!hit) return;
        p.x = THREE.MathUtils.clamp(Math.round(hit.point.x * 20) / 20, -HALF + 0.25, HALF - 0.25);
        p.z = THREE.MathUtils.clamp(Math.round(hit.point.z * 20) / 20, -HALF + 0.25, HALF - 0.25);
        p.y = hit.object.userData.floor ? 0 : hit.point.y;
      }
      this.place(obj, p);
      this.helper?.update();
    });

    const up = (e) => {
      pointers.delete(e.pointerId);
      if (dragging) {
        dragging = false;
        this.controls.enabled = true;
        this.onChange?.();
        return;
      }
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved > 8) return;
      const hit = cast(e, itemMeshes())[0];
      this.select(hit ? hit.object.userData.ownerUid : null);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); dragging = false; this.controls.enabled = true; });
  }

  // ------------------------------------------------------------ loop
  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 55 : 45;
    this.camera.updateProjectionMatrix();
  }

  tick() {
    const t = this.clock.getElapsedTime();
    const now = new Date();
    for (const obj of this.objects.values()) {
      const a = obj.userData.anim;
      if (a) { // modelos .glb
        if (a.hand_h) a.hand_h.rotation.z = -((now.getHours() % 12) + now.getMinutes() / 60) * (Math.PI / 6);
        if (a.hand_m) a.hand_m.rotation.z = -now.getMinutes() * (Math.PI / 30);
        if (a.fire) { a.fire.scale.y = 1 + Math.sin(t * 9) * 0.07 + Math.sin(t * 13) * 0.05; a.fire.rotation.z = Math.sin(t * 5) * 0.03; }
        if (a.breath) a.breath.scale.y = 1 + Math.sin(t * 2) * 0.018;
        continue;
      }
      obj.traverse((m) => {
        if (m.userData.hand === 'h') { m.rotation.z = -((now.getHours() % 12) + now.getMinutes() / 60) * (Math.PI / 6); m.position.set(Math.sin(-m.rotation.z) * 0.05, Math.cos(m.rotation.z) * 0.05, 0.085); }
        if (m.userData.hand === 'm') { m.rotation.z = -now.getMinutes() * (Math.PI / 30); m.position.set(Math.sin(-m.rotation.z) * 0.08, Math.cos(m.rotation.z) * 0.08, 0.09); }
        if (m.userData.fire) m.scale.y = 1.2 + Math.sin(t * 9) * 0.08 + Math.sin(t * 13) * 0.05;
      });
      if (obj.userData.item.id === 'gato' && obj.children[0]) obj.children[0].scale.y = 0.6 + Math.sin(t * 2) * 0.03;
    }
    this.lights.forEach((l, i) => { l.intensity = l.userData.base * (1 + Math.sin(t * 7 + i) * 0.03); });
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  snapshot() {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  dispose() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
