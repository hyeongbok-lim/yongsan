// 용 (480×270): 각진 다각형으로 머리·턱·뿔·날개·앞발을 깎고,
// 가장자리 그늘 + 왼쪽 위 빛 + 근육 결 균열 + 디더링으로 묵직한 다크 판타지 도트를 만든다.
// 색은 계보 데이터(data/lineage.js)의 body·horn·eye·glow만 바꾸면 다른 용이 된다.
import { grid, gset, gget, toCanvas, hash, ramp, shade, mix, dither, softOutline } from '../core/pixel.js';

const W = 480, H = 270;

// ── 다각형 채우기 → 마스크 ──
const polyMask = (pts) => {
  const m = new Uint8Array(W * H);
  const ys = pts.map(p => p[1]), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
  for (let y = y0; y <= y1; y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= y + 0.5 && by > y + 0.5) || (by <= y + 0.5 && ay > y + 0.5)) xs.push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(W - 1, Math.floor(xs[k + 1])); x++) m[y * W + x] = 1;
  }
  return m;
};
const mirror = pts => pts.map(([x, y]) => [W - x, y]);

// 마스크 안쪽까지의 거리(가장자리 0 → 안쪽으로 커짐, 최대 cap)
const insideDist = (m, cap = 10) => {
  const d = new Uint8Array(W * H);
  for (let i = 0; i < m.length; i++) d[i] = m[i] ? cap : 0;
  for (let pass = 0; pass < cap; pass++) {
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (!d[i]) continue;
      const n = Math.min(d[i - 1], d[i + 1], d[i - W], d[i + W]) + 1;
      if (n < d[i]) d[i] = n;
    }
  }
  return d;
};

// 부위 칠하기: 가장자리는 어둡고 안쪽은 밝게, 왼쪽 위에서 빛
const paint = (g, m, rmp, { cap = 9, light = 0.35, bias = 0 } = {}) => {
  const d = insideDist(m, cap), n = rmp.length;
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let i = 0; i < m.length; i++) if (m[i]) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hw = Math.max(1, (x1 - x0) / 2), hh = Math.max(1, (y1 - y0) / 2);
  for (let i = 0; i < m.length; i++) {
    if (!m[i]) continue;
    const x = i % W, y = (i / W) | 0;
    let v = 0.25 + 0.55 * (d[i] / cap) + light * (-(x - cx) / hw * 0.4 - (y - cy) / hh * 0.6) + bias;
    v = Math.max(0, Math.min(0.999, v));
    const f = v * (n - 1), k = Math.floor(f);
    gset(g, x, y, rmp[Math.min(n - 1, k + (dither(x, y, f - k) ? 1 : 0))]);
  }
  return d;
};

// 굵기가 줄어드는 곡선(뿔·뼈·발톱·가시)
const taper = (g, pts, w0, w1, colorAt) => {
  const seg = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], len = Math.hypot(bx - ax, by - ay);
    for (let s = 0; s <= len; s += 0.5) seg.push([ax + (bx - ax) * s / len, ay + (by - ay) * s / len]);
  }
  seg.forEach(([x, y], i) => {
    const t = i / (seg.length - 1), r = (w0 + (w1 - w0) * t) / 2;
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
      if (dx * dx + dy * dy > r * r + 0.3) continue;
      gset(g, x + dx, y + dy, colorAt(t, dx / Math.max(1, r), dy / Math.max(1, r), Math.floor(x + dx), Math.floor(y + dy)));
    }
  });
};
// 2차 베지어로 부드러운 곡선 점들
const curve = (a, c, b, n = 20) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });

// 근육 결 균열: 마스크 안쪽에 짧고 구불한 어두운 선
const cracks = (g, m, d, col, count, seed) => {
  for (let k = 0; k < count; k++) {
    let x = Math.floor(hash(k, seed) * W), y = Math.floor(hash(seed, k) * H);
    if (!m[y * W + x] || d[y * W + x] < 3) continue;
    let ang = hash(k, seed + 7) * 6.28;
    const len = 4 + Math.floor(hash(k + 3, seed) * 9);
    for (let s = 0; s < len; s++) {
      const i = y * W + x;
      if (!m[i] || d[i] < 2) break;
      gset(g, x, y, shade(gget(g, x, y) || col, -0.45));
      if (s % 2 === 0) gset(g, x, y - 1, shade(gget(g, x, y - 1) || col, 0.12)); // 균열 위쪽 하이라이트
      ang += (hash(s, k + seed) - 0.5) * 1.2;
      x = Math.round(x + Math.cos(ang)); y = Math.round(y + Math.sin(ang));
    }
  }
};

const build = (awake, D) => {
  const g = grid(W, H);
  const body = ramp(D.body, 7, -0.85, 0.2), dark = ramp(shade(D.body, -0.35), 6, -0.8, 0.1);
  const memb = ramp(shade(D.body, -0.2), 6, -0.85, 0.05), belly = ramp(mix(D.body, '#d8a070', 0.55), 5, -0.6, 0.2);
  const horn = ramp(D.horn, 5, -0.65, 0.2), bone = ramp(mix(D.body, D.horn, 0.35), 5, -0.6, 0.2);

  // ── 날개(뒤): 박쥐 날개, 손가락뼈 사이 막이 처진 모양 ──
  const wingL = [[190, 70], [120, 22], [40, 2], [26, 36], [4, 58], [12, 98], [2, 128], [44, 150], [66, 188], [150, 160], [176, 120]];
  [wingL, mirror(wingL)].forEach((pts, s) => {
    const m = polyMask(pts); paint(g, m, memb, { cap: 14, light: 0.25, bias: -0.08 });
    const sx = s ? -1 : 1, X = x => (s ? W - x : x);
    const wrist = [X(120), 22];
    taper(g, [[X(188), 72], wrist], 9, 6, (t, nx, ny) => bone[Math.max(0, Math.min(4, Math.round(2.4 - ny * 1.4 - nx * sx * 0.6)))]);
    [[X(40), 2], [X(4), 58], [X(2), 128], [X(66), 188]].forEach((tip, i) =>
      taper(g, curve(wrist, [(wrist[0] + tip[0]) / 2 + sx * 6, (wrist[1] + tip[1]) / 2 - 6], tip, 16), 5 - i * 0.6, 1.5, (t, nx, ny) => bone[Math.max(0, Math.min(4, Math.round(2.2 - ny * 1.2 - t)))]));
    taper(g, [wrist, [wrist[0] + sx * 4, wrist[1] - 9], [wrist[0] + sx * 10, wrist[1] - 12]], 4, 1, (t) => horn[Math.round(3 - t * 2)]);
  });

  // ── 가슴·몸통(머리 뒤) ──
  const chest = polyMask([[150, 140], [330, 140], [372, 270], [108, 270]]);
  const dChest = paint(g, chest, dark, { cap: 18, light: 0.2 });
  for (let y = 214; y < 270; y++) for (let x = 200; x < 280; x++) {
    const dx = (x - 240) / 40, w = Math.abs(dx);
    if (w > 1 || !chest[y * W + x]) continue;
    const band = (y + Math.round(w * w * 6)) % 10;           // 아래로 휜 비늘판
    const c = band === 0 ? belly[0] : band < 3 ? belly[2] : belly[1];
    gset(g, x, y, mix(gget(g, x, y) || c, c, 0.55 - w * 0.4));
  }

  // ── 목 ──
  const neck = polyMask([[196, 40], [284, 40], [300, 112], [180, 112]]);
  const dNeck = paint(g, neck, body, { cap: 12, light: 0.3, bias: -0.05 });

  // ── 앞발(양쪽): 굵은 팔뚝 + 손등 + 갈고리 발톱 4개 ──
  const armL = [[182, 138], [150, 140], [118, 158], [96, 190], [84, 214], [58, 232], [48, 250], [92, 256], [150, 254], [152, 236], [134, 220], [150, 196], [176, 178]];
  [armL, mirror(armL)].forEach((pts, s) => {
    const m = polyMask(pts), dd = paint(g, m, body, { cap: 12, light: 0.35 });
    cracks(g, m, dd, D.body, 260, 40 + s);
    const X = x => (s ? W - x : x);
    // 팔뚝 근육 주름(팔꿈치 → 손목)
    taper(g, curve([X(146), 150], [X(110), 178], [X(96), 222], 20), 2, 1, (t, nx, ny, x, y) => shade(gget(g, x, y) || D.body, -0.45));
    taper(g, curve([X(160), 176], [X(128), 206], [X(120), 240], 20), 2, 1, (t, nx, ny, x, y) => shade(gget(g, x, y) || D.body, -0.35));
    [56, 80, 104, 128].forEach((bx, i) => {
      const x0 = X(bx), sx = s ? -1 : 1;
      taper(g, curve([x0, 246], [x0 - sx * 2, 262], [x0 + sx * 6, 269], 12), 7 - (i === 0 ? 1 : 0), 1, (t, nx, ny) => horn[Math.max(0, Math.min(4, Math.round(3.2 - nx * sx * 1.2 - t * 2)))]);
    });
  });

  // ── 머리: 넓은 정수리 → 광대 → 긴 주둥이(아래로) ──
  const head = polyMask([[166, 70], [314, 70], [338, 104], [322, 146], [292, 182], [270, 210], [240, 222], [210, 210], [188, 182], [158, 146], [142, 104]]);
  const dHead = paint(g, head, body, { cap: 14, light: 0.4 });
  // 면 음영: 콧등 기준 오른쪽 면은 한 단계 어둡게, 주둥이 윗면은 밝게
  for (let i = 0; i < head.length; i++) {
    if (!head[i]) continue;
    const x = i % W, y = (i / W) | 0, c = gget(g, x, y);
    if (x > 241 + (y - 96) * 0.05) gset(g, x, y, shade(c, -0.18));
    const snoutTop = y > 150 && Math.abs(x - 240) < (222 - y) * 0.55 && y < 205;
    if (snoutTop && x <= 241) gset(g, x, y, shade(c, 0.08));
  }
  // 턱선(입이 다문 선): 주둥이 끝에서 뺨으로
  [[[214, 208], [196, 196], [176, 170]], [[266, 208], [284, 196], [304, 170]]].forEach(l => taper(g, curve(l[0], l[1], l[2], 20), 2, 2, () => '#14060a'));
  // 정수리 비늘 판(작은 마름모 몇 개)
  for (let i = 0; i < 5; i++) { const x = 240, y = 78 + i * 7; for (let k = -2; k <= 2; k++) { gset(g, x + k, y + 2 - Math.abs(k), shade(D.body, 0.12)); gset(g, x + k, y + 3 - Math.abs(k), shade(D.body, -0.4)); } }
  cracks(g, neck, dNeck, D.body, 180, 11);
  cracks(g, head, dHead, D.body, 520, 23);
  cracks(g, chest, dChest, D.body, 160, 31);
  for (let y = 96; y < 214; y++) { gset(g, 240, y, shade(gget(g, 240, y) || D.body, 0.18)); gset(g, 241, y, shade(gget(g, 241, y) || D.body, -0.25)); }
  [[[150, 112], [196, 150], [210, 176]], [[330, 112], [284, 150], [270, 176]]].forEach(l => taper(g, curve(l[0], l[1], l[2], 18), 3, 1, (t, nx, ny, x, y) => shade(gget(g, x, y) || D.body, -0.4)));

  // ── 턱 가시·수염 ──
  for (let s = 0; s < 2; s++) {
    const sx = s ? -1 : 1, X = x => (s ? W - x : x);
    for (let i = 0; i < 7; i++) {
      const bx = X(160 + i * 7.5), by = 148 + i * 9, len = 16 + hash(i, s) * 16;
      taper(g, curve([bx, by], [bx - sx * 6, by + len * 0.5], [bx - sx * 3, by + len], 10), 4, 1, (t, nx) => bone[Math.max(0, Math.min(4, Math.round(2.6 - t * 2.2 - nx * sx * 0.6)))]);
    }
    for (let i = 0; i < 3; i++) {
      const bx = X(146 + i * 3), by = 98 + i * 12;
      taper(g, [[bx, by], [bx - sx * (18 - i * 4), by - 6 + i * 4]], 5, 1, (t) => bone[Math.round(3 - t * 2.5)]);
    }
  }

  // ── 뿔 ──
  for (let s = 0; s < 2; s++) {
    const sx = s ? -1 : 1, X = x => (s ? W - x : x);
    taper(g, curve([X(186), 78], [X(150), 20], [X(96), 4], 40), 18, 2, (t, nx, ny) => {
      const ring = (t * 11) % 1 < 0.18 && t < 0.8 && nx * sx > -0.2;
      const l = 2.6 - nx * sx * 1.1 - ny * 0.8 - t * 0.6;
      return horn[Math.max(0, Math.min(4, Math.round(l) - (ring ? 1 : 0)))];
    });
    taper(g, curve([X(208), 72], [X(196), 46], [X(178), 34], 16), 8, 1, (t, nx) => horn[Math.max(0, Math.min(4, Math.round(2.8 - nx * sx - t * 1.5)))]);
  }

  softOutline(g, -0.9);

  // ── 눈썹 갑판 + 눈 + 콧구멍 + 송곳니 ──
  for (let s = 0; s < 2; s++) {
    const sx = s ? -1 : 1, X = x => (s ? W - x : x);
    const bp = [[156, 96], [230, 110], [234, 122], [214, 120], [166, 112]];
    const brow = polyMask(s ? mirror(bp) : bp);
    for (let i = 0; i < brow.length; i++) if (brow[i]) { const x = i % W, y = (i / W) | 0; gset(g, x, y, shade(D.body, -0.62 + (hash(x, y) > 0.8 ? 0.1 : 0))); }
    for (let x = 158; x < 230; x++) { const y = Math.round(96 + (x - 156) * (14 / 74)); gset(g, X(x), y - 1, shade(D.body, 0.15)); }
    const ex0 = X(186), ex1 = X(224), lo = Math.min(ex0, ex1), span = Math.abs(ex1 - ex0);
    for (let x = lo; x <= lo + span; x++) {
      const t = (x - lo) / span, y = 125 + Math.round((s ? 1 - t : t) * 5);
      if (awake) { gset(g, x, y, D.eye); gset(g, x, y + 1, shade(D.eye, -0.15)); gset(g, x, y + 2, shade(D.glow, -0.2)); }
      else { gset(g, x, y, '#120408'); gset(g, x, y + 1, shade(D.body, -0.55)); }
    }
    if (awake) { const px = Math.round((ex0 + ex1) / 2 + sx * 2); for (let k = 0; k < 4; k++) gset(g, px, 124 + k, '#120408'); }
    taper(g, [[X(226), 198], [X(232), 204]], 3, 2, () => '#120408');
    taper(g, [[X(220), 204], [X(218), 214], [X(221), 220]], 4, 1, (t, nx) => (nx * sx < 0 ? '#fff4da' : '#c8b890'));
    taper(g, [[X(208), 196], [X(207), 205]], 3, 1, () => '#e8dcc0');
  }
  return toCanvas(g);
};

// 계보별 용 그림(필요할 때 한 번 그려서 보관)
const cache = {};
export const dragonImg = (d, awake) => {
  const k = d.id + (awake ? 'A' : 'S');
  return cache[k] || (cache[k] = build(awake, d));
};
