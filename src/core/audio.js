// 소리: WebAudio 즉석 합성(효과음 + 배경음악 시퀀서 + 동굴 잔향). 첫 터치 때 unlock()으로 깨운다.
// 음악은 칩튠(펄스파·삼각파·노이즈 드럼). 곡마다 템포에 맞춘 점8분 딜레이가 걸린다.
import { save } from './save.js';

let AC = null, E = null;

// ---- 엔진(실시간·오프라인 공용) ----
const makeEngine = (ac, dest) => {
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.18;
  comp.connect(dest);
  const sfx = ac.createGain(); sfx.connect(comp);
  // 음악 버스: mus(볼륨) → musOut(페이드) → lp(깨어날 때 필터 스윕) → comp
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.connect(comp);
  const musOut = ac.createGain(); musOut.connect(lp);
  const mus = ac.createGain(); mus.gain.value = 0.6; mus.connect(musOut);
  const send = ac.createGain(); send.gain.value = 1;
  const dl = ac.createDelay(1.5); dl.delayTime.value = 0.34;
  const fb = ac.createGain(); fb.gain.value = 0.33;
  const dlf = ac.createBiquadFilter(); dlf.type = 'lowpass'; dlf.frequency.value = 2400;
  send.connect(dl); dl.connect(dlf); dlf.connect(fb); fb.connect(dl);
  const echoOut = ac.createGain(); echoOut.gain.value = 0.6; dlf.connect(echoOut); echoOut.connect(mus);
  // 동굴 잔향(용 울음·큰 타격용)
  const len = Math.floor(ac.sampleRate * 2.4), ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
  const verb = ac.createConvolver(); verb.buffer = ir;
  const verbOut = ac.createGain(); verbOut.gain.value = 0.55; verb.connect(verbOut); verbOut.connect(sfx);
  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const pulse = duty => {
    const n = 48, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    return ac.createPeriodicWave(re, im);
  };
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 3.5);
  return { ac, sfx, mus, musOut, lp, send, dl, verb, noise, p12: pulse(0.125), p25: pulse(0.25), curve };
};

// 오실레이터 한 음. o: wave(p12·p25·sine…), vol, a(어택), hold, r(릴리스), to/slideT(피치 슬라이드), vib[속도, 깊이], send(딜레이), verb, out
const osc = (E, t, f, o = {}) => {
  const { ac } = E, v = ac.createOscillator(), g = ac.createGain();
  if (o.wave === 'p12') v.setPeriodicWave(E.p12); else if (o.wave === 'p25') v.setPeriodicWave(E.p25); else v.type = o.wave || 'square';
  v.frequency.setValueAtTime(f, t);
  if (o.to) v.frequency.exponentialRampToValueAtTime(o.to, t + (o.slideT || o.r || 0.1));
  if (o.detune) v.detune.value = o.detune;
  const a = o.a ?? 0.003, vol = o.vol ?? 0.05, r = o.r ?? 0.1, hold = o.hold || 0;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a);
  if (hold) g.gain.setValueAtTime(vol, t + a + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r);
  const end = t + a + hold + r + 0.03;
  if (o.vib) {
    const l = ac.createOscillator(), lg = ac.createGain();
    l.frequency.value = o.vib[0];
    lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + 0.14); lg.gain.linearRampToValueAtTime(f * o.vib[1], t + 0.3);
    l.connect(lg); lg.connect(v.frequency); l.start(t); l.stop(end);
  }
  v.connect(g); g.connect(o.out || E.sfx);
  if (o.send) { const s = ac.createGain(); s.gain.value = o.send; g.connect(s); s.connect(E.send); }
  if (o.verb) { const s = ac.createGain(); s.gain.value = o.verb; g.connect(s); s.connect(E.verb); }
  v.start(t); v.stop(end);
};

// 걸러낸 노이즈 한 번. o: type, f, fTo, q, vol, a, out, verb
const nz = (E, t, dur, o = {}) => {
  const { ac } = E, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = E.noise; s.loop = true;
  fl.type = o.type || 'bandpass'; fl.frequency.setValueAtTime(o.f || 2000, t);
  if (o.fTo) fl.frequency.exponentialRampToValueAtTime(o.fTo, t + dur);
  fl.Q.value = o.q ?? 0.8;
  const vol = o.vol ?? 0.1;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (o.a ?? 0.002)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(o.out || E.sfx);
  if (o.verb) { const v = ac.createGain(); v.gain.value = o.verb; g.connect(v); v.connect(E.verb); }
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
};

// ---- 효과음 원본(엔진·시각을 받는다) ----
const roarRaw = (E, t, len = 1) => {
  // 용 울음: 톱니파 두 겹 → 디스토션 → 공명 필터, 30Hz 진폭 변조로 그르렁, 숨소리 노이즈, 초저음 진동, 동굴 잔향
  const { ac } = E, D = 2.1 * len;
  const out = ac.createGain();
  out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(0.75, t + 0.14);
  out.gain.setValueAtTime(0.75, t + D * 0.5); out.gain.exponentialRampToValueAtTime(0.0001, t + D);
  out.connect(E.sfx);
  const vs = ac.createGain(); vs.gain.value = 0.9; out.connect(vs); vs.connect(E.verb);
  const ws = ac.createWaveShaper(); ws.curve = E.curve; ws.oversample = '2x';
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3;
  lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(2600, t + 0.28); lp.frequency.exponentialRampToValueAtTime(320, t + D);
  const fm = ac.createBiquadFilter(); fm.type = 'bandpass'; fm.Q.value = 5; fm.frequency.setValueAtTime(620, t); fm.frequency.linearRampToValueAtTime(900, t + 0.3); fm.frequency.exponentialRampToValueAtTime(480, t + D);
  const fmg = ac.createGain(); fmg.gain.value = 0.9;
  ws.connect(lp); lp.connect(out); ws.connect(fm); fm.connect(fmg); fmg.connect(out);
  const am = ac.createGain(); am.gain.value = 0.55; am.connect(ws);
  const lfo = ac.createOscillator(), lg = ac.createGain();
  lfo.frequency.setValueAtTime(24, t); lfo.frequency.linearRampToValueAtTime(34, t + D); lg.gain.value = 0.35;
  lfo.connect(lg); lg.connect(am.gain); lfo.start(t); lfo.stop(t + D + 0.05);
  [[1, 0], [0.5, 14], [1.498, -9]].forEach(([m, dt], i) => {
    const v = ac.createOscillator(), g = ac.createGain();
    v.type = 'sawtooth'; v.detune.value = dt;
    v.frequency.setValueAtTime(62 * m, t); v.frequency.exponentialRampToValueAtTime(128 * m, t + 0.22);
    v.frequency.exponentialRampToValueAtTime(96 * m, t + D * 0.6); v.frequency.exponentialRampToValueAtTime(52 * m, t + D);
    g.gain.value = [0.75, 0.6, 0.3][i];
    v.connect(g); g.connect(am); v.start(t); v.stop(t + D + 0.05);
  });
  // 거친 숨(노이즈)도 같은 변조를 탄다
  const s = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain();
  s.buffer = E.noise; s.loop = true; nf.type = 'bandpass'; nf.frequency.setValueAtTime(800, t); nf.frequency.exponentialRampToValueAtTime(500, t + D); nf.Q.value = 0.9;
  ng.gain.value = 0.32; s.connect(nf); nf.connect(ng); ng.connect(am); s.start(t); s.stop(t + D + 0.05);
  // 땅울림
  osc(E, t, 46, { wave: 'sine', to: 32, slideT: D, a: 0.08, hold: D * 0.5, r: D * 0.5, vol: 0.5 });
  nz(E, t, D, { type: 'lowpass', f: 140, q: 0.5, vol: 0.35, a: 0.1 });
};

const slamRaw = (E, t, tier = 0, kind = 'hit') => {
  // 내려찍기: 묵직한 저음 쿵 + 흙먼지 + 짧은 클릭. 맞히면 살 때리는 소리, 치명타면 쩍 갈라지는 소리. 단계가 오를수록 더 깊고 길게.
  const big = 1 + tier * 0.18;
  osc(E, t, 150 + tier * 12, { wave: 'sine', to: 40, slideT: 0.12, r: 0.18 + tier * 0.04, vol: (kind === 'miss' ? 0.32 : 0.5) * big });
  nz(E, t, 0.12 + tier * 0.03, { type: 'lowpass', f: 1100, fTo: 180, q: 0.6, vol: 0.22 * big });
  osc(E, t, 2400, { wave: 'square', r: 0.008, vol: 0.035 });
  osc(E, t, 360 + tier * 20, { wave: 'triangle', to: 140, r: 0.07, vol: 0.12 * big });
  if (kind !== 'miss') {
    nz(E, t, 0.07, { type: 'bandpass', f: 1500, q: 1.2, vol: 0.2 });
    osc(E, t, 240, { wave: 'triangle', to: 90, r: 0.09, vol: 0.14 });
  }
  if (kind === 'crit') {
    nz(E, t, 0.12, { type: 'highpass', f: 3200, q: 0.7, vol: 0.18, verb: 0.4 });
    osc(E, t, 110, { wave: 'sawtooth', to: 50, r: 0.26, vol: 0.1 });
    osc(E, t + 0.01, 1760, { wave: 'triangle', r: 0.22, vol: 0.035, verb: 0.5 });
  }
  if (tier >= 2) osc(E, t, 58, { wave: 'sine', to: 40, slideT: 0.4, r: 0.4, vol: 0.12 * tier, verb: 0.3 });
  if (tier >= 3) nz(E, t + 0.02, 0.2, { type: 'bandpass', f: 4200, q: 3, vol: 0.06 }); // 번개 지직
};

const RAW = {
  coin: (E, t, combo) => {
    const f = 1400 + Math.min(combo, 40) * 28 + (Math.random() - 0.5) * 60;
    osc(E, t, f, { r: 0.05, vol: 0.022 }); osc(E, t, f * 2, { wave: 'triangle', r: 0.07, vol: 0.012 });
  },
  comboTier: (E, t, tier) => { [523, 659, 784, 1047, 1319].slice(0, 2 + tier).forEach((f, i) => osc(E, t + i * 0.055, f, { r: 0.12, vol: 0.05 })); if (tier >= 1) RAW.crash(E, t); },
  tick: (E, t, k) => osc(E, t, 700 + k * 900, { r: 0.03, vol: 0.02 }),
  roar: (E, t) => roarRaw(E, t, 0.45),
  dragonRoar: (E, t, len) => roarRaw(E, t, len),
  slam: slamRaw,
  hit: (E, t) => slamRaw(E, t, 0, 'hit'),
  miss: (E, t) => slamRaw(E, t, 0, 'miss'),
  crit: (E, t) => { nz(E, t, 0.12, { type: 'highpass', f: 3000, vol: 0.14 }); osc(E, t, 110, { wave: 'sawtooth', to: 55, r: 0.18, vol: 0.08 }); },
  block: (E, t) => { osc(E, t, 1250, { wave: 'triangle', r: 0.12, vol: 0.06 }); osc(E, t, 1870, { wave: 'triangle', r: 0.09, vol: 0.04 }); nz(E, t, 0.04, { type: 'highpass', f: 5000, vol: 0.06 }); },
  shatter: (E, t) => { nz(E, t, 0.22, { type: 'highpass', f: 3800, vol: 0.16 }); osc(E, t, 2400, { wave: 'triangle', r: 0.14, vol: 0.05 }); osc(E, t + 0.03, 3150, { wave: 'triangle', r: 0.12, vol: 0.035 }); },
  golden: (E, t) => { osc(E, t, 1200, { wave: 'triangle', to: 1800, r: 0.3, vol: 0.06 }); osc(E, t + 0.08, 1600, { wave: 'triangle', to: 2400, r: 0.25, vol: 0.03 }); },
  jackpot: (E, t) => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => osc(E, t + i * 0.06, f, { wave: 'p25', r: 0.3, vol: 0.05, verb: 0.2 })),
  tail: (E, t) => { osc(E, t, 70, { wave: 'sawtooth', to: 28, r: 0.35, vol: 0.08 }); nz(E, t, 0.3, { type: 'bandpass', f: 600, fTo: 200, vol: 0.12 }); },
  wake: (E, t) => { osc(E, t, 60, { wave: 'sawtooth', to: 36, r: 0.9, vol: 0.09 }); nz(E, t, 0.6, { type: 'lowpass', f: 300, vol: 0.2 }); },
  pass: (E, t) => [659, 784, 988, 1319].forEach((f, i) => osc(E, t + i * 0.08, f, { wave: 'p25', r: i === 3 ? 0.5 : 0.12, vol: 0.06, send: 0 })),
  fail: (E, t) => [392, 330, 262].forEach((f, i) => osc(E, t + i * 0.14, f, { wave: 'triangle', r: i === 2 ? 0.5 : 0.14, vol: 0.08 })),
  relic: (E, t) => { osc(E, t, 880, { wave: 'triangle', to: 1320, r: 0.3, vol: 0.06 }); osc(E, t + 0.1, 1320, { wave: 'triangle', r: 0.35, vol: 0.04, verb: 0.3 }); },
  boom: (E, t) => { osc(E, t, 120, { wave: 'sine', to: 30, slideT: 0.3, r: 0.45, vol: 0.55 }); nz(E, t, 0.5, { type: 'lowpass', f: 2400, fTo: 120, q: 0.5, vol: 0.4, verb: 0.5 }); nz(E, t, 0.08, { type: 'highpass', f: 2000, vol: 0.15 }); },
  whoosh: (E, t) => nz(E, t, 0.16, { type: 'bandpass', f: 900, fTo: 3200, q: 1.5, vol: 0.12 }),
  crash: (E, t) => { nz(E, t, 1.3, { type: 'highpass', f: 5200, q: 0.4, vol: 0.09, verb: 0.3 }); nz(E, t, 0.4, { type: 'bandpass', f: 3000, q: 0.5, vol: 0.06 }); },
  heart: (E, t, k = 0) => { osc(E, t, 70, { wave: 'sine', to: 40, r: 0.18, vol: 0.45 + k * 0.1 }); osc(E, t + 0.16, 62, { wave: 'sine', to: 38, r: 0.2, vol: 0.32 + k * 0.1 }); osc(E, t, 180, { wave: 'triangle', to: 90, r: 0.06, vol: 0.08 }); },
  pop: (E, t) => osc(E, t, 520, { wave: 'p25', to: 1040, slideT: 0.05, r: 0.07, vol: 0.04 }),
  tap: (E, t) => { osc(E, t, 1500, { wave: 'p25', to: 900, slideT: 0.03, r: 0.035, vol: 0.035 }); },
  deny: (E, t) => { osc(E, t, 180, { wave: 'p25', r: 0.08, vol: 0.06 }); osc(E, t + 0.09, 140, { wave: 'p25', r: 0.12, vol: 0.06 }); },
  pause: (E, t) => { osc(E, t, 880, { wave: 'p25', r: 0.06, vol: 0.04 }); osc(E, t + 0.07, 660, { wave: 'p25', r: 0.1, vol: 0.04 }); },
  buy: (E, t) => { osc(E, t, 660, { r: 0.12, vol: 0.05, to: 1320 }); osc(E, t + 0.05, 990, { wave: 'triangle', r: 0.25, vol: 0.05, to: 1485 }); },
};

export const SFX = {};
for (const [k, fn] of Object.entries(RAW)) SFX[k] = (...a) => { if (!E || save.sfx === false) return; try { fn(E, AC.currentTime + 0.004, ...a); } catch (e) { /* 무시 */ } };

// 예전 호출용: 단순한 음 하나
export const snd = (freq, dur, type = 'square', vol = 0.05, slide = 0) => {
  if (!E || save.sfx === false) return;
  try { osc(E, AC.currentTime, freq, { wave: type, r: dur, vol, to: slide ? freq * slide : 0 }); } catch (e) { /* 무시 */ }
};

// ---- 음악 ----
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const N = s => { const m = /^([A-G])(#|b)?(\d)$/.exec(s); return 440 * 2 ** ((PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1) - 69) / 12); };
// "D5 - A4 ." 형식: 음 / -(늘임) / .(쉼). unit = 한 칸이 16분음표 몇 개인지
const seq = (str, unit) => str.split('|').map(bar => {
  const map = new Array(16).fill(null); let last = null;
  bar.trim().split(/\s+/).forEach((tok, i) => {
    if (tok === '-') { if (last) last.len += unit; }
    else if (tok === '.') last = null;
    else { last = { n: N(tok), len: unit }; map[i * unit] = last; }
  });
  return map;
});
const chords = arr => arr.map(c => c.split(' ').map(N));
const pat = s => s.replace(/\s/g, '');
const kick = (E, t, v = 1) => { osc(E, t, 165, { wave: 'sine', to: 44, slideT: 0.09, r: 0.2, vol: 0.5 * v, out: E.mus }); osc(E, t, 1100, { r: 0.006, vol: 0.025 * v, out: E.mus }); };
const snare = (E, t, v = 1) => { nz(E, t, 0.14, { type: 'bandpass', f: 1900, q: 0.6, vol: 0.2 * v, out: E.mus }); osc(E, t, 210, { wave: 'triangle', to: 130, r: 0.07, vol: 0.12 * v, out: E.mus }); };
const hat = (E, t, d, v = 1) => nz(E, t, d, { type: 'highpass', f: 7600, q: 0.5, vol: 0.05 * v, out: E.mus });
const tone = (ch, i) => (i < ch.length ? ch[i] : ch[i - ch.length] * 2);

const DR = {
  a: { k: pat('x... .... x... ....'), s: pat('.... x... .... x...'), h: pat('..x. ..x. ..x. ..x.') },
  b: { k: pat('x... .... x.x. ....'), s: pat('.... x... .... x...'), h: pat('x.x. x.x. x.x. x.o.') },
  fill: { k: pat('x... .... x... ....'), s: pat('.... x... ..x. xxxx'), h: pat('x.x. x.x. x... ....') },
  boss: { k: pat('x..x ..x. x..x ..x.'), s: pat('.... x... .... x...'), h: pat('xxxx xxxx xxxx xxxo') },
  bossFill: { k: pat('x..x ..x. x... ....'), s: pat('.... x... x.xx xxxx'), h: pat('xxxx xxxx .... ....') },
  heart: { k: pat('x..x .... .... ....') },
};

const TRACKS = {
  // 타이틀·메뉴: 잠든 용의 둥지. 느린 오르골 아르페지오 + 심장 박동
  title: {
    bpm: 80, bars: 8,
    ch: chords(['D3 A3 E4 F4', 'Bb2 F3 A3 D4', 'G2 D3 Bb3 F4', 'A2 E3 G3 C#4', 'D3 A3 E4 F4', 'Bb2 F3 A3 D4', 'G2 D3 Bb3 E4', 'A2 E3 A3 C#4']),
    lead: seq('A5 - - - - - F5 -|E5 - - - D5 - - -|D5 - - - F5 - G5 -|E5 - - - - - - .|A5 - - - C6 - Bb5 -|A5 - - - F5 - D5 -|G5 - - - F5 - E5 -|C#5 - - - - - - .', 2),
    drums: () => DR.heart, kv: 0.45,
    step(E, t, s, ch, sd, bar) {
      if (s === 0) osc(E, t, ch[0] / 2, { wave: 'triangle', a: 0.05, hold: sd * 14, r: sd * 2, vol: 0.2, out: E.mus });
      if (s % 2 === 0) osc(E, t, tone(ch, [0, 1, 2, 3, 1, 2, 3, 2][(s / 2) | 0]) * 2, { wave: 'triangle', a: 0.004, r: sd * 3, vol: 0.05, out: E.mus, send: 0.35 });
      const ev = this.lead[bar][s];
      if (ev) { osc(E, t, ev.n, { wave: 'sine', a: 0.004, r: 1.1, vol: 0.1, out: E.mus, send: 0.5 }); osc(E, t, ev.n * 2, { wave: 'triangle', r: 0.4, vol: 0.02, out: E.mus, send: 0.4 }); }
    },
  },
  // 라운드: 몰래 금화를 훔치는 긴박한 던전 칩튠(D 단조)
  play: {
    bpm: 132, bars: 16,
    ch: chords(['D4 F4 A4', 'Bb3 D4 F4', 'C4 E4 G4', 'A3 C#4 E4', 'D4 F4 A4', 'Bb3 D4 F4', 'G3 Bb3 D4', 'A3 C#4 E4']),
    lead: seq('D5 - A4 - D5 E5 F5 -|E5 D5 - - Bb4 - - .|C5 - G4 - C5 D5 E5 -|C#5 - E5 - A5 - - .|D5 - A4 D5 F5 - A5 -|G5 F5 - E5 D5 - Bb4 -|G4 Bb4 D5 - G5 - F5 E5|E5 - C#5 - A4 - - .|'
      + 'A5 - - G5 F5 - E5 F5|D5 - - - F5 - Bb5 -|G5 - - F5 E5 - C5 E5|C#5 - - - E5 - A5 -|A5 - G5 F5 E5 - D5 E5|F5 - - - D5 - F5 Bb5|A5 G5 F5 - G5 - Bb5 -|A5 - - - C#6 - - .', 2),
    drums: bar => (bar === 15 ? DR.fill : bar >= 8 ? DR.b : DR.a),
    step(E, t, s, ch, sd, bar) {
      if (s % 2 === 0) osc(E, t, (ch[0] / 4) * (s % 4 === 2 ? 2 : 1), { wave: 'triangle', a: 0.002, hold: sd * 1.2, r: 0.04, vol: 0.32, out: E.mus });
      if (bar >= 4 || inten >= 1) osc(E, t, tone(ch, [0, 1, 2, 3, 2, 1, 2, 3][s % 8]) * 2, { wave: 'p25', a: 0.002, r: sd * 0.9, vol: 0.022, out: E.mus, send: 0.15 });
      if (inten >= 1 && s % 2 === 1) hat(E, t, 0.02, 0.6);
      if (inten >= 2 && s % 4 === 3) osc(E, t, ch[0] / 2, { wave: 'triangle', a: 0.002, hold: sd * 0.5, r: 0.03, vol: 0.2, out: E.mus });
      const ev = this.lead[bar][s];
      if (ev) {
        const d = ev.len * sd;
        osc(E, t, ev.n, { wave: 'p12', a: 0.004, hold: d * 0.8, r: 0.07, vol: 0.06, out: E.mus, send: 0.28, vib: d > 0.25 ? [5.5, 0.012] : 0 });
        osc(E, t, ev.n, { wave: 'p25', a: 0.004, hold: d * 0.8, r: 0.07, vol: 0.02, detune: 9, out: E.mus });
        if (inten >= 2) osc(E, t, ev.n * 2, { wave: 'p25', a: 0.004, hold: d * 0.8, r: 0.07, vol: 0.018, out: E.mus, send: 0.3 });
      }
    },
  },
  // 보스(용사 파티): 빠르고 무거운 프리지안
  boss: {
    bpm: 150, bars: 8,
    ch: chords(['D4 F4 A4', 'Eb4 G4 Bb4', 'D4 F4 A4', 'C4 Eb4 G4', 'Bb3 D4 F4', 'C4 Eb4 G4', 'Eb4 G4 Bb4', 'D4 F#4 A4']),
    lead: seq('D5 - - F5 Eb5 - D5 -|Eb5 - G5 - Bb5 - A5 G5|F5 - - D5 F5 - A5 -|G5 - Eb5 - C5 - - .|D5 - F5 - Bb5 - A5 -|G5 - - Eb5 G5 - C6 -|Bb5 - A5 - G5 - Eb5 -|F#5 - - - A5 - D6 -', 2),
    drums: bar => (bar === 7 ? DR.bossFill : DR.boss),
    step(E, t, s, ch, sd, bar) {
      const r = ch[0] / 4;
      if ([0, 2, 3].includes(s % 4)) { osc(E, t, r, { wave: 'triangle', a: 0.002, hold: sd * 0.6, r: 0.03, vol: 0.32, out: E.mus }); osc(E, t, r * 2, { wave: 'p25', a: 0.002, hold: sd * 0.5, r: 0.02, vol: 0.02, out: E.mus }); }
      if (s % 2 === 1) osc(E, t, tone(ch, [0, 1, 2, 1][((s - 1) / 2) % 4]) * 2, { wave: 'p25', r: sd * 0.8, vol: 0.018, out: E.mus });
      const ev = this.lead[bar][s];
      if (ev) {
        const d = ev.len * sd;
        osc(E, t, ev.n, { wave: 'p25', a: 0.003, hold: d * 0.85, r: 0.06, vol: 0.055, out: E.mus, send: 0.22, vib: d > 0.22 ? [6.5, 0.015] : 0 });
        osc(E, t, ev.n / 2, { wave: 'p12', a: 0.003, hold: d * 0.85, r: 0.06, vol: 0.025, out: E.mus });
        if (inten >= 2) osc(E, t, ev.n * 2, { wave: 'p12', a: 0.003, hold: d * 0.85, r: 0.06, vol: 0.016, out: E.mus, send: 0.3 });
      }
      if (inten >= 1 && s % 4 === 2) snare(E, t, 0.35);
    },
  },
};

const playStep = (E, tr, step, t, sd) => {
  const bar = Math.floor(step / 16) % tr.bars, s = step % 16, ch = tr.ch[bar % tr.ch.length];
  const d = tr.drums && tr.drums(bar);
  if (d) {
    if (d.k && d.k[s] === 'x') kick(E, t, tr.kv || 1);
    if (d.s && d.s[s] === 'x') snare(E, t);
    if (d.h && d.h[s] === 'x') hat(E, t, 0.03, tr.bpm > 140 ? 0.6 : 1);
    if (d.h && d.h[s] === 'o') hat(E, t, 0.14);
  }
  tr.step(E, t, s, ch, sd, bar);
};

let inten = 0; // 음악 강도(콤보): 0 기본 · 1 하이햇·아르페지오 추가 · 2 리드 옥타브·베이스 당김
export const intensity = n => { inten = n; };
let cur = null, want = null, step = 0, nextT = 0, tempoMul = 1, timer = null;
const tick = () => {
  if (!E || !cur) return;
  if (save.bgm === false || AC.state !== 'running') { nextT = AC.currentTime + 0.05; return; }
  const tr = TRACKS[cur];
  if (nextT < AC.currentTime) nextT = AC.currentTime + 0.02; // 탭 전환 등으로 밀렸으면 몰아치지 않고 건너뛴다
  while (nextT < AC.currentTime + 0.14) {
    const sd = 60 / (tr.bpm * tempoMul) / 4;
    try { playStep(E, tr, step, nextT, sd); } catch (e) { /* 무시 */ }
    nextT += sd; step++;
  }
};

// 곡 바꾸기(같은 곡이면 그대로 이어간다)
export const music = name => {
  want = name;
  if (!E || name === cur) return;
  cur = name; step = 0; tempoMul = 1;
  const t = AC.currentTime; nextT = t + 0.08;
  E.musOut.gain.cancelScheduledValues(t); E.musOut.gain.setValueAtTime(0.0001, t); E.musOut.gain.linearRampToValueAtTime(1, t + 0.5);
  E.lp.frequency.cancelScheduledValues(t); E.lp.frequency.setValueAtTime(18000, t);
  E.dl.delayTime.setValueAtTime((60 / TRACKS[name].bpm) * 0.75, t);
  if (!timer) timer = setInterval(tick, 25);
};

// 음악 끊기: 필터를 닫으며 사라진다(용이 깨어날 때)
export const musicStop = (sweep = 0.45) => {
  want = null; cur = null;
  if (!E) return;
  const t = AC.currentTime;
  E.lp.frequency.cancelScheduledValues(t); E.lp.frequency.setValueAtTime(18000, t); E.lp.frequency.exponentialRampToValueAtTime(160, t + sweep);
  E.musOut.gain.cancelScheduledValues(t); E.musOut.gain.setValueAtTime(1, t); E.musOut.gain.linearRampToValueAtTime(0.0001, t + sweep + 0.1);
};

// 마지막 몇 초: 템포를 올려 긴장감
export const hurry = on => { tempoMul = on ? 1.14 : 1; };
// 일시정지: 소리 전체를 멈춘다
let held = false;
export const pauseAudio = on => { held = on; if (!AC) return; (on ? AC.suspend() : AC.resume()).catch(() => {}); };

// 무음 모드에서도 소리(기본 켜짐): iOS 오디오 세션 종류를 playback으로. 끄면 무음 스위치를 따른다(ambient). 듣던 음악과는 섞인다.
const setSession = () => { try { if (navigator.audioSession) navigator.audioSession.type = save.silentPlay === false ? 'ambient' : 'playback'; } catch (e) { /* 미지원 */ } };
export const applyAudioPrefs = () => { setSession(); if (E) E.mus.gain.value = save.bgm === false ? 0 : 0.6; };

export const unlock = () => {
  if (AC) { if (AC.state === 'suspended') AC.resume().catch(() => {}); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; return; }
  setSession();
  E = makeEngine(AC, AC.destination);
  applyAudioPrefs();
  if (want) { const w = want; want = null; music(w); }
};

// 앱을 내리면 소리도 멈춘다
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (!AC) return;
  if (document.hidden) AC.suspend().catch(() => {}); else if (!held) AC.resume().catch(() => {});
});

// 개발·미리듣기용: 곡이나 효과음을 오프라인으로 렌더링
export const renderOffline = async (name, sec, fx) => {
  const sr = 44100, oc = new OfflineAudioContext(2, Math.floor(sr * sec), sr), e = makeEngine(oc, oc.destination);
  if (name) {
    const tr = TRACKS[name], sd = 60 / tr.bpm / 4; e.dl.delayTime.value = (60 / tr.bpm) * 0.75;
    for (let t = 0.05, s = 0; t < sec - 1; t += sd, s++) playStep(e, tr, s, t, sd);
  }
  if (fx) fx.forEach(([k, at, ...a]) => RAW[k](e, at, ...a));
  return oc.startRendering();
};
