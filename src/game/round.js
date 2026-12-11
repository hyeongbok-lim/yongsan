// 라운드 진행: 도둑 등장·이동·훔치기, 발톱 내려찍기, 금화 연출, 정산.
import { VIEW, BALANCE as B } from '../config/balance.js';
import { THIEVES } from '../data/thieves.js';
import { save, persist } from '../core/save.js';
import { SFX } from '../core/audio.js';
import { fmt } from '../core/format.js';
import { hoardHeight } from '../art/hoard.js';
import { stats, targetFor } from './stats.js';
import { game } from './state.js';

const { W, H, HOARD_X: HX, HOARD_Y: HY, FLOOR_TOP } = VIEW;
const rand = (a, b) => a + Math.random() * (b - a);

let onFinish = () => {};
export const setOnFinish = f => { onFinish = f; };

// 떠오르는 글자
export const text = (x, y, s, c, z = 9, life = 0.9) => {
  if (game.R) game.R.tx.push({ x, y, s, c, z, life, t: 0 });
};

export const moundH = () => hoardHeight(game.R ? game.R.disp : 0);

export const newRound = () => {
  const st = stats();
  game.st = st;
  game.R = {
    t: 0, dur: st.dur, hoard: 0, disp: 0, target: targetFor(save.round, st),
    th: [], coins: [], fx: [], tx: [],
    spawn: 0, combo: 0, comboT: 0,
    ct: Array.from({ length: st.claws }, (_, i) => (-i * st.iv) / st.claws), // 발톱별 타이머(엇갈리게)
    tail: 0, wake: 0, kills: 0, lost: 0,
  };
  game.mode = 'play';
};

// 가중치로 도둑 종류 고르기
const pickType = r => {
  const pool = Object.entries(THIEVES).filter(([, T]) => T.weight > 0 && T.from <= r);
  let x = Math.random() * pool.reduce((a, [, T]) => a + T.weight, 0);
  for (const [k, T] of pool) { x -= T.weight; if (x < 0) return k; }
  return pool[0][0];
};

const spawn = () => {
  const { R, st } = game, r = save.round;
  if (R.th.length >= B.thief.maxOnScreen) return;
  let k = pickType(r);
  if (Math.random() < st.gold) k = 'gold';
  const T = THIEVES[k], side = Math.random() < 0.5 ? -1 : 1;
  const hp = Math.ceil(T.hp * (1 + B.thief.hpGrowth * (r - 1)));
  const t = {
    k, T, side, x: side < 0 ? -8 : W + 8, y: 250 + Math.random() * 190,
    hp, mhp: hp,
    loot: Math.round(T.loot * B.thief.lootGrowth ** (r - 1) * rand(...B.thief.lootJitter)),
    carry: 0, out: false, an: Math.random() * 9, fl: 0, sh: !!T.shield,
    gx: HX + (Math.random() - 0.5) * 40, gy: HY - 6 - Math.random() * 10, dead: false,
  };
  R.th.push(t);
  if (T.jackpot) { text(side < 0 ? 40 : 230, t.y - 14, '황금 도둑!', '#ffd23f', 11); SFX.golden(); }
};

const kill = (t, crit) => {
  const { R, st } = game;
  const mul = 1 + R.combo * st.combo;
  const v = Math.round(t.loot * st.loot * mul) + t.carry;
  R.hoard += v; R.kills++;
  R.combo = R.comboT > 0 ? R.combo + 1 : 1;
  R.comboT = B.combo.window;
  const n = Math.min(16, 3 + Math.floor(v / 6));
  for (let i = 0; i < n; i++) R.coins.push({ x: t.x, y: t.y - 6, vx: (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 70, t: 0, v: 0 });
  text(t.x, t.y - 14, '+' + fmt(v), crit ? '#fff3a0' : '#ffd23f', crit ? 12 : 9);
  if (t.T.jackpot) {
    game.shake = 8; game.slow = 0.35; game.stop = 0.12;
    text(135, 250, '잭팟!', '#fff3a0', 22, 1.4);
    for (let i = 0; i < 30; i++) R.coins.push({ x: t.x, y: t.y, vx: (Math.random() - 0.5) * 200, vy: -80 - Math.random() * 120, t: 0, v: 0 });
    SFX.jackpot();
  }
  R.fx.push({ k: 'poof', x: t.x, y: t.y, t: 0 });
  t.dead = true;
};

const hit = (t, dmg, crit) => {
  if (t.sh) { t.sh = false; t.fl = 0.12; text(t.x, t.y - 14, '막음', '#c0c8d8', 8); SFX.block(); return; }
  t.hp -= dmg; t.fl = 0.12;
  const a = Math.atan2(t.y - game.claw.y, t.x - game.claw.x);
  t.x += Math.cos(a) * 4; t.y += Math.sin(a) * 3;
  if (t.hp <= 0) kill(t, crit);
};

const strike = (x, y) => {
  const { R, st } = game;
  let any = false, cr = false;
  const reach = (st.rad + B.claw.hitPad) ** 2;
  R.th.forEach(t => {
    if (t.dead) return;
    const dx = t.x - x, dy = (t.y - y) * 1.3; // 바닥 원근: 세로를 납작하게
    if (dx * dx + dy * dy < reach) {
      const c = Math.random() < st.crit;
      hit(t, c ? st.dmg * B.claw.critMul : st.dmg, c);
      any = true; if (c) cr = true;
    }
  });
  R.fx.push({ k: 'ring', x, y, t: 0, r: st.rad });
  for (let i = 0; i < 6; i++) R.fx.push({ k: 'dust', x, y, vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 30, t: 0 });
  if (cr) { game.stop = 0.06; game.shake = Math.max(game.shake, 4); text(x, y - 26, '치명타!', '#ff6b5a', 10, 0.6); SFX.crit(); }
  else if (any) SFX.hit();
  else SFX.miss();
};

// 발톱 위치: 0번은 손가락, 나머지는 주위를 돈다
export const clawPos = i => {
  const { claw, st, tm } = game;
  if (i === 0) return claw;
  const a = tm * 1.4 + (i * Math.PI * 2) / (st.claws - 1 || 1);
  return { x: claw.x + Math.cos(a) * B.claw.extraOrbitX, y: claw.y + Math.sin(a) * B.claw.extraOrbitY };
};

const wakeUp = () => {
  const R = game.R;
  game.mode = 'wake'; R.wake = 0;
  // 남은 도둑은 놀라서 훔친 금화를 떨어뜨리고 사라진다
  R.th.forEach(t => { if (!t.dead) { R.hoard += t.carry; R.fx.push({ k: 'poof', x: t.x, y: t.y, t: 0 }); t.dead = true; } });
  text(135, 236, '용이 깨어났다', '#ff6b5a', 14, 1.6);
  SFX.wake(); game.shake = 6;
};

const finish = () => {
  const R = game.R;
  game.mode = 'idle';
  const round = save.round, pass = R.hoard >= R.target;
  const gain = pass ? R.hoard : Math.floor(R.hoard * B.round.failKeep);
  save.wallet += gain;
  if (pass) { save.best = Math.max(save.best, round); save.round = round + 1; }
  else { save.round = 1; save.relics = []; }
  persist();
  pass ? SFX.pass() : SFX.fail();
  onFinish({ pass, round, gain, hoard: R.hoard, target: R.target, kills: R.kills, lost: R.lost });
};

export const update = dt => {
  const R = game.R;
  if (!R || game.mode === 'idle') return;
  if (game.stop > 0) { game.stop -= dt; return; }
  dt *= game.slow;
  game.slow = Math.min(1, game.slow + dt * 1.6);
  const st = game.st, claw = game.claw, playing = game.mode === 'play';
  R.t += dt;
  R.disp += (R.hoard - R.disp) * Math.min(1, dt * 8);
  const f = Math.min(1, dt * B.claw.follow);
  claw.x += (claw.tx - claw.x) * f; claw.y += (claw.ty - claw.y) * f;

  if (playing) {
    const r = save.round;
    R.spawn -= dt;
    if (R.spawn <= 0) { spawn(); R.spawn = Math.max(B.spawn.min, B.spawn.base * B.spawn.perRound ** (r - 1)) * rand(...B.spawn.jitter); }
    R.ct = R.ct.map((c, i) => { c += dt; if (c >= st.iv) { const q = clawPos(i); strike(q.x, q.y); c -= st.iv; } return c; });
    if (st.tail) {
      R.tail += dt;
      if (R.tail >= B.tail.every) {
        R.tail = 0; R.fx.push({ k: 'sweep', t: 0 }); game.shake = 5; SFX.tail();
        R.th.forEach(t => { if (!t.dead) { hit(t, st.dmg, false); t.x += t.side * B.tail.push; } });
      }
    }
    if (R.t >= R.dur) wakeUp();
  }

  if (R.comboT > 0) { R.comboT -= dt; if (R.comboT <= 0) R.combo = 0; }

  // 도둑 이동: 보물산으로 → 금화를 집으면 들어온 쪽으로 도망
  R.th.forEach(t => {
    if (t.dead) return;
    t.an += dt * (t.T.sp / 9);
    t.fl = Math.max(0, t.fl - dt);
    const sp = t.T.sp * st.slow * (t.out ? B.thief.escapeSpeedMul : 1);
    const tx = t.out ? (t.side < 0 ? -14 : W + 14) : t.gx, ty = t.out ? t.y : t.gy;
    const dx = tx - t.x, dy = ty - t.y, d = Math.hypot(dx, dy) || 1;
    t.x += (dx / d) * sp * dt; t.y += (dy / d) * sp * dt;
    if (t.T.zig) t.y += Math.sin(t.an * 1.3) * 22 * dt;
    t.y = Math.max(FLOOR_TOP, Math.min(H - 10, t.y));
    if (!t.out && d < 6) {
      const a = Math.min(R.hoard, Math.ceil(t.loot * B.thief.stealMul * st.steal));
      R.hoard -= a; t.carry = a; t.out = true;
      if (a) text(t.x, t.y - 14, '-' + fmt(a), '#e04858', 8);
    }
    if (t.out && (t.x < -12 || t.x > W + 12)) {
      t.dead = true;
      if (t.carry) { R.lost += t.carry; text(t.side < 0 ? 28 : 242, t.y, '도망 -' + fmt(t.carry), '#e04858', 8); }
    }
  });
  R.th = R.th.filter(t => !t.dead);

  // 금화: 튀어 오른 뒤 보물산 꼭대기로 빨려 들어간다
  const top = HY - moundH();
  R.coins.forEach(c => {
    c.t += dt;
    if (c.t < 0.35) { c.vy += 260 * dt; c.x += c.vx * dt; c.y += c.vy * dt; }
    else {
      c.v += dt * 5;
      const k = Math.min(1, c.v);
      c.x += (HX + (Math.random() - 0.5) * 20 - c.x) * k * 0.25;
      c.y += (top - c.y) * k * 0.25;
      if (Math.abs(c.y - top) < 4) {
        c.done = true;
        if (game.tm - game.lastCoin > 0.035) { game.lastCoin = game.tm; SFX.coin(R.combo); }
      }
    }
  });
  R.coins = R.coins.filter(c => !c.done);

  R.fx.forEach(f => { f.t += dt; if (f.k === 'dust') { f.x += f.vx * dt; f.y += f.vy * dt; } });
  R.fx = R.fx.filter(f => f.t < (f.k === 'sweep' ? 0.4 : 0.35));
  R.tx.forEach(o => { o.t += dt; o.y -= dt * 22; });
  R.tx = R.tx.filter(o => o.t < o.life);

  if (game.mode === 'wake') { R.wake += dt; if (R.wake > 1.8 && !R.coins.length) finish(); }
};
