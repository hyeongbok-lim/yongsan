// 진입점: 폰트 로드 → 장면 등록 → 입력 → 게임 루프
import './assets/fonts/fonts.css';
import './style.css';

import { VIEW } from './config/balance.js';
import { cv, resize, toGame } from './core/screen.js';
import { unlock } from './core/audio.js';
import { save, persist, totalLevels } from './core/save.js';
import { setOwnedLevels } from './data/skills.js';
setOwnedLevels(totalLevels);
import { fmt } from './core/format.js';
import { hide } from './ui/overlay.js';
import { game } from './game/state.js';
import { newRound, update, text, setOnFinish } from './game/round.js';
import { draw } from './game/render.js';
import { register, go } from './scenes/router.js';
import { title } from './scenes/title.js';
import { result } from './scenes/result.js';
import { relics } from './scenes/relics.js';
import { tree } from './scenes/tree.js';
import { accrueDream } from './game/dream.js';

// 장면
register('title', title);
register('result', result);
register('relics', relics);
register('tree', tree);
register('play', () => {
  unlock(); hide(); newRound();
  text(135, 250, `라운드 ${save.round}`, '#ffd23f', 16, 1.2);
  text(135, 268, `목표 ${fmt(game.R.target)}G`, '#d8c8a8', 10, 1.2);
});
setOnFinish(r => go('result', r));

// 입력: 손가락(마우스) 위치로 발톱 목표를 옮긴다
const aim = e => {
  const p = toGame(e.clientX, e.clientY);
  game.claw.tx = Math.max(8, Math.min(VIEW.W - 8, p.x));
  game.claw.ty = Math.max(VIEW.CLAW_MIN_Y, Math.min(VIEW.H - 8, p.y));
};
cv.addEventListener('pointermove', aim);
cv.addEventListener('pointerdown', e => { aim(e); unlock(); });

// 백그라운드로 가면 오래 멈춘 뒤 돌아와도 한 번에 시간이 튀지 않게
let last = performance.now();
document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden) persist(); });

const loop = now => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.tm += dt;
  update(dt);
  draw();
  requestAnimationFrame(loop);
};

// 개발 서버에서만 디버그용으로 노출
if (import.meta.env.DEV) window.__yongsan = { game, save };

const boot = () => { accrueDream(); resize(); go('title'); requestAnimationFrame(loop); };
// 앱으로 돌아올 때도 꿈 보물 계산(메뉴 화면에 있을 때만 반영)
document.addEventListener('visibilitychange', () => { if (!document.hidden && game.mode === 'idle' && accrueDream() > 0 && !game.R) go('title'); });
(document.fonts?.load ? Promise.all([document.fonts.load('12px Galmuri11'), document.fonts.load('700 12px Galmuri11')]).catch(() => {}) : Promise.resolve()).then(boot, boot);
