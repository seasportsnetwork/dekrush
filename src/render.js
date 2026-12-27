import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ROAD, KINDS, WEAPONS } from './sim.js';
import { soldierGeo, enemyGeos, crowdMaterial, buildBoss } from './models.js';

const THEMES = {
  bay:    { sky: ['#2f8fe8', '#bfe6ff'], fog: 0xb4dcf5, road: '#8b8f96', line: '#ffffff', curb: 0x5d6673, stripe: '#ffb21a', ground: 0x2c7fc0, groundY: -16, sun: 0xfff0d0, sunI: 2.6, hemi: [0xdff1ff, 0x7c8a99], hemiI: 1.7, props: 'towers', prop: [0xdfe9f2, 0xb8cbdc, 0x9db4c9] },
  desert: { sky: ['#f08a3c', '#ffe0a3'], fog: 0xffd49a, road: '#8a7768', line: '#ffe9b8', curb: 0x9c6b43, stripe: '#7a3e20', ground: 0xe3ae67, groundY: -0.9, sun: 0xffd9a0, sunI: 2.8, hemi: [0xffe6bd, 0xb07a4a], hemiI: 1.5, props: 'mesa', prop: [0xc8703a, 0xb35c30, 0x4f8a45] },
  snow:   { sky: ['#6fa7d8', '#eef7ff'], fog: 0xe4f0fa, road: '#9aa7b5', line: '#ffffff', curb: 0xd6e4ef, stripe: '#3d6f9c', ground: 0xf3f9ff, groundY: -0.7, sun: 0xffffff, sunI: 2.2, hemi: [0xf2f9ff, 0x9fb6cc], hemiI: 1.9, props: 'pines', prop: [0x2d6a58, 0x3c7f69, 0xf6fbff] },
  city:   { sky: ['#0d0a2b', '#5a2a7e'], fog: 0x3a1f5e, road: '#4a4e70', line: '#37e6ff', curb: 0x232544, stripe: '#ff3f8e', ground: 0x14122e, groundY: -18, sun: 0xe6e2ff, sunI: 2.7, hemi: [0xcfc8ff, 0x6a4a9a], hemiI: 2.5, props: 'neon', prop: [0x2a2756, 0x1f1d45, 0x35306b] },
  lava:   { sky: ['#2a0d12', '#c2431c'], fog: 0x8a2f1a, road: '#5a4a4a', line: '#ffb35c', curb: 0x2c2023, stripe: '#ff6a1a', ground: 0xff5a14, groundY: -7, sun: 0xffc9a0, sunI: 2.3, hemi: [0xffb48a, 0x7a2a1a], hemiI: 1.7, props: 'spires', prop: [0x33262a, 0x43302f, 0x271c20] },
};
const SHIRTS = [0xb5484a, 0x4a6fb5, 0xd6c49a, 0x7a5aa0, 0x4f8f8a, 0xc77f3a, 0x9aa0a8, 0x6b7f3f].map((c) => new THREE.Color(c));
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), COL = new THREE.Color();
const LOOP = 160;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const x = c.getContext('2d'); draw(x, w, h); return { t, x, c };
}
const FONT = '900 %px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", system-ui, sans-serif';
function label(x, text, cx, cy, size, fill = '#fff', stroke = 'rgba(0,0,0,.55)') {
  x.font = FONT.replace('%', size); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.lineWidth = size * 0.16; x.strokeStyle = stroke; x.strokeText(text, cx, cy); x.fillStyle = fill; x.fillText(text, cx, cy);
}

class Crowd {
  constructor(scene, geo, mat, max) {
    this.max = max; this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    for (const a of [this.tint, this.anim, this.mesh.instanceMatrix]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iTint', this.tint); geo.setAttribute('iAnim', this.anim);
    this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.n = 0; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  put(x, y, z, rx, ry, rz, s, color, flash, phase, rate) {
    if (this.n >= this.max) return; const i = this.n++;
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(s, s, s)); this.mesh.setMatrixAt(i, M);
    this.tint.setXYZW(i, color.r, color.g, color.b, flash); this.anim.setXY(i, phase, rate);
  }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = this.tint.needsUpdate = this.anim.needsUpdate = true; }
}

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(55, 0.5, 0.5, 260);
    this.u = { uT: { value: 0 } };
    this.sun = new THREE.DirectionalLight(0xffffff, 2.5); this.sun.position.set(-9, 22, 8); this.sun.target.position.set(0, 0, -16);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera; sc.left = -12; sc.right = 12; sc.top = 30; sc.bottom = -24; sc.near = 1; sc.far = 70; this.sun.shadow.bias = -0.002; this.sun.shadow.normalBias = 0.05;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.5);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.scroll = 0; this.shake = 0; this.dying = []; this.parts = []; this.rings = []; this.units = []; this.tossed = [];

    const cm = crowdMaterial(this.u);
    this.squad = new Crowd(this.scene, soldierGeo(), cm, 280);
    this.crowds = {}; const caps = { walker: 420, runner: 260, brute: 40, bomber: 160 };
    for (const k in caps) this.crowds[k] = new Crowd(this.scene, enemyGeos[k](), cm, caps[k]);
    this.white = new THREE.Color(0xffffff);

    // bullets, particles, blast rings
    const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, this.white); this.scene.add(m); return m; };
    const bg = new THREE.CapsuleGeometry(0.075, 0.95, 3, 6).rotateX(Math.PI / 2);
    this.bul = inst(bg, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), 900);
    this.halo = inst(new THREE.CapsuleGeometry(0.17, 1.3, 3, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 900);
    this.par = inst(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), 700);
    this.fire = inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }), 60);

    this.gateMeshes = new Map(); this.crateMeshes = new Map(); this.zoneMeshes = [];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.PlaneGeometry(1, 40), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.25, depthWrite: false }));
      const fill = new THREE.Mesh(new THREE.PlaneGeometry(1, 40), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.4, depthWrite: false }));
      base.rotation.x = fill.rotation.x = -Math.PI / 2; base.position.y = 0.04; fill.position.y = 0.05; g.add(base, fill); g.userData = { base, fill }; g.visible = false; this.scene.add(g); this.zoneMeshes.push(g);
    }
    this.ringGeo = new THREE.RingGeometry(0.8, 1, 32).rotateX(-Math.PI / 2);
    this.world = null; this.setWorld('bay'); this.resize();
  }

  quality(t) { this.maxPR = [2, 1.5, 1.2, 1.2][t]; if (t > 2) { this.r.shadowMap.autoUpdate = false; this.sun.castShadow = false; } this.resize(); }
  resize() {
    const w = innerWidth, h = innerHeight, a = w / h;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.maxPR || 2)); this.r.setSize(w, h, false);
    this.cam.aspect = a;
    // keep the whole road in view on any phone; widen gently on tablets
    const hf = Math.min(a < 0.62 ? 26.5 : 29, 60);
    this.cam.fov = a < 0.75 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hf) / 2) / a)) : 36;
    this.cam.updateProjectionMatrix();
  }

  setWorld(id) {
    if (this.world === id) return; this.world = id;
    const T = THEMES[id]; this.T = T;
    if (this.env) { this.scene.remove(this.env); this.env.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); }); }
    this.scene.background?.dispose?.();
    this.scene.background = canvasTex(8, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, T.sky[0]); g.addColorStop(0.75, T.sky[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); }).t;
    this.scene.fog = new THREE.Fog(T.fog, 56, 132);
    this.sun.color.set(T.sun); this.sun.intensity = T.sunI; this.hemi.color.set(T.hemi[0]); this.hemi.groundColor.set(T.hemi[1]); this.hemi.intensity = T.hemiI;
    const env = this.env = new THREE.Group(); this.scene.add(env);
    const lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o });
    const W = ROAD + 0.55;

    // road
    const road = canvasTex(256, 256, (x, w, h) => {
      x.fillStyle = T.road; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.07})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); }
      x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, w, 3);
      x.fillStyle = T.line; x.globalAlpha = 0.85; x.fillRect(w / 2 - 3, 40, 6, 110); x.globalAlpha = 1;
      for (const s of [0, 1]) { x.save(); x.beginPath(); x.rect(s ? w - 15 : 0, 0, 15, h); x.clip(); x.fillStyle = '#23262c'; x.fillRect(0, 0, w, h); x.fillStyle = T.stripe; for (let y = -32; y < h + 32; y += 32) { x.beginPath(); const X = s ? w - 15 : 0; x.moveTo(X, y); x.lineTo(X + 15, y - 15); x.lineTo(X + 15, y + 1); x.lineTo(X, y + 16); x.fill(); } x.restore(); }
    });
    road.t.wrapT = THREE.RepeatWrapping; road.t.repeat.set(1, 20); this.roadTex = road.t;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, 200), lam(0xffffff, { map: road.t })); plane.rotation.x = -Math.PI / 2; plane.position.z = -80; plane.receiveShadow = true; env.add(plane);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 1.2, 1.2, 200), lam(T.curb)); deck.position.set(0, -0.66, -80); env.add(deck);

    // moving scenery
    this.move = new THREE.Group(); env.add(this.move);
    const many = (geo, mat, list, shadow) => {
      const m = new THREE.InstancedMesh(geo, mat, list.length * 2); let i = 0;
      for (const k of [0, 1]) for (const o of list) { M.compose(P.set(o.x, o.y, o.z - k * LOOP), Q.setFromEuler(E.set(0, o.ry || 0, o.rz || 0)), S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1)); m.setMatrixAt(i, M); if (o.c !== undefined) m.setColorAt(i, COL.set(o.c)); i++; }
      m.frustumCulled = false; m.castShadow = !!shadow; this.move.add(m); return m;
    };
    const R = Math.random, rnd = (a, b) => a + R() * (b - a), side = (i) => (i % 2 ? 1 : -1), pc = () => T.prop[(R() * T.prop.length) | 0];
    const posts = []; for (let z = 0; z < LOOP; z += 8) for (const s of [-1, 1]) posts.push({ x: s * (W + 0.2), y: 0.55, z: 20 - z });
    many(new RoundedBoxGeometry(0.42, 1.3, 0.6, 1, 0.08), lam(T.curb), posts, true);
    const rails = []; for (let z = 0; z < LOOP; z += 8) for (const s of [-1, 1]) rails.push({ x: s * (W + 0.2), y: 0.8, z: 16 - z });
    many(new THREE.BoxGeometry(0.16, 0.24, 8), lam(new THREE.Color(T.curb).lerp(this.white, 0.35)), rails);

    if (T.props === 'towers' || T.props === 'neon') {
      const neon = T.props === 'neon', tex = canvasTex(64, 128, (x, w, h) => {
        x.fillStyle = neon ? '#8d8ad0' : '#fff'; x.fillRect(0, 0, w, h);
        for (let j = 0; j < 16; j++) for (let i = 0; i < 6; i++) { x.fillStyle = neon ? (R() < 0.45 ? ['#ffd76b', '#43e8ff', '#ff5fa8'][(R() * 3) | 0] : '#1a1838') : (R() < 0.5 ? '#8fb3cf' : '#a9c7dd'); x.fillRect(5 + i * 9.5, 4 + j * 7.8, 6, 4.4); }
      }).t;
      const list = []; for (let i = 0; i < 46; i++) { const h = rnd(16, 46); list.push({ x: side(i) * rnd(17, 52), y: -18 + h / 2, z: 20 - (i / 46) * LOOP, sx: rnd(6, 11), sy: h, sz: rnd(6, 11), c: neon ? 0xffffff : pc() }); }
      many(new THREE.BoxGeometry(1, 1, 1), neon ? new THREE.MeshBasicMaterial({ map: tex, color: 0x9a96d8 }) : lam(0xffffff, { map: tex }), list);
      // bridge pylons and cables
      const py = [], cb = []; for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const z = 0 - k * 40; py.push({ x: s * (W + 1.1), y: 5, z, sx: 0.9, sy: 26, sz: 1.3 }); for (let c = 1; c < 7; c++) for (const d of [-1, 1]) { const dz = c * 3, top = 15; cb.push({ x: s * (W + 0.8), y: top / 2, z: z + d * dz / 2, len: Math.hypot(top, dz), a: Math.atan2(dz, top) * -d }); } }
      many(new RoundedBoxGeometry(1, 1, 1, 1, 0.08), lam(neon ? 0x4a3f94 : 0xe2543e), py);
      const cm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 5), neon ? new THREE.MeshBasicMaterial({ color: 0x35f0ff }) : lam(0xf3f5f7), cb.length * 2); let i = 0;
      for (const k of [0, 1]) for (const o of cb) { M.compose(P.set(o.x, o.y, o.z - k * LOOP), Q.setFromEuler(E.set(o.a, 0, 0)), S.set(1, o.len, 1)); cm.setMatrixAt(i++, M); }
      cm.frustumCulled = false; this.move.add(cm);
    } else {
      const trunk = [], a = [], b = [];
      for (let i = 0; i < 64; i++) {
        const near = i % 3 !== 0, x = side(i) * (near ? rnd(8.5, 17) : rnd(20, 46)), z = 20 - (i / 64) * LOOP, y = T.groundY;
        if (T.props === 'pines') { const s = rnd(0.9, 2); trunk.push({ x, y: y + 0.5 * s, z, sx: s, sy: s, sz: s }); for (let k = 0; k < 3; k++) (k === 2 ? b : a).push({ x, y: y + (1.5 + k * 1.05) * s, z, sx: s * (1.5 - k * 0.38), sy: s * 1.7, sz: s * (1.5 - k * 0.38), c: k === 2 ? 0xf6fbff : pc() }); }
        else if (T.props === 'mesa') { if (near && i % 2) { const s = rnd(0.7, 1.3); a.push({ x, y: y + 1.3 * s, z, sx: 0.35 * s, sy: 2.6 * s, sz: 0.35 * s, c: 0x4f8a45 }, { x: x + 0.55 * s, y: y + 1.7 * s, z, sx: 0.24 * s, sy: 1.1 * s, sz: 0.24 * s, c: 0x4f8a45 }, { x: x - 0.5 * s, y: y + 1.4 * s, z, sx: 0.24 * s, sy: 0.9 * s, sz: 0.24 * s, c: 0x4f8a45 }); } else { const s = near ? rnd(0.8, 1.8) : rnd(4, 9); b.push({ x, y: y + s * 0.5, z, sx: s, sy: s * rnd(0.7, 1.6), sz: s, ry: R() * 3, c: R() < 0.5 ? 0xc8703a : 0xb35c30 }); } }
        else { const s = near ? rnd(1.2, 2.6) : rnd(3, 6), h = near ? rnd(5, 11) : rnd(12, 24); a.push({ x, y: y + h / 2 - 1, z, sx: s, sy: h, sz: s, ry: R() * 3, rz: rnd(-0.15, 0.15), c: pc() }); }
      }
      if (trunk.length) many(new THREE.CylinderGeometry(0.2, 0.26, 1.4, 7), lam(0x6b4a35), trunk);
      const ga = T.props === 'mesa' ? new THREE.CylinderGeometry(1, 1, 1, 9) : new THREE.ConeGeometry(1, 1, T.props === 'pines' ? 9 : 5);
      if (a.length) many(ga, lam(0xffffff, { flatShading: T.props === 'spires' }), a);
      if (b.length) many(T.props === 'mesa' ? new THREE.DodecahedronGeometry(1, 0) : ga.clone(), lam(0xffffff, { flatShading: T.props === 'mesa' }), b);
    }
    const lava = T.props === 'spires';
    const gt = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { x.fillStyle = lava ? (R() < 0.7 ? 'rgba(60,12,8,.55)' : 'rgba(255,230,120,.8)') : 'rgba(0,30,60,.06)'; x.beginPath(); x.ellipse(R() * w, R() * h, 4 + R() * 14, 2 + R() * (lava ? 10 : 3), lava ? R() * 3 : 0, 0, 7); x.fill(); } }).t;
    gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(24, 24); this.groundTex = gt;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 240), lava ? new THREE.MeshBasicMaterial({ color: T.ground, map: gt }) : lam(T.ground, { map: gt })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, T.groundY, -80); env.add(ground);
    this.r.compile(this.scene, this.cam);
  }

  // ---------------------------------------------------------- per-run
  reset() {
    for (const m of this.gateMeshes.values()) this.drop(m); for (const m of this.crateMeshes.values()) this.drop(m);
    this.gateMeshes.clear(); this.crateMeshes.clear(); this.dying = []; this.parts = []; this.tossed = []; this.units = [];
    if (this.boss) { this.scene.remove(this.boss.root); this.boss = null; }
    for (const r of this.rings) this.scene.remove(r.m); this.rings = [];
    this.fires = []; this.shake = 0;
  }
  drop(m) { this.scene.remove(m.root); m.root.traverse((o) => { if (o.material?.map) o.material.map.dispose(); }); }

  gateSide(g, x) {
    const T = canvasTex(256, 160, () => {}), root = new THREE.Group(); root.position.x = x;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(4.7, 2.7), new THREE.MeshBasicMaterial({ map: T.t, transparent: true, side: THREE.DoubleSide, fog: false })); panel.position.y = 1.75;
    const pm = new THREE.MeshLambertMaterial({ color: 0xffffff });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new RoundedBoxGeometry(0.26, 3.4, 0.26, 1, 0.06), pm); p.position.set(s * 2.42, 1.7, 0); p.castShadow = true; root.add(p); }
    const top = new THREE.Mesh(new RoundedBoxGeometry(5.1, 0.24, 0.3, 1, 0.06), pm); top.position.y = 3.3; root.add(top);
    root.add(panel); return { root, T, panel, pm, last: null, pop: 0 };
  }
  paintGate(s, g) {
    const good = g.op === 'mul' || (g.op === 'add' && g.v >= 0), key = g.op + g.v + (g.v >= g.max);
    if (s.last === key) return; if (s.last) s.pop = 1; s.last = key;
    const { x, c, t } = s.T, A = good ? ['#38b6ff', '#1569f0'] : ['#ff6b5e', '#d81f3a'];
    x.clearRect(0, 0, c.width, c.height); const gr = x.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, A[0]); gr.addColorStop(1, A[1]); x.globalAlpha = 0.86; x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height); x.globalAlpha = 1;
    const txt = g.op === 'mul' ? '×' + g.v : g.op === 'div' ? '÷' + g.v : (g.v >= 0 ? '+' : '−') + Math.abs(g.v);
    label(x, txt, 128, g.op === 'add' ? 72 : 84, 96);
    if (g.op === 'add') { const f = Math.max(0, Math.min(1, 1 - (g.max - g.v) / g.range)); x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.roundRect(38, 128, 180, 14, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(38, 128, Math.max(14, 180 * f), 14, 7); x.fill(); }
    t.needsUpdate = true; s.pm.color.set(good ? 0x9adcff : 0xffa79e);
  }

  crateMesh(c) {
    const root = new THREE.Group(), weapon = !!c.reward.weapon, col = weapon ? 0xffb21a : 0x35b36a;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 1.7, 20), new THREE.MeshLambertMaterial({ color: col })); body.position.y = 0.88; body.castShadow = true; root.add(body);
    for (const y of [0.15, 0.88, 1.6]) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.37, 0.09, 6, 24), new THREE.MeshLambertMaterial({ color: 0x3b4250 })); r.rotation.x = Math.PI / 2; r.position.y = y; root.add(r); }
    const top = new THREE.Group(); top.position.y = 2.45; root.add(top);
    if (weapon) { top.add(gunModel(c.reward.weapon)); }
    else for (const i of [-1, 0, 1]) { const m = this.unitMesh ||= new THREE.Mesh(plainGeo(this.squad.mesh.geometry), new THREE.MeshLambertMaterial({ vertexColors: true })); const k = m.clone(); k.position.set(i * 0.6, -0.72, Math.abs(i) * -0.25); k.rotation.y = Math.PI; k.scale.setScalar(0.95); top.add(k); }
    const T = canvasTex(256, 96, () => {}), tag = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.0), new THREE.MeshBasicMaterial({ map: T.t, transparent: true, fog: false })); tag.position.set(0, 0.95, 1.5); tag.rotation.x = -0.35; root.add(tag);
    const T2 = canvasTex(320, 80, (x) => label(x, weapon ? WEAPONS[c.reward.weapon].name.toUpperCase() : '+' + c.reward.n, 160, 42, 54, '#fff')), nm = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: T2.t, transparent: true, fog: false })); nm.position.set(0, 3.75, 0); nm.rotation.x = -0.5; root.add(nm);
    return { root, body, top, T, base: new THREE.Color(col), last: null };
  }

  burst(x, y, z, color, n, sp = 5, size = 1) { for (let i = 0; i < n && this.parts.length < 680; i++) { const a = Math.random() * 6.28, v = sp * (0.4 + Math.random() * 0.8); this.parts.push({ x, y, z, vx: Math.cos(a) * v, vy: 2 + Math.random() * sp, vz: Math.sin(a) * v, t: 0.35 + Math.random() * 0.35, s: size * (0.5 + Math.random()), c: color }); } }
  ring(x, z, r, color) { const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); m.position.set(x, 0.1, z); this.scene.add(m); this.rings.push({ m, t: 0, r }); }

  event(e, G) {
    switch (e.type) {
      case 'spark': if (Math.random() < 0.5) this.burst(e.x, e.y, e.z, 0xffe08a, 1, 3, 0.55); break;
      case 'kill': { const c = { walker: 0x9bd07a, runner: 0xe0c070, brute: 0x9ab4dd, bomber: 0xff8a4a }[e.kind]; this.burst(e.x, 0.9, e.z, c, e.kind === 'brute' ? 14 : 4, 4, e.kind === 'brute' ? 1.5 : 0.8); if (this.dying.length < 160) this.dying.push({ kind: e.kind, x: e.x, z: e.z, ph: e.e.ph, id: e.e.id, t: 0, vx: (Math.random() - 0.5) * 3, vz: -4 - Math.random() * 3 }); break; }
      case 'bite': this.burst(e.x, 1, e.z, 0xffffff, 5, 4); this.shake = Math.max(this.shake, e.kind === 'brute' ? 0.5 : 0.12); break;
      case 'boom': (this.fires ||= []).push({ x: e.x, z: e.z, r: e.r, t: 0 }); if (!e.small) { this.burst(e.x, 0.8, e.z, 0xff9a3c, 12, 7, 1.2); this.shake = Math.max(this.shake, 0.3); } break;
      case 'crate': this.burst(e.x, 1, e.z, e.reward.weapon ? 0xffc23d : 0x5fe095, 26, 8, 1.5); this.ring(e.x, e.z, 4, 0xffffff); break;
      case 'crash': this.burst(e.x, 1, e.z, 0xff7a5a, 20, 7, 1.3); this.shake = 0.6; break;
      case 'gate': this.ring(G.x, 0, 5, e.good ? 0x5cc8ff : 0xff5a5a); this.burst(G.x, 1, 0, e.good ? 0x7fd4ff : 0xff7a6e, 18, 6); break;
      case 'lose': for (let i = 0; i < Math.min(e.n, 12); i++) this.tossed.push({ x: e.x + (Math.random() - 0.5) * 1.4, y: 0, z: -Math.random(), vx: (Math.random() - 0.5) * 7, vy: 5 + Math.random() * 4, vz: 3 + Math.random() * 4, t: 0 }); break;
      case 'slam': for (let i = 0; i < 26; i++) this.burst(e.x0 + Math.random() * (e.x1 - e.x0), 0.3, 6 - Math.random() * 34, i % 2 ? this.boss?.glow ?? 0xff9a3c : 0xd8d2c8, 2, 6, 1.4); this.shake = 0.9; break;
      case 'bossdead': for (let i = 0; i < 5; i++) (this.fires ||= []).push({ x: e.x + (Math.random() - 0.5) * 3, z: e.z, y: 1 + i, r: 3, t: -i * 0.16 }); this.burst(e.x, 3, e.z, this.boss?.glow ?? 0xffffff, 60, 11, 2); this.shake = 1.4; break;
    }
  }

  draw(G, dt, opt = {}) {
    const T = this.T; this.u.uT.value += dt; const time = this.u.uT.value;
    const scroll = opt.menu ? 5 : (G.state === 'lost' || (G.boss && !G.boss.enter && G.boss.hp > 0)) ? 0 : G.speed;
    this.scroll += scroll * dt; this.move.position.z = this.scroll % LOOP; this.roadTex.offset.y = (this.scroll / 10) % 1;
    this.groundTex.offset.y = (this.scroll / 10) % 1; if (T.props === 'spires' || T.props === 'towers') this.groundTex.offset.x = time * 0.01;

    // squad formation: sunflower packing, each soldier eases to its slot
    const n = Math.min(G.count, 130), R = G.radius; while (this.units.length < n) this.units.push({ x: G.x + (Math.random() - 0.5), z: 1.5 + Math.random(), pop: 0 }); this.units.length = n;
    this.squad.begin(); const moving = scroll > 0 || Math.abs(G.tx - G.x) > 0.05, fire = G.state === 'run' && !opt.menu;
    for (let i = 0; i < n; i++) {
      const u = this.units[i], rr = n === 1 ? 0 : R * Math.sqrt((i + 0.5) / n), a = i * 2.39996, k = 1 - Math.exp(-dt * 13);
      u.x += (G.x + Math.cos(a) * rr - u.x) * k; u.z += (Math.sin(a) * rr * 0.95 - u.z) * k; u.pop = Math.min(1, u.pop + dt * 5);
      const s = (n > 90 ? 0.86 : 1) * (u.pop < 1 ? 0.4 + Math.sin(u.pop * 2.2) * 0.75 : 1);
      const jump = G.state === 'won' ? Math.abs(Math.sin(time * 7 + i)) * 0.5 : 0;
      this.squad.put(u.x, jump, u.z + (fire ? Math.sin(time * 60 + i) * 0.03 : 0), 0, G.state === 'won' ? Math.PI : (G.tx - G.x) * -0.12, 0, s, this.white, 0, i * 1.7, moving ? 13 : 0);
    }
    for (const t of this.tossed) { t.t += dt; t.vy -= 20 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; this.squad.put(t.x, t.y, t.z, t.t * 7, t.t * 3, 0, Math.max(0.01, 1 - t.t * 0.9), this.white, Math.max(0, 0.5 - t.t), 0, 0); }
    this.tossed = this.tossed.filter((t) => t.t < 1); this.squad.end();

    // hordes
    for (const k in this.crowds) this.crowds[k].begin();
    for (const e of G.enemies) { const K = KINDS[e.kind]; const near = Math.min(1, (e.z + 74) / 5); this.crowds[e.kind].put(e.x, 0, e.z, 0, e.z > -20 ? Math.atan2(G.x - e.x, -e.z + 6) * 0.7 : 0, Math.sin(time * 3 + e.ph) * 0.07, K.scale * (e.hit > 0 ? 1.07 : 1) * Math.max(0.05, near), SHIRTS[e.id % SHIRTS.length], e.hit > 0 ? (e.kind === 'brute' ? 0.2 : 0.4) : 0, e.ph, e.kind === 'runner' ? 15 : e.kind === 'brute' ? 5 : 8); }
    for (const d of this.dying) { d.t += dt; d.z += (d.vz + scroll) * dt; d.x += d.vx * dt; const K = KINDS[d.kind]; this.crowds[d.kind].put(d.x, Math.sin(Math.min(1, d.t * 2.2) * Math.PI) * 0.7, d.z, -Math.min(1.5, d.t * 4.5), 0, 0, K.scale * Math.max(0.01, 1 - Math.max(0, d.t - 0.25) * 4), SHIRTS[d.id % SHIRTS.length], Math.max(0, 0.7 - d.t * 4), d.ph, 0); }
    this.dying = this.dying.filter((d) => d.t < 0.5); for (const k in this.crowds) this.crowds[k].end();

    // bullets
    const W = WEAPONS[G.weapon]; let i = 0; COL.set(W.color);
    for (const b of G.bullets) { if (i >= 900) break; M.compose(P.set(b.x, 0.85, b.z - 0.9), Q.setFromEuler(E.set(0, Math.atan2(-b.vx, W.speed), 0)), S.set(W.size, W.size, W.size > 1.5 ? 1.2 : 1.5)); this.bul.setMatrixAt(i, M); this.halo.setMatrixAt(i, M); this.halo.setColorAt(i, COL); this.bul.setColorAt(i, COL); i++; }
    for (const m of [this.bul, this.halo]) { m.count = i; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }

    // gates
    const seen = new Set();
    for (const g of G.gates) {
      seen.add(g.id); let m = this.gateMeshes.get(g.id);
      if (!m) { m = { root: new THREE.Group(), sides: {} }; for (const [k, x] of [['left', -2.65], ['right', 2.65]]) if (g[k]) { const s = this.gateSide(g[k], x); g[k].range = g[k].max - g[k].v || 1; s.g = g[k]; m.sides[k] = s; m.root.add(s.root); } this.scene.add(m.root); this.gateMeshes.set(g.id, m); }
      m.root.position.z = g.z;
      for (const k in m.sides) {
        const s = m.sides[k]; this.paintGate(s, s.g); s.pop = Math.max(0, s.pop - dt * 7);
        const home = s.g === g.left ? -2.65 : 2.65; s.root.position.x += (home - s.root.position.x) * (1 - Math.exp(-dt * 5));
        s.panel.scale.setScalar(1 + s.pop * 0.07); if (g.used) { const took = g[g.taken] === s.g; s.root.scale.y = Math.max(0.01, s.root.scale.y - dt * (took ? 6 : 1)); }
      }
    }
    for (const [id, m] of this.gateMeshes) if (!seen.has(id)) { this.drop(m); this.gateMeshes.delete(id); }
    seen.clear();
    for (const c of G.crates) {
      seen.add(c.id); let m = this.crateMeshes.get(c.id); if (!m) { m = this.crateMesh(c); this.scene.add(m.root); this.crateMeshes.set(c.id, m); }
      m.root.position.set(c.x, 0, c.z); m.body.rotation.x = 0; m.top.rotation.y = Math.sin(time * 1.6) * 0.5; m.top.position.y = 2.5 + Math.sin(time * 3) * 0.12;
      m.root.scale.setScalar(c.hit > 0 ? 1.05 : 1); m.body.material.color.copy(m.base); if (c.hit > 0) m.body.material.color.lerp(this.white, 0.5);
      const hp = Math.max(1, Math.ceil(c.hp)); if (hp !== m.last) { m.last = hp; const { x, t, c: cv } = m.T; x.clearRect(0, 0, cv.width, cv.height); label(x, String(hp), 128, 50, 84); t.needsUpdate = true; }
    }
    for (const [id, m] of this.crateMeshes) if (!seen.has(id)) { this.drop(m); this.crateMeshes.delete(id); }

    this.drawBoss(G, dt, time);
    this.zoneMeshes.forEach((m, j) => { const z = G.zones[j]; m.visible = !!z; if (!z) return; const w = z.x1 - z.x0, k = 1 - z.t / z.total; m.position.set((z.x0 + z.x1) / 2, 0, -13); m.userData.base.scale.x = w; m.userData.fill.scale.x = w * k; m.userData.base.material.opacity = 0.22 + Math.abs(Math.sin(time * 12)) * 0.12; });

    // particles
    i = 0; for (const p of this.parts) { p.t -= dt; p.vy -= 18 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += (p.vz + scroll) * dt; if (p.y < 0.08) { p.y = 0.08; p.vy *= -0.4; p.vx *= 0.7; } if (p.t <= 0) continue; const s = p.s * Math.min(1, p.t * 4); M.compose(P.set(p.x, p.y, p.z), Q.setFromEuler(E.set(p.t * 9, p.t * 7, 0)), S.set(s, s, s)); this.par.setMatrixAt(i, M); this.par.setColorAt(i++, COL.set(p.c)); }
    this.parts = this.parts.filter((p) => p.t > 0); this.par.count = i; this.par.instanceMatrix.needsUpdate = this.par.instanceColor.needsUpdate = true;
    i = 0; for (const f of this.fires || []) { f.t += dt; f.z += scroll * dt; if (f.t < 0 || f.t > 0.32 || i >= 60) continue; const k = f.t / 0.32, s = f.r * (0.3 + 0.7 * Math.sqrt(k)); M.compose(P.set(f.x, f.y ?? 0.7, f.z), Q.identity(), S.set(s, s * 0.8, s)); this.fire.setMatrixAt(i, M); this.fire.setColorAt(i++, COL.setRGB(1 - k * k, (0.65 - k * 0.55), (0.25 * (1 - k)))); }
    this.fires = (this.fires || []).filter((f) => f.t < 0.32); this.fire.count = i; this.fire.instanceMatrix.needsUpdate = this.fire.instanceColor.needsUpdate = true;
    for (const r of this.rings) { r.t += dt; r.m.scale.setScalar(0.3 + r.r * Math.sqrt(r.t / 0.5)); r.m.material.opacity = 1 - r.t / 0.5; r.m.position.z += scroll * dt; if (r.t > 0.5) { this.scene.remove(r.m); r.m.material.dispose(); } }
    this.rings = this.rings.filter((r) => r.t <= 0.5);

    // camera
    this.shake = Math.max(0, this.shake - dt * 2.4); const sh = this.shake * 0.35, c = this.cam;
    const lift = Math.max(0, R - 1) * 0.9;
    if (opt.menu) { c.position.set(Math.sin(time * 0.25) * 1.2, 6, 13); c.lookAt(0, -0.2, -5); }
    else { c.position.set(G.x * 0.18 + (Math.random() - 0.5) * sh, 18.5 + lift + (Math.random() - 0.5) * sh, 15.5 + lift); c.lookAt(G.x * 0.1, 0, -11.8); }
    this.r.render(this.scene, c);
  }

  drawBoss(G, dt, time) {
    const b = G.boss; if (!b) return;
    if (!this.boss) { this.boss = buildBoss(b.index, b.mini); this.scene.add(this.boss.root); }
    const m = this.boss, walk = b.enter ? 9 : 4; m.root.position.set(b.x, 0, b.z);
    if (b.hp <= 0) { const k = Math.min(1, b.dead / 1.1); m.root.position.set(b.x + Math.sin(time * 60) * 0.15 * (1 - k), -k * 3, b.z); m.root.rotation.x = -k * 0.9; m.root.visible = k < 1; return; }
    const sw = b.swing > 0 ? Math.sin(Math.min(1, (1.4 - b.swing) / 1.2) * Math.PI) : 0;
    m.root.scale.y = m.root.scale.x * (b.hit > 0 ? 0.985 : 1);
    if (m.kind === 'biped') {
      m.legs.forEach((l, i) => { l.rotation.x = Math.sin(time * walk + i * Math.PI) * (b.enter ? 0.6 : 0.25); });
      m.arms.forEach((a, i) => { a.rotation.x = -0.35 + Math.sin(time * walk + i * Math.PI + 3) * 0.3 - sw * 2.4; a.rotation.z = (i ? 1 : -1) * 0.12; });
      m.body.position.y = Math.abs(Math.sin(time * walk)) * 0.14; m.head.rotation.y = Math.sin(time * 1.3) * 0.2; m.jaw.position.y = -0.45 - sw * 0.2;
    } else {
      m.legs.forEach((l, i) => { l.rotation.z = Math.sin(time * walk * 1.6 + i * 1.9) * 0.16; l.rotation.y = Math.cos(time * walk * 1.6 + i * 1.9) * 0.2; });
      m.arms.forEach((a, i) => { a.rotation.y = (i ? 1 : -1) * (Math.sin(time * 2.4) * 0.15 + sw * 0.4); a.rotation.x = -sw * 0.6; });
      m.tail.rotation.x = Math.sin(time * 1.8) * 0.08 + sw * 0.55; m.body.position.y = Math.sin(time * 3) * 0.06;
    }
  }
  project(x, y, z) { P.set(x, y, z).project(this.cam); return [(P.x + 1) / 2 * innerWidth, (1 - P.y) / 2 * innerHeight]; }
}

function plainGeo(g) { const k = g.clone(); for (const a of ['aPart', 'iTint', 'iAnim']) k.deleteAttribute(a); return k; }
function gunModel(id) {
  const g = new THREE.Group(), D = new THREE.MeshLambertMaterial({ color: 0x2b313b }), A = new THREE.MeshLambertMaterial({ color: WEAPONS[id].color });
  const put = (geo, m, p, r) => { const x = new THREE.Mesh(geo, m); x.position.set(...p); if (r) x.rotation.set(...r); x.castShadow = true; g.add(x); };
  const tube = (r, l) => new THREE.CylinderGeometry(r, r, l, 12), Z = [0, 0, Math.PI / 2];
  put(new RoundedBoxGeometry(1.1, 0.42, 0.34, 1, 0.07), D, [0, 0, 0]); put(new RoundedBoxGeometry(0.2, 0.5, 0.22, 1, 0.05), D, [-0.25, -0.38, 0], [0, 0, 0.3]); put(new RoundedBoxGeometry(0.5, 0.14, 0.36, 1, 0.04), A, [0, 0.2, 0]);
  if (id === 'minigun') for (let i = 0; i < 5; i++) put(tube(0.07, 1.1), i % 2 ? D : A, [1, Math.sin(i * 1.257) * 0.17, Math.cos(i * 1.257) * 0.17], Z);
  else if (id === 'rocket') { put(tube(0.27, 1.9), A, [0.3, 0.12, 0], Z); put(new THREE.ConeGeometry(0.24, 0.5, 12), D, [1.45, 0.12, 0], [0, 0, -Math.PI / 2]); }
  else if (id === 'plasma') { put(tube(0.13, 0.9), D, [0.9, 0, 0], Z); for (const x of [0.65, 0.95, 1.25]) put(new THREE.TorusGeometry(0.2, 0.05, 8, 16), new THREE.MeshBasicMaterial({ color: 0x5cf2ff }), [x, 0, 0], [0, Math.PI / 2, 0]); }
  else if (id === 'shotgun') { for (const z of [-0.09, 0.09]) put(tube(0.09, 1.2), D, [1, 0.05, z], Z); }
  else { put(tube(0.07, 0.9), D, [0.9, 0.03, 0], Z); put(new RoundedBoxGeometry(0.2, 0.6, 0.18, 1, 0.04), A, [0.25, -0.42, 0], [0, 0, -0.15]); }
  g.scale.setScalar(1.15); return g;
}
