// Pure game logic: no drawing, no DOM. The same code runs in the app and in the test bots.

export const ROAD = 5;            // half-width of the bridge
export const SPAWN_Z = -72;       // where things appear
export const RANGE = 46;          // how far bullets travel
export const MAX_SQUAD = 250;
export const LEVELS = 40;
// Per-level toughness, measured by test/tune.mjs: bots replay each level until its win rate lands on the curve.
import { TUNE } from './tune.js';
export const PER_WORLD = 8;

export const WORLDS = [
  { id: 'bay', name: 'Bay Bridge', boss: 'Rubblejaw' },
  { id: 'desert', name: 'Dust Highway', boss: 'Dunestinger' },
  { id: 'snow', name: 'Frost Pass', boss: 'Avalanche' },
  { id: 'city', name: 'Neon Overpass', boss: 'Unit Zero' },
  { id: 'lava', name: 'Ember Causeway', boss: 'Cinderhorn' },
];

// mult = damage per soldier per second; the rest is feel
export const WEAPONS = {
  rifle:   { name: 'Rifle',    mult: 2.0, rate: 5,  streams: 10, speed: 62, spread: 0,    pierce: 0, splash: 0,   color: 0xffd257, size: 1 },
  smg:     { name: 'SMG',      mult: 2.7, rate: 9,  streams: 9,  speed: 66, spread: 0.03, pierce: 0, splash: 0,   color: 0xffe88a, size: 0.8 },
  shotgun: { name: 'Shotgun',  mult: 3.4, rate: 3.2, streams: 20, speed: 56, spread: 0.10, pierce: 0, splash: 0,  color: 0xff9d3c, size: 0.9 },
  minigun: { name: 'Minigun',  mult: 4.4, rate: 13, streams: 9,  speed: 72, spread: 0.02, pierce: 0, splash: 0,   color: 0xffb02e, size: 1.1 },
  rocket:  { name: 'Rockets',  mult: 4.6, rate: 2.2, streams: 8, speed: 42, spread: 0.02, pierce: 0, splash: 1.7, color: 0xff6a3d, size: 2.2 },
  plasma:  { name: 'Plasma',   mult: 5.8, rate: 6,  streams: 9,  speed: 60, spread: 0,    pierce: 2, splash: 0,   color: 0x5cf2ff, size: 1.6 },
};
const TIERS = ['rifle', 'smg', 'shotgun', 'minigun', 'rocket', 'plasma'];

export const KINDS = {
  walker: { hp: 1,   speed: 2.0, hit: 1, r: 0.55, scale: 1 },
  runner: { hp: 0.6, speed: 5.2, hit: 1, r: 0.5,  scale: 0.9 },
  brute:  { hp: 11,  speed: 1.5, hit: 7, r: 1.0,  scale: 1.9 },
  bomber: { hp: 1.4, speed: 2.4, hit: 3, r: 0.65, scale: 1.1 },
};

export const UPGRADES = {
  recruits: { name: 'Recruits',  desc: '+1 starting soldier',   max: 25, base: 60,  grow: 1.22 },
  power:    { name: 'Firepower', desc: '+6% damage',            max: 25, base: 80,  grow: 1.24 },
  armor:    { name: 'Armor',     desc: '+2% chance to shrug off a hit', max: 20, base: 90, grow: 1.26 },
  loot:     { name: 'Salvage',   desc: '+8% coins',             max: 15, base: 70,  grow: 1.28 },
};
export const upCost = (k, lv) => Math.round(UPGRADES[k].base * Math.pow(UPGRADES[k].grow, lv) / 5) * 5;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const squadPower = (n) => Math.pow(n, 0.85);
const dpsOf = (n, w, power) => squadPower(n) * WEAPONS[w].mult * power;

// ---------------------------------------------------------------- level design
// Walks through a level as an average player would, and sizes every wave to the
// firepower that player should have at that point.
export class Designer {
  constructor(level, endless = false, tune) {
    this.tune = tune ?? (endless ? 0.5 : TUNE[level - 1] ?? 1);
    this.level = level; this.endless = endless;
    this.r = rng(endless ? (Math.random() * 1e9) | 0 : 9176 + level * 7919);
    const up = endless ? 0 : (level - 1) * 0.42;        // upgrades a normal player will own by now
    this.par = 5 + up;
    this.power = 1 + 0.06 * up;
    this.weapon = 'rifle';
    this.d = 46;
    this.step = 0;
    this.doubles = 0;
    this.lastRow = '';
    this.world = Math.min(4, ((level - 1) / PER_WORLD) | 0);
    // pressure: how much of the player's fire time each wave demands
    this.press = endless ? 0.42 : 0.36 + 0.30 * Math.min(1, (level - 1) / 38) + (((level - 1) % PER_WORLD) / PER_WORLD) * 0.06;
  }
  pick(a) { return a[(this.r() * a.length) | 0]; }

  gates() {
    const L = this.level, r = this.r;
    const good = Math.max(3, Math.round(this.par * (0.22 + r() * 0.2) + 1));
    const bad = -Math.max(4, Math.round(this.par * (0.3 + r() * 0.35) + 3));
    const gain = Math.max(5, Math.round(this.par * 0.38 + 3));   // most a gate can climb
    const mk = (v) => ({ op: 'add', v, max: v + gain, cost: Math.max(1, dpsOf(this.par, this.weapon, this.power) * 3.2 / gain) });
    let a, b, best;
    const roll = r();
    const maxDoubles = this.endless ? 99 : 1 + (L > 14 ? 1 : 0);
    if (roll < 0.2 && this.doubles < maxDoubles && this.step > 1 && this.par < 90) {
      a = { op: 'mul', v: 2 }; b = r() < 0.5 ? mk(good) : { op: 'div', v: 2 };
      this.doubles++; best = this.par;
    } else if (roll < 0.62 || L < 2) { a = mk(good); b = mk(bad); best = good + gain * 0.55; }
    else if (roll < 0.82) { a = mk(good); b = mk(Math.max(1, Math.round(good * 0.4))); best = good + gain * 0.55; }
    else { a = mk(Math.round(bad * 0.5)); b = mk(bad); best = Math.max(0, bad * 0.5 + gain * 0.7); }   // both red: shoot one up
    const flip = r() < 0.5;
    this.par = Math.min(this.endless ? 200 : 150, this.par + best);
    return { t: 'gates', d: this.d, left: flip ? b : a, right: flip ? a : b, sway: false };
  }

  horde(side, f = 1) {
    const L = this.level, r = this.r;
    const kinds = ['walker'];
    if (L > 2) kinds.push('runner');
    if (L > 5) kinds.push('brute');
    if (L > 9) kinds.push('bomber');
    let kind = r() < 0.45 ? 'walker' : this.pick(kinds);
    if (L === 3 && !this.seen) kind = 'runner';
    if (L === 6 && !this.seen) kind = 'brute';
    if (L === 10 && !this.seen) kind = 'bomber';
    this.seen = true;
    const K = KINDS[kind];
    const time = (RANGE - 4) / (7.5 + K.speed);
    const total = dpsOf(this.par, this.weapon, this.power) * time * this.press * f * this.tune;
    let n = Math.round(12 + this.par * 0.55 + r() * 8);
    if (side) n = Math.round(n * 0.75);
    if (kind === 'brute') n = Math.max(2, Math.round(n / 9));
    n = Math.min(kind === 'brute' ? 9 : 85, n);
    const hp = Math.max(0.35, total / n);
    this.par = Math.max(4, this.par * 0.95);
    // brutes bring walkers with them
    return { t: 'horde', d: this.d, side, kind, n, hp, escort: kind === 'brute' ? 8 : 0, ehp: hp / 11 };
  }

  crate(reward, side) {
    const hp = dpsOf(this.par, this.weapon, this.power) * (reward.weapon ? 2.3 : 2) * Math.min(1, 0.35 + this.tune * 0.65);
    if (reward.weapon) this.weapon = reward.weapon;
    else this.par += reward.n * 0.8;
    return { t: 'crate', d: this.d, side, hp, reward };
  }

  nextWeapon() {
    const have = TIERS.indexOf(this.weapon);
    const unlocked = this.endless ? 5 : Math.min(5, 1 + ((this.level - 1) / 5 | 0));
    return have < unlocked ? TIERS[Math.min(unlocked, have + 1 + (this.r() < 0.35 ? 1 : 0))] : null;
  }

  // one step of the level: one or more rows
  next() {
    const r = this.r, out = [], s = this.step++;
    if (s === 0) out.push(this.gates());
    else {
      const roll = r(), side = r() < 0.5 ? -1 : 1;
      const w = this.nextWeapon();
      if (w && (s === 2 || s === 5 || (s > 7 && roll < 0.2))) {
        // a crate in one lane, a pack in the other
        const row = this.crate({ weapon: w }, side);
        out.push(row);
        if (this.level > 1) { const keep = this.weapon; const h = this.horde(-side, 0.45); h.d = this.d + 9; out.push(h); this.weapon = keep; }
      } else if (this.lastRow !== 'gates' && roll < 0.55) {
        const g = this.gates();
        if (this.level > 6 && r() < 0.3) g.sway = true;
        out.push(g);
      } else if (roll < 0.72 && this.level > 1) {
        // the one from the ads: gate in one lane, horde bearing down the other
        const g = this.gates();
        const best = g.left.op === 'mul' || (g.left.v > g.right.v && g.right.op !== 'mul') ? g.left : g.right;
        const gate = { t: 'gates', d: this.d, left: null, right: null };
        gate[side < 0 ? 'left' : 'right'] = best;
        out.push(gate);
        const h = this.horde(-side, 0.7); h.d = this.d + 6; out.push(h);
      } else if (roll < 0.82) {
        out.push(this.crate({ n: Math.max(4, Math.round(this.par * 0.3)) }, side));
        const h = this.horde(-side, 0.45); h.d = this.d + 8; out.push(h);
      } else out.push(this.horde(0, 1));
      // never two calm rows in a row
      if (out.length === 1 && out[0].t === 'gates' && s % 2 === 1) { this.d += 15; out.push(this.horde(0, 0.95)); }
    }
    this.lastRow = out[0].t;
    this.d += 27;
    return out;
  }

  boss(index, mini) {
    const f = mini ? 0.55 : 1;
    const secs = (11 + 9 * Math.min(1, this.level / 34)) * f;
    return {
      t: 'boss', d: this.d - 6, index, mini,
      hp: dpsOf(this.par, this.weapon, this.power) * secs * 0.72 * this.tune,
      dmg: 0.32 + 0.16 * Math.min(1, this.level / 40),
      minion: Math.max(0.5, dpsOf(this.par, this.weapon, this.power) * 0.09),
    };
  }
}

export function buildLevel(level, tune) {
  const D = new Designer(level, false, tune), rows = [];
  const steps = 5 + Math.min(6, Math.floor((level - 1) / 5)) + (level > 1 ? 1 : 0);
  for (let i = 0; i < steps; i++) rows.push(...D.next());
  const inWorld = (level - 1) % PER_WORLD + 1;
  let boss = null;
  if (inWorld === PER_WORLD) boss = D.boss(D.world, false);
  else if (inWorld === 4) boss = D.boss(D.world, true);
  else rows.push(D.horde(0, 1.15));
  if (boss) rows.push(boss);
  rows.sort((a, b) => a.d - b.d);
  return { level, world: D.world, rows, par: Math.max(6, Math.round(D.par)), boss, length: rows[rows.length - 1].d + 30 };
}

// ---------------------------------------------------------------- the running game
export class Game {
  constructor({ level = 1, endless = false, up = {}, tune } = {}) {
    this.level = level; this.endless = endless;
    this.up = { recruits: 0, power: 0, armor: 0, loot: 0, ...up };
    if (endless) { this.designer = new Designer(12, true); this.designer.par += this.up.recruits; this.designer.power += 0.06 * this.up.power; this.rows = []; this.world = 0; this.par = 1; }
    else { const l = buildLevel(level, tune); this.rows = l.rows; this.world = l.world; this.par = l.par; this.length = l.length; }
    this.count = 5 + this.up.recruits;
    this.power = 1 + 0.06 * this.up.power;
    this.weapon = 'rifle';
    this.x = 0; this.tx = 0;
    this.dist = 0; this.speed = 7.5; this.time = 0;
    this.enemies = []; this.bullets = []; this.gates = []; this.crates = []; this.zones = [];
    this.boss = null; this.fire = 0; this.kills = 0; this.best = this.count;
    this.state = 'run'; this.events = []; this.next = 0; this.id = 1; this.waves = 0;
    this.rand = rng(level * 31 + 7);
  }
  emit(type, data) { this.events.push({ type, ...data }); }
  get radius() { return Math.min(2.5, 0.34 * Math.sqrt(this.count) + 0.15); }
  get limit() { return Math.max(2.4, ROAD - 0.2 - this.radius); }
  get dps() { return squadPower(this.count) * WEAPONS[this.weapon].mult * this.power; }
  get progress() { return this.endless ? 0 : Math.min(1, this.dist / this.length); }

  spawn(row) {
    const z = SPAWN_Z;
    if (row.t === 'gates') {
      const g = { id: this.id++, z, left: row.left && { ...row.left, acc: 0 }, right: row.right && { ...row.right, acc: 0 }, sway: row.sway, t: 0, used: false };
      this.gates.push(g);
    } else if (row.t === 'crate') {
      this.crates.push({ id: this.id++, z, x: row.side * 2.5, hp: row.hp, max: row.hp, reward: row.reward, hit: 0 });
    } else if (row.t === 'horde') {
      this.waves++;
      this.pack(row.kind, row.n, row.hp, row.side, z);
      if (row.escort) this.pack('walker', row.escort, row.ehp, row.side, z - 3);
    } else if (row.t === 'boss') {
      this.boss = { index: row.index, mini: row.mini, hp: row.hp, max: row.hp, x: 0, z: SPAWN_Z, dmg: row.dmg, minion: row.minion, t: 0, atk: 2.4, n: 0, enter: true, hit: 0, swing: 0, dead: 0, vx: 1 };
      this.emit('boss', { index: row.index, mini: row.mini });
    }
  }
  pack(kind, n, hp, side, z) {
    const K = KINDS[kind], half = side ? 2.1 : 4.3, cx = side * 2.5;
    const gap = kind === 'brute' ? 2.3 : 0.92, cols = Math.max(1, Math.floor(half * 2 / gap));
    for (let i = 0; i < n; i++) {
      const c = i % cols, row = (i / cols) | 0, inRow = Math.min(cols, n - row * cols);
      this.enemies.push({
        id: this.id++, kind, hp, max: hp, r: K.r, side,
        x: cx + (c - (inRow - 1) / 2) * gap + (this.rand() - 0.5) * 0.4,
        z: z - row * gap * 0.95 - this.rand() * 0.6,
        v: K.speed * (0.9 + this.rand() * 0.2), ph: this.rand() * 6.28, hit: 0,
      });
    }
  }

  lose(n, x) {
    if (n <= 0 || this.state !== 'run') return;
    let real = 0;
    const save = 0.02 * this.up.armor;
    for (let i = 0; i < n; i++) if (Math.random() >= save) real++;
    real = Math.min(this.count, real);
    if (!real) return;
    this.count -= real;
    this.emit('lose', { n: real, x: x ?? this.x });
    if (this.count <= 0) { this.count = 0; this.state = 'lost'; this.emit('lost', {}); }
  }
  gain(n) {
    const b = this.count; this.count = Math.min(MAX_SQUAD, this.count + n);
    this.best = Math.max(this.best, this.count);
    this.emit('gain', { n: this.count - b });
  }
  applyGate(g) {
    if (g.op === 'add') { if (g.v >= 0) this.gain(g.v); else this.lose(Math.min(-g.v, this.count), this.x); }
    else if (g.op === 'mul') this.gain(this.count * (g.v - 1));
    else if (g.op === 'div') this.lose(this.count - Math.ceil(this.count / g.v), this.x);
    this.emit('gate', { good: g.op === 'mul' || (g.op === 'add' && g.v >= 0), g });
  }
  kill(e) {
    if (e.gone) return;
    e.gone = true; this.kills++;
    this.emit('kill', { x: e.x, z: e.z, kind: e.kind, e });
    if (e.kind === 'bomber') {
      this.emit('boom', { x: e.x, z: e.z, r: 2.6 });
      for (const o of this.enemies) if (!o.gone && (o.x - e.x) ** 2 + (o.z - e.z) ** 2 < 6.8) this.hurt(o, e.max * 1.6);
    }
  }
  hurt(e, d) { e.hp -= d; e.hit = 0.1; if (e.hp <= 0) this.kill(e); }

  update(dt) {
    if (this.state === 'lost') { this.time += dt; return; }
    this.time += dt;
    const scroll = this.boss && !this.boss.enter && this.boss.hp > 0 ? 0 : this.speed;
    if (this.state === 'run') this.dist += scroll * dt;

    // endless keeps writing itself
    if (this.endless && this.state === 'run') {
      while (!this.rows.length || this.rows[this.rows.length - 1].d < this.dist + 120) {
        const D = this.designer; D.press = Math.min(6, D.press * 1.035); D.level = 12 + D.step;
        this.rows.push(...D.next()); this.rows.sort((a, b) => a.d - b.d);
      }
      while (this.rows.length && this.rows[0].d <= this.dist + 46) this.spawn(this.rows.shift());
    } else {
      while (this.next < this.rows.length && this.rows[this.next].d <= this.dist + 46) {
        // the boss waits until the road is clear
        if (this.rows[this.next].t === 'boss' && (this.gates.some((g) => g.z < 1) || this.crates.some((c) => c.z < 1))) break;
        this.spawn(this.rows[this.next++]);
      }
    }

    // squad
    const lim = this.limit;
    this.tx = Math.max(-lim, Math.min(lim, this.tx));
    const dx = this.tx - this.x, mv = 17 * dt;
    this.x += Math.abs(dx) < mv ? dx : Math.sign(dx) * mv;

    // shooting
    const W = WEAPONS[this.weapon];
    if (this.state === 'run' && this.count > 0) {
      this.fire += dt;
      const gap = 1 / W.rate;
      while (this.fire >= gap) {
        this.fire -= gap;
        const n = Math.min(this.weapon === 'shotgun' ? Math.min(W.streams, this.count * 2) : this.count, W.streams);
        const dmg = this.dps / W.rate / n, R = this.radius;
        for (let i = 0; i < n; i++) {
          const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
          const a = (this.weapon === 'shotgun' ? u : (Math.random() - 0.5)) * W.spread * 2;
          this.bullets.push({ x: this.x + u * R * 0.9, z: -R * 0.6 - Math.random() * 1.2, vx: Math.sin(a) * W.speed, dmg, pierce: W.pierce, last: 0 });
        }
        this.emit('shot', {});
      }
    }

    // gates
    for (const g of this.gates) {
      g.z += scroll * dt; g.t += dt;
      if (!g.used && g.z >= -0.3) {
        g.used = true;
        const side = this.x < 0 ? 'left' : 'right';
        g.taken = side;
        if (g[side] && this.state === 'run') this.applyGate(g[side]);
      }
      if (g.sway && !g.used && g.z > -30 && !g.swapped) { g.swapped = true; [g.left, g.right] = [g.right, g.left]; this.emit('swap', {}); }
    }
    // crates
    for (const c of this.crates) {
      c.z += scroll * dt; c.hit = Math.max(0, c.hit - dt);
      if (!c.gone && c.z > -this.radius - 0.8 && c.z < 1.5 && Math.abs(c.x - this.x) < 1.5 + this.radius * 0.8) {
        c.gone = true; this.emit('crash', { x: c.x, z: c.z });
        this.lose(Math.max(2, Math.ceil(this.count * 0.25)), c.x);
      }
    }

    // enemies
    const R = this.radius;
    for (const e of this.enemies) {
      if (e.gone) continue;
      e.z += (scroll + e.v) * dt; e.hit = Math.max(0, e.hit - dt);
      if (e.z > -20) {
        const s = Math.sign(this.x - e.x), far = Math.abs(this.x - e.x);
        if (far > R * 0.6) e.x += s * Math.min(far, 2.1 * dt);
      }
      if (e.z > -R - 0.2 && Math.abs(e.x - this.x) < R + e.r * 0.7 && e.z < R + 1) {
        e.gone = true;
        const K = KINDS[e.kind];
        this.emit('bite', { x: e.x, z: e.z, kind: e.kind });
        this.lose(Math.max(1, Math.ceil(K.hit * Math.min(1, e.hp / e.max + 0.3))), e.x);
      } else if (e.z > 5) e.gone = true;
    }

    this.updateBoss(dt);
    this.updateBullets(dt, W);

    const keep = (o) => !o.gone;
    this.enemies = this.enemies.filter(keep);
    this.crates = this.crates.filter((c) => !c.gone && c.z < 8);
    this.gates = this.gates.filter((g) => g.z < 8);

    // finish
    if (this.state === 'run' && !this.endless && this.next >= this.rows.length && !this.enemies.length && !this.crates.some((c) => c.z < 0) && !this.gates.some((g) => g.z < 0) && (!this.boss || this.boss.hp <= 0)) {
      this.state = 'won'; this.emit('won', {});
    }
  }

  updateBoss(dt) {
    const b = this.boss; if (!b) return;
    b.hit = Math.max(0, b.hit - dt); b.swing = Math.max(0, b.swing - dt);
    if (b.hp <= 0) { b.dead += dt; return; }
    b.t += dt;
    if (b.enter) { b.z += 17 * dt; if (b.z >= -23) { b.enter = false; b.z = -23; } return; }
    b.x += b.vx * dt * (b.mini ? 1.2 : 1.5);
    if (Math.abs(b.x) > 2.2) b.vx = -Math.sign(b.x) * Math.abs(b.vx);
    b.z += dt * (b.t > 26 ? 1.3 : 0.16);
    if (b.z > -4) { this.lose(this.count, this.x); return; }
    b.atk -= dt;
    if (b.atk <= 0 && this.state === 'run') {
      const n = b.n++, kind = [0, 1, 2, 0, 3][(n + b.index) % 5];
      const warn = b.mini ? 1.5 : 1.3;
      if (kind === 0) this.zones.push(this.x < 0 ? { x0: -ROAD, x1: 0 } : { x0: 0, x1: ROAD });            // slam your half
      else if (kind === 1) for (const o of [-1, 1]) this.zones.push({ x0: o < 0 ? -ROAD : 1.7, x1: o < 0 ? -1.7 : ROAD }); // both edges
      else if (kind === 2) { const c = Math.max(-3.4, Math.min(3.4, this.x)); this.zones.push({ x0: c - 1.6, x1: c + 1.6 }); }   // straight at you
      else this.pack('runner', b.mini ? 5 : 8, b.minion, 0, b.z + 3);
      for (const z of this.zones) if (z.t === undefined) { z.t = warn; z.total = warn; z.dmg = b.dmg * (b.mini ? 0.7 : 1); }
      b.swing = warn; b.atk = (b.mini ? 3.4 : 2.9) + this.rand() * 0.6;
      this.emit('windup', {});
    }
    for (const z of this.zones) {
      z.t -= dt;
      if (z.t <= 0 && !z.gone) {
        z.gone = true;
        const R = this.radius, over = Math.max(0, Math.min(this.x + R, z.x1) - Math.max(this.x - R, z.x0)) / (2 * R);
        this.emit('slam', { x0: z.x0, x1: z.x1 });
        if (over > 0.12) this.lose(Math.ceil(this.count * over * z.dmg), this.x);
      }
    }
    this.zones = this.zones.filter((z) => !z.gone);
  }

  updateBullets(dt, W) {
    const es = this.enemies, b0 = this.boss;
    // bucket enemies by z so each bullet only looks at its neighbours
    const B = 2, grid = new Map();
    for (const e of es) { if (e.gone) continue; const k = Math.floor(e.z / B); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(e); }
    for (const b of this.bullets) {
      const z1 = b.z, step = W.speed * dt; b.z -= step; b.x += b.vx * dt;
      if (b.z < -RANGE || Math.abs(b.x) > ROAD + 0.4) { b.gone = true; continue; }
      // gates and crates
      for (const g of this.gates) {
        if (g.used || g.z > z1 || g.z < b.z || b.passed === g.id) continue;
        b.passed = g.id;
        const s = b.x < 0 ? g.left : g.right;
        if (s && s.op === 'add' && s.v < s.max) {
          s.acc += b.dmg; let up = 0;
          while (s.acc >= s.cost && s.v < s.max) { s.acc -= s.cost; s.v++; up++; }
          if (up) this.emit('tick', { v: s.v });
          b.gone = true; this.emit('spark', { x: b.x, z: g.z, y: 1.3 });
        }
      }
      if (b.gone) continue;
      for (const c of this.crates) {
        if (c.gone || c.z + 0.8 < b.z || c.z - 0.8 > z1 || Math.abs(b.x - c.x) > 1.45) continue;
        c.hp -= b.dmg; c.hit = 0.08; b.gone = true; this.emit('spark', { x: b.x, z: c.z + 0.8, y: 1 });
        if (c.hp <= 0) {
          c.gone = true; this.emit('crate', { x: c.x, z: c.z, reward: c.reward });
          if (c.reward.weapon) { this.weapon = c.reward.weapon; this.bullets.length && (this.fire = 0); } else this.gain(c.reward.n);
        }
        break;
      }
      if (b.gone) continue;
      let hit = null, hz = -1e9;
      for (let k = Math.floor((b.z - 1) / B); k <= Math.floor((z1 + 1) / B); k++) {
        const a = grid.get(k); if (!a) continue;
        for (const e of a) if (!e.gone && e.id !== b.last && e.z > hz && e.z - e.r < z1 && e.z + e.r > b.z && Math.abs(e.x - b.x) < e.r) { hit = e; hz = e.z; }
      }
      if (hit) {
        this.hurt(hit, b.dmg); this.emit('spark', { x: b.x, z: hit.z + hit.r, y: 1.1 });
        if (W.splash) { this.emit('boom', { x: b.x, z: hit.z, r: W.splash, small: true }); for (const e of es) if (!e.gone && e !== hit && (e.x - b.x) ** 2 + (e.z - hit.z) ** 2 < W.splash ** 2) this.hurt(e, b.dmg * 0.35); }
        if (b.pierce-- > 0) b.last = hit.id; else b.gone = true;
        continue;
      }
      if (b0 && b0.hp > 0 && b0.z + 1 > b.z && b0.z - 2 < z1 && Math.abs(b.x - b0.x) < (b0.mini ? 1.7 : 2.5)) {
        b.gone = true; b0.hp -= b.dmg; b0.hit = 0.07;
        this.emit('spark', { x: b.x, z: b0.z + 1.4, y: 1 + Math.random() * 3 });
        if (b0.hp <= 0) { b0.hp = 0; this.zones = []; this.emit('bossdead', { x: b0.x, z: b0.z }); for (const e of es) this.kill(e); }
      }
    }
    this.bullets = this.bullets.filter((b) => !b.gone);
  }

  result() {
    const won = this.state === 'won';
    const stars = !won ? 0 : this.count >= this.par * 0.7 ? 3 : this.count >= this.par * 0.35 ? 2 : 1;
    let coins = this.kills * 0.5 + (won ? 30 + this.level * 4 + this.count * 0.4 : 0);
    if (this.boss && this.boss.hp <= 0) coins += this.boss.mini ? 40 : 100;
    return { won, stars, coins: Math.round(coins * (1 + 0.08 * this.up.loot)), kills: this.kills, count: this.count, dist: Math.round(this.dist) };
  }
}
