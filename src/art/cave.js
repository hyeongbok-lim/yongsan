// 동굴 배경: 위쪽은 어두운 천장, 아래쪽은 줄무늬 바닥, 양옆은 어둡게, 수정 몇 개.
import { mk, hash } from '../core/pixel.js';
import { VIEW } from '../config/balance.js';

const { W, H } = VIEW;

export const CAVE = (() => {
  const c = mk(W, H), x = c.getContext('2d'), im = x.createImageData(W, H), d = im.data;
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) {
    const n = hash(X, y), i = (y * W + X) * 4;
    let r, g, b;
    if (y < 200) { const k = y / 200; r = 13 + k * 10; g = 8 + k * 6; b = 24 + k * 18; }
    else { const k = (y - 200) / 280, band = (Math.floor(y / 6) + (n > 0.5 ? 1 : 0)) % 2; r = 26 + k * 14 + band * 4; g = 18 + k * 8 + band * 3; b = 44 + k * 10 + band * 5; }
    const edge = Math.min(X, W - 1 - X);
    if (edge < 26) { const f = 0.5 + (edge / 26) * 0.5; r *= f; g *= f; b *= f; }
    if (n > 0.985) { r += 18; g += 12; b += 26; }
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  // 바닥 돌 틈
  for (let i = 0; i < 26; i++) {
    const sx = hash(i, 1) * W, sy = 210 + hash(i, 2) * 260, w = 3 + hash(i, 4) * 6;
    x.fillStyle = '#120a1f'; x.fillRect(sx | 0, sy | 0, w | 0, 2);
    x.fillStyle = '#3d2c5c'; x.fillRect(sx | 0, (sy | 0) - 1, w | 0, 1);
  }
  // 종유석
  for (let i = 0; i < 9; i++) {
    const sx = (hash(i, 9) * W) | 0, h = (6 + hash(i, 8) * 14) | 0;
    x.fillStyle = '#08040f';
    for (let k = 0; k < h; k++) x.fillRect(sx + Math.floor(k / 3), k, Math.max(1, 6 - Math.floor(k / 2)), 1);
  }
  // 보라 수정
  [[18, 300], [248, 340], [30, 420], [236, 250]].forEach(([cx, cy]) => {
    x.fillStyle = 'rgba(150,90,255,.12)'; x.beginPath(); x.arc(cx, cy, 14, 0, 7); x.fill();
    x.fillStyle = '#8a5cff'; x.fillRect(cx - 1, cy - 6, 3, 8);
    x.fillStyle = '#c9a8ff'; x.fillRect(cx, cy - 5, 1, 5);
    x.fillStyle = '#6a3fd6'; x.fillRect(cx + 3, cy - 2, 2, 5);
  });
  return c;
})();
