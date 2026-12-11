// 그리기: 동굴 → 용 → 보물산 → 도둑 → 금화 → 효과 → 발톱 → 글자 → HUD 순서.
import { VIEW } from '../config/balance.js';
import { ctx, scale } from '../core/screen.js';
import { fmt } from '../core/format.js';
import { hash } from '../core/pixel.js';
import { save } from '../core/save.js';
import { CAVE } from '../art/cave.js';
import { DRAGON_IMG } from '../art/dragon.js';
import { spr } from '../art/sprites.js';
import { hoardImage } from '../art/hoard.js';
import { game } from './state.js';
import { clawPos, moundH, comboMul, clawInterval } from './round.js';
import { BALANCE as B } from '../config/balance.js';

const { W, H, HOARD_X: HX, HOARD_Y: HY } = VIEW;

// 외곽선 있는 픽셀 글자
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
  const f = Math.floor(t.an) % 2, im = spr[t.T.spr + f + (t.fl > 0 ? 'W' : '')];
  const w = im.width, hh = im.height, x = Math.round(t.x), y = Math.round(t.y);
  const reveal = game.st.reveal;
  // 땅굴 도둑이 숨은 동안: 흙더미만 보인다
  if (t.T.burrow && t.hidden) {
    ctx.drawImage(spr.mound, x - 5, y - 5);
    if (Math.floor(game.tm * 10) % 3 === 0) { ctx.fillStyle = '#5a4430'; ctx.fillRect(x - 6 + ((game.tm * 37) % 12 | 0), y - 6, 1, 1); }
    if (!reveal) return;
    ctx.globalAlpha = 0.45;
  }
  if (t.T.shadow) ctx.globalAlpha = t.hidden ? (reveal ? 0.5 : 0.12 + 0.06 * Math.sin(game.tm * 9)) : 0.85;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - 5, y - 1, 10, 2);
  ctx.save(); ctx.translate(x, y - hh);
  if ((t.out ? -t.side : t.side) < 0) ctx.scale(-1, 1);
  if (t.T.steal > 1) ctx.drawImage(spr.bigsack, -12, 1);
  ctx.drawImage(im, (-w / 2) | 0, 0);
  ctx.restore();
  ctx.globalAlpha = 1;
  if (t.sh) ctx.drawImage(spr.shield, x + (t.side < 0 ? 3 : -11), y - 11);
  if (t.carry) ctx.drawImage(spr.sack, x - 3, y - hh - 5);
  if (t.T.jackpot && Math.floor(game.tm * 8) % 2) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 4, y - hh - 2, 1, 1); }
  if (t.T.leader) { ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - 1, y - hh - 8, 3, 2); ctx.fillRect(x - 3, y - hh - 7, 1, 1); ctx.fillRect(x + 3, y - hh - 7, 1, 1); }
  if (t.mhp > 1 && !t.T.leader) {
    const bw = t.T.boss ? 16 : 12;
    ctx.fillStyle = '#000'; ctx.fillRect(x - bw / 2, y - hh - 4, bw, 2);
    ctx.fillStyle = '#e04858'; ctx.fillRect(x - bw / 2, y - hh - 4, (bw * Math.max(0, t.hp) / t.mhp) | 0, 2);
  }
};

// 뒤척임(경고 → 불길), 잠꼬대(화면 금빛)
const drawEvents = () => {
  const { R, tm } = game;
  if (R.talkT > 0) {
    ctx.fillStyle = `rgba(255,210,63,${0.06 + 0.04 * Math.sin(tm * 6)})`; ctx.fillRect(0, 0, W, H);
  }
  if (R.toss) {
    const s = R.toss.side, x0 = s < 0 ? 0 : HX, warn = !R.toss.fired;
    if (warn) {
      ctx.fillStyle = `rgba(224,72,88,${0.12 + 0.12 * (Math.floor(tm * 10) % 2)})`; ctx.fillRect(x0, 220, HX, H - 220);
      label(s < 0 ? '◀ 불길' : '불길 ▶', s < 0 ? 40 : 230, 300, '#ffb060', 10);
    } else {
      const k = Math.min(1, (R.toss.t - 1.0) / 0.6);
      for (let y = 220; y < H; y += 4) {
        const flick = Math.sin(y * 0.3 + tm * 40) * 6;
        ctx.fillStyle = y % 8 ? `rgba(255,140,40,${0.55 * (1 - k)})` : `rgba(255,230,120,${0.6 * (1 - k)})`;
        ctx.fillRect(x0 + flick, y, HX, 4);
      }
    }
  }
};

const drawFx = f => {
  const k = f.t / 0.35;
  if (f.k === 'goldflash') { const a = Math.max(0, 1 - f.t / 0.9); ctx.fillStyle = `rgba(255,210,63,${0.45 * a})`; ctx.fillRect(0, 0, W, H); return; }
  if (f.k === 'tierflash') { const a = Math.max(0, 1 - f.t / 0.5); ctx.fillStyle = ['rgba(255,210,63,', 'rgba(255,243,160,', 'rgba(255,154,60,', 'rgba(255,90,60,'][f.tier] + (0.12 + 0.06 * f.tier) * a + ')'; ctx.fillRect(0, 0, W, H); return; }
  if (f.k === 'flash') { ctx.fillStyle = `rgba(255,255,255,${0.18 * (1 - f.t / 0.12)})`; ctx.fillRect(0, 0, W, H); return; }
  if (f.k === 'ring') {
    ctx.strokeStyle = `rgba(255,220,140,${1 - k})`; ctx.lineWidth = 1; ctx.beginPath();
    const r = f.r * (0.6 + k * 0.6); ctx.ellipse(f.x, f.y, r, r / 1.3, 0, 0, 7); ctx.stroke();
  } else if (f.k === 'dust') {
    ctx.fillStyle = `rgba(180,160,210,${1 - k})`; ctx.fillRect(f.x | 0, f.y | 0, 2, 2);
  } else if (f.k === 'poof') {
    ctx.fillStyle = `rgba(255,255,255,${1 - k})`;
    for (let i = 0; i < 6; i++) { const a = i * 1.05; ctx.fillRect((f.x + Math.cos(a) * k * 14) | 0, (f.y - 6 + Math.sin(a) * k * 10) | 0, 2, 2); }
  } else if (f.k === 'bolt') {
    ctx.strokeStyle = `rgba(160,220,255,${1 - k})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(f.x, f.y - 6);
    const mx = (f.x + f.x2) / 2 + (Math.random() - 0.5) * 10, my = (f.y + f.y2) / 2 - 6 + (Math.random() - 0.5) * 10;
    ctx.lineTo(mx, my); ctx.lineTo(f.x2, f.y2 - 6); ctx.stroke();
  } else if (f.k === 'stab') {
    ctx.fillStyle = `rgba(255,240,240,${1 - k})`; ctx.fillRect(f.x - 1, f.y - 20 * k - 6, 2, 10);
    ctx.fillStyle = `rgba(224,72,88,${1 - k})`; ctx.fillRect(f.x - 4, f.y - 20 * k - 8, 8, 2);
  } else if (f.k === 'gust') {
    ctx.strokeStyle = `rgba(160,210,255,${1 - k})`; ctx.lineWidth = 2; ctx.beginPath();
    const r = f.r * (0.4 + k); ctx.ellipse(f.x, f.y, r, r / 1.3, 0, 0, 7); ctx.stroke();
  } else if (f.k === 'breath') {
    const a = 1 - k, band = B.tech.breathBand;
    for (let x = 0; x < W; x += 3) {
      const h = band * (0.6 + 0.4 * Math.sin(x * 0.4 + game.tm * 50));
      ctx.fillStyle = `rgba(255,${120 + (x % 9) * 12},40,${0.8 * a})`; ctx.fillRect(x, f.y - h, 3, h * 2);
    }
    ctx.fillStyle = `rgba(255,240,160,${a})`; ctx.fillRect(0, f.y - 2, W, 4);
  } else if (f.k === 'roar') {
    ctx.strokeStyle = `rgba(255,107,90,${1 - k})`; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(135, 120, 40 + k * 200 + i * 20, (40 + k * 200 + i * 20) * 0.6, 0, 0, 7); ctx.stroke(); }
  } else if (f.k === 'sweep') {
    const x = (f.t / 0.4) * W * 1.4 - 40;
    ctx.fillStyle = 'rgba(194,58,78,.35)'; ctx.fillRect(x - 30, 220, 30, H - 220);
    ctx.fillStyle = 'rgba(255,180,190,.5)'; ctx.fillRect(x, 220, 3, H - 220);
  }
};

// 발톱: 공중에 떠 있다가 주기 끝 18%에 내려찍는다. 직전엔 그림자가 진해지고 테두리가 붉어진다.
const drawClaws = () => {
  const { R, st, tm } = game;
  const iv = clawInterval();
  for (let i = 0; i < st.claws; i++) {
    const q = clawPos(i), pr = Math.min(1, Math.max(0, R.ct[i]) / iv);
    const lift = pr < 0.82 ? 18 + Math.sin(tm * 5 + i) * 2 : 18 * (1 - (pr - 0.82) / 0.18);
    const x = Math.round(q.x), y = Math.round(q.y), sr = st.rad * (1.1 - pr * 0.3);
    ctx.fillStyle = `rgba(0,0,0,${0.2 + pr * 0.35})`; ctx.beginPath(); ctx.ellipse(x, y, sr, sr / 1.3, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = pr > 0.82 ? 'rgba(255,90,80,.8)' : 'rgba(255,210,63,.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(x, y, st.rad, st.rad / 1.3, 0, 0, 7); ctx.stroke();
    ctx.drawImage(spr.claw, x - 8, Math.round(y - 10 - lift));
  }
};

const drawHud = () => {
  const { R, st, tm } = game;
  label(`라운드 ${save.round}`, 8, 16, '#ffd23f', 10, 'left');
  label(`최고 ${save.best}`, 262, 16, '#9b8fb3', 8, 'right', 400);
  // 수면 게이지
  const g = Math.min(1, R.t / R.dur);
  ctx.fillStyle = '#0a0612'; ctx.fillRect(8, 22, 254, 7);
  ctx.fillStyle = g > 0.85 && Math.floor(tm * 6) % 2 ? '#e04858' : '#7a5cff'; ctx.fillRect(9, 23, (252 * g) | 0, 5);
  ctx.fillStyle = '#b8a8ff'; ctx.fillRect(9, 23, (252 * g) | 0, 1);
  label(`잠 ${Math.max(0, Math.ceil((R.dur - R.t) / R.speed))}초${R.talkT > 0 ? ' · 잠꼬대 금화 2배' : ''}`, 135, 40, R.talkT > 0 ? '#fff3a0' : '#c9b8ff', 8, 'center', 400);
  // 숨결 게이지(발톱 아래 작은 막대 대신 화면 왼쪽 세로 막대)
  if (st.breath) {
    const k = R.breath / B.tech.breathMax, full = k >= 1;
    ctx.fillStyle = '#0a0612'; ctx.fillRect(4, 250, 5, 120);
    ctx.fillStyle = full && Math.floor(tm * 8) % 2 ? '#fff3a0' : '#ff7a30'; ctx.fillRect(5, 251 + 118 * (1 - k), 3, 118 * k);
    label('숨', 7, 382, '#ff9a5a', 7, 'center', 400);
  }
  // 보스 체력바
  const L = R.boss && R.boss.leader;
  if (L && !L.dead) {
    ctx.fillStyle = '#0a0612'; ctx.fillRect(40, 46, 190, 6);
    ctx.fillStyle = '#e04858'; ctx.fillRect(41, 47, (188 * Math.max(0, L.hp) / L.mhp) | 0, 4);
    ctx.fillStyle = '#ff9aa8'; ctx.fillRect(41, 47, (188 * Math.max(0, L.hp) / L.mhp) | 0, 1);
    label(`용사 ${fmt(Math.max(0, L.hp))}/${fmt(L.mhp)}`, 135, 62, '#ff9aa8', 8, 'center', 400);
  }
  // 보물산 금액과 용의 탐욕
  label(fmt(R.disp) + 'G', 135, 196, R.disp >= R.target ? '#fff3a0' : '#ffd23f', 20);
  const pg = Math.min(1, R.disp / R.target);
  ctx.fillStyle = '#0a0612'; ctx.fillRect(55, 203, 160, 6);
  ctx.fillStyle = pg >= 1 ? '#7dff8a' : '#ffd23f'; ctx.fillRect(56, 204, (158 * pg) | 0, 4);
  label(pg >= 1 ? '목표 달성 · 더 모으면 다 내 돈' : `용의 탐욕 ${fmt(R.target)}G`, 135, 221, pg >= 1 ? '#7dff8a' : '#d8c8a8', 8, 'center', 400);
  if (R.combo > 1) {
    label(`${R.combo} 콤보 ×${comboMul().toFixed(2)}`, 262, 246,
      R.combo >= 25 ? '#ff6b5a' : R.combo >= 10 ? '#fff3a0' : '#ffd23f', Math.min(14, 8 + R.combo / 5), 'right');
  }
};

export const draw = () => {
  const { R, tm, mode } = game;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = false;
  if (game.shake) ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);

  ctx.drawImage(CAVE, 0, 0);

  // 용: 잠든 동안 숨쉬기, 깨어나면 눈을 뜬다
  const waking = mode === 'wake', breath = waking ? 0 : Math.round(Math.sin(tm * 1.6) * 1.5);
  ctx.drawImage(waking ? DRAGON_IMG.awake : DRAGON_IMG.sleep, 0, 30 + breath);
  if (!waking) {
    for (let i = 0; i < 3; i++) { const k = (tm * 0.5 + i / 3) % 1; ctx.globalAlpha = 1 - k; label('z', 170 + k * 30 + i * 4, 90 - k * 40, '#b8a8ff', 7 + k * 6, 'center', 400); }
    ctx.globalAlpha = 1;
  }

  // 보물산과 반짝임
  const h = moundH(), m = hoardImage(h);
  ctx.drawImage(m, (HX - m.width / 2) | 0, HY - m.height + 2);
  for (let i = 0; i < 3; i++) {
    const k = (tm * 1.3 + i * 0.37) % 1;
    if (k < 0.3) {
      const x = HX - m.width / 2 + hash(i, Math.floor(tm * 1.3 + i * 0.37)) * m.width, y = HY - hash(Math.floor(tm), i) * h * 0.8;
      ctx.fillStyle = '#fff'; ctx.fillRect(x | 0, y | 0, 1, 3); ctx.fillRect((x | 0) - 1, (y | 0) + 1, 3, 1);
    }
  }

  if (R) {
    R.th.slice().sort((a, b) => a.y - b.y).forEach(drawThief);
    R.coins.forEach(c => ctx.drawImage(Math.floor((tm + c.vx) * 10) % 2 ? spr.coin : spr.coin2, (c.x - 2) | 0, (c.y - 2) | 0));
    R.fx.forEach(drawFx);
    drawEvents();
    if (mode === 'play') drawClaws();
    R.tx.forEach(o => { ctx.globalAlpha = Math.min(1, (o.life - o.t) * 3); label(o.s, o.x, o.y, o.c, o.z); });
    ctx.globalAlpha = 1;
    drawHud();
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  game.shake = Math.max(0, game.shake - 0.5);
};
