// 보물산 (480px 기준): 작은 금화를 층층이 쌓고 보석·왕관·성배를 박는다. 높이별로 캐시.
import { grid, gset, gget, toCanvas, hash, softOutline } from '../core/pixel.js';

const cache = new Map();
const GOLD = ['#7a4a08', '#a8700f', '#d89a1c', '#f5c232', '#ffe27a', '#fff6c8'];
const GEMS = [['#7a0f2a', '#e0284a', '#ff9ab0'], ['#0f3a7a', '#2a7aff', '#a8d0ff'], ['#0f5a2a', '#28c060', '#a8ffc8']];

const coin = (g, x, y, k) => {
  // 5×3 금화(옆에서 본 모양): 위 반사광, 아래 그늘
  const rows = [[1, 3], [0, 5], [1, 3]];
  rows.forEach(([o, w], j) => { for (let i = 0; i < w; i++) gset(g, x + o + i, y + j, j === 0 ? GOLD[4 + (k > 0.85 ? 1 : 0)] : j === 1 ? GOLD[3 - (i === 0 ? 1 : 0)] : GOLD[1]); });
};

export const hoardImage = h => {
  if (cache.has(h)) return cache.get(h);
  const w = Math.round(h * 2.9) + 8, g = grid(w + 4, h + 6), cx = (w + 4) / 2;
  // 몸통: 어두운 금 바탕
  for (let y = 0; y <= h; y++) {
    const half = (w / 2) * Math.sqrt(Math.max(0, 1 - ((h - y) / h) ** 2));
    for (let x = Math.ceil(cx - half); x <= cx + half; x++) gset(g, x, y + 3, hash(x, y) > 0.5 ? GOLD[1] : GOLD[2]);
  }
  // 금화를 아래에서 위로 겹쳐 찍는다
  const n = Math.round(w * h * 0.28);
  for (let i = 0; i < n; i++) {
    const t = i / n, y = Math.round(h - t * h * 0.98 + (hash(i, 1) - 0.5) * 3);
    const half = (w / 2) * Math.sqrt(Math.max(0, 1 - ((h - y) / h) ** 2)) - 3;
    if (half < 1) continue;
    coin(g, Math.round(cx - half + hash(i, 2) * half * 2), y + 2, hash(i, 3));
  }
  // 보석
  for (let i = 0; i < h / 3; i++) {
    const y = Math.round(h * (0.2 + hash(i, h) * 0.75)), half = (w / 2) * Math.sqrt(Math.max(0, 1 - ((h - y) / h) ** 2)) - 4;
    if (half < 2) continue;
    const x = Math.round(cx - half + hash(h, i) * half * 2), G = GEMS[i % 3];
    gset(g, x, y + 3, G[1]); gset(g, x + 1, y + 3, G[0]); gset(g, x, y + 2, G[2]); gset(g, x + 1, y + 4, G[0]); gset(g, x, y + 4, G[1]);
  }
  // 꼭대기 장식: 산이 크면 왕관, 더 크면 성배
  if (h >= 30) {
    const tx = Math.round(cx), ty = 3;
    for (let i = -5; i <= 5; i++) { gset(g, tx + i, ty + 2, GOLD[3]); gset(g, tx + i, ty + 3, GOLD[2]); gset(g, tx + i, ty + 4, GOLD[1]); }
    [-5, 0, 5].forEach(o => { gset(g, tx + o, ty + 1, GOLD[4]); gset(g, tx + o, ty, GOLD[5]); });
    gset(g, tx, ty + 3, '#e0284a'); gset(g, tx - 3, ty + 3, '#2a7aff'); gset(g, tx + 3, ty + 3, '#28c060');
  }
  if (h >= 60) {
    const tx = Math.round(cx + w * 0.18), ty = Math.round(h * 0.28);
    for (let j = 0; j < 6; j++) for (let i = -3 + Math.floor(j / 3); i <= 3 - Math.floor(j / 3); i++) gset(g, tx + i, ty + j, j === 0 ? GOLD[5] : i < 0 ? GOLD[4] : GOLD[2]);
    for (let j = 6; j < 10; j++) gset(g, tx, ty + j, GOLD[3]);
    for (let i = -3; i <= 3; i++) gset(g, tx + i, ty + 10, GOLD[2]);
  }
  softOutline(g, -0.8);
  const c = toCanvas(g);
  cache.set(h, c);
  return c;
};

// 쌓인 금액 → 산 높이(480px 기준, 로그 곡선, 최대 124px)
export const hoardHeight = amount => Math.round(Math.min(124, 9 + 19.5 * Math.log10(1 + amount)));
