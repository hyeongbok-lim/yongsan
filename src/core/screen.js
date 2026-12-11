// 캔버스: 내부 해상도(VIEW.W×VIEW.H)를 정수배로 확대해 픽셀이 뭉개지지 않게 한다.
import { VIEW } from '../config/balance.js';

export const cv = document.getElementById('cv');
export const ctx = cv.getContext('2d');
export let scale = 3;

export const resize = () => {
  const r = cv.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  scale = Math.max(2, Math.round((r.width * dpr) / VIEW.W));
  cv.width = VIEW.W * scale;
  cv.height = VIEW.H * scale;
  ctx.imageSmoothingEnabled = false;
};

new ResizeObserver(resize).observe(cv);

// 화면 좌표 → 게임 내부 좌표
export const toGame = (clientX, clientY) => {
  const r = cv.getBoundingClientRect();
  return { x: ((clientX - r.left) / r.width) * VIEW.W, y: ((clientY - r.top) / r.height) * VIEW.H };
};
