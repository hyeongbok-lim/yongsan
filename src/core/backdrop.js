// 화면이 게임(9:16)보다 세로로 길 때 위아래 빈 띠를 채운다.
// 위는 동굴 천장, 아래는 돌바닥을 경계에서 거울처럼 이어 그리고 바깥쪽으로 갈수록 어둡게 한다.
import { stageArt } from '../art/stage.js';
import { lairFor } from '../art/lair.js';
import { currentDragon } from '../data/lineage.js';
import { save } from './save.js';

const bg = document.createElement('canvas');
bg.id = 'bg';
document.body.prepend(bg);
const g = bg.getContext('2d');

export const drawBackdrop = () => {
  const wrap = document.getElementById('wrap');
  if (!wrap) return;
  const dpr = window.devicePixelRatio || 1, W = innerWidth, H = innerHeight;
  bg.width = Math.round(W * dpr); bg.height = Math.round(H * dpr);
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, bg.width, bg.height);
  const r = wrap.getBoundingClientRect();
  // 가로가 꽉 찬(폰 세로) 경우에만 채운다. 넓은 화면은 기존 배경 그대로.
  const fill = r.width >= W - 2 && (r.top > 4 || H - r.bottom > 4);
  document.documentElement.classList.toggle('fill', fill);
  if (!fill) return;
  const k = (r.width / 480) * dpr, x0 = Math.round(r.left * dpr), top = Math.round(r.top * dpr), bot = Math.round(r.bottom * dpr);
  g.fillStyle = '#0d0818'; g.fillRect(0, 0, bg.width, bg.height);
  const lair = lairFor(currentDragon(save)), floor = stageArt.floor;
  // 위: 둥지 그림 위쪽을 뒤집어 이어 붙임
  if (lair && top > 0) {
    g.save(); g.translate(x0, top); g.scale(k, -k); g.drawImage(lair, 0, 0); g.restore();
    const gr = g.createLinearGradient(0, top, 0, 0); gr.addColorStop(0, 'rgba(7,4,13,.35)'); gr.addColorStop(1, 'rgba(7,4,13,.92)');
    g.fillStyle = gr; g.fillRect(0, 0, bg.width, top);
  }
  // 아래: 바닥 그림 아래쪽을 뒤집어 이어 붙임
  if (floor && bot < bg.height) {
    g.save(); g.translate(x0, bot); g.scale(k, -k); g.drawImage(floor, 0, -floor.height); g.restore();
    const gr = g.createLinearGradient(0, bot, 0, bg.height); gr.addColorStop(0, 'rgba(7,4,13,.3)'); gr.addColorStop(1, 'rgba(7,4,13,.9)');
    g.fillStyle = gr; g.fillRect(0, bot, bg.width, bg.height - bot);
  }
};

addEventListener('resize', () => requestAnimationFrame(drawBackdrop));
// 그림이 늦게 불러와지면 준비될 때까지 다시 그린다
let tries = 0;
const wait = () => { drawBackdrop(); if ((!stageArt.floor || !lairFor(currentDragon(save))) && tries++ < 60) setTimeout(wait, 250); };
wait();
