// 용 머리와 앞발 (480px 기준). 타원을 입체 음영으로 쌓고, 비늘 무늬·뿔 마디·발톱을 얹는다.
// 색은 팔레트(DRAGON_COLORS)만 바꾸면 다른 용(빙룡·독룡…)이 된다.
import { grid, gset, gget, ellipse, toCanvas, hash, ball, ramp, shade, mix, dither, softOutline, line } from '../core/pixel.js';

export const DRAGON_COLORS = {
  fire: { body: '#a3263c', belly: '#d8a060', horn: '#e6d6a8', eye: '#ffcf3a', glow: '#ff7a1a' },
};

const W = 480, H = 270;

// 비늘 무늬: 엇갈린 반원 격자. 각 비늘 아랫선은 어둡게, 윗부분은 밝게.
const scaleTex = (g, test, base, size = 9) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = gget(g, x, y);
    if (!c || !test(x, y, c)) continue;
    const jit = (hash(Math.floor(x / size), Math.floor(y / size)) - 0.5) * 2;
    const row = Math.floor(y / (size * 0.7)), ox = row % 2 ? size / 2 : 0;
    const cx = Math.floor((x + ox) / size) * size - ox + size / 2 + jit, cy = row * size * 0.7 + jit * 0.5;
    const dx = (x - cx) / (size / 2), dy = (y - cy) / (size * 0.7);
    const r = dx * dx + dy * dy;
    // 비늘 아래쪽 테두리만 어둡게(위쪽은 이웃 비늘에 덮인 느낌), 일부 비늘만 은은한 윤
    if (r > 0.9 && r < 1.3 && dy > 0.15) gset(g, x, y, shade(c, -0.28));
    else if (r < 0.25 && dy < -0.1 && hash(cx | 0, cy | 0) > 0.7) gset(g, x, y, shade(c, 0.08));
  }
};

const build = (awake, col = DRAGON_COLORS.fire) => {
  const g = grid(W, H);
  const body = ramp(col.body, 6, -0.85, 0.12), horn = ramp(col.horn, 5, -0.6, 0.2);
  const isBody = new Set();

  // 앞발과 몸통
  ball(g, 70, 230, 102, 46, body, { gain: 0.85 });
  ball(g, 410, 232, 98, 44, body, { gain: 0.85 });
  ball(g, 240, 230, 138, 48, body, { gain: 0.8 });
  // 등 가시
  for (let i = 0; i < 9; i++) {
    const x = 120 + i * 30, h = 10 + (i % 2) * 4;
    for (let k = 0; k < h; k++) for (let w = -Math.floor((h - k) / 3); w <= Math.floor((h - k) / 3); w++) gset(g, x + w, 186 - k, shade(col.body, -0.4 + k * 0.03));
  }
  // 뿔: 굽은 원뿔 + 마디
  for (let s = -1; s <= 1; s += 2) for (let t = 0; t <= 1; t += 0.008) {
    const x = 240 + s * (46 + t * 70), y = 104 - t * 80 + t * t * 26, r = 13 * (1 - t) + 2;
    const ring = Math.floor(t * 14) % 2 === 0 && t < 0.85;
    ellipse(g, x, y, r, r, (nx, ny, px, py) => {
      const l = -nx * s * 0.6 - ny * 0.5 + 0.5;
      const i = Math.max(0, Math.min(4, Math.floor(l * 4 + (dither(px, py, (l * 4) % 1) ? 1 : 0))));
      return ring && Math.abs(ny) < 0.3 ? horn[Math.max(0, i - 1)] : horn[i];
    });
  }
  // 볼 지느러미(가시 돌기)
  for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 4; i++) {
    const bx = 240 + s * (82 + i * 8), by = 140 + i * 12;
    for (let k = 0; k < 16 - i * 2; k++) for (let w = 0; w < 5 - Math.floor(k / 4); w++) gset(g, bx + s * k, by - w + Math.floor(k / 3), shade(col.body, -0.5 + k * 0.02));
  }
  // 머리·주둥이
  ball(g, 240, 136, 86, 58, body, { gain: 0.95 });
  ball(g, 240, 186, 54, 34, body, { gain: 0.9 });
  // 비늘 무늬
  scaleTex(g, (x, y) => y < 215 || x < 120 || x > 360, col.body, 9);
  scaleTex(g, (x, y) => y >= 205 && x >= 120 && x <= 360, col.body, 12);

  softOutline(g, -0.85);

  // 눈썹 갑판(무거운 다크 판타지 인상)
  for (let s = -1; s <= 1; s += 2) {
    const ex = 240 + s * 38;
    for (let dx = -26; dx <= 26; dx++) {
      const y0 = 112 - Math.max(0, s * dx) * 0.32 + Math.max(0, -s * dx) * 0.05;
      for (let k = 0; k < 6; k++) gset(g, ex + dx, y0 + k, k === 0 ? shade(col.body, -0.2) : shade(col.body, -0.55 - k * 0.03));
    }
    if (awake) {
      // 뜬 눈: 노란 홍채, 세로 동공, 반사광
      ellipse(g, ex, 128, 15, 8.5, (nx, ny, x, y) => (ny < -0.35 ? shade(col.eye, 0.25) : ny > 0.4 ? shade(col.glow, -0.1) : col.eye));
      ellipse(g, ex, 128, 2.5, 7.5, '#14060a');
      gset(g, ex - 7, 124, '#fffbe8'); gset(g, ex - 6, 124, '#fffbe8'); gset(g, ex - 7, 125, '#fffbe8');
      for (let dx = -15; dx <= 15; dx++) gset(g, ex + dx, 119 + Math.round((dx * dx) / 40), shade(col.body, -0.8));
    } else {
      // 감은 눈: 긴 곡선 + 아래 눈두덩 그늘
      for (let dx = -14; dx <= 14; dx++) {
        const y = 126 + Math.round((dx * dx) / 36);
        gset(g, ex + dx, y, '#14060a'); gset(g, ex + dx, y + 1, shade(col.body, -0.65)); gset(g, ex + dx, y - 1, shade(col.body, 0.05));
      }
    }
    // 콧구멍
    ellipse(g, 240 + s * 16, 190, 5, 3, (nx, ny) => (ny < 0 ? '#14060a' : shade(col.body, -0.7)));
    // 이빨
    for (let i = 0; i < 4; i++) {
      const tx = 240 + s * (24 + i * 6), len = i === 0 ? 7 : 4 + (i % 2);
      for (let k = 0; k < len; k++) for (let w = 0; w < (k < len - 2 ? 2 : 1); w++) gset(g, tx + w * s, 212 + k, k === len - 1 ? '#a89a7a' : w ? '#d8ccb0' : '#f4ead2');
    }
    // 앞발 발톱
    for (let i = 0; i < 4; i++) {
      const cx = (s < 0 ? 30 : 372) + i * 22, cy = 268;
      for (let k = 0; k < 10; k++) for (let w = 0; w < 4 - Math.floor(k / 3); w++) gset(g, cx + w + Math.floor(k / 4), cy - 10 + k, k > 7 ? '#8a7c60' : w === 0 ? '#fff4da' : '#d8ccb0');
    }
  }
  // 이마 비늘 반짝임
  for (let i = 0; i < 70; i++) { const x = 170 + hash(i, 7) * 140, y = 92 + hash(i, 3) * 40; const c = gget(g, x, y); if (c && hash(i, 11) > 0.5) gset(g, x, y, shade(c, 0.22)); }
  return toCanvas(g);
};

// 계보별 용 그림(필요할 때 한 번 그려서 보관)
const cache = {};
export const dragonImg = (d, awake) => {
  const k = d.id + (awake ? 'A' : 'S');
  return cache[k] || (cache[k] = build(awake, d));
};
