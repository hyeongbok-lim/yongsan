// 용의 둥지 그림(480×291 도트): 의뢰인 목업을 UI 제거 → 480px 축소 → 64색 양자화한 이미지.
// 용 계보별 색은 붉은 계열 픽셀의 색상(hue)만 돌려서 만든다(뿔·배경은 그대로).
import lairUrl from '../assets/art/dragon_lair.png';

export const LAIR_EYES = [{ x: 200, y: 201, w: 25, tilt: 3 }, { x: 251, y: 204, w: 25, tilt: -3 }];
const HUE = { fire: null, ice: 205, poison: 95, thunder: 268, ancient: 'gray' };

let base = null;
const cache = {};
const img = new Image();
img.onload = () => { base = img; };
img.src = lairUrl;

const rgb2hsl = (r, g, b) => {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
};
const hsl2rgb = (h, s, l) => {
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
};

const recolor = id => {
  const c = document.createElement('canvas');
  c.width = base.width; c.height = base.height;
  const x = c.getContext('2d');
  x.drawImage(base, 0, 0);
  const target = HUE[id];
  if (target === null || target === undefined) return c;
  const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const [h, s, l] = rgb2hsl(d[i], d[i + 1], d[i + 2]);
    const red = (h < 25 || h > 320) && s > 0.28;
    if (!red) continue;
    const [r, g, b] = target === 'gray' ? hsl2rgb(35, s * 0.18, l * 1.05) : hsl2rgb(target, s, l);
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  x.putImageData(im, 0, 0);
  return c;
};

// 준비됐으면 캔버스, 아직이면 null
export const lairFor = dragon => {
  if (!base) return null;
  return cache[dragon.id] || (cache[dragon.id] = recolor(dragon.id));
};
