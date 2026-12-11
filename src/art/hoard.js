// 보물산: 높이(px)별로 한 번 그려서 캐시한다.
import { grid, gset, gget, ellipse, outline, toCanvas, hash } from '../core/pixel.js';
import { HOARD } from './palette.js';

const cache = new Map();

export const hoardImage = h => {
  if (cache.has(h)) return cache.get(h);
  const w = Math.round(h * 2.8) + 4, g = grid(w + 2, h + 2);
  ellipse(g, w / 2 + 1, h + 1, w / 2, h, (nx, ny, x, y) => {
    if (ny > 0) return null;
    const n = hash(x, y);
    if (ny > -0.25 && n < 0.35) return '#9a6a10';
    return n > 0.93 ? '#fff8c8' : HOARD[(n * 4) | 0];
  });
  // 은빛 보석
  for (let i = 0; i < h / 2; i++) {
    const x = 3 + hash(i, h) * (w - 4), y = h + 1 - hash(h, i) * h * 0.8;
    if (gget(g, x, y)) gset(g, x, y, '#c0c8d8');
  }
  outline(g, '#3a2208');
  const c = toCanvas(g);
  cache.set(h, c);
  return c;
};

// 쌓인 금액 → 산 높이(로그 곡선, 최대 70px)
export const hoardHeight = amount => Math.round(Math.min(70, 5 + 11 * Math.log10(1 + amount)));
