// 몬스터 도트(AI 밑그림 → tools/art_src/sprites_from_sheet.py로 정리한 묶음 이미지).
// 불러오면 기존 코드 도트(spr)를 덮어쓴다. 걷기는 몸을 위아래로 튕기고 살짝 기울이는 4프레임.
import atlasUrl from '../assets/art/mobs.png';
import RECTS from '../assets/art/mobs.json';
import { spr, FRAMES } from './sprites.js';
import { whiteOf } from '../core/pixel.js';

export const mobArt = { ready: false };

const BOB = [0, -1, 0, -1], LEAN = [0, 0.04, 0, -0.04];
const img = new Image();
img.onload = () => {
  for (const [name, [x, y, w, h]] of Object.entries(RECTS)) {
    for (let f = 0; f < FRAMES; f++) {
      const c = document.createElement('canvas');
      c.width = w + 2; c.height = h + 2;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      // 아래(발) 기준으로 살짝 기울이고 튕긴다
      g.setTransform(1, 0, -LEAN[f], 1, LEAN[f] * h, 0);
      g.drawImage(img, x, y, w, h, 1, 1 + BOB[f] + 1, w, h);
      spr[name + f] = c;
      spr[name + f + 'W'] = whiteOf(c);
    }
  }
  mobArt.ready = true;
};
img.src = atlasUrl;
