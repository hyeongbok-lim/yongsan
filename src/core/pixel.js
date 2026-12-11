// 픽셀 그리드 도구: 도트를 에셋 없이 데이터로 직접 만든다.
export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// 좌표로 정해지는 의사 난수(같은 입력 → 같은 값)
export const hash = (x, y) => {
  // 32비트 정수 곱(Math.imul)으로 섞는다. 일반 곱셈은 큰 수에서 정밀도를 잃어 값이 한쪽으로 쏠린다.
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

export const grid = (w, h) => ({ w, h, d: new Array(w * h).fill(null) });
export const gset = (g, x, y, c) => {
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || y < 0 || x >= g.w || y >= g.h || c == null) return;
  g.d[y * g.w + x] = c;
};
export const gget = (g, x, y) => (x < 0 || y < 0 || x >= g.w || y >= g.h) ? null : g.d[y * g.w + x];

// 타원 채우기. col이 함수면 (nx, ny, x, y)로 색을 정한다(nx·ny는 -1~1 정규 좌표).
export const ellipse = (g, cx, cy, rx, ry, col) => {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny <= 1) gset(g, x, y, typeof col === 'function' ? col(nx, ny, x, y) : col);
    }
};

// 채워진 픽셀 둘레에 1픽셀 외곽선
export const outline = (g, c) => {
  const pts = [];
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if (gget(g, x, y)) continue;
    if (gget(g, x + 1, y) || gget(g, x - 1, y) || gget(g, x, y + 1) || gget(g, x, y - 1)) pts.push([x, y]);
  }
  pts.forEach(([x, y]) => gset(g, x, y, c));
};

export const toCanvas = g => {
  const c = mk(g.w, g.h), x = c.getContext('2d');
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
    const v = g.d[j * g.w + i];
    if (v) { x.fillStyle = v; x.fillRect(i, j, 1, 1); }
  }
  return c;
};

// 문자 픽셀 맵 + 팔레트 → 그리드. '.'처럼 팔레트에 없는 문자는 투명.
export const fromMap = (rows, pal) => {
  const w = Math.max(...rows.map(r => r.length)), g = grid(w, rows.length);
  rows.forEach((r, y) => [...r].forEach((ch, x) => gset(g, x, y, pal[ch] || null)));
  return g;
};

// 피격 번쩍임용 흰색 실루엣
export const whiteOf = c => {
  const o = mk(c.width, c.height), x = o.getContext('2d');
  x.drawImage(c, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  return o;
};

// ── 고해상도 도트용 도구 ──
// 색 계산
const hex2 = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const toHex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const A = hex2(a), Bc = hex2(b); return toHex(A[0] + (Bc[0] - A[0]) * t, A[1] + (Bc[1] - A[1]) * t, A[2] + (Bc[2] - A[2]) * t); };
export const shade = (c, t) => (t < 0 ? mix(c, '#0a0410', -t) : mix(c, '#fff6d8', t));

// 램프: 어두움→밝음 n단계 색
export const ramp = (c, n = 5, lo = -0.6, hi = 0.45) => Array.from({ length: n }, (_, i) => shade(c, lo + (hi - lo) * (i / (n - 1))));

// 4×4 베이어 디더링: 두 색 사이를 t만큼 섞을 때 이 픽셀이 밝은 쪽인가
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const dither = (x, y, t) => t > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

// 입체 타원: 왼쪽 위에서 빛, 램프 색으로 음영 + 디더링
export const ball = (g, cx, cy, rx, ry, rmp, opt = {}) => {
  const lx = opt.lx ?? -0.55, ly = opt.ly ?? -0.65, n = rmp.length;
  ellipse(g, cx, cy, rx, ry, (nx, ny, x, y) => {
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    let l = (nx * lx + ny * ly + nz * 0.6) * 0.5 + 0.5; // 0..1
    l = Math.max(0, Math.min(0.999, l * (opt.gain ?? 1.05)));
    const f = l * (n - 1), i = Math.floor(f);
    return rmp[Math.min(n - 1, i + (dither(x, y, f - i) ? 1 : 0))];
  });
};

// 굵은 선(브레젠험)
export const line = (g, x0, y0, x1, y1, c, w = 1) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n || 1), y = y0 + ((y1 - y0) * i) / (n || 1);
    for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) gset(g, x + a - (w >> 1), y + b - (w >> 1), typeof c === 'function' ? c(i / (n || 1)) : c);
  }
};
export const rect = (g, x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) gset(g, x + i, y + j, typeof c === 'function' ? c(i, j) : c); };

// 선택적 외곽선: 바깥 테두리를 이웃 색의 아주 어두운 버전으로 (검은 테두리보다 부드럽고 자글자글함)
export const softOutline = (g, depth = -0.82) => {
  const pts = [];
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if (gget(g, x, y)) continue;
    const n = gget(g, x, y - 1) || gget(g, x - 1, y) || gget(g, x + 1, y) || gget(g, x, y + 1);
    if (n) pts.push([x, y, shade(n, depth)]);
  }
  pts.forEach(([x, y, c]) => gset(g, x, y, c));
};

// 그리드 좌우 반전 복사
export const flipX = g => { const o = grid(g.w, g.h); for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) o.d[y * g.w + (g.w - 1 - x)] = g.d[y * g.w + x]; return o; };

// 용 그림과 결을 맞추는 마감: 왼쪽·위 가장자리에 동굴 보랏빛 림 라이트 + 단단한 어두운 외곽선
export const LAIR_INK = '#120817', LAIR_RIM = '#b064b9';
export const finish = (g, rim = 0.32) => {
  const pts = [];
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const c = gget(g, x, y);
    if (c && (!gget(g, x - 1, y) || !gget(g, x, y - 1))) pts.push([x, y, c]);
  }
  pts.forEach(([x, y, c]) => gset(g, x, y, mix(c, LAIR_RIM, rim)));
  outline(g, LAIR_INK);
};
