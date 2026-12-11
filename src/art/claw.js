// 플레이어 발톱 도트(AI 밑그림 → sprites_from_sheet.py): 들어 올림 / 내려오는 중 / 박힘 / 바닥 균열
// 공격력이 오를수록 발톱 그림 자체가 8단계로 변한다:
// 붉은 발톱 → 진홍(뼈 발톱이 데워짐) → 검붉은 피부에 용암 균열·달군 쇠 발톱 → 흑요석 보라에 마력 균열·수정 발톱
import url from '../assets/art/claw.png';
import RECTS from '../assets/art/claw.json';
import { STAGE_NAME } from '../data/clawStages.js';
export { STAGE_NAME, STAGE_COLOR, clawStage } from '../data/clawStages.js';

export const clawArt = { ready: false };
const base = {};

// 단계별 색: [피부 색상, 피부 채도(null=유지), 피부 밝기 배율, 균열 양, 균열색1, 균열색2, 발톱 어두운색, 발톱 밝은색, 발톱 물들임]
const ST = [
  null,
  [352, null, 0.98, 0, '#ff7a2a', '#ffc050', '#7a4a3a', '#f4d6b4', 0.35],
  [356, 0.72, 0.86, 0.09, '#ff7a2a', '#ffc050', '#6a3018', '#ffd8a0', 0.55],
  [2, 0.7, 0.72, 0.18, '#ff6a20', '#ffc860', '#5a2010', '#ffc870', 0.75],
  [6, 0.66, 0.62, 0.28, '#ff7a20', '#ffe080', '#5a1a08', '#ffe490', 0.92],
  [12, 0.32, 0.42, 0.36, '#ff9a30', '#fff2b0', '#3a1a10', '#fff2c8', 0.95],
  [284, 0.46, 0.55, 0.3, '#b070ff', '#e8c8ff', '#3a2470', '#ecdcff', 1],
  [272, 0.52, 0.5, 0.38, '#c890ff', '#ffffff', '#36207a', '#ffffff', 1],
];
export const CLAW_STAGES = ST.length;
// 미리보기 이미지 주소(비늘 강화 화면)
const urls = [];
export const clawThumb = s => { const set = clawSet(s); return set ? (urls[s] || (urls[s] = set.up.toDataURL())) : ''; };

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const hsl2rgb = (h, s, l) => { const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return [f(0) * 255, f(8) * 255, f(4) * 255]; };

// 픽셀 분류: 외곽선 / 바닥 파편(보랏빛) / 발톱(채도 낮은 뼈색) / 피부
const kind = (r, g, b) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx < 40) return 0;
  let h = 0; const d = mx - mn;
  if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (h > 200 && h < 330 && b >= r * 0.8) return 0;
  return d / mx < 0.48 ? 2 : 1;
};

const recolor = (src, p) => {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  if (!p) return c;
  const [sh, ss, lm, crack, ca, cb, tlo, thi, tamt] = p, CA = hex(ca), CB = hex(cb), TL = hex(tlo), TH = hex(thi);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data, W = c.width, H = c.height;
  const L = new Float32Array(W * H), K = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { const o = i * 4; if (!d[o + 3]) continue; K[i] = kind(d[o], d[o + 1], d[o + 2]); L[i] = (Math.max(d[o], d[o + 1], d[o + 2]) + Math.min(d[o], d[o + 1], d[o + 2])) / 510; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, o = i * 4, k = K[i];
    if (!d[o + 3] || !k) continue;
    let rgb;
    if (k === 1) {
      const mx = Math.max(d[o], d[o + 1], d[o + 2]) / 255, mn = Math.min(d[o], d[o + 1], d[o + 2]) / 255, l = L[i];
      const s0 = mx === mn ? 0 : (l > 0.5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn));
      rgb = hsl2rgb(sh, ss == null ? Math.min(1, s0 * 1.05) : ss, Math.min(1, l * lm));
    } else {
      const t = Math.max(0, Math.min(1, (L[i] - 0.15) / 0.6));
      rgb = mixc([d[o], d[o + 1], d[o + 2]], mixc(TL, TH, t), tamt);
    }
    d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2];
  }
  // 균열: 피부 위를 위에서 아래로 흐르는 가는 금. 가운데는 밝게, 끝은 어둡게.
  if (crack) {
    const n = Math.round(crack * 34);
    for (let v = 0; v < n; v++) {
      let x = Math.floor(h2(v, 7) * W), y = Math.floor(h2(v, 13) * H * 0.75), len = 5 + Math.floor(h2(v, 29) * 10), tries = 0;
      while (K[y * W + x] !== 1 && tries++ < 40) { x = Math.floor(h2(v, tries + 50) * W); y = Math.floor(h2(tries, v + 90) * H * 0.75); }
      if (K[y * W + x] !== 1) continue;
      for (let k = 0; k < len; k++) {
        const i = y * W + x; if (K[i] !== 1) break;
        const c2 = mixc(CA, CB, Math.sin((k / len) * Math.PI)), o = i * 4;
        d[o] = c2[0]; d[o + 1] = c2[1]; d[o + 2] = c2[2];
        y++; x += Math.floor(h2(v * 31 + k, 3) * 3) - 1;
        if (y >= H || x < 1 || x >= W - 1) break;
      }
    }
  }
  g.putImageData(im, 0, 0);
  return c;
};

// 단계별 발톱 묶음 {up, mid, hit} (처음 쓸 때 만들어 둔다)
const sets = [];
export const clawSet = stage => {
  if (!clawArt.ready) return null;
  return sets[stage] || (sets[stage] = { up: recolor(base.up, ST[stage]), mid: recolor(base.mid, ST[stage]), hit: recolor(base.hit, ST[stage]) });
};

const img = new Image();
img.onload = () => {
  for (const [name, [x, y, w, h]] of Object.entries(RECTS)) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, x, y, w, h, 0, 0, w, h);
    base[name.replace('claw_', '')] = c;
  }
  clawArt.crack = base.crack; clawArt.up = base.up; clawArt.mid = base.mid; clawArt.hit = base.hit;
  clawArt.ready = true;
};
img.src = url;
