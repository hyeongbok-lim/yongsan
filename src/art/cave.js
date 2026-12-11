// 동굴 배경 (480×854). 천장 어둠 → 암벽 → 바닥 판석, 양옆 암벽 기둥, 종유석, 보라 수정, 흩어진 뼈·금화.
import { mk, hash, mix, dither } from '../core/pixel.js';

export const CAVE_W = 480, CAVE_H = 854;

// 값 노이즈(부드러운 덩어리)
const vnoise = (x, y, s) => {
  const xi = Math.floor(x / s), yi = Math.floor(y / s), fx = x / s - xi, fy = y / s - yi;
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

const PAL = {
  void: '#06030b', deep: '#0d0818', wall: '#1a1030', wall2: '#251842', wallHi: '#3a2a5e',
  floor: '#1e1434', floor2: '#2a1d48', floorHi: '#41306a', crack: '#0c0716',
};

export const CAVE = (() => {
  const c = mk(CAVE_W, CAVE_H), x = c.getContext('2d'), im = x.createImageData(CAVE_W, CAVE_H), d = im.data;
  const put = (i, hex) => { d[i] = parseInt(hex.slice(1, 3), 16); d[i + 1] = parseInt(hex.slice(3, 5), 16); d[i + 2] = parseInt(hex.slice(5, 7), 16); d[i + 3] = 255; };
  const FLOOR = 380;
  for (let y = 0; y < CAVE_H; y++) for (let X = 0; X < CAVE_W; X++) {
    const i = (y * CAVE_W + X) * 4;
    let col;
    if (y < FLOOR) {
      // 뒷벽: 노이즈 바위 덩어리, 위로 갈수록 어둠
      const n = vnoise(X, y, 26) * 0.6 + vnoise(X, y, 9) * 0.4;
      const t = Math.min(1, y / FLOOR);
      const base = n > 0.62 ? PAL.wallHi : n > 0.48 ? PAL.wall2 : PAL.wall;
      col = mix(PAL.void, base, 0.25 + t * 0.75);
      if (n > 0.6 && n < 0.63) col = mix(col, '#0a0614', 0.6); // 바위 틈
    } else {
      // 바닥: 원근이 들어간 판석
      const t = (y - FLOOR) / (CAVE_H - FLOOR);
      const rowH = 14 + t * 22, row = Math.floor(Math.pow(y - FLOOR, 0.92) / rowH * 1.6);
      const off = row % 2 ? 0.5 : 0, tileW = 60 + t * 40;
      const tx = (X / tileW + off) % 1, ty = ((Math.pow(y - FLOOR, 0.92) / rowH * 1.6) % 1);
      const n = vnoise(X, y, 11);
      col = n > 0.66 ? PAL.floorHi : n > 0.4 ? PAL.floor2 : PAL.floor;
      col = mix(col, '#0a0614', 0.55 - t * 0.35);
      if (tx < 0.025 || ty < 0.06) col = PAL.crack;
    }
    // 양옆 암벽 그늘
    const edge = Math.min(X, CAVE_W - 1 - X);
    if (edge < 70) { const f = edge / 70; col = mix('#04020a', col, dither(X, y, f) ? Math.min(1, f + 0.25) : f * 0.85); }
    put(i, col);
  }
  x.putImageData(im, 0, 0);

  // 종유석
  for (let i = 0; i < 16; i++) {
    const sx = (hash(i, 9) * CAVE_W) | 0, h = (14 + hash(i, 8) * 40) | 0, w = (6 + hash(i, 5) * 10) | 0;
    for (let k = 0; k < h; k++) {
      const ww = Math.max(1, Math.round(w * (1 - k / h)));
      x.fillStyle = '#05020a'; x.fillRect(sx - (ww >> 1), k, ww, 1);
      x.fillStyle = '#1e1438'; x.fillRect(sx - (ww >> 1), k, 1, 1);
    }
  }
  // 바닥 잔해: 뼈, 흩어진 금화, 돌
  for (let i = 0; i < 40; i++) {
    const sx = 50 + hash(i, 21) * 380 | 0, sy = 420 + hash(i, 22) * 420 | 0, k = hash(i, 23);
    if (k < 0.3) { x.fillStyle = '#6a6070'; x.fillRect(sx, sy, 5, 2); x.fillStyle = '#9a90a0'; x.fillRect(sx, sy, 5, 1); x.fillRect(sx - 1, sy - 1, 2, 2); x.fillRect(sx + 4, sy - 1, 2, 2); }
    else if (k < 0.6) { x.fillStyle = '#8a5a10'; x.fillRect(sx, sy + 1, 3, 1); x.fillStyle = '#e0a830'; x.fillRect(sx, sy, 3, 1); }
    else { x.fillStyle = '#120a20'; x.fillRect(sx, sy + 2, 7, 2); x.fillStyle = '#3a2c58'; x.fillRect(sx + 1, sy, 5, 2); }
  }
  // 보라 수정 + 빛무리
  [[30, 520], [452, 600], [52, 760], [432, 430], [240, 395]].forEach(([cx, cy], n) => {
    const gr = x.createRadialGradient(cx, cy, 2, cx, cy, 40);
    gr.addColorStop(0, 'rgba(150,90,255,.28)'); gr.addColorStop(1, 'rgba(150,90,255,0)');
    x.fillStyle = gr; x.fillRect(cx - 40, cy - 40, 80, 80);
    const sz = n === 4 ? 0.6 : 1;
    [[-6, 0, 5, 16], [0, -6, 6, 22], [7, 2, 4, 12]].forEach(([dx, dy, w, h]) => {
      w = Math.round(w * sz); h = Math.round(h * sz);
      const bx = cx + Math.round(dx * sz), by = cy + Math.round(dy * sz) - h;
      x.fillStyle = '#4a2a9a'; x.fillRect(bx, by + 2, w, h - 2);
      x.fillStyle = '#8a5cff'; x.fillRect(bx, by + 1, w - 1, h - 3);
      x.fillStyle = '#c9a8ff'; x.fillRect(bx + 1, by + 2, 1, h - 5);
      x.fillStyle = '#e8dcff'; x.fillRect(bx + Math.floor(w / 2), by, 1, 2);
    });
  });
  return c;
})();
