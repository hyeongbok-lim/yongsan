// 용 머리: 그리드에 타원·뿔을 쌓고 외곽선을 둘러 그린다.
import { grid, gset, gget, ellipse, outline, toCanvas, hash } from '../core/pixel.js';
import { INK, DRAGON as DC } from './palette.js';

const shade = (nx, ny, x, y) =>
  ny < -0.5 ? ((x + y) % 2 ? DC.L : DC.R)
  : ny < 0.3 ? DC.R
  : ny < 0.55 ? ((x + y) % 2 ? DC.R : DC.r)
  : DC.r;

const build = awake => {
  const g = grid(270, 150);
  // 앞발·몸통
  ellipse(g, 38, 128, 56, 26, shade);
  ellipse(g, 234, 130, 54, 24, shade);
  ellipse(g, 135, 128, 76, 26, shade);
  // 뿔
  for (let s = -1; s <= 1; s += 2)
    for (let t = 0; t <= 1; t += 0.03) {
      const x = 135 + s * (26 + t * 38), y = 58 - t * 44 + t * t * 14, r = 7.5 * (1 - t) + 1.2;
      ellipse(g, x, y, r, r, nx => (nx * s > 0.2 ? DC.H : DC.h));
    }
  // 볼 돌기
  for (let s = -1; s <= 1; s += 2) { ellipse(g, 135 + s * 48, 86, 10, 7, shade); ellipse(g, 135 + s * 54, 92, 7, 5, shade); }
  // 머리·주둥이
  ellipse(g, 135, 76, 48, 32, shade);
  ellipse(g, 135, 104, 30, 19, shade);
  outline(g, INK);
  // 눈썹·눈·콧구멍·이빨
  for (let s = -1; s <= 1; s += 2) {
    const ex = 135 + s * 22;
    for (let dx = -11; dx <= 11; dx++) gset(g, ex + dx, 66 - Math.max(0, s * dx) * 0.25, DC.r);
    if (awake) {
      ellipse(g, ex, 74, 9, 5.5, '#ffd23f');
      ellipse(g, ex, 74, 6, 4, '#ffb020');
      ellipse(g, ex, 74, 1.5, 4.5, INK);
      gset(g, ex - 4, 72, '#fff3a0');
    } else {
      for (let dx = -8; dx <= 8; dx++) { const y = 73 + Math.round((dx * dx) / 22); gset(g, ex + dx, y, INK); gset(g, ex + dx, y + 1, DC.r); }
    }
    ellipse(g, 135 + s * 9, 108, 2.6, 1.6, INK);
    for (let i = 0; i < 3; i++) gset(g, 135 + s * (14 + i * 3), 118 - i, '#f0e8d8');
    gset(g, 135 + s * 20, 119, '#f0e8d8');
    gset(g, 135 + s * 20, 120, '#f0e8d8');
  }
  // 이마 비늘 반짝임
  for (let i = 0; i < 40; i++) { const x = 95 + hash(i, 7) * 80, y = 50 + hash(i, 3) * 30; if (gget(g, x, y) === DC.R) gset(g, x, y, DC.L); }
  return toCanvas(g);
};

export const DRAGON_IMG = { sleep: build(false), awake: build(true) };
