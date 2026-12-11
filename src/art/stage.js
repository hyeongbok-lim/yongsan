// 바닥·황금산 도트(AI 밑그림 → tools/art_src/bg_hoard_from_sheet.py로 정리). 불러오기 전에는 코드 도트를 쓴다.
import floorUrl from '../assets/art/floor.png';
import hoardUrl from '../assets/art/hoard.png';
import HOARD from '../assets/art/hoard.json';

export const stageArt = { floor: null, hoard: null };
const STAGES = Object.keys(HOARD).map(Number).sort((a, b) => a - b);
const cut = {};

const f = new Image(); f.onload = () => { stageArt.floor = f; }; f.src = floorUrl;
const h = new Image(); h.onload = () => { stageArt.hoard = h; }; h.src = hoardUrl;

// 쌓인 높이(480 격자 px)에 맞는 황금산 단계 그림
export const hoardStage = height => {
  if (!stageArt.hoard) return null;
  let s = STAGES[0];
  for (const v of STAGES) if (v <= height * 1.08) s = v;
  if (cut[s]) return cut[s];
  const [x, y, w, hh] = HOARD[s], c = document.createElement('canvas');
  c.width = w; c.height = hh;
  c.getContext('2d').drawImage(stageArt.hoard, x, y, w, hh, 0, 0, w, hh);
  return (cut[s] = c);
};
