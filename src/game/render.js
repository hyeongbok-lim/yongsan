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
import { clawArt, clawSet, clawStage } from '../art/claw.js';
import { hoardImage, hoardHeight } from '../art/hoard.js';
import { game } from './state.js';
import { clawPos, comboMul, clawInterval, clawTier } from './round.js';

const { W, H, HOARD_X: HX, HOARD_Y: HY } = VIEW;
const P = RENDER.P;
const X = v => Math.round(v * P);
let ox = 0, oy = 0; // 화면 흔들림(픽셀)

// 두 좌표계 전환
const TIER_RGB = ['255,225,160', '255,160,70', '255,100,50', '210,150,255', '255,90,80']; // 발톱 단계별 색(마지막은 치명타)
// 범위 비늘만큼 발톱 그림을 키운다(최근접 확대, 단계별 캐시)
const scaledCache = new Map();
const scaled = (im, k) => {
  if (k === 1) return im;
  let m = scaledCache.get(im); if (!m) scaledCache.set(im, m = new Map());
  let c = m.get(k);
  if (!c) { c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, c.width, c.height); m.set(k, c); }
  return c;
};
// 단색 실루엣(외곽 빛·달군 효과용)
const silCache = new Map();
const silhouette = (im, rgb) => {
  const key = rgb; let m = silCache.get(im); if (!m) silCache.set(im, m = new Map());
  let c = m.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, c.width, c.height); m.set(key, c); }
  return c;
};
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
  const f = Math.floor(t.an) % FRAMES, im = spr[t.T.spr + f + (t.fl > 0 ? 'W' : '')] || spr['gob' + f];
  const sc = t.T.sc || 1, w = im.width * sc, hh = im.height * sc, x = X(t.x), y = X(t.y);
  // 박쥐는 공중(그림자는 바닥), 거미는 실에 매달려 내려온다
  const alt = t.T.fly ? Math.round(X(13 + Math.sin(t.ph * 3) * 5)) : 0;
  if (t.dropping) { ctx.fillStyle = 'rgba(230,220,255,.55)'; ctx.fillRect(x, X(VIEW.FLOOR_TOP - 70), 1, y - hh - X(VIEW.FLOOR_TOP - 70) + 4); }
  const reveal = game.st.reveal;
  if (t.T.burrow && t.hidden) {
    ctx.drawImage(spr.mound, x - 11, y - 9);
    if (Math.floor(game.tm * 10) % 3 === 0) { ctx.fillStyle = '#7a6448'; ctx.fillRect(x - 10 + ((game.tm * 37) % 20 | 0), y - 10, 2, 2); }
    if (!reveal) return;
    ctx.globalAlpha = 0.45;
  }
  if (t.T.shadow) ctx.globalAlpha = t.hidden ? (reveal ? 0.5 : 0.1 + 0.06 * Math.sin(game.tm * 9)) : 0.85;
  const sw = Math.round(w * (alt ? 0.3 : 0.42));
  if (!t.dropping) { ctx.fillStyle = alt ? 'rgba(0,0,0,.5)' : 'rgba(0,0,0,.4)'; ctx.fillRect(x - sw, y - 2, sw * 2, 3); ctx.fillRect(x - sw + 2, y - 3, sw * 2 - 4, 1); }
  ctx.save(); ctx.translate(x, y - alt - hh + 1); if (sc !== 1) ctx.scale(sc, sc);
  // 그림은 오른쪽을 본다 → 왼쪽으로 갈 때만 뒤집는다(들어올 땐 side 반대 방향, 도망칠 땐 side 방향)
  const movingRight = t.T.boss ? t.gx >= t.x : t.out ? t.side > 0 : t.side < 0;
  if (!movingRight) ctx.scale(-1, 1);
  if (t.T.steal > 1 && !mobArt.ready) ctx.drawImage(spr.bigsack, -20, 2);
  if (t.stun > 0) ctx.globalAlpha *= 0.7;
  ctx.drawImage(im, (-im.width / 2) | 0, 0);
  ctx.restore();
  // 첫 등장 스포트라이트: 빛기둥 + 위아래로 까딱이는 화살표
  if (t.spot > 0) {
    t.spot -= 1 / 60;
    const a = Math.min(1, t.spot);
    ctx.fillStyle = `rgba(255,243,160,${0.16 * a})`; ctx.fillRect(x - w * 0.6, 0, w * 1.2, y);
    const ay = y - alt - hh - 10 + Math.round(Math.sin(game.tm * 10) * 3);
    ctx.fillStyle = `rgba(255,243,160,${a})`; for (let i = 0; i < 6; i++) ctx.fillRect(x - 6 + i, ay - 6 + i, 12 - i * 2, 1);
  }
  // 주술사가 씌운 보호막
  if (t.sh && !t.T.shield) { ctx.strokeStyle = `rgba(143,255,192,${0.55 + 0.25 * Math.sin(game.tm * 8)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y - alt - hh / 2, w * 0.62, hh * 0.62, 0, 0, 7); ctx.stroke(); }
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
  if (f.k === 'wakeflash') { const a = Math.max(0, 1 - f.t / 1.2); ctx.fillStyle = `rgba(200,30,40,${0.28 * a * (0.6 + 0.4 * Math.sin(f.t * 30))})`; ctx.fillRect(0, 0, W, H); return; }
  if (f.k === 'ring') {
    if (!clawArt.ready) {
      ctx.strokeStyle = `rgba(255,220,140,${Math.max(0, 1 - k)})`; ctx.lineWidth = 0.8; ctx.beginPath();
      const r = f.r * (0.6 + k * 0.6); ctx.ellipse(f.x, f.y, r, r / 1.3, 0, 0, 7); ctx.stroke();
    }
  } else if (f.k === 'impact') {
    // 섬광(가운데 흰 원이 빠르게 줄어듦) + 두꺼운 충격파 고리
    const q = f.t / 0.16, c = TIER_RGB[f.cr ? 4 : f.tier];
    ctx.fillStyle = `rgba(255,250,235,${0.9 * (1 - q)})`; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * 0.6 * (1 - q * 0.7), f.r * 0.45 * (1 - q * 0.7), 0, 0, 7); ctx.fill();
    const r = f.r * (0.55 + q * (0.9 + f.tier * 0.15));
    ctx.strokeStyle = `rgba(${c},${1 - q})`; ctx.lineWidth = 2.4 * (1 - q) + 0.4; ctx.beginPath(); ctx.ellipse(f.x, f.y, r, r / 1.3, 0, 0, 7); ctx.stroke();
    if (f.cr || f.tier >= 2) { ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - q)})`; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.ellipse(f.x, f.y, r * 1.25, r / 1.04, 0, 0, 7); ctx.stroke(); }
  } else if (f.k === 'rock') {
    ctx.globalAlpha = Math.max(0, 1 - (f.t / 0.5) ** 2); ctx.fillStyle = f.c; ctx.fillRect(f.x, f.y, f.s, f.s);
    ctx.fillStyle = 'rgba(220,200,255,.5)'; ctx.fillRect(f.x, f.y, f.s, 0.5); ctx.globalAlpha = 1;
  } else if (f.k === 'shard') {
    ctx.fillStyle = `rgba(210,220,235,${Math.max(0, 1 - f.t / 0.5)})`; ctx.fillRect(f.x, f.y, 1.4, 0.8);
  } else if (f.k === 'ember') {
    const q = f.t / 0.7; ctx.fillStyle = `rgba(${TIER_RGB[f.tier]},${1 - q})`; ctx.fillRect(f.x + Math.sin(f.t * 14 + f.vx) * 1.5, f.y, 1.1, 1.1);
  } else if (f.k === 'spark') {
    // 맞은 자리 별 모양 섬광
    const q = f.t / 0.16, L = (f.c ? 9 : 6) * (1 - q * 0.5);
    ctx.strokeStyle = f.c ? `rgba(255,243,160,${1 - q})` : `rgba(255,255,255,${1 - q})`; ctx.lineWidth = 1.1 * (1 - q) + 0.3;
    ctx.beginPath(); ctx.moveTo(f.x - L, f.y); ctx.lineTo(f.x + L, f.y); ctx.moveTo(f.x, f.y - L * 0.8); ctx.lineTo(f.x, f.y + L * 0.8);
    ctx.moveTo(f.x - L * 0.45, f.y - L * 0.45); ctx.lineTo(f.x + L * 0.45, f.y + L * 0.45); ctx.moveTo(f.x + L * 0.45, f.y - L * 0.45); ctx.lineTo(f.x - L * 0.45, f.y + L * 0.45); ctx.stroke();
  } else if (f.k === 'dust') {
    ctx.fillStyle = `rgba(180,160,210,${Math.max(0, 1 - k)})`; ctx.fillRect(f.x, f.y, 1.2, 1.2);
  } else if (f.k === 'poof') {
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - k)})`;
    for (let i = 0; i < 8; i++) { const a = i * 0.785; ctx.fillRect(f.x + Math.cos(a) * k * 14, f.y - 6 + Math.sin(a) * k * 10, 1.2, 1.2); }
  } else if (f.k === 'boom') {
    const q = f.t / 0.45;
    ctx.fillStyle = `rgba(255,240,200,${Math.max(0, 0.9 - q * 2)})`; ctx.beginPath(); ctx.ellipse(f.x, f.y - 4, 30 * (0.4 + q), 22 * (0.4 + q), 0, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(255,120,40,${Math.max(0, 0.8 - q)})`; for (let i = 0; i < 9; i++) { const a = i * 0.7 + f.x, r = 10 + q * 30; ctx.fillRect(f.x + Math.cos(a) * r - 2, f.y - 4 + Math.sin(a) * r * 0.7 - 2, 4, 4); }
    ctx.strokeStyle = `rgba(255,200,120,${Math.max(0, 1 - q)})`; ctx.lineWidth = 2 * (1 - q) + 0.4; ctx.beginPath(); ctx.ellipse(f.x, f.y, 38 * (0.3 + q * 0.8), 29 * (0.3 + q * 0.8), 0, 0, 7); ctx.stroke();
  } else if (f.k === 'smoke') {
    const q = f.t / 0.35; ctx.fillStyle = `rgba(200,190,230,${Math.max(0, 0.7 - q * 0.7)})`;
    for (let i = 0; i < 6; i++) { const a = i * 1.05; ctx.fillRect(f.x + Math.cos(a) * (3 + q * 9) - 2, f.y - 8 + Math.sin(a) * (3 + q * 7) - 2, 4, 4); }
  } else if (f.k === 'heal') {
    const q = f.t / 0.5; ctx.strokeStyle = `rgba(143,255,192,${Math.max(0, 1 - q)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(f.x, f.y, 10 + q * 60, (10 + q * 60) / 1.3, 0, 0, 7); ctx.stroke();
  } else if (f.k === 'bolt') {
    ctx.strokeStyle = f.c === 'heal' ? `rgba(143,255,192,${Math.max(0, 1 - k)})` : `rgba(160,220,255,${Math.max(0, 1 - k)})`; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(f.x, f.y - 6);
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
// 강화가 눈에 보이게: 범위 → 발톱 크기, 공격력 → 단계별 기운(달아오름·불꽃·마력), 속도 → 잔상,
// 치명타 → 발톱 끝 반짝임(예리하면 붉게), 파편 → 바깥 점선 범위.
const drawClaws = () => {
  const { R, st, tm } = game, iv = clawInterval(), tier = clawTier(st);
  const sc = Math.round(Math.max(1, Math.min(1.6, st.rad / B.claw.radius)) * 8) / 8;
  const fast = st.iv < B.claw.interval * 0.62 ? 3 : st.iv < B.claw.interval * 0.82 ? 2 : 1;
  for (let i = 0; i < st.claws; i++) {
    const q = clawPos(i), pr = Math.min(1, Math.max(0, R.ct[i]) / iv);
    const down = pr > 0.82, stuck = pr < 0.08;
    const lift = !down ? 18 + Math.sin(tm * 5 + i) * 2 : 18 * (1 - (pr - 0.82) / 0.18);
    world();
    const sr = st.rad * (1.1 - pr * 0.3);
    ctx.fillStyle = `rgba(0,0,0,${0.2 + pr * 0.35})`; ctx.beginPath(); ctx.ellipse(q.x, q.y, sr, sr / 1.3, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = down ? 'rgba(255,90,80,.85)' : 'rgba(255,210,63,.25)'; ctx.lineWidth = down ? 1 : 0.7;
    ctx.beginPath(); ctx.ellipse(q.x, q.y, st.rad, st.rad / 1.3, 0, 0, 7); ctx.stroke();
    if (st.splash) {
      const or = st.rad * (1 + B.tech.splashPerLv * st.splash);
      ctx.setLineDash([2, 2]); ctx.strokeStyle = 'rgba(255,210,63,.18)'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.ellipse(q.x, q.y, or, or / 1.3, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    pix();
    if (!clawArt.ready) {
      const pressed = pr < 0.07, im = pressed ? spr.clawP : spr.claw;
      ctx.drawImage(im, X(q.x) - (im.width >> 1), X(q.y - lift) - im.height + (pressed ? 6 : 4));
      continue;
    }
    const set = clawSet(clawStage(st.dmg));
    const im = scaled(stuck ? set.hit : down ? set.mid : set.up, sc);
    const w = im.width, h = im.height, x0 = X(q.x) - (w >> 1), y0 = X(q.y - (stuck ? 0 : lift)) - h + 6 + (stuck ? 4 : 0);
    const cx = x0 + w / 2, cy = y0 + h * 0.55;
    // 기운(공격력 단계)
    if (tier) {
      const rgb = TIER_RGB[tier], pulse = 0.8 + 0.2 * Math.sin(tm * 6 + i);
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(cx, cy, 2, cx, cy, h * (0.55 + tier * 0.12));
      gr.addColorStop(0, `rgba(${rgb},${0.22 * tier * pulse})`); gr.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = gr; ctx.fillRect(cx - h, cy - h, h * 2, h * 2);
      ctx.globalCompositeOperation = 'source-over';
      // 빛나는 외곽선: 단색 실루엣을 사방으로 1~2px 밀어 그린다
      const sil = silhouette(im, rgb), o = tier >= 2 ? 2 : 1;
      ctx.globalAlpha = (0.45 + 0.15 * tier) * pulse;
      for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o]]) ctx.drawImage(sil, x0 + dx, y0 + dy);
      ctx.globalAlpha = 1;
      for (let j = 0, n = tier * 4; j < n; j++) {
        const k = (tm * (0.8 + tier * 0.15) + j / n) % 1;
        const ex = Math.round(cx + (hash(j, i + 7) - 0.5) * w * 0.9 + Math.sin(k * 7 + j) * 3), ey = Math.round(y0 + h * 0.85 - k * h * 1.2);
        ctx.fillStyle = `rgba(${rgb},${1 - k})`; ctx.fillRect(ex, ey, k < 0.4 ? 2 : 1, k < 0.4 ? 2 : 1);
      }
      if (tier >= 3 && (Math.floor(tm * 14 + i * 3) % 6) === 0) {
        ctx.strokeStyle = 'rgba(235,210,255,.9)'; ctx.lineWidth = 1; ctx.beginPath();
        let lx = cx + (hash(Math.floor(tm * 14), i) - 0.5) * w, ly = y0 + 4; ctx.moveTo(lx, ly);
        for (let z = 0; z < 4; z++) { lx += (hash(z, Math.floor(tm * 14) + i) - 0.5) * 14; ly += h / 4; ctx.lineTo(lx, ly); }
        ctx.stroke();
      }
    }
    // 잔상(속도): 내려오는 동안 위쪽에 흐릿하게
    if (down) {
      for (let g = fast; g >= 1; g--) { ctx.globalAlpha = 0.28 / g; ctx.drawImage(im, x0, y0 - g * (5 + fast * 2)); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,240,220,.35)';
      for (let z = 0; z < 2 + fast; z++) ctx.fillRect(x0 + Math.round(w * (0.2 + z * 0.6 / (1 + fast))), y0 - 10 - fast * 4, 1, 8 + fast * 4);
    }
    ctx.drawImage(im, x0, y0);
    if (tier >= 2) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (tier === 2 ? 0.22 : 0.28) * (0.7 + 0.3 * Math.sin(tm * 8 + i)); ctx.drawImage(silhouette(im, TIER_RGB[tier]), x0, y0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    // 발톱 끝 반짝임(치명타 확률만큼 자주)
    if (hash(Math.floor(tm * 7), i + 3) < st.crit * 2.4) {
      const tx = Math.round(x0 + w * (0.25 + hash(Math.floor(tm * 7), i) * 0.5)), ty = Math.round(y0 + h - 5);
      ctx.fillStyle = st.critMul > B.claw.critMul ? '#ff6b5a' : '#ffffff';
      ctx.fillRect(tx, ty - 3, 1, 7); ctx.fillRect(tx - 3, ty, 7, 1); ctx.fillStyle = '#fff'; ctx.fillRect(tx, ty, 1, 1);
    }
  }
};

// 용의 눈: open 0~1(실눈~번쩍), a 번짐 세기
const drawEyes = (open, a) => {
  for (const e of LAIR_EYES) {
    const cx = e.x + e.w / 2, gr = ctx.createRadialGradient(cx, e.y, 1, cx, e.y, 26);
    gr.addColorStop(0, `rgba(255,200,60,${a})`); gr.addColorStop(1, 'rgba(255,120,20,0)'); ctx.fillStyle = gr; ctx.fillRect(cx - 26, e.y - 26, 52, 52);
    const w = Math.round(e.w * (0.45 + 0.55 * Math.min(1, open))), x0 = Math.round(cx - w / 2);
    for (let i = 0; i < w; i++) {
      const y = Math.round(e.y + (i / w - 0.5) * e.tilt);
      ctx.fillStyle = '#ffe27a'; ctx.fillRect(x0 + i, y - (open > 0.6 ? 1 : 0), 1, open > 0.6 ? 2 : 1);
      if (open > 0.6) { ctx.fillStyle = '#ff9a1a'; ctx.fillRect(x0 + i, y + 1, 1, 1); }
    }
    if (open > 0.6) { ctx.fillStyle = '#14060a'; ctx.fillRect(Math.round(cx), e.y - 2, 2, 4); }
  }
};

// 일시정지 단추(판정 좌표): main.js와 같은 자리
export const PAUSE_BTN = { x: 256, y: 12, r: 11 };

const drawHud = () => {
  const { R, st, tm } = game;
  label(`라운드 ${save.round}`, 8, 16, '#ffd23f', 10, 'left');
  label(`최고 ${save.best}`, 240, 16, '#9b8fb3', 8, 'right', 400);
  if (game.mode === 'play') { const p = PAUSE_BTN; ctx.fillStyle = 'rgba(10,6,18,.55)'; ctx.fillRect(p.x - 8, p.y - 8, 16, 14); ctx.fillStyle = '#c9b8ff'; ctx.fillRect(p.x - 4, p.y - 5, 3, 8); ctx.fillRect(p.x + 1, p.y - 5, 3, 8); }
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
  label(fmt(R.disp) + 'G', 135, 196, R.disp >= R.target ? '#fff3a0' : '#ffd23f', Math.round(20 + (R.bump || 0) * 4));
  const pg = Math.min(1, R.disp / R.target);
  ctx.fillStyle = '#0a0612'; ctx.fillRect(55, 203, 160, 6);
  ctx.fillStyle = pg >= 1 ? '#7dff8a' : '#ffd23f'; ctx.fillRect(56, 204, 158 * pg, 4);
  label(pg >= 1 ? '목표 달성 · 더 모으면 다 내 돈' : `용의 탐욕 ${fmt(R.target)}G`, 135, 221, pg >= 1 ? '#7dff8a' : '#d8c8a8', 8, 'center', 400);
  if (R.combo > 1) label(`${R.combo >= 50 ? '피버 ' : ''}${R.combo} 콤보 ×${comboMul().toFixed(2)}`, 262, 246, R.combo >= 25 ? '#ff6b5a' : R.combo >= 10 ? '#fff3a0' : '#ffd23f', Math.min(14, 8 + R.combo / 5), 'right');
};

export const draw = () => {
  const { R, tm, mode } = game;
  ctx.imageSmoothingEnabled = false;
  ox = game.shake ? Math.round((Math.random() - 0.5) * game.shake * P) : 0;
  oy = (game.shake ? Math.round((Math.random() - 0.5) * game.shake * P) : 0) + Math.round((game.kick || 0) * P);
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
  // 마지막 5초: 용이 실눈을 뜨고 뒤척인다
  const left = R && mode === 'play' ? (R.dur - R.t) / R.speed : 99;
  const stir = left < 5 ? Math.min(1, (5 - left) / 5) : 0;
  if (waking) drawEyes(1, 0.55);
  else if (stir > 0 && lair) drawEyes(0.25 + 0.25 * stir + 0.15 * Math.sin(tm * 9), 0.2 + 0.3 * stir);
  if (!waking) {
    for (let i = 0; i < 4; i++) { const k = (tm * 0.6 + i / 4) % 1; ctx.fillStyle = `rgba(190,170,220,${0.3 * (1 - k)})`; ctx.fillRect(226 + (i % 2) * 26 + Math.sin(k * 6 + i) * 4 | 0, 232 + k * 18 | 0, 3, 2); }
    world();
    for (let i = 0; i < 3; i++) { const k = (tm * 0.5 + i / 3) % 1; ctx.globalAlpha = 1 - k; label('z', 170 + k * 30 + i * 4, 90 - k * 40, '#b8a8ff', 7 + k * 6, 'center', 400); }
    ctx.globalAlpha = 1;
    pix();
  }

  // 보물산과 반짝임
  const h = hoardHeight(R ? R.disp : 0), m = hoardStage(h) || hoardImage(h), mx = X(HX) - (m.width >> 1), my = X(HY) - m.height + 4 - Math.round((R?.bump || 0) * 3);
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
      const im = clawArt.crack, k = f.t / 0.6, sc = (f.r * P * 2.3) / im.width;
      ctx.globalAlpha = Math.max(0, 1 - k ** 1.6);
      ctx.drawImage(im, Math.round(X(f.x) - im.width * sc / 2), Math.round(X(f.y) - im.height * sc / 2), Math.round(im.width * sc), Math.round(im.height * sc));
      ctx.globalAlpha = 1;
    });
    R.th.slice().sort((a, b) => a.y - b.y).forEach(drawThief);
    R.fx.forEach(f => {
      if (f.k !== 'corpse') return;
      const im = spr[f.s + '0' + (f.t < 0.08 ? 'W' : '')]; if (!im) return;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - Math.max(0, f.t - 0.4) / 0.3);
      ctx.translate(X(f.x), X(f.y) - im.height / 2); ctx.rotate(f.r); ctx.scale(f.vx < 0 ? -1 : 1, 1);
      ctx.drawImage(im, -(im.width >> 1), -(im.height >> 1)); ctx.restore();
    });
    R.coins.forEach(c => { const im = spr['coin' + (Math.floor((tm + c.vx) * 14) & 7)]; ctx.drawImage(im, X(c.x) - 5, X(c.y) - 5); });
    world();
    R.fx.forEach(drawFx);
    drawEvents();
    if (R.combo >= 25 && mode === 'play') {
      const fever = R.combo >= 50, a = (fever ? 0.32 : 0.2) * (0.75 + 0.25 * Math.sin(tm * (fever ? 14 : 7)));
      const gr = ctx.createRadialGradient(135, 300, 120, 135, 300, 330);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, fever ? `rgba(255,90,40,${a})` : `rgba(255,210,63,${a})`);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }
    if (stir > 0) { const gr = ctx.createRadialGradient(135, 240, 110, 135, 240, 320), a = stir * 0.35 * (0.6 + 0.4 * Math.abs(Math.sin(tm * Math.PI * (1 + stir))));
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(150,10,30,${a})`); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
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
  game.kick = game.kick > 0.2 ? game.kick * 0.7 : 0;
};
