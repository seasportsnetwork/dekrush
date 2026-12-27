import { Game, WORLDS, WEAPONS, UPGRADES, upCost, LEVELS, PER_WORLD } from './sim.js';
import { View } from './render.js';
import { audio } from './audio.js';

const $ = (id) => document.getElementById(id);
const native = window.webkit?.messageHandlers?.dek;
const KEY = 'dekrush-save-1';

// ---------------------------------------------------------------- save (the iPhone app also keeps it natively)
const fresh = () => ({ level: 1, stars: {}, coins: 0, up: { recruits: 0, power: 0, armor: 0, loot: 0 }, best: 0, sound: true, music: true, haptics: true, hints: {} });
let save = fresh();
try { const raw = window.__DEK_SAVE || JSON.parse(localStorage.getItem(KEY) || 'null'); if (raw && raw.level) save = { ...fresh(), ...raw, up: { ...fresh().up, ...raw.up } }; } catch {}
function store() { const s = JSON.stringify(save); try { localStorage.setItem(KEY, s); } catch {} try { native?.postMessage('save:' + s); } catch {} }
const buzz = (k) => { if (save.haptics) try { native ? native.postMessage('tap:' + k) : 0; } catch {} };

audio.sound = save.sound; audio.music = save.music;
const view = new View($('gl'));
let G = null, mode = 'menu', cur = 1, endless = false, slow = 0, acc = 0, endT = 0, lastPop = 0;
const idle = { count: 7, x: 0, tx: 0, radius: 1.05, state: 'run', enemies: [], bullets: [], gates: [], crates: [], zones: [], boss: null, weapon: 'rifle', speed: 5 };
const worldOf = (l) => Math.min(4, ((l - 1) / PER_WORLD) | 0);

// ---------------------------------------------------------------- screens
function show(id) { for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id); }
function menu() {
  mode = 'menu'; G = null; view.reset(); view.setWorld(WORLDS[worldOf(save.level)].id); idle.count = Math.min(24, 5 + save.up.recruits); idle.radius = 0.34 * Math.sqrt(idle.count) + 0.15;
  $('hud').hidden = true; show('home'); audio.hush(false);
  const done = save.level > LEVELS, l = Math.min(LEVELS, save.level);
  $('playSub').textContent = done ? 'All 40 cleared' : WORLDS[worldOf(l)].name; $('playMain').textContent = 'Level ' + l;
  $('endBtn').disabled = save.level <= 4; $('endSub').textContent = save.level <= 4 ? 'Clear level 4' : save.best ? 'Best ' + save.best + ' m' : 'How far can you go?';
  coins(); const can = Object.keys(UPGRADES).some((k) => save.up[k] < UPGRADES[k].max && upCost(k, save.up[k]) <= save.coins); $('upDot').hidden = !can;
}
function coins() { for (const e of document.querySelectorAll('.coins b')) e.textContent = save.coins.toLocaleString(); }

function levels() {
  $('worlds').innerHTML = WORLDS.map((w, i) => `<section class="world w-${w.id}"><h3>${w.name}</h3><div class="grid">${Array.from({ length: PER_WORLD }, (_, k) => {
    const l = i * PER_WORLD + k + 1, open = l <= save.level, st = save.stars[l] || 0, boss = k === 7, mini = k === 3;
    return `<button class="lv${open ? '' : ' shut'}${l === save.level ? ' now' : ''}${boss ? ' boss' : ''}" data-l="${l}" ${open ? '' : 'disabled'} aria-label="Level ${l}${boss ? ', boss' : ''}${open ? '' : ', locked'}"><b>${l}</b><span class="st">${(boss || mini) && !st ? `<i class="sk">${boss ? 'BOSS' : 'MINI'}</i>` : ''}${st ? '★'.repeat(st) + '<u>' + '★'.repeat(3 - st) + '</u>' : ''}</span></button>`;
  }).join('')}</div></section>`).join('');
  show('levels'); document.querySelector('.lv.now')?.scrollIntoView({ block: 'center' });
}
const ICON = {
  recruits: '<circle cx="9" cy="8" r="3.4"/><path d="M3 19c0-3.6 2.7-6 6-6s6 2.4 6 6z"/><path d="M18 7v6M15 10h6" stroke-width="2.4"/>',
  power: '<path d="M13 2 5 13h6l-1 9 9-12h-6z"/>', armor: '<path d="M12 2 4 5v6c0 5 3.4 9 8 11 4.6-2 8-6 8-11V5z"/>', loot: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5h4.5a2 2 0 0 1 0 4H10" fill="none" stroke="#7a4a00" stroke-width="2"/>',
};
function upgrades() {
  $('ups').innerHTML = Object.entries(UPGRADES).map(([k, u]) => { const lv = save.up[k], max = lv >= u.max, c = upCost(k, lv); return `<div class="up"><svg viewBox="0 0 24 24" class="ic i-${k}">${ICON[k]}</svg><div><h3>${u.name}</h3><p>${u.desc}</p><div class="bar"><i style="width:${lv / u.max * 100}%"></i></div></div><button data-u="${k}" ${max || c > save.coins ? 'disabled' : ''}>${max ? 'Max' : `<span class="coin"></span>${c}`}</button></div>`; }).join('');
  coins(); show('shop');
}

function start(level, isEndless) {
  audio.unlock(); cur = level; endless = !!isEndless; G = new Game({ level, endless, up: save.up }); mode = 'play'; slow = 0; endT = 0; acc = 0;
  view.reset(); view.setWorld(WORLDS[G.world].id); show(''); $('hud').hidden = false; $('bossBar').hidden = true; $('track').hidden = endless;
  $('lvName').textContent = endless ? '0 m' : 'Level ' + level; $('toast').className = ''; setGun(); lastCount = -1;
  if (level === 1 && !endless) hint('move', 'Drag to move your squad');
}
function hint(id, text) { if (save.hints[id]) return; save.hints[id] = 1; toast(text, 'hint', 3200); }
let toastT; function toast(text, cls = '', ms = 1400) { const t = $('toast'); t.textContent = text; t.className = 'on ' + cls; clearTimeout(toastT); toastT = setTimeout(() => (t.className = ''), ms); }
function setGun() { const w = WEAPONS[G.weapon]; $('gun').textContent = w.name; $('gun').style.setProperty('--g', '#' + w.color.toString(16).padStart(6, '0')); }
function pop(text, cls) { const now = performance.now(); if (now - lastPop < 60) return; lastPop = now; const e = document.createElement('span'); e.className = 'pop ' + cls; e.textContent = text; const [x, y] = view.project(G.x, 2.6, 0); e.style.left = x + 'px'; e.style.top = y + 'px'; $('pops').append(e); setTimeout(() => e.remove(), 800); }

let lossAcc = 0, lossT = 0, lastCount = -1;
function onEvent(e) {
  view.event(e, G);
  switch (e.type) {
    case 'shot': audio.play('shot'); break;
    case 'kill': audio.play('kill'); break;
    case 'tick': audio.play('tick', e.v); break;
    case 'boom': if (!e.small) { audio.play('boom'); buzz('light'); } break;
    case 'gate': audio.play(e.good ? 'good' : 'bad'); buzz(e.good ? 'medium' : 'heavy'); break;
    case 'gain': if (e.n > 0) pop('+' + e.n, 'good'); break;
    case 'lose': lossAcc += e.n; lossT = 0.18; audio.play('lose'); buzz('light'); break;
    case 'crate': audio.play('crate'); buzz('medium'); if (e.reward.weapon) { setGun(); toast(WEAPONS[e.reward.weapon].name + '!', 'gun'); } break;
    case 'crash': audio.play('boom'); buzz('heavy'); break;
    case 'boss': audio.play('roar'); buzz('heavy'); $('bossBar').hidden = false; $('bossName').textContent = e.mini ? 'Young ' + WORLDS[e.index].boss : WORLDS[e.index].boss; toast(e.mini ? 'Mini boss' : 'Boss', 'bad', 1800); break;
    case 'windup': audio.play('windup'); hint('dodge', 'Get out of the red!'); break;
    case 'slam': audio.play('boom'); buzz('heavy'); break;
    case 'bossdead': audio.play('boom'); audio.play('roar'); buzz('success'); slow = 0.9; setTimeout(() => ($('bossBar').hidden = true), 500); break;
    case 'won': audio.play('won'); buzz('success'); endT = 1.5; break;
    case 'lost': audio.play('lost'); buzz('error'); endT = 1.1; break;
  }
}

function finish() {
  const r = G.result(); mode = 'end'; save.coins += r.coins;
  let head, sub;
  if (endless) { const rec = r.dist > save.best; save.best = Math.max(save.best, r.dist); head = r.dist + ' m'; sub = rec ? 'New best run' : 'Best ' + save.best + ' m'; }
  else if (r.won) { save.stars[cur] = Math.max(save.stars[cur] || 0, r.stars); if (cur === save.level) save.level = Math.min(LEVELS + 1, cur + 1); head = 'Level ' + cur + ' cleared'; sub = r.count + ' soldiers made it'; if (cur % PER_WORLD === 0 && cur < LEVELS) sub += '. Next stop: ' + WORLDS[worldOf(cur + 1)].name; if (cur === LEVELS) sub = 'You beat every level'; }
  else { head = 'Squad wiped out'; sub = G.boss ? WORLDS[G.boss.index].boss + ' had ' + Math.ceil(G.boss.hp / G.boss.max * 100) + '% left' : 'You got ' + Math.round(G.progress * 100) + '% of the way'; }
  store(); $('endHead').textContent = head; $('endSubT').textContent = sub; $('endStars').hidden = endless || !r.won; $('endStars').innerHTML = [1, 2, 3].map((i) => `<i class="${i <= r.stars ? 'got' : ''}" style="animation-delay:${i * 0.16}s">★</i>`).join('');
  $('eKills').textContent = r.kills; $('eCoins').textContent = '+' + r.coins; $('nextBtn').textContent = endless || !r.won ? 'Try again' : cur < LEVELS ? 'Next level' : 'Play again'; $('end').classList.toggle('lostS', !endless && !r.won); coins(); show('end'); $('hud').hidden = true;
}

// ---------------------------------------------------------------- input: drag anywhere
let pid = null, px = 0; const cv = $('gl');
const perPx = () => { const [a] = view.project(-1, 0, 0), [b] = view.project(1, 0, 0); return 2 / Math.max(20, b - a) * 1.25; };
cv.addEventListener('pointerdown', (e) => { audio.unlock(); pid = e.pointerId; px = e.clientX; try { cv.setPointerCapture(pid); } catch {} });
cv.addEventListener('pointermove', (e) => { if (e.pointerId !== pid || mode !== 'play') return; G.tx = Math.max(-G.limit, Math.min(G.limit, G.tx + (e.clientX - px) * perPx())); px = e.clientX; });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, (e) => { if (e.pointerId === pid) pid = null; });
const keys = {}; addEventListener('keydown', (e) => { keys[e.key] = 1; if (e.key === 'Escape' && mode === 'play') pause(); }); addEventListener('keyup', (e) => { keys[e.key] = 0; });
document.addEventListener('touchmove', (e) => { if (!e.target.closest('.scroll')) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());

function pause() { if (mode !== 'play' || G.state !== 'run') return; mode = 'pause'; audio.hush(true); toggles(); show('pauseS'); }
function toggles() { for (const b of document.querySelectorAll('[data-t]')) { b.setAttribute('aria-pressed', save[b.dataset.t]); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else audio.unlock(); });
addEventListener('resize', () => view.resize());

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; audio.unlock(); audio.play('tap'); buzz('light');
  if (b.dataset.l) return start(+b.dataset.l);
  if (b.dataset.u) { const k = b.dataset.u, c = upCost(k, save.up[k]); if (c <= save.coins) { save.coins -= c; save.up[k]++; store(); audio.play('buy'); buzz('medium'); upgrades(); } return; }
  if (b.dataset.t) { save[b.dataset.t] = !save[b.dataset.t]; audio.sound = save.sound; audio.music = save.music; store(); return toggles(); }
  switch (b.id) {
    case 'playBtn': start(Math.min(LEVELS, save.level)); break;
    case 'endBtn': start(1, true); break;
    case 'lvBtn': levels(); break;
    case 'upBtn': case 'endUp': upgrades(); break;
    case 'setBtn': toggles(); show('settings'); break;
    case 'pauseBtn': pause(); break;
    case 'resume': mode = 'play'; audio.hush(false); show(''); break;
    case 'retry': start(cur, endless); break;
    case 'nextBtn': { const won = G.state === 'won'; start(endless ? 1 : won && cur < LEVELS ? cur + 1 : cur, endless); break; }
    case 'wipe': if (b.dataset.sure) { save = { ...fresh(), sound: save.sound, music: save.music, haptics: save.haptics }; store(); delete b.dataset.sure; b.textContent = 'Reset progress'; menu(); } else { b.dataset.sure = 1; b.textContent = 'Tap again to erase everything'; } break;
    default: if (b.classList.contains('home')) menu();
  }
});

// ---------------------------------------------------------------- loop
const STEP = 1 / 60; let prev = performance.now();
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - prev) / 1000); prev = now; tick(dt); pace((now - last60) / 1000); last60 = now; }
// older phones: if frames run long, drop resolution first, then shadows
let last60 = performance.now(), avg = 0.016, tier = 0, settle = 2;
function pace(d) { if (d > 0.2) return; avg += (d - avg) * 0.03; if ((settle -= d) > 0 || tier > 2 || mode !== 'play') return; if (avg > 0.0225) { tier++; settle = 2.5; view.quality(tier); } }
function tick(dt) {
  if (mode === 'pause') return;
  if (!G) { idle.x = Math.sin(now2() * 0.5) * 0.6; idle.tx = idle.x; return view.draw(idle, dt, { menu: true }); }
  let sdt = dt; if (slow > 0) { slow -= dt; sdt *= 0.35; }
  if (mode === 'play') {
    const k = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0); if (k) G.tx = Math.max(-G.limit, Math.min(G.limit, G.tx + k * 9 * dt));
    acc += sdt; let n = 0; while (acc >= STEP && n++ < 4) { acc -= STEP; G.update(STEP); for (const e of G.events) onEvent(e); G.events.length = 0; } if (n >= 4) acc = 0;
    if (level1Hint && !endless && cur === 1 && G.gates.some((g) => g.z > -38 && !g.used)) { level1Hint = false; hint('gate', 'Shoot a gate to raise its number'); }
    if (endT > 0 && (endT -= dt) <= 0) finish();
    hud(dt);
  }
  view.draw(G, sdt);
}
let level1Hint = true; const now2 = () => performance.now() / 1000;
function hud(dt) {
  if (lossT > 0 && (lossT -= dt) <= 0) { pop('−' + lossAcc, 'bad'); lossAcc = 0; }
  const [x, y] = view.project(G.x, 1.9, -G.radius); const c = $('count'); c.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; c.style.opacity = G.count ? 1 : 0;
  if (G.count !== lastCount) { c.textContent = G.count; lastCount = G.count; }
  if (endless) $('lvName').textContent = Math.round(G.dist) + ' m'; else $('trackFill').style.width = (G.state === 'won' ? 100 : G.boss ? 97 : G.progress * 96) + '%';
  if (G.boss) $('bossFill').style.width = Math.max(0, G.boss.hp / G.boss.max * 100) + '%';
}
// installed app only: look for a newer build on GitHub
async function checkUpdate() {
  if (!native || !window.__DEK_BUILD) return;
  try {
    const r = await (await fetch('https://api.github.com/repos/seasportsnetwork/dekrush/releases/latest')).json(), n = (v) => +String(v).split('.').pop() || 0;
    const ipa = r.assets?.find((a) => a.name.endsWith('.ipa')); if (!ipa || n(r.tag_name) <= n(window.__DEK_BUILD)) return;
    $('updBtn').hidden = false; $('updBtn').onclick = () => native.postMessage('open:' + ipa.browser_download_url);
  } catch {}
}
checkUpdate();
window.dek = { get G() { return G; }, view, start, menu, tick, levels, upgrades, save, get mode() { return mode; } };
menu(); requestAnimationFrame(frame); $('boot')?.remove();
