// 그리기: 동굴 → 용 → 보물산 → 도둑 → 금화 → 효과 → 발톱 → 글자 → HUD 순서.
// 판정 좌표는 270 기준(VIEW), 그림은 480 기준(RENDER). 도트는 480 격자에 정수로 찍고,
// 선·글자·효과는 판정 좌표로 그린다(world 변환).
import { VIEW, RENDER, BALANCE as B } from '../config/balance.js';
import { ctx, scale } from '../core/screen.js';
import { fmt } from '../core/format.js';
import { hash } from '../core/pixel.js';
import { save } from '../core/save.js';
import { CAVE } from '../art/cave.js';
import { dragonImg } from '../art/dragon.js';
import { lairFor, LAIR_EYES } from '../art/lair.js';
import { currentDragon } from '../data/lineage.js';
import { spr, FRAMES } from '../art/sprites.js';
import { mobArt } from '../art/mobs.js';
import { stageArt, hoardStage } from '../art/stage.js';
import { clawArt } from '../art/claw.js';
import { hoardImage, hoardHeight } from '../art/hoard.js';
import { game } from './state.js';
import { clawPos, comboMul, clawInterval } from './round.js';

const { W, H, HOARD_X: HX, HOARD_Y: HY } = VIEW;
const P = RENDER.P;
const X = v => Math.round(v * P);
let ox = 0, oy = 0; // 화면 흔들림(픽셀)

// 두 좌표계 전환
const pix = () => ctx.setTransform(scale, 0, 0, scale, ox * scale, oy * scale);
const world = () => ctx.setTransform(scale * P, 0, 0, scale * P, ox * scale, oy * scale);

// 외곽선 있는 픽셀 글자 (world 좌표)
const label = (s, x, y, c, z = 9, al = 'center', w = 700) => {
  ctx.font = `${w} ${z}px Galmuri11,monospace`;
  ctx.textAlign = al;
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0a0612';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = c;
  ctx.fillText(s, x, y);
};

const drawThief = t => {
  const f = Math.floor(t.an) % FRAMES, im = spr[t.T.spr + f + (t.fl > 0 ? 'W' : '')];
  const w = im.width, hh = im.height, x = X(t.x), y = X(t.y);
  const reveal = game.st.reveal;
  if (t.T.burrow && t.hidden) {
    ctx.drawImage(spr.mound, x - 11, y - 9);
    if (Math.floor(game.tm * 10) % 3 === 0) { ctx.fillStyle = '#7a6448'; ctx.fillRect(x - 10 + ((game.tm * 37) % 20 | 0), y - 10, 2, 2); }
    if (!reveal) return;
    ctx.globalAlpha = 0.45;
  }
  if (t.T.shadow) ctx.globalAlpha = t.hidden ? (reveal ? 0.5 : 0.1 + 0.06 * Math.sin(game.tm * 9)) : 0.85;
  const sw = Math.round(w * 0.42);
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x - sw, y - 2, sw * 2, 3); ctx.fillRect(x - sw + 2, y - 3, sw * 2 - 4, 1);
  ctx.save(); ctx.translate(x, y - hh + 1);
  // 그림은 오른쪽을 본다 → 왼쪽으로 갈 때만 뒤집는다(들어올 땐 side 반대 방향, 도망칠 땐 side 방향)
  const movingRight = t.T.boss ? t.gx >= t.x : t.out ? t.side > 0 : t.side < 0;
  if (!movingRight) ctx.scale(-1, 1);
  if (t.T.steal > 1 && !mobArt.ready) ctx.drawImage(spr.bigsack, -20, 2);
  if (t.stun > 0) ctx.globalAlpha *= 0.7;
  ctx.drawImage(im, (-w / 2) | 0, 0);
  ctx.restore();
  ctx.globalAlpha = 1;
  if (t.stun > 0) { ctx.fillStyle = '#a8d8ff'; ctx.fillRect(x - 6, y - hh - 4, 2, 2); ctx.fillRect(x + 4, y - hh - 6, 2, 2); }
  if (t.sh && !mobArt.ready) ctx.drawImage(spr.shield, x + (t.side < 0 ? 4 : -16), y - 20);
  if (!t.sh && t.T.shield && mobArt.ready && Math.floor(game.tm * 4) % 2) { ctx.fillStyle = '#c0c8d8'; ctx.fillRect(x - 1, y - hh - 4, 3, 1); }
  if (t.carry) ctx.drawImage(spr.sack, x - 5, y - hh - 9);
  if (t.T.jackpot && Math.floor(game.tm * 8) % 2) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 7, y - hh, 2, 2); ctx.fillRect(x - 9, y - hh + 8, 1, 1); }
  if (t.T.leader) { ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - 3, y - hh - 6, 7, 2); ctx.fillRect(x - 3, y - hh - 8, 1, 2); ctx.fillRect(x, y - hh - 9, 1, 3); ctx.fillRect(x + 3, y - hh - 8, 1, 2); }
  if (t.mhp > 1 && !t.T.leader) {
    const bw = t.T.boss ? 26 : 18;
    ctx.fillStyle = '#0a0612'; ctx.fillRect(x - bw / 2 - 1, y - hh - 6, bw + 2, 4);
    ctx.fillStyle = '#e04858'; ctx.fillRect(x - bw / 2, y - hh - 5, (bw * Math.max(0, t.hp) / t.mhp) | 0, 2);
  }
};

// 판정 좌표로 그리는 효과
const drawFx = f => {
  const k = f.t / 0.35;
  if (f.k === 'goldflash') { const a = Math.max(0, 1 - f.t / 0.9); ctx.fillStyle = `rgba(255,210,63,${0.45 * a})`; ctx.fillRect(0, 0, W, H); return; }
  if (f.k === 'tierflash') { const a = Math.max(0, 1 - f.t / 0.5); ctx.fillStyle = ['rgba(255,210,63,', 'rgba(255,243,160,', 'rgba(255,154,60,', 'rgba(255,90,60,'][f.tier] + (0.12 + 0.06 * f.tier) * a + ')'; ctx.fillRect(0, 0, W, H); return; }
  if (f.k === 'flash') { ctx.fillStyle = `rgba(255,255,255,${0.18 * (1 - f.t / 0.12)})`; ctx.fillRect(0, 0, W, H); return; }
  if (f.k === 'ring') {
    ctx.strokeStyle = `rgba(255,220,140,${Math.max(0, 1 - k)})`; ctx.lineWidth = 0.8; ctx.beginPath();
    const r = f.r * (0.6 + k * 0.6); ctx.ellipse(f.x, f.y, r, r / 1.3, 0, 0, 7); ctx.stroke();
    if (k < 0.8) { ctx.strokeStyle = `rgba(10,6,20,${0.8 - k})`; ctx.lineWidth = 0.6; for (let i = 0; i < 5; i++) { const a = i * 1.26 + f.x; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x + Math.cos(a) * f.r * 0.7, f.y + Math.sin(a) * f.r * 0.5); ctx.stroke(); } }
  } else if (f.k === 'dust') {
    ctx.fillStyle = `rgba(180,160,210,${Math.max(0, 1 - k)})`; ctx.fillRect(f.x, f.y, 1.2, 1.2);
  } else if (f.k === 'poof') {
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - k)})`;
    for (let i = 0; i < 8; i++) { const a = i * 0.785; ctx.fillRect(f.x + Math.cos(a) * k * 14, f.y - 6 + Math.sin(a) * k * 10, 1.2, 1.2); }
  } else if (f.k === 'bolt') {
    ctx.strokeStyle = `rgba(160,220,255,${Math.max(0, 1 - k)})`; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(f.x, f.y - 6);
    ctx.lineTo((f.x + f.x2) / 2 + (Math.random() - 0.5) * 10, (f.y + f.y2) / 2 - 6 + (Math.random() - 0.5) * 10); ctx.lineTo(f.x2, f.y2 - 6); ctx.stroke();
  } else if (f.k === 'stab') {
    ctx.fillStyle = `rgba(255,240,240,${Math.max(0, 1 - k)})`; ctx.fillRect(f.x - 0.6, f.y - 20 * k - 6, 1.2, 10);
    ctx.fillStyle = `rgba(224,72,88,${Math.max(0, 1 - k)})`; ctx.fillRect(f.x - 4, f.y - 20 * k - 8, 8, 1.2);
  } else if (f.k === 'gust') {
    ctx.strokeStyle = `rgba(160,210,255,${Math.max(0, 1 - k)})`; ctx.lineWidth = 1.2; ctx.beginPath();
    const r = f.r * (0.4 + k); ctx.ellipse(f.x, f.y, r, r / 1.3, 0, 0, 7); ctx.stroke();
  } else if (f.k === 'breath') {
    const a = Math.max(0, 1 - f.t / 0.5), band = B.tech.breathBand;
    for (let x = 0; x < W; x += 2) {
      const h = band * (0.6 + 0.4 * Math.sin(x * 0.4 + game.tm * 50));
      ctx.fillStyle = `rgba(255,${120 + (x % 9) * 12},40,${0.8 * a})`; ctx.fillRect(x, f.y - h, 2, h * 2);
    }
    ctx.fillStyle = `rgba(255,240,160,${a})`; ctx.fillRect(0, f.y - 1.5, W, 3);
  } else if (f.k === 'roar') {
    const kk = f.t / 0.6;
    ctx.strokeStyle = `rgba(255,107,90,${Math.max(0, 1 - kk)})`; ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) { const r = 40 + kk * 200 + i * 20; ctx.beginPath(); ctx.ellipse(135, 120, r, r * 0.6, 0, 0, 7); ctx.stroke(); }
  } else if (f.k === 'sweep') {
    const x = (f.t / 0.4) * W * 1.4 - 40;
    ctx.fillStyle = 'rgba(194,58,78,.35)'; ctx.fillRect(x - 30, 220, 30, H - 220);
    ctx.fillStyle = 'rgba(255,180,190,.5)'; ctx.fillRect(x, 220, 2, H - 220);
  }
};

const drawEvents = () => {
  const { R, tm } = game;
  if (R.talkT > 0) { ctx.fillStyle = `rgba(255,210,63,${0.06 + 0.04 * Math.sin(tm * 6)})`; ctx.fillRect(0, 0, W, H); }
  if (R.toss) {
    const s = R.toss.side, x0 = s < 0 ? 0 : HX;
    if (!R.toss.fired) {
      ctx.fillStyle = `rgba(224,72,88,${0.12 + 0.12 * (Math.floor(tm * 10) % 2)})`; ctx.fillRect(x0, 220, HX, H - 220);
      label(s < 0 ? '◀ 불길' : '불길 ▶', s < 0 ? 40 : 230, 300, '#ffb060', 10);
    } else {
      const k = Math.min(1, (R.toss.t - B.events.toss.warn) / 0.6);
      for (let y = 220; y < H; y += 3) {
        const flick = Math.sin(y * 0.3 + tm * 40) * 6;
        ctx.fillStyle = y % 6 ? `rgba(255,140,40,${0.55 * (1 - k)})` : `rgba(255,230,120,${0.6 * (1 - k)})`;
        ctx.fillRect(x0 + flick, y, HX, 3);
      }
    }
  }
};

// 발톱: 공중에 떠 있다가 주기 끝 18%에 내려찍는다. 직전엔 그림자가 진해지고 테두리가 붉어진다.
const drawClaws = () => {
  const { R, st, tm } = game, iv = clawInterval();
  for (let i = 0; i < st.claws; i++) {
    const q = clawPos(i), pr = Math.min(1, Math.max(0, R.ct[i]) / iv);
    const lift = pr < 0.82 ? 18 + Math.sin(tm * 5 + i) * 2 : 18 * (1 - (pr - 0.82) / 0.18);
    world();
    const sr = st.rad * (1.1 - pr * 0.3);
    ctx.fillStyle = `rgba(0,0,0,${0.2 + pr * 0.35})`; ctx.beginPath(); ctx.ellipse(q.x, q.y, sr, sr / 1.3, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = pr > 0.82 ? 'rgba(255,90,80,.85)' : 'rgba(255,210,63,.25)'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.ellipse(q.x, q.y, st.rad, st.rad / 1.3, 0, 0, 7); ctx.stroke();
    pix();
    if (clawArt.ready) {
      // 박힌 순간(주기 시작 8%) → 박힘, 내려오는 중(82% 이후) → 휘두름, 그 외 → 들어 올림
      const im = pr < 0.08 ? clawArt.hit : pr > 0.82 ? clawArt.mid : clawArt.up;
      const dig = pr < 0.08 ? 4 : 0;
      ctx.drawImage(im, X(q.x) - (im.width >> 1), X(q.y - (pr < 0.08 ? 0 : lift)) - im.height + 6 + dig);
    } else {
      const pressed = pr < 0.07, im = pressed ? spr.clawP : spr.claw;
      ctx.drawImage(im, X(q.x) - (im.width >> 1), X(q.y - lift) - im.height + (pressed ? 6 : 4));
    }
  }
};

const drawHud = () => {
  const { R, st, tm } = game;
  label(`라운드 ${save.round}`, 8, 16, '#ffd23f', 10, 'left');
  label(`최고 ${save.best}`, 262, 16, '#9b8fb3', 8, 'right', 400);
  const g = Math.min(1, R.t / R.dur);
  ctx.fillStyle = '#0a0612'; ctx.fillRect(8, 22, 254, 7);
  ctx.fillStyle = g > 0.85 && Math.floor(tm * 6) % 2 ? '#e04858' : '#7a5cff'; ctx.fillRect(9, 23, 252 * g, 5);
  ctx.fillStyle = '#b8a8ff'; ctx.fillRect(9, 23, 252 * g, 1);
  label(`잠 ${Math.max(0, Math.ceil((R.dur - R.t) / R.speed))}초${R.talkT > 0 ? ' · 잠꼬대 금화 2배' : ''}`, 135, 40, R.talkT > 0 ? '#fff3a0' : '#c9b8ff', 8, 'center', 400);
  if (st.breath) {
    const k = R.breath / B.tech.breathMax, full = k >= 1;
    ctx.fillStyle = '#0a0612'; ctx.fillRect(4, 250, 5, 120);
    ctx.fillStyle = full && Math.floor(tm * 8) % 2 ? '#fff3a0' : '#ff7a30'; ctx.fillRect(5, 251 + 118 * (1 - k), 3, 118 * k);
    label('숨', 7, 382, '#ff9a5a', 7, 'center', 400);
  }
  const L = R.boss && R.boss.leader;
  if (L && !L.dead) {
    ctx.fillStyle = '#0a0612'; ctx.fillRect(40, 46, 190, 6);
    ctx.fillStyle = '#e04858'; ctx.fillRect(41, 47, 188 * Math.max(0, L.hp) / L.mhp, 4);
    ctx.fillStyle = '#ff9aa8'; ctx.fillRect(41, 47, 188 * Math.max(0, L.hp) / L.mhp, 1);
    label(`용사 ${fmt(Math.max(0, L.hp))}/${fmt(L.mhp)}`, 135, 62, '#ff9aa8', 8, 'center', 400);
  }
  label(fmt(R.disp) + 'G', 135, 196, R.disp >= R.target ? '#fff3a0' : '#ffd23f', 20);
  const pg = Math.min(1, R.disp / R.target);
  ctx.fillStyle = '#0a0612'; ctx.fillRect(55, 203, 160, 6);
  ctx.fillStyle = pg >= 1 ? '#7dff8a' : '#ffd23f'; ctx.fillRect(56, 204, 158 * pg, 4);
  label(pg >= 1 ? '목표 달성 · 더 모으면 다 내 돈' : `용의 탐욕 ${fmt(R.target)}G`, 135, 221, pg >= 1 ? '#7dff8a' : '#d8c8a8', 8, 'center', 400);
  if (R.combo > 1) label(`${R.combo} 콤보 ×${comboMul().toFixed(2)}`, 262, 246, R.combo >= 25 ? '#ff6b5a' : R.combo >= 10 ? '#fff3a0' : '#ffd23f', Math.min(14, 8 + R.combo / 5), 'right');
};

export const draw = () => {
  const { R, tm, mode } = game;
  ctx.imageSmoothingEnabled = false;
  ox = game.shake ? Math.round((Math.random() - 0.5) * game.shake * P) : 0;
  oy = game.shake ? Math.round((Math.random() - 0.5) * game.shake * P) : 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#06030b'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  pix();
  if (stageArt.floor) { ctx.fillStyle = '#0d0818'; ctx.fillRect(0, 0, RENDER.W, RENDER.H); ctx.drawImage(stageArt.floor, 0, RENDER.H - stageArt.floor.height); }
  else ctx.drawImage(CAVE, 0, 0);

  // 용: 잠든 동안 숨쉬기, 깨어나면 눈을 뜬다(눈빛 번짐)
  const waking = mode === 'wake', breath = waking ? 0 : Math.round(Math.sin(tm * 1.6) * 2);
  const D = currentDragon(save);
  const lair = lairFor(D);
  if (lair) {
    // 둥지 그림(용 + 동굴 윗부분). 숨쉬기는 아주 약한 밝기 변화로.
    ctx.drawImage(lair, 0, 0);
    if (!waking) { ctx.fillStyle = `rgba(0,0,0,${0.05 + 0.05 * Math.sin(tm * 1.6)})`; ctx.fillRect(0, 0, RENDER.W, 250); }
  } else {
    ctx.fillStyle = D.tint; ctx.fillRect(0, 0, RENDER.W, RENDER.H);
    ctx.drawImage(dragonImg(D, waking), 0, 50 + breath);
  }
  if (waking) {
    // 눈을 뜬다: 빛나는 가는 눈 + 번짐
    for (const e of LAIR_EYES) {
      const cx = e.x + e.w / 2, gr = ctx.createRadialGradient(cx, e.y, 1, cx, e.y, 26);
      gr.addColorStop(0, 'rgba(255,200,60,.55)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); ctx.fillStyle = gr; ctx.fillRect(cx - 26, e.y - 26, 52, 52);
      for (let i = 0; i < e.w; i++) {
        const y = Math.round(e.y + (i / e.w - 0.5) * e.tilt);
        ctx.fillStyle = '#ffe27a'; ctx.fillRect(e.x + i, y - 1, 1, 2);
        ctx.fillStyle = '#ff9a1a'; ctx.fillRect(e.x + i, y + 1, 1, 1);
      }
      ctx.fillStyle = '#14060a'; ctx.fillRect(Math.round(cx), e.y - 2, 2, 4);
    }
  } else {
    for (let i = 0; i < 4; i++) { const k = (tm * 0.6 + i / 4) % 1; ctx.fillStyle = `rgba(190,170,220,${0.3 * (1 - k)})`; ctx.fillRect(226 + (i % 2) * 26 + Math.sin(k * 6 + i) * 4 | 0, 232 + k * 18 | 0, 3, 2); }
    world();
    for (let i = 0; i < 3; i++) { const k = (tm * 0.5 + i / 3) % 1; ctx.globalAlpha = 1 - k; label('z', 170 + k * 30 + i * 4, 90 - k * 40, '#b8a8ff', 7 + k * 6, 'center', 400); }
    ctx.globalAlpha = 1;
    pix();
  }

  // 보물산과 반짝임
  const h = hoardHeight(R ? R.disp : 0), m = hoardStage(h) || hoardImage(h), mx = X(HX) - (m.width >> 1), my = X(HY) - m.height + 4;
  ctx.drawImage(m, mx, my);
  for (let i = 0; i < 4; i++) {
    const k = (tm * 1.3 + i * 0.37) % 1;
    if (k < 0.3) {
      const sx = mx + hash(i, Math.floor(tm * 1.3 + i * 0.37)) * m.width | 0, sy = my + m.height - hash(Math.floor(tm), i) * h * 0.8 | 0;
      ctx.fillStyle = '#fff'; ctx.fillRect(sx, sy - 2, 1, 5); ctx.fillRect(sx - 2, sy, 5, 1);
    }
  }

  if (R) {
    if (clawArt.ready) R.fx.forEach(f => {
      if (f.k !== 'ring') return;
      const im = clawArt.crack, k = f.t / 0.35, sc = (f.r * P * 2.3) / im.width;
      ctx.globalAlpha = Math.max(0, 1 - k * 0.9);
      ctx.drawImage(im, Math.round(X(f.x) - im.width * sc / 2), Math.round(X(f.y) - im.height * sc / 2), Math.round(im.width * sc), Math.round(im.height * sc));
      ctx.globalAlpha = 1;
    });
    R.th.slice().sort((a, b) => a.y - b.y).forEach(drawThief);
    R.coins.forEach(c => { const im = spr['coin' + (Math.floor((tm + c.vx) * 14) & 7)]; ctx.drawImage(im, X(c.x) - 5, X(c.y) - 5); });
    world();
    R.fx.forEach(drawFx);
    drawEvents();
    if (mode === 'play') drawClaws();
    world();
    R.tx.forEach(o => { ctx.globalAlpha = Math.max(0, Math.min(1, (o.life - o.t) * 3)); label(o.s, o.x, o.y, o.c, o.z); });
    ctx.globalAlpha = 1;
    drawHud();
    // 조이스틱
    const J = game.joy;
    if (J && J.on && mode === 'play') {
      ctx.strokeStyle = 'rgba(255,210,63,.35)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(J.cx, J.cy, 34, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(20,12,34,.25)'; ctx.fill();
      ctx.fillStyle = 'rgba(255,210,63,.55)'; ctx.beginPath(); ctx.arc(J.x, J.y, 11, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,243,160,.8)'; ctx.beginPath(); ctx.arc(J.x, J.y, 11, 0, 7); ctx.stroke();
    }
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  game.shake = Math.max(0, game.shake - 0.5);
};
