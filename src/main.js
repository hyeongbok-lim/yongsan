// 진입점: 폰트 로드 → 장면 등록 → 입력 → 게임 루프
import './assets/fonts/fonts.css';
import './style.css';

import { VIEW } from './config/balance.js';
import { cv, resize, toGame } from './core/screen.js';
import { unlock, music, pauseAudio, SFX } from './core/audio.js';
import { isBossRound } from './game/stats.js';
import { save, persist, totalLevels } from './core/save.js';
import { setOwnedLevels } from './data/skills.js';
setOwnedLevels(totalLevels);
import { fmt } from './core/format.js';
import { hide } from './ui/overlay.js';
import { game } from './game/state.js';
import { newRound, update, text, setOnFinish } from './game/round.js';
import { draw, PAUSE_BTN } from './game/render.js';
import { HAPTIC } from './core/haptics.js';
import { initNative } from './core/native.js';
import { drawBackdrop } from './core/backdrop.js';
import { register, go, onGo } from './scenes/router.js';
import { title } from './scenes/title.js';
import { start } from './scenes/start.js';
import { result } from './scenes/result.js';
import { relics } from './scenes/relics.js';
import { tree } from './scenes/tree.js';
import { accrueDream } from './game/dream.js';
import { settings, setNet } from './scenes/settings.js';
import { ranking, setRankNet } from './scenes/ranking.js';
import { show } from './ui/overlay.js';
import { codex } from './scenes/codex.js';
import { setNotice } from './scenes/title.js';
import { setAdConfig, banner } from './core/ads.js';
import './game/meta.js';

// 배경음악: 라운드는 긴박한 곡(보스 라운드는 보스 곡), 메뉴는 둥지 곡. 정산 화면은 짧은 팡파르 뒤 둥지 곡.
let toTitle = 0, scene = 'title';
onGo(name => {
  clearTimeout(toTitle); scene = name;
  if (name === 'title') requestAnimationFrame(drawBackdrop); // 혈통이 바뀌면 둥지 색도 바뀐다
  if (name === 'play') music(isBossRound(save.round) ? 'boss' : 'play');
  else if (name === 'result') toTitle = setTimeout(() => music('title'), 1600);
  else if (name !== 'blocked') music('title');
});

// 장면
register('title', title);
register('start', start);
register('result', result);
register('relics', relics);
register('tree', tree);
register('play', () => {
  unlock(); hide(); banner(false); newRound();
  text(135, 250, `라운드 ${save.round}`, '#ffd23f', 16, 1.2);
  text(135, 268, `목표 ${fmt(game.R.target)}G`, '#d8c8a8', 10, 1.2);
});
register('settings', settings);
register('ranking', ranking);
register('codex', codex);
register('blocked', () => show('<h2 class="gold">잠시 쉬어 가요</h2><p class="sub" style="max-width:240px">지금은 웹에서 플레이할 수 없어요. 앱에서 이어서 즐겨 주세요.</p>'));

// 온라인 기능은 게임이 뜬 뒤에 불러온다(오프라인이어도 게임은 돌아간다)
let net = null;
const startOnline = async () => {
  try {
    net = await import('./net/online.js');
    setNet(net); setRankNet(net);
    net.onOnline(o => {
      setAdConfig(o.config); setNotice(o.config.notice);
      if (o.config.webPlayBlocked && !globalThis.Capacitor?.isNativePlatform?.()) { game.mode = 'idle'; game.R = null; go('blocked'); return; }
      if (o.reloaded && game.mode === 'idle' && !game.R && scene !== 'start') { o.reloaded = false; go('title'); } // 클라우드 기록을 받아왔으면 화면 갱신
    });
    await net.initOnline();
  } catch (e) { console.warn('온라인 기능 없이 진행', e); }
};

setOnFinish(r => { go('result', r); if (r.newWeekBest && net) net.submitScore(); });

// 입력: 플로팅 조이스틱. 누른 곳이 조이스틱 중심이 되고, 끌어낸 방향·거리만큼 발톱이 움직인다.
// 일시정지: 오른쪽 위 단추, 또는 앱을 내렸다 돌아왔을 때
const pause = () => {
  if (game.mode !== 'play' || game.paused) return;
  game.paused = true; JOY.on = false; SFX.pause(); pauseAudio(true);
  show(`<h2 class="gold">일시정지</h2><p class="sub">용은 아직 자고 있어요</p><button class="btn" id="resume">계속하기</button>`);
  const b = document.getElementById('resume');
  if (b) b.onclick = () => { hide(); game.paused = false; pauseAudio(false); last = performance.now(); };
};
const JOY = game.joy = { on: false, id: -1, cx: 0, cy: 0, x: 0, y: 0 };
const JR = 34;       // 조이스틱 반경(판정 좌표)
const DEAD = 6;      // 데드존
const SPEED = 170;   // 이동 속도(판정 좌표/초), 항상 일정
cv.addEventListener('pointerdown', e => {
  unlock();
  if (JOY.on || game.paused) return;
  const p = toGame(e.clientX, e.clientY);
  if (game.mode === 'play' && Math.abs(p.x - PAUSE_BTN.x) < PAUSE_BTN.r + 4 && Math.abs(p.y - PAUSE_BTN.y) < PAUSE_BTN.r + 4) { pause(); return; }
  Object.assign(JOY, { on: true, id: e.pointerId, cx: p.x, cy: p.y, x: p.x, y: p.y });
  try { cv.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ }
});
cv.addEventListener('pointermove', e => {
  if (!JOY.on || e.pointerId !== JOY.id) return;
  const p = toGame(e.clientX, e.clientY);
  let dx = p.x - JOY.cx, dy = p.y - JOY.cy;
  const d = Math.hypot(dx, dy);
  if (d > JR) { dx = (dx / d) * JR; dy = (dy / d) * JR; }
  JOY.x = JOY.cx + dx; JOY.y = JOY.cy + dy;
});
const joyEnd = e => { if (e.pointerId === JOY.id) { JOY.on = false; JOY.id = -1; } };
cv.addEventListener('pointerup', joyEnd);
cv.addEventListener('pointercancel', joyEnd);

// 매 프레임: 조이스틱 기울기만큼 발톱 목표를 옮긴다
const steer = dt => {
  if (!JOY.on) return;
  const dx = JOY.x - JOY.cx, dy = JOY.y - JOY.cy, d = Math.hypot(dx, dy);
  if (d < DEAD) return;
  // 방향만 보고 일정한 속도로 움직인다(끌어낸 거리에 따라 속도가 변하지 않음)
  const c = game.claw;
  c.tx = Math.max(8, Math.min(VIEW.W - 8, c.tx + (dx / d) * SPEED * dt));
  c.ty = Math.max(VIEW.CLAW_MIN_Y, Math.min(VIEW.H - 8, c.ty + (dy / d) * SPEED * dt));
  c.x = c.tx; c.y = c.ty; // 조이스틱 조작 중에는 따라오는 지연 없이 바로
};

// 메뉴 단추 누름 표시: 누르는 동안 눌린 모양 + 짧은 클릭음 + 가벼운 진동(화면이 바로 바뀌어도 눌린 걸 알 수 있게)
const PRESSABLE = '.btn, .nd, .card, .mob';
document.addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest(PRESSABLE);
  if (!b || b.disabled) return;
  unlock(); b.classList.add('press');
  if (!b.classList.contains('off')) { SFX.tap(); HAPTIC.tap(); }
}, true);
const unpress = () => document.querySelectorAll('.press').forEach(b => b.classList.remove('press'));
document.addEventListener('pointerup', unpress, true);
document.addEventListener('pointercancel', unpress, true);
document.addEventListener('touchstart', () => {}, { passive: true }); // iOS에서 :active가 먹게

// 백그라운드로 가면 오래 멈춘 뒤 돌아와도 한 번에 시간이 튀지 않게
let last = performance.now();
document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden) { persist(); pause(); } });

const loop = now => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.tm += dt;
  if (game.mode === 'play') steer(dt);
  update(dt);
  draw();
  requestAnimationFrame(loop);
};

// 개발 서버에서만 디버그용으로 노출
if (import.meta.env.DEV) import('./game/round.js').then(m => { window.__yongsan = { game, save, spawn: m.debugSpawn }; });

const boot = () => { accrueDream(); resize(); go('start'); requestAnimationFrame(loop); setTimeout(startOnline, 300); };
// 앱으로 돌아올 때도 꿈 보물 계산(메뉴 화면에 있을 때만 반영)
document.addEventListener('visibilitychange', () => { if (!document.hidden && game.mode === 'idle' && accrueDream() > 0 && !game.R && scene !== 'start') go('title'); });
(document.fonts?.load ? Promise.all([document.fonts.load('12px Galmuri11'), document.fonts.load('700 12px Galmuri11')]).catch(() => {}) : Promise.resolve()).then(boot, boot);

// 안드로이드 뒤로 단추: 라운드 중이면 일시정지, 일시정지 중이면 계속, 메뉴면 첫 화면, 첫 화면이면 앱 내리기
initNative({
  onBack: () => {
    if (game.mode === 'play' && !game.paused) { pause(); return; }
    if (game.paused) { document.getElementById('resume')?.click(); return; }
    if (scene !== 'title' && scene !== 'start' && scene !== 'result' && scene !== 'relics') { go('title'); return; }
    return 'exit';
  },
});
