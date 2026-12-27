// All sound is generated on the device: no audio files.
let ctx, master, sfx, mus, noiseBuf; const last = {};
export const audio = {
  sound: true, music: true,
  unlock() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      ctx = new C(); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);
      sfx = ctx.createGain(); sfx.gain.value = 0.55; sfx.connect(master);
      mus = ctx.createGain(); mus.gain.value = 0.16; mus.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      setInterval(tickMusic, 60);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  },
  play(name, v = 1) {
    if (!ctx || !this.sound || ctx.state !== 'running') return;
    const t = ctx.currentTime, gap = { shot: 0.07, kill: 0.045, tick: 0.05, lose: 0.05, boom: 0.09, spark: 1 }[name] || 0;
    if (t - (last[name] || -1) < gap) return; last[name] = t;
    FX[name]?.(t, v);
  },
  hush(on) { if (ctx) mus.gain.setTargetAtTime(on ? 0.05 : 0.16, ctx.currentTime, 0.2); },
};
function tone(t, type, f0, f1, dur, g, out = sfx) {
  const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(a).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(t, dur, g, freq, type = 'lowpass', out = sfx) {
  const s = ctx.createBufferSource(), a = ctx.createGain(), f = ctx.createBiquadFilter();
  s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.3), t + dur);
  a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(a).connect(out); s.start(t, Math.random() * 0.8, dur + 0.02);
}
const FX = {
  shot(t) { noise(t, 0.06, 0.16, 2600); tone(t, 'triangle', 240, 90, 0.05, 0.12); },
  kill(t) { noise(t, 0.09, 0.2, 900); tone(t, 'sine', 190 + Math.random() * 80, 70, 0.1, 0.16); },
  tick(t, v) { tone(t, 'sine', 500 + Math.min(40, Math.max(-20, v)) * 14, 700 + Math.min(40, Math.max(-20, v)) * 14, 0.06, 0.16); },
  good(t) { [523, 659, 784].forEach((f, i) => tone(t + i * 0.06, 'triangle', f, f, 0.18, 0.3)); },
  bad(t) { tone(t, 'sawtooth', 260, 90, 0.3, 0.2); },
  lose(t) { tone(t, 'square', 330, 120, 0.12, 0.09); },
  boom(t) { noise(t, 0.4, 0.5, 700); tone(t, 'sine', 120, 35, 0.35, 0.5); },
  crate(t) { noise(t, 0.2, 0.35, 1800); [392, 523, 659, 880].forEach((f, i) => tone(t + 0.05 + i * 0.05, 'square', f, f, 0.12, 0.1)); },
  windup(t) { tone(t, 'sawtooth', 70, 210, 0.9, 0.22); },
  roar(t) { tone(t, 'sawtooth', 130, 45, 1.1, 0.4); noise(t, 1, 0.35, 600); },
  won(t) { [523, 659, 784, 1047].forEach((f, i) => { tone(t + i * 0.12, 'triangle', f, f, 0.4, 0.35); tone(t + i * 0.12, 'square', f / 2, f / 2, 0.25, 0.08); }); },
  lost(t) { [392, 330, 262, 196].forEach((f, i) => tone(t + i * 0.16, 'triangle', f, f * 0.96, 0.35, 0.3)); },
  tap(t) { tone(t, 'sine', 620, 820, 0.05, 0.2); },
  buy(t) { [784, 1175].forEach((f, i) => tone(t + i * 0.07, 'triangle', f, f, 0.16, 0.28)); },
};
let step = 0, nextT = 0;
const BASS = [45, 45, 57, 45, 48, 48, 60, 48, 41, 41, 53, 41, 43, 43, 55, 47];
const LEAD = [69, 0, 72, 0, 76, 0, 72, 74, 72, 0, 69, 0, 67, 0, 64, 0, 65, 0, 69, 0, 72, 0, 69, 0, 71, 0, 74, 0, 71, 67, 0, 0];
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
function tickMusic() {
  if (!ctx || ctx.state !== 'running') return;
  if (!audio.music || document.hidden) { nextT = 0; return; }
  if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.05;
  while (nextT < ctx.currentTime + 0.2) {
    const s = step % 32, t = nextT, S = 0.125;
    if (s % 2 === 0) tone(t, 'triangle', hz(BASS[(s / 2) | 0]), hz(BASS[(s / 2) | 0]), 0.2, 0.7, mus);
    if (s % 8 === 0) tone(t, 'sine', 140, 42, 0.18, 1, mus);
    if (s % 8 === 4) noise(t, 0.12, 0.45, 2200, 'highpass', mus);
    if (s % 2 === 0) noise(t, 0.03, 0.14, 7000, 'highpass', mus);
    if (LEAD[s] && ((step / 32) | 0) % 4 > 1) tone(t, 'square', hz(LEAD[s]), hz(LEAD[s]), 0.16, 0.13, mus);
    step++; nextT += S;
  }
}
