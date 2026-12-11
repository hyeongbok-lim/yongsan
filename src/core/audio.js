// 효과음: WebAudio로 즉석 합성. 첫 터치 때 unlock()으로 오디오를 깨운다.
let AC = null;

export const unlock = () => {
  if (AC) { if (AC.state === 'suspended') AC.resume().catch(() => {}); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; }
};

export const snd = (freq, dur, type = 'square', vol = 0.05, slide = 0) => {
  if (!AC) return;
  try {
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(AC.destination);
    o.start(t); o.stop(t + dur);
  } catch (e) { /* 무시 */ }
};

// 자주 쓰는 소리 묶음
export const SFX = {
  // 동전: 두 겹(사각파 + 한 옥타브 위 삼각파), 콤보가 쌓일수록 음이 올라간다
  coin: combo => {
    const f = 1400 + Math.min(combo, 40) * 28 + (Math.random() - 0.5) * 60;
    snd(f, 0.05, 'square', 0.022); snd(f * 2, 0.07, 'triangle', 0.012);
  },
  // 콤보 단계 돌파: 단계가 높을수록 음이 더 많이 쌓인다
  comboTier: tier => { [523, 659, 784, 1047, 1319].slice(0, 2 + tier).forEach((f, i) => setTimeout(() => snd(f, 0.12, 'square', 0.05), i * 55)); },
  tick: k => snd(700 + k * 900, 0.03, 'square', 0.02),
  roar: () => { snd(90, 0.7, 'sawtooth', 0.09, 0.5); snd(140, 0.5, 'square', 0.04, 0.6); },
  hit: () => snd(180, 0.08, 'square', 0.05, 0.6),
  miss: () => snd(90, 0.05, 'triangle', 0.03),
  crit: () => snd(110, 0.18, 'sawtooth', 0.08, 0.5),
  block: () => snd(900, 0.08, 'square', 0.04),
  golden: () => snd(1200, 0.3, 'triangle', 0.06, 1.5),
  jackpot: () => snd(523, 0.5, 'triangle', 0.08, 2),
  tail: () => snd(70, 0.35, 'sawtooth', 0.08, 0.4),
  wake: () => snd(60, 0.9, 'sawtooth', 0.1, 0.6),
  pass: () => snd(660, 0.4, 'triangle', 0.08, 1.5),
  fail: () => snd(110, 0.4, 'triangle', 0.08, 0.5),
  relic: () => snd(880, 0.3, 'triangle', 0.06, 1.5),
  buy: () => { snd(660, 0.12, 'square', 0.05, 2); snd(990, 0.25, 'triangle', 0.05, 1.5); },
};
