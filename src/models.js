// Every character is built here from simple shapes; nothing is loaded from disk.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const C = new THREE.Color();
// one coloured piece. limb: [swing amount, pivot height]; tint: takes the per-character colour
function piece(geo, color, pos, { rot, scale, limb = [0, 0], tint = 0 } = {}) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(...(scale || [1, 1, 1])));
  geo.applyMatrix4(m);
  const n = geo.attributes.position.count, col = new Float32Array(n * 3), part = new Float32Array(n * 3);
  C.set(color);
  for (let i = 0; i < n; i++) { col.set([C.r, C.g, C.b], i * 3); part.set([limb[0], limb[1], tint], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aPart', new THREE.BufferAttribute(part, 3));
  geo.deleteAttribute('uv');
  return geo;
}
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 3, 8);
const ball = (r, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b);
const box = (x, y, z, r = 0.05) => new RoundedBoxGeometry(x, y, z, 1, r);
const cyl = (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s);
const cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s);

export function soldierGeo() {
  const suit = '#2f6bff', dark = '#1c3f9e', gear = '#39424f', skin = '#e8b48c', helm = '#27508f';
  return mergeGeometries([
    piece(cap(0.12, 0.26), dark, [-0.14, 0.26, 0], { limb: [1, 0.5] }),
    piece(cap(0.12, 0.26), dark, [0.14, 0.26, 0], { limb: [-1, 0.5] }),
    piece(box(0.2, 0.12, 0.32), '#222831', [-0.14, 0.06, -0.05], { limb: [1, 0.5] }),
    piece(box(0.2, 0.12, 0.32), '#222831', [0.14, 0.06, -0.05], { limb: [-1, 0.5] }),
    piece(box(0.5, 0.5, 0.32, 0.12), suit, [0, 0.74, 0]),
    piece(box(0.4, 0.4, 0.2, 0.08), gear, [0, 0.78, 0.23]),
    piece(box(0.52, 0.09, 0.34, 0.03), '#1b2027', [0, 0.54, 0]),
    piece(cap(0.085, 0.26), suit, [-0.28, 0.76, -0.12], { rot: [1.0, 0.25, 0] }),
    piece(cap(0.085, 0.26), suit, [0.28, 0.76, -0.12], { rot: [1.0, -0.25, 0] }),
    piece(ball(0.19), skin, [0, 1.14, -0.01]),
    piece(new THREE.SphereGeometry(0.235, 12, 7, 0, 6.3, 0, 1.75), helm, [0, 1.17, 0.01]),
    piece(cyl(0.255, 0.255, 0.04, 12), helm, [0, 1.15, -0.01]),
    piece(box(0.13, 0.15, 0.72, 0.03), '#1a1e24', [0.06, 0.78, -0.48]),
    piece(cyl(0.04, 0.04, 0.34), '#4b5562', [0.06, 0.8, -0.98], { rot: [Math.PI / 2, 0, 0] }),
    piece(box(0.08, 0.2, 0.1, 0.02), '#1a1e24', [0.06, 0.65, -0.42]),
  ]);
}

function zombie(skin, extra = []) {
  return mergeGeometries([
    piece(cap(0.12, 0.28), '#4a4f63', [-0.15, 0.28, 0], { limb: [1, 0.55] }),
    piece(cap(0.12, 0.28), '#4a4f63', [0.15, 0.28, 0], { limb: [-1, 0.55] }),
    piece(box(0.19, 0.11, 0.3), '#2c2a2a', [-0.15, 0.06, 0.05], { limb: [1, 0.55] }),
    piece(box(0.19, 0.11, 0.3), '#2c2a2a', [0.15, 0.06, 0.05], { limb: [-1, 0.55] }),
    piece(box(0.52, 0.52, 0.32, 0.12), '#ffffff', [0, 0.8, 0.02], { rot: [0.18, 0, 0], tint: 1 }),
    piece(cap(0.085, 0.42), skin, [-0.29, 0.98, 0.3], { rot: [1.4, 0, 0.1], limb: [0.25, 1] }),
    piece(cap(0.085, 0.42), skin, [0.29, 0.92, 0.3], { rot: [1.5, 0, -0.1], limb: [-0.25, 1] }),
    piece(ball(0.23), skin, [0.03, 1.24, 0.1], { scale: [1, 1.05, 1], rot: [0, 0, -0.15] }),
    piece(ball(0.05, 6, 5), '#ffef7a', [-0.05, 1.29, 0.31]),
    piece(ball(0.05, 6, 5), '#ffef7a', [0.12, 1.27, 0.31]),
    piece(box(0.17, 0.05, 0.06, 0.01), '#3a1f22', [0.04, 1.14, 0.31]),
    ...extra,
  ]);
}
export const enemyGeos = {
  walker: () => zombie('#86b86b', [piece(ball(0.22, 8, 5), '#3d3a34', [0.03, 1.33, 0.02], { scale: [1.05, 0.8, 1] })]),
  runner: () => zombie('#c2a35a', [piece(cone(0.07, 0.24), '#8c2f2f', [0.02, 1.5, 0.02], { rot: [-0.4, 0, 0] }), piece(cone(0.06, 0.2), '#8c2f2f', [0.02, 1.42, -0.14], { rot: [-0.9, 0, 0] })]),
  brute: () => zombie('#7a93b8', [
    piece(ball(0.24, 8, 7), '#7a93b8', [-0.34, 1.02, 0], {}), piece(ball(0.24, 8, 7), '#7a93b8', [0.34, 1.02, 0], {}),
    piece(ball(0.3, 9, 7), '#8fa7ca', [0, 0.72, 0.12], {}),
    piece(cone(0.07, 0.3), '#e9dfc8', [-0.4, 1.28, 0]), piece(cone(0.07, 0.3), '#e9dfc8', [0.4, 1.28, 0]),
  ]),
  bomber: () => zombie('#d98a5a', [
    piece(ball(0.34, 10, 8), '#ff5a2b', [0, 0.82, 0.12]), piece(ball(0.12, 7, 6), '#ffd24a', [-0.16, 0.95, 0.37]), piece(ball(0.09, 7, 6), '#ffd24a', [0.17, 0.75, 0.4]),
  ]),
};

// shared animated material: legs swing, bodies bob, colour tint and white hit flash per character
export function crowdMaterial(uniforms) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = uniforms.uT;
    s.vertexShader = 'attribute vec3 aPart; attribute vec4 iTint; attribute vec2 iAnim; uniform float uT;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        float sw = sin(uT * iAnim.y + iAnim.x) * 0.75 * aPart.x;
        float cs = cos(sw), sn = sin(sw), ly = transformed.y - aPart.y;
        if (aPart.x != 0.0) { transformed.y = aPart.y + ly * cs - transformed.z * sn; transformed.z = ly * sn + transformed.z * cs; }
        transformed.y += abs(cos(uT * iAnim.y + iAnim.x)) * 0.06;`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        vColor.rgb *= mix(vec3(1.0), iTint.rgb, aPart.z);
        vColor.rgb = mix(vColor.rgb, vec3(1.6), iTint.w);`);
  };
  return m;
}

// ---------------------------------------------------------------- bosses
const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: !!o.flat, emissive: o.glow || 0x000000, emissiveIntensity: o.glow ? 1 : 0 });
const add = (g, geo, m, p, r, s) => { const x = new THREE.Mesh(geo, m); x.position.set(...p); if (r) x.rotation.set(...r); if (s) x.scale.set(...s); x.castShadow = true; g.add(x); return x; };
const rock = (r) => new THREE.DodecahedronGeometry(r, 0);

const LOOK = [
  { skin: 0x8d8f86, dark: 0x5d6259, accent: 0x6fae4b, glow: 0x7dff6a, flat: true, style: 'rock' },
  { skin: 0xc9822f, dark: 0x7d3b1c, accent: 0xf2c14e, glow: 0xff4d3d },
  { skin: 0xe9f3fb, dark: 0x9cc0dc, accent: 0x5a86b0, glow: 0x47d7ff, style: 'fur' },
  { skin: 0x596273, dark: 0x2b303b, accent: 0xff3f8e, glow: 0x35f0ff, style: 'robot' },
  { skin: 0x3b2a2e, dark: 0x1f1518, accent: 0xff6a1a, glow: 0xffb01f, flat: true, style: 'horns' },
];

export function buildBoss(index, mini) {
  if (index === 1) return scorpion(LOOK[1], mini);
  const L = LOOK[index], root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const F = { flat: L.flat }, S = mat(L.skin, F), D = mat(L.dark, F), A = mat(L.accent, F), G = mat(0x111111, { glow: L.glow });
  const robot = L.style === 'robot', stone = L.style === 'rock' || L.style === 'horns';
  const chunk = (r) => stone ? rock(r) : robot ? new RoundedBoxGeometry(r * 1.8, r * 1.8, r * 1.8, 2, r * 0.25) : new THREE.SphereGeometry(r, 16, 12);
  add(body, chunk(1.35), S, [0, 3.1, 0], [0, 0.4 * (stone ? 1 : 0), 0], [1.15, 1.05, 0.9]);
  add(body, chunk(0.95), D, [0, 2.0, 0.05], null, [1.1, 0.8, 0.9]);
  if (robot) { add(body, new THREE.TorusGeometry(0.55, 0.12, 8, 24), G, [0, 3.15, 1.15]); add(body, new THREE.CylinderGeometry(0.4, 0.4, 0.2, 20), A, [0, 3.15, 1.1], [Math.PI / 2, 0, 0]); }
  if (L.style === 'horns') for (let i = 0; i < 5; i++) add(body, new THREE.BoxGeometry(0.12, 0.75 - Math.abs(i - 2) * 0.12, 0.1), G, [(i - 2) * 0.36, 3.05 + (i % 2) * 0.2, 1.12], [0, 0, (i - 2) * 0.35]);
  if (L.style === 'rock') for (let i = 0; i < 7; i++) add(body, new THREE.SphereGeometry(0.45, 8, 5), A, [Math.sin(i * 2.1) * 1.0, 4.0 + Math.cos(i) * 0.25, Math.cos(i * 2.1) * 0.7 - 0.2], null, [1, 0.5, 1]);
  if (L.style === 'fur') { add(body, new THREE.SphereGeometry(0.85, 14, 10), D, [0, 2.7, 0.75], null, [1, 1.1, 0.6]); for (let i = 0; i < 9; i++) add(body, new THREE.ConeGeometry(0.28, 0.9, 6), S, [(i - 4) * 0.33, 1.75 - Math.abs(Math.sin(i)) * 0.15, 0.5], [Math.PI, 0, 0]); }
  const head = new THREE.Group(); head.position.set(0, 4.55, 0.35); body.add(head);
  add(head, chunk(0.72), S, [0, 0, 0], null, [1.05, 0.95, 0.95]);
  const jaw = add(head, stone ? rock(0.5) : robot ? new RoundedBoxGeometry(1, 0.4, 0.8, 1, 0.08) : new THREE.SphereGeometry(0.5, 12, 8), D, [0, -0.45, 0.28], null, [1.15, 0.55, 0.9]);
  if (robot) add(head, new RoundedBoxGeometry(1.05, 0.22, 0.12, 1, 0.05), G, [0, 0.08, 0.66]);
  else for (const s of [-1, 1]) { add(head, new THREE.SphereGeometry(0.15, 10, 8), G, [s * 0.3, 0.12, 0.6]); add(head, new THREE.BoxGeometry(0.42, 0.12, 0.2), D, [s * 0.32, 0.32, 0.6], [0, 0, s * 0.35]); add(head, new THREE.ConeGeometry(0.09, 0.32, 5), mat(0xfff3d6), [s * 0.27, -0.18, 0.72]); }
  if (L.style === 'horns') for (const s of [-1, 1]) { add(head, new THREE.ConeGeometry(0.24, 0.9, 7), D, [s * 0.8, 0.4, 0], [0, 0, -s * 1.1]); add(head, new THREE.ConeGeometry(0.17, 1.0, 7), G, [s * 1.2, 0.95, 0], [0, 0, -s * 0.15]); }
  if (L.style === 'fur') for (const s of [-1, 1]) add(head, new THREE.ConeGeometry(0.17, 0.85, 7), A, [s * 0.62, 0.6, 0], [0, 0, -s * 0.5]);
  if (robot) for (const s of [-1, 1]) { add(head, new THREE.CylinderGeometry(0.04, 0.04, 0.8), D, [s * 0.5, 0.8, 0]); add(head, new THREE.SphereGeometry(0.11, 8, 8), G, [s * 0.5, 1.22, 0]); }
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 1.65, 3.9, 0); body.add(arm);
    add(arm, chunk(0.62), stone ? S : A, [0, 0, 0]);
    add(arm, stone ? rock(0.46) : robot ? new THREE.CylinderGeometry(0.28, 0.28, 1.2, 10) : new THREE.CapsuleGeometry(0.4, 0.7, 4, 10), D, [s * 0.18, -0.85, 0.1], null, stone ? [1, 1.4, 1] : null);
    add(arm, chunk(0.62), S, [s * 0.25, -1.85, 0.25], null, [1, 1.1, 1]);
    for (let i = -1; i <= 1; i++) add(arm, new THREE.ConeGeometry(0.12, 0.45, 5), stone ? G : D, [s * 0.25 + i * 0.3, -2.4, 0.5], [2.6, 0, 0]);
    arms.push(arm);
    const leg = new THREE.Group(); leg.position.set(s * 0.72, 1.7, 0); body.add(leg);
    add(leg, chunk(0.55), D, [0, -0.35, 0], null, [1, 1.2, 1]); add(leg, chunk(0.5), S, [0, -1.1, 0.05], null, [1, 1, 1]);
    add(leg, stone ? rock(0.5) : new RoundedBoxGeometry(0.95, 0.4, 1.25, 1, 0.12), stone ? S : D, [0, -1.5, 0.3], null, stone ? [1.1, 0.5, 1.4] : null);
    legs.push(leg);
  }
  root.scale.setScalar(mini ? 0.85 : 1.3);
  return { root, body, head, jaw, arms, legs, glow: L.glow, kind: 'biped' };
}

function scorpion(L, mini) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const S = mat(L.skin), D = mat(L.dark), A = mat(L.accent), G = mat(0x111111, { glow: L.glow });
  const sp = (r) => new THREE.SphereGeometry(r, 16, 12);
  add(body, sp(1.3), S, [0, 1.5, 0], null, [1.25, 0.7, 1.2]);
  for (let i = 0; i < 4; i++) add(body, sp(1.1 - i * 0.12), i % 2 ? S : D, [0, 1.6 + i * 0.1, -1 - i * 0.75], null, [1.2, 0.65, 0.6]);
  const head = new THREE.Group(); head.position.set(0, 1.65, 1.2); body.add(head);
  add(head, sp(0.7), D, [0, 0, 0], null, [1.2, 0.75, 0.9]);
  for (const s of [-1, 1]) { add(head, sp(0.17), G, [s * 0.32, 0.28, 0.5]); add(head, sp(0.1), G, [s * 0.62, 0.2, 0.36]); add(head, new THREE.ConeGeometry(0.12, 0.5, 6), A, [s * 0.22, -0.3, 0.65], [2.3, 0, 0]); }
  const tail = new THREE.Group(); tail.position.set(0, 2, -3.4); body.add(tail);
  const pts = [[0, 0.3, -0.3], [0, 1.3, -0.7], [0, 2.4, -0.7], [0, 3.4, -0.2], [0, 4.1, 0.7]];
  pts.forEach((p, i) => add(tail, sp(0.62 - i * 0.07), i % 2 ? D : S, p));
  add(tail, sp(0.5), A, [0, 4.2, 1.5]); add(tail, new THREE.ConeGeometry(0.26, 1.2, 8), G, [0, 3.7, 2.1], [2.5, 0, 0]);
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 1.3, 1.6, 0.8); body.add(arm);
    add(arm, new THREE.CapsuleGeometry(0.27, 1.0, 4, 10), D, [s * 0.55, 0, 0.45], [0.9, 0, -s * 0.9]);
    add(arm, sp(0.7), S, [s * 1.0, 0.1, 1.4], null, [0.85, 0.7, 1.15]);
    add(arm, new THREE.ConeGeometry(0.26, 1.3, 7), A, [s * 0.65, 0.1, 2.4], [Math.PI / 2, 0, s * 0.2]);
    add(arm, new THREE.ConeGeometry(0.3, 1.5, 7), S, [s * 1.35, 0.1, 2.45], [Math.PI / 2, 0, -s * 0.15]);
    arms.push(arm);
    for (let i = 0; i < 3; i++) {
      const leg = new THREE.Group(); leg.position.set(s * 1.3, 1.5, 0.2 - i * 0.9); body.add(leg);
      add(leg, new THREE.CapsuleGeometry(0.16, 0.95, 3, 8), D, [s * 0.5, 0.25, 0], [0, 0, -s * 1.1]);
      add(leg, new THREE.ConeGeometry(0.17, 1.9, 6), S, [s * 1.15, -0.55, 0], [Math.PI, 0, s * 0.2]);
      legs.push(leg);
    }
  }
  root.scale.setScalar(mini ? 0.8 : 1.2);
  return { root, body, head, tail, arms, legs, glow: L.glow, kind: 'scorpion' };
}
