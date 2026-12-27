// Plays the whole campaign with bots of different skill, buying upgrades like a player would.
import { Game, LEVELS, UPGRADES, upCost, SPAWN_Z } from '../src/sim.js';

function val(g, n) { if (!g) return 0; return g.op === 'mul' ? n : g.op === 'div' ? -n / 2 : g.v; }
export function think(G, skill) {
  if (G.zones.length) {                              // dodge
    const R = G.radius; let best = 0, bs = 1e9;
    for (let x = -G.limit; x <= G.limit; x += 0.3) {
      let o = Math.abs(x - G.x) * 0.02;
      for (const z of G.zones) o += Math.max(0, Math.min(x + R, z.x1) - Math.max(x - R, z.x0));
      if (o < bs) { bs = o; best = x; }
    }
    return best;
  }
  const gate = G.gates.filter((g) => !g.used).sort((a, b) => b.z - a.z)[0];
  const near = G.enemies.filter((e) => e.z > -46).sort((a, b) => b.z - a.z);
  const crate = G.crates.filter((c) => !c.gone).sort((a, b) => b.z - a.z)[0];
  const threat = near[0];
  if (gate && gate.z > -46 && (!threat || threat.z < gate.z - 2 || gate.z > -9)) return val(gate.left, G.count) >= val(gate.right, G.count) ? -2.5 : 2.5;
  if (crate && crate.z > -46) {
    const need = crate.hp / G.dps, have = -crate.z / G.speed;
    if (need < have * 0.9 && crate.z < -3) return crate.x;
    if (crate.z > -12) return -crate.x;
  }
  if (threat) { let s = 0, n = 0; for (const e of near) if (e.z > threat.z - 5) { s += e.x; n++; } return s / n; }
  if (G.boss && G.boss.hp > 0) return G.boss.x;
  return 0;
}
export function play(opts, skill) {
  const G = new Game(opts); let t = 0, aim = 0, wait = 0; const dt = 1 / 60;
  while (G.state === 'run' && t < 400) {
    wait -= dt;
    if (wait <= 0) { wait = skill.react * (0.6 + Math.random() * 0.8); aim = think(G); if (Math.random() < skill.err) aim = -aim; aim += (Math.random() - 0.5) * skill.wob; }
    G.tx = aim; G.update(dt); G.events.length = 0; t += dt;
  }
  return { ...G.result(), state: G.state, t, par: G.par, weapon: G.weapon };
}
export const SK = { sharp: { react: 0.12, err: 0, wob: 0.4 }, average: { react: 0.3, err: 0.07, wob: 1 }, sloppy: { react: 0.5, err: 0.17, wob: 1.8 } };
if (process.argv[1].endsWith('bots.mjs')) {
  for (const [name, sk] of Object.entries(SK)) {
    const runs = 5, tries = Array(LEVELS + 1).fill(0), info = Array(LEVELS + 1).fill(''); let stuck = 0;
    for (let r = 0; r < runs; r++) {
      const up = { recruits: 0, power: 0, armor: 0, loot: 0 }; let coins = 0;
      for (let L = 1; L <= LEVELS; L++) {
        let k = 0, res;
        do {
          res = play({ level: L, up }, sk); k++; coins += res.coins;
          for (;;) { const o = Object.keys(UPGRADES).filter((u) => up[u] < UPGRADES[u].max).sort((a, b) => upCost(a, up[a]) - upCost(b, up[b]))[0]; if (!o || upCost(o, up[o]) > coins) break; coins -= upCost(o, up[o]); up[o]++; }
        } while (!res.won && k < 25);
        if (!res.won) stuck++;
        tries[L] += k / runs; info[L] = `${res.count}/${res.par} ${res.weapon} ${res.t.toFixed(0)}s *${res.stars}`;
      }
      if (r === 0) console.log(name, 'final upgrades', JSON.stringify(up));
    }
    console.log(name, 'stuck', stuck, 'avg tries:', tries.slice(1).map((x) => x.toFixed(1)).join(' '));
    if (name === 'average') console.log(info.slice(1).map((s, i) => `L${i + 1} ${s}`).join(' | '));
  }
  const e = []; for (let i = 0; i < 8; i++) { const r = play({ endless: true, up: { recruits: 5, power: 5 } }, SK.average); e.push(r.dist + 'm/' + r.t.toFixed(0) + 's'); }
  console.log('endless', e.join(' '));
}
