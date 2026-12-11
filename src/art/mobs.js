// 몬스터 도트(AI 밑그림 → tools/art_src/sprites_from_sheet.py로 정리한 묶음 이미지).
// 불러오면 기존 코드 도트(spr)를 덮어쓴다. 걷기는 몸을 위아래로 튕기고 살짝 기울이는 4프레임.
// 두 번째 시트(mobs2)가 아직 없으면, 새 도둑은 기존 도트를 색만 바꾸고 소품을 얹은 임시 그림을 쓴다.
import atlasUrl from '../assets/art/mobs.png';
import RECTS from '../assets/art/mobs.json';
import { spr, FRAMES } from './sprites.js';
import { whiteOf } from '../core/pixel.js';

export const mobArt = { ready: false };
const sheets = import.meta.glob('../assets/art/mobs2.{png,json}', { eager: true });
const atlas2 = sheets['../assets/art/mobs2.png']?.default, RECTS2 = sheets['../assets/art/mobs2.json']?.default;

const BOB = [0, -1, 0, -1], LEAN = [0, 0.04, 0, -0.04];

// 한 장(발 기준)으로 걷기 4프레임 + 흰 번쩍 프레임
const frames = (name, src) => {
  const w = src.width, h = src.height;
  for (let f = 0; f < FRAMES; f++) {
    const c = document.createElement('canvas');
    c.width = w + 2; c.height = h + 2;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.setTransform(1, 0, -LEAN[f], 1, LEAN[f] * h, 0);
    g.drawImage(src, 0, 0, w, h, 1, 1 + BOB[f] + 1, w, h);
    spr[name + f] = c;
    spr[name + f + 'W'] = whiteOf(c);
  }
};

const cut = (img, [x, y, w, h]) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, x, y, w, h, 0, 0, w, h);
  return c;
};

// 색 바꾸기: 색상 회전(dh), 채도 배율(ks), 밝기 더하기(dl). 무채색 외곽선은 그대로.
const recolor = (src, dh, ks = 1, dl = 0) => {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    let r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255;
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); let l = (mx + mn) / 2, s = 0, h = 0;
    if (mx !== mn) { const dd = mx - mn; s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn); h = mx === r ? ((gg - b) / dd + (gg < b ? 6 : 0)) : mx === gg ? (b - r) / dd + 2 : (r - gg) / dd + 4; h *= 60; }
    if (l < 0.12) continue; // 외곽선·그림자
    h = (h + dh + 360) % 360; s = Math.min(1, s * ks); l = Math.max(0, Math.min(1, l + dl * (1 - Math.abs(2 * l - 1))));
    const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    d[i] = f(0) * 255; d[i + 1] = f(8) * 255; d[i + 2] = f(4) * 255;
  }
  g.putImageData(im, 0, 0);
  return c;
};

// 소품 얹기(픽셀 사각형)
const P = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const pad = (src, l, t, r, b) => { const c = document.createElement('canvas'); c.width = src.width + l + r; c.height = src.height + t + b; c.getContext('2d').drawImage(src, l, t); return c; };
const blob = (g, cx, cy, rx, ry, cols, ink = '#120817') => {
  for (let y = -ry - 1; y <= ry + 1; y++) for (let x = -rx - 1; x <= rx + 1; x++) {
    const q = (x / rx) ** 2 + (y / ry) ** 2;
    if (q <= 1) { const sh = (x + y * 1.4) / (rx + ry); P(g, cols[sh < -0.45 ? 3 : sh < -0.1 ? 2 : sh < 0.35 ? 1 : 0], cx + x, cy + y); }
    else if (q <= 1.28) P(g, ink, cx + x, cy + y);
  }
};

const TEMP = {
  bat: base => { const c = pad(recolor(base.rat, 230, 0.7, -0.05), 8, 6, 8, 0), g = c.getContext('2d');
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const x = s < 0 ? 8 - i * 0.6 - 2 : c.width - 8 + i * 0.6 + 1; P(g, '#120817', Math.round(x) - (s < 0 ? i : -i) * 0.3, 8 + Math.round(Math.abs(i - 6) * 0.7), 2, 7 - Math.abs(i - 6) * 0.5); P(g, '#5b3f82', Math.round(x) - (s < 0 ? i : -i) * 0.3, 9 + Math.round(Math.abs(i - 6) * 0.7), 1, 4); }
    return c; },
  fairy: base => { const c = pad(recolor(base.gold, 150, 1.1, 0.1), 8, 2, 8, 0), g = c.getContext('2d');
    g.globalAlpha = 0.8; for (const s of [-1, 1]) { const cx = s < 0 ? 6 : c.width - 7; blob(g, cx, 11, 5, 7, ['#ffffff', '#d8faff', '#9fe8f8', '#5fc0e0'], '#3a6a8a'); blob(g, cx + s, 20, 3, 4, ['#ffffff', '#d8faff', '#9fe8f8', '#5fc0e0'], '#3a6a8a'); } g.globalAlpha = 1;
    return c; },
  bomb: base => { const c = pad(recolor(base.gob, -60, 1.1, 0), 0, 12, 4, 0), g = c.getContext('2d');
    blob(g, c.width - 13, 12, 7, 7, ['#5a5a6a', '#3a3a48', '#26262f', '#16161c']); P(g, '#c8c8d8', c.width - 16, 8, 2, 2);
    P(g, '#8a6a40', c.width - 10, 3, 2, 3); P(g, '#ffd23f', c.width - 9, 1, 2, 2); P(g, '#ff6a30', c.width - 8, 0, 1, 1);
    return c; },
  sham: base => { const c = pad(recolor(base.gob, 160, 0.9, -0.05), 6, 10, 0, 0), g = c.getContext('2d');
    P(g, '#120817', 3, 6, 3, c.height - 8); P(g, '#7a5a38', 4, 7, 1, c.height - 10); blob(g, 4, 5, 4, 4, ['#c8ffe0', '#5cff9a', '#22b866', '#0e6a3a']);
    return c; },
  slime: () => { const c = document.createElement('canvas'); c.width = 34; c.height = 28; const g = c.getContext('2d');
    blob(g, 17, 17, 14, 10, ['#b8ff9a', '#6ee05a', '#3aa83c', '#1f6a2c']); P(g, '#ffffff', 10, 11, 3, 2); P(g, '#e8ffe0', 13, 10, 2, 1);
    P(g, '#120817', 12, 16, 3, 4); P(g, '#120817', 20, 16, 3, 4); P(g, '#fff', 12, 16, 1, 1); P(g, '#fff', 20, 16, 1, 1);
    return c; },
  spider: () => { const c = document.createElement('canvas'); c.width = 40; c.height = 30; const g = c.getContext('2d');
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = 20 + s * (6 + i * 1.5), y = 14 + i * 2; for (let k = 0; k < 9; k++) { const px = x + s * k, py = y - 5 + Math.abs(k - 4) * -1 + (k > 4 ? (k - 4) * 3 : 0); P(g, '#120817', Math.round(px), Math.round(py), 2, 2); if (k % 3 === 1) P(g, '#7a3a5a', Math.round(px), Math.round(py), 1, 1); } }
    blob(g, 20, 13, 8, 7, ['#8a4a6a', '#5a2a48', '#3a1830', '#22101e']); blob(g, 20, 21, 5, 4, ['#6a3a52', '#4a2238', '#33152a', '#1c0b16']);
    P(g, '#ff3a4a', 17, 20, 2, 2); P(g, '#ff3a4a', 21, 20, 2, 2); P(g, '#ffb0b8', 17, 20, 1, 1); P(g, '#e04858', 18, 9, 4, 1);
    return c; },
  mimic: base => recolor(base.sac, 30, 0.8, -0.08),
  ninja: base => { const c = recolor(base.sha, 0, 0.25, -0.12), g = c.getContext('2d'); P(g, '#e04858', 6, Math.round(c.height * 0.32), c.width - 12, 2); P(g, '#ff8a90', 6, Math.round(c.height * 0.32), c.width - 12, 1); return c; },
  knight: base => recolor(base.shd, 0, 0.12, 0.12),
};

const img = new Image();
img.onload = () => {
  const base = {};
  for (const [name, r] of Object.entries(RECTS)) { base[name] = cut(img, r); frames(name, base[name]); }
  if (!atlas2) for (const [name, make] of Object.entries(TEMP)) frames(name, make(base));
  mobArt.ready = true;
  // 새 도둑 정식 도트가 들어오면 임시 그림을 덮어쓴다
  if (atlas2 && RECTS2) { const i2 = new Image(); i2.onload = () => { for (const [name, r] of Object.entries(RECTS2)) frames(name, cut(i2, r)); }; i2.src = atlas2; }
};
img.src = atlasUrl;
