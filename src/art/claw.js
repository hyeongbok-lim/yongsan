// 플레이어 발톱 도트(AI 밑그림 → sprites_from_sheet.py): 들어 올림 / 내려오는 중 / 박힘 / 바닥 균열
import url from '../assets/art/claw.png';
import RECTS from '../assets/art/claw.json';

export const clawArt = { ready: false };
const img = new Image();
img.onload = () => {
  for (const [name, [x, y, w, h]] of Object.entries(RECTS)) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, x, y, w, h, 0, 0, w, h);
    clawArt[name.replace('claw_', '')] = c;
  }
  clawArt.ready = true;
};
img.src = url;
