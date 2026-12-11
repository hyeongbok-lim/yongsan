// 픽셀 그리드 도구: 도트를 에셋 없이 데이터로 직접 만든다.
export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// 좌표로 정해지는 의사 난수(같은 입력 → 같은 값)
export const hash = (x, y) => {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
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
