// 라운드 진행: 도둑 등장·이동·훔치기, 발톱 내려찍기, 이벤트, 보스, 금화 연출, 정산.
import { VIEW, BALANCE as B } from '../config/balance.js';
import { THIEVES } from '../data/thieves.js';
import { save, persist } from '../core/save.js';
import { SFX, musicStop, hurry, intensity } from '../core/audio.js';
import { HAPTIC } from '../core/haptics.js';
import { weekId } from '../core/week.js';
import { emit } from '../core/events.js';
import { dropChance, rollTreasure, TGRADE } from '../data/treasures.js';
import { fmt } from '../core/format.js';
import { hoardHeight } from '../art/hoard.js';
import { stats, targetFor, isBossRound } from './stats.js';
import { clawStage, STAGE_NAME, STAGE_COLOR } from '../data/clawStages.js';
import { game } from './state.js';

const { W, H, HOARD_X: HX, HOARD_Y: HY, FLOOR_TOP } = VIEW;
const rand = (a, b) => a + Math.random() * (b - a);

// 발톱 단계(공격력 기준): 0 기본 · 1 달아오름 · 2 불꽃 · 3 마력. 그림·소리·흔들림이 같이 커진다.
export const clawTier = st => (st.dmg >= 13 ? 3 : st.dmg >= 8 ? 2 : st.dmg >= 4 ? 1 : 0);
const ROCK = ['#3a2852', '#55407a', '#6e5698', '#2a1c3c', '#8a72b0'];

let onFinish = () => {};
export const setOnFinish = f => { onFinish = f; };

// 떠오르는 글자
export const text = (x, y, s, c, z = 9, life = 0.9) => {
  if (game.R) game.R.tx.push({ x, y, s, c, z, life, t: 0 });
};

// 보물산 높이(판정 좌표 270 기준). 그림은 480 기준이라 환산한다.
export const moundH = () => hoardHeight(game.R ? game.R.disp : 0) * (VIEW.W / 480);

const planEvents = (r, dur) => {
  const ev = [], E = B.events;
  if (r >= E.toss.from && Math.random() < E.toss.chance) ev.push({ k: 'toss', at: rand(0.3, 0.7) * dur, done: false });
  if (r >= E.talk.from && Math.random() < E.talk.chance) {
    let at = rand(0.2, 0.75) * dur;
    if (ev[0] && Math.abs(ev[0].at - at) < 10) at = (ev[0].at + dur * 0.35) % (dur * 0.8) + dur * 0.1;
    ev.push({ k: 'talk', at, done: false });
  }
  return ev;
};

export const newRound = () => {
  const st = stats(), r = save.round;
  game.st = st;
  game.R = {
    t: 0, dur: st.dur, hoard: 0, disp: 0, target: targetFor(r, st),
    th: [], coins: [], fx: [], tx: [],
    spawn: 0.4, combo: 0, comboT: 0, maxCombo: 0,
    ct: Array.from({ length: st.claws }, (_, i) => (-i * st.iv) / st.claws), // 발톱별 타이머(엇갈리게)
    tail: 0, wake: 0, kills: 0, lost: 0,
    boss: isBossRound(r) ? { spawned: false, leader: null } : null,
    events: planEvents(r, st.dur),
    speed: 1, goldMul: 1, talkT: 0, toss: null,
    first: save.best === 0 && r === 1 && !save.seenFirst,
    wingT: 0, echoT: -1, breath: 0, roarT: 0, found: [],
  };
  game.R.hoard = game.R.disp = Math.round(game.R.target * st.startGold);
  if (save.summonGolden) { save.summonGolden = false; game.R.summon = 1.2; }
  // 이번 라운드에 처음 풀리는 도둑이 있으면 예고
  const fresh = Object.entries(THIEVES).filter(([k, T]) => T.from === r && T.weight > 0 && !(save.seenThieves || {})[k]);
  if (fresh.length) game.R.teaser = 1.4;
  const stg = clawStage(st.dmg);
  if (stg > (save.seenStage || 0)) { save.seenStage = stg; game.R.stageUp = stg; }
  game.mode = 'play'; hurry(false); intensity(0); game.paused = false;
};

// 가중치로 도둑 종류 고르기
const pickType = r => {
  // 이번 라운드에 막 풀린 도둑을 아직 못 봤으면 3초 뒤 먼저 보여 준다
  const fresh = Object.entries(THIEVES).find(([k, T]) => T.from === r && T.weight > 0 && !(save.seenThieves || {})[k]);
  if (fresh && game.R.t > 3) return fresh[0];
  const pool = Object.entries(THIEVES).filter(([, T]) => T.weight > 0 && T.from <= r);
  let x = Math.random() * pool.reduce((a, [, T]) => a + T.weight, 0);
  for (const [k, T] of pool) { x -= T.weight; if (x < 0) return k; }
  return pool[0][0];
};

const makeThief = (k, opt = {}) => {
  const r = save.round, T = THIEVES[k], side = opt.side ?? (Math.random() < 0.5 ? -1 : 1);
  let hp = Math.max(1, Math.round(T.hp * B.thief.hpGrowth ** (r - 1)));
  let loot = T.loot * B.thief.lootGrowth ** (r - 1) * rand(...B.thief.lootJitter);
  if (T.boss) {
    const n = Math.floor(r / B.boss.every) - 1;
    hp = Math.ceil(T.hp * B.boss.hpGrowth ** n);
    loot = T.loot * B.boss.lootGrowth ** n * B.thief.lootGrowth ** (r - 1) * 0.25;
  }
  const t = {
    k, T, side, x: side < 0 ? -10 : W + 10, y: opt.y ?? 250 + Math.random() * 190,
    hp, mhp: hp, loot: Math.round(loot * (opt.lootMul || 1)),
    carry: 0, out: false, an: Math.random() * 9, fl: 0, sh: !!T.shield,
    // 자기가 들어온 쪽 보물산 가장자리에서 훔친다. 산이 클수록 양쪽이 멀어진다.
    gx: HX + side * rand(B.thief.grabInner, B.thief.grabInner + moundH() * B.thief.grabSpread), gy: HY - 4 - Math.random() * 14, dead: false,
    ph: Math.random() * 2, hidden: false, stab: 0, dodgeCd: 0, healT: 1 + Math.random(),
  };
  if (T.drop) {
    // 천장 거미: 보물산 양옆 위에서 실을 타고 내려온다
    t.x = HX + side * rand(40, 110); t.y = FLOOR_TOP - 34; t.dropTo = rand(262, 330); t.dropping = true;
    t.gx = HX + side * rand(B.thief.grabInner, B.thief.grabInner + moundH() * B.thief.grabSpread);
  }
  if (opt.x != null) t.x = opt.x;
  if (T.boss) { t.gx = HX + (opt.ox || 0); t.gy = B.boss.stabY + Math.abs(opt.ox || 0) * 0.2; }
  game.R.th.push(t);
  return t;
};

const spawn = () => {
  const { R, st } = game, r = save.round;
  if (R.th.length >= B.thief.maxOnScreen) return;
  let k = pickType(r);
  if (Math.random() < st.gold) k = 'gold';
  if (R.first) { R.first = false; save.seenFirst = true; makeThief('gob', { side: -1, y: 380, lootMul: B.firstThiefLootMul }); return; }
  const t = makeThief(k);
  const seen = save.seenThieves || (save.seenThieves = {});
  if (!seen[k] && save.round > 1) {
    seen[k] = 1;
    text(135, 140, '새 도둑 등장! ' + t.T.name, '#fff3a0', 12, 2.6);
    text(135, 156, t.T.d, '#d8c8a8', 8, 2.6);
    game.slow = 0.35; SFX.relic(); t.spot = 2.4;
  } else seen[k] = 1;
  if (t.T.jackpot) { text(t.side < 0 ? 40 : 230, t.y - 14, '황금 도둑!', '#ffd23f', 11); SFX.golden(); }
};

const spawnBoss = () => {
  const R = game.R;
  R.boss.spawned = true;
  R.boss.leader = makeThief('hero', { side: -1, y: 300, ox: 0 });
  for (let i = 0; i < B.boss.squires; i++) makeThief('squire', { side: i % 2 ? 1 : -1, y: 330 + i * 20, ox: i % 2 ? 26 : -26 });
  text(135, 150, '용사 파티 습격!', '#ff6b5a', 16, 1.6);
  text(135, 168, '용을 찌르기 전에 막아라', '#d8c8a8', 9, 1.6);
  SFX.wake(); game.shake = 6;
};

export const comboMul = () => 1 + Math.min(game.R.combo, game.st.comboCap) * game.st.combo;

// 금화 배율: 이벤트·유물
const goldMulNow = () => {
  const { R, st } = game;
  let m = R.goldMul;
  if (st.dawn && R.t < 8) m *= 2;
  if (st.dusk && R.dur - R.t < 8) m *= 2;
  return m;
};

const burst = (x, y, n, spread = 90) => {
  for (let i = 0; i < n; i++) game.R.coins.push({ x, y: y - 6, vx: (Math.random() - 0.5) * spread, vy: -60 - Math.random() * (spread * 0.8), t: 0, v: 0 });
};

// 폭탄 고블린 폭발: 주변 도둑에게 큰 피해(연쇄 폭발 가능)
const BOOM_R = 38;
const explode = (x, y) => {
  const { R, st } = game;
  R.fx.push({ k: 'boom', x, y, t: 0 });
  for (let i = 0; i < 14; i++) R.fx.push({ k: 'rock', x, y, vx: rand(-1, 1) * 140, vy: -rand(60, 170), t: 0, c: ['#ffb060', '#ff6a30', '#ffe27a', '#55407a'][i % 4], s: 2 });
  game.shake = Math.max(game.shake, 8); game.kick = Math.max(game.kick, 4); SFX.boom();
  text(x, y - 22, '펑!', '#ffb060', 14, 0.7);
  R.th.forEach(o => { if (!o.dead && Math.hypot(o.x - x, (o.y - y) * 1.3) < BOOM_R) { o.hidden = false; hit(o, st.dmg * 3 + 2, false, 10); } });
};

const kill = (t, crit) => {
  const { R, st } = game;
  const mul = comboMul() * goldMulNow();
  let v = t.loot * st.loot * mul * (t.T.jackpot ? st.jackpotMul : 1) * (t.T.boss ? st.trophy : 1);
  if (crit && st.fang) v *= 1 + st.fang;
  if (st.feast && R.combo >= B.tech.feastCombo) v *= B.tech.feastMul;
  let lucky = st.windfall && Math.random() < 0.1;
  if (lucky) v *= 4;
  v = Math.round(v) + t.carry;
  R.hoard += v; R.kills++;
  R.combo = R.comboT > 0 ? R.combo + 1 : 1;
  R.maxCombo = Math.max(R.maxCombo, R.combo);
  const tier = B.combo.tiers.indexOf(R.combo);
  if (tier >= 0) {
    text(135, 300, `${R.combo} 콤보!`, ['#ffd23f', '#fff3a0', '#ff9a3c', '#ff5a3c'][tier], 14 + tier * 4, 1.1);
    R.fx.push({ k: 'tierflash', t: 0, tier });
    game.shake = Math.max(game.shake, 2 + tier * 2);
    SFX.comboTier(tier);
  }
  R.comboT = st.comboWindow;
  if (st.breath) R.breath = Math.min(B.tech.breathMax, R.breath + st.breathFill);
  burst(t.x, t.y, Math.min(16, 3 + Math.floor(v / 6)));
  text(t.x, t.y - 14, '+' + fmt(v), crit ? '#fff3a0' : '#ffd23f', crit ? 12 : 9);
  if (lucky) text(t.x, t.y - 26, '횡재!', '#7dff8a', 10);
  if (t.T.jackpot || t.T.leader) {
    game.shake = 8; game.slow = 0.35; game.stop = 0.12;
    text(135, 290, t.T.leader ? '용사 격파!' : '잭팟!', '#fff3a0', 22, 1.4);
    burst(t.x, t.y + 6, 30, 200);
    R.fx.push({ k: 'goldflash', t: 0 });
    for (let i = 0; i < 40; i++) R.coins.push({ x: Math.random() * W, y: -10 - Math.random() * 80, vx: 0, vy: 40 + Math.random() * 80, t: 0, v: 0, rain: true });
    SFX.jackpot(); HAPTIC.jackpot();
  }
  R.fx.push({ k: 'poof', x: t.x, y: t.y, t: 0 });
  t.dead = true;
  if (t.T.bomb) explode(t.x, t.y);
  if (t.T.split) for (let i = 0; i < t.T.split; i++) { const m = makeThief('slimeS', { side: t.side, x: t.x + (i ? 8 : -8), y: t.y + (i ? 6 : -6) }); m.out = t.out; m.stun = 0.35; }
  if (t.T.time && (R.timeAdd || 0) < 6) { R.timeAdd = (R.timeAdd || 0) + t.T.time; R.dur += t.T.time; text(t.x, t.y - 26, `잠 +${t.T.time}초`, '#8fe8ff', 11, 1); SFX.golden(); }
  { const a = Math.atan2(t.y - game.claw.y, t.x - game.claw.x), big = t.T.boss || t.T.jackpot ? 1.4 : 1;
    R.fx.push({ k: 'corpse', s: t.T.spr, x: t.x, y: t.y, vx: (Math.cos(a) * 90 + rand(-30, 30)) * big, vy: -rand(110, 170) * big, r: 0, vr: rand(8, 16) * (Math.cos(a) < 0 ? -1 : 1), t: 0, crit }); }
  t.dead = true;
  emit('kill', t);
  // 보물 발견
  if (Math.random() < dropChance(t) * (t.T.treasureMul || 1)) {
    const tr = rollTreasure(), own = save.treasures || (save.treasures = {});
    const isNew = !own[tr.id];
    own[tr.id] = (own[tr.id] || 0) + 1;
    R.found.push(tr.id);
    text(t.x, t.y - 34, `${isNew ? '새 보물! ' : ''}${tr.n}`, TGRADE[tr.g].c, isNew ? 11 : 9, 1.6);
    if (isNew) { game.slow = 0.5; SFX.golden(); }
  }
};

// 지금 맞출 수 있는가(숨은 땅굴·그림자는 무적, 혜안이면 보임)
const hittable = t => game.st.reveal || !t.hidden;

const hit = (t, dmg, crit, push = 4) => {
  if (!hittable(t)) return false;
  if (t.sh && !game.st.pierce && !(Math.random() < game.st.crush)) { t.sh = false; t.fl = 0.12; text(t.x, t.y - 14, '막음', '#c0c8d8', 8); SFX.block(); return true; }
  const R = game.R;
  if (t.sh) { for (let i = 0; i < 7; i++) R.fx.push({ k: 'shard', x: t.x, y: t.y - 12, vx: rand(-70, 70), vy: rand(-90, -20), t: 0 }); SFX.shatter(); }
  t.sh = false;
  if (t.T.armor && !game.st.pierce && !(Math.random() < game.st.crush)) { dmg = 1; if (Math.random() < 0.3) text(t.x, t.y - 22, '단단함', '#c0c8d8', 7, 0.5); }
  R.fx.push({ k: 'spark', x: t.x + rand(-3, 3), y: t.y - 10 + rand(-3, 3), t: 0, c: crit });
  if (t.T.boss) { dmg *= game.st.bossMul; push = 1.5; }
  t.hp -= dmg; t.fl = 0.12;
  const a = Math.atan2(t.y - game.claw.y, t.x - game.claw.x);
  t.x += Math.cos(a) * push; t.y += Math.sin(a) * push * 0.75;
  if (!t.T.boss && t.mhp > 1 && t.hp > 0) text(t.x + rand(-4, 4), t.y - 20, String(Math.round(dmg)), crit ? '#fff3a0' : '#f3e9d2', crit ? 9 : 7, 0.4);
  if (t.T.boss && t.hp > 0) text(t.x + (Math.random() - 0.5) * 10, t.y - 22, String(dmg), crit ? '#fff3a0' : '#f3e9d2', crit ? 11 : 8, 0.5);
  if (t.hp <= 0) kill(t, crit);
  return true;
};

const strike = (x, y) => {
  const { R, st } = game;
  let any = false, cr = false;
  const reach = (st.rad + B.claw.hitPad) ** 2, crits = [];
  const outer = st.splash ? (st.rad * (1 + B.tech.splashPerLv * st.splash) + B.claw.hitPad) ** 2 : 0;
  R.th.forEach(t => {
    if (t.dead || !t.T.dodge || t.dodgeCd > 0 || t.stun > 0) return;
    const dx = t.x - x, dy = (t.y - y) * 1.3;
    if (dx * dx + dy * dy < reach && Math.random() < t.T.dodge) {
      R.fx.push({ k: 'smoke', x: t.x, y: t.y, t: 0 });
      const dir = dx >= 0 ? 1 : -1;
      t.x = Math.max(6, Math.min(W - 6, t.x + dir * (st.rad + 16))); t.dodgeCd = 1.8;
      R.fx.push({ k: 'smoke', x: t.x, y: t.y, t: 0 });
      text(t.x, t.y - 20, '휙', '#c9b8ff', 9, 0.5); SFX.whoosh();
    }
  });
  R.th.forEach(t => {
    if (t.dead) return;
    const dx = t.x - x, dy = (t.y - y) * 1.3; // 바닥 원근: 세로를 납작하게
    const d2 = dx * dx + dy * dy;
    if (d2 < reach) {
      const c = Math.random() < st.crit;
      if (hit(t, Math.round(c ? st.dmg * st.critMul : st.dmg), c)) { any = true; if (c) { cr = true; crits.push(t); } }
    } else if (d2 < outer) {
      if (hit(t, Math.max(1, Math.round(st.dmg * B.tech.splashDmg)), false, 2)) any = true;
    }
  });
  // 연쇄 번개: 치명타 지점에서 가까운 도둑 2명에게 튄다
  if (st.chain && crits.length) {
    const from = crits[0];
    R.th.filter(t => !t.dead && hittable(t) && Math.hypot(t.x - from.x, t.y - from.y) < 60)
      .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))
      .slice(0, 2).forEach(t => { R.fx.push({ k: 'bolt', x: from.x, y: from.y, x2: t.x, y2: t.y, t: 0 }); hit(t, st.dmg * 2, false); });
  }
  // 타격 연출: 섬광 + 충격파 + 균열 + 튀는 돌조각 + 화면 쿵. 발톱 단계가 높을수록 커진다.
  const tier = clawTier(st);
  R.fx.push({ k: 'ring', x, y, t: 0, r: st.rad, tier });
  R.fx.push({ k: 'impact', x, y, t: 0, r: st.rad, tier, cr });
  const nRock = 5 + tier * 3 + (cr ? 6 : 0) + (any ? 2 : 0);
  for (let i = 0; i < nRock; i++) R.fx.push({ k: 'rock', x: x + rand(-0.4, 0.4) * st.rad, y: y + rand(-0.2, 0.2) * st.rad, vx: rand(-1, 1) * (70 + tier * 18), vy: -rand(40, 95 + tier * 15), t: 0, c: ROCK[i % ROCK.length], s: Math.random() < 0.35 ? 2 : 1 });
  if (tier >= 1) for (let i = 0; i < tier * 3; i++) R.fx.push({ k: 'ember', x: x + rand(-0.5, 0.5) * st.rad, y, vx: rand(-25, 25), vy: -rand(30, 70), t: 0, tier });
  game.kick = Math.max(game.kick || 0, cr ? 5 : any ? 2.6 + tier * 0.5 : 1.4);
  game.shake = Math.max(game.shake, cr ? 6 : any ? 2.2 + tier * 0.6 : 0.8);
  // 히트스톱: 맞혔을 때 아주 짧게 멈춘다(연타로 느려지지 않게 0.2초에 한 번만)
  if (any && game.tm - (game.lastStop || 0) > 0.2) { game.stop = Math.max(game.stop, cr ? 0.07 : 0.035); game.lastStop = game.tm; }
  SFX.slam(tier, cr ? 'crit' : any ? 'hit' : 'miss');
  if (cr) { text(x, y - 26, '치명타!', '#ff6b5a', 10, 0.6); HAPTIC.crit(); R.fx.push({ k: 'flash', t: 0 }); emit('crit'); }
  else if (any) HAPTIC.hit();
};

// 발톱 위치: 0번은 손가락, 나머지는 주위를 돈다
export const clawPos = i => {
  const { claw, st, tm } = game;
  if (i === 0) return claw;
  const a = tm * 1.4 + (i * Math.PI * 2) / (st.claws - 1 || 1);
  return { x: claw.x + Math.cos(a) * B.claw.extraOrbitX, y: claw.y + Math.sin(a) * B.claw.extraOrbitY };
};

// ---- 이벤트 ----
const startEvent = e => {
  const R = game.R;
  if (e.k === 'toss') {
    // 도둑이 더 많은 쪽을 노린다
    const left = R.th.filter(t => t.x < HX).length, right = R.th.length - left;
    R.toss = { side: left >= right ? -1 : 1, t: 0, fired: false };
    text(135, 286, '용이 뒤척인다…', '#ffb060', 12, 1.2);
    SFX.tail();
  } else if (e.k === 'talk') {
    R.talkT = B.events.talk.dur; R.speed = B.events.talk.speed; R.goldMul = B.events.talk.goldMul;
    text(135, 286, '잠꼬대… 금화 2배!', '#fff3a0', 12, 1.4);
    SFX.golden();
  }
};

const updateEvents = dt => {
  const R = game.R;
  R.events.forEach(e => { if (!e.done && R.t >= e.at) { e.done = true; startEvent(e); } });
  if (R.talkT > 0) { R.talkT -= dt; if (R.talkT <= 0) { R.speed = 1; R.goldMul = 1; } }
  if (R.toss) {
    R.toss.t += dt;
    if (!R.toss.fired && R.toss.t >= B.events.toss.warn) {
      R.toss.fired = true;
      game.shake = 9; game.stop = 0.08;
      SFX.crit(); SFX.wake();
      const s = R.toss.side;
      R.th.forEach(t => {
        if (t.dead || (t.x - HX) * s < 0) return;
        if (t.T.boss) { t.hp -= Math.ceil(t.mhp * 0.15); t.fl = 0.2; if (t.hp <= 0) kill(t, true); }
        else { t.hidden = false; t.sh = false; t.hp = 0; kill(t, true); }
      });
    }
    if (R.toss.t > B.events.toss.warn + 0.6) R.toss = null;
  }
};

const wakeUp = () => {
  const R = game.R;
  game.mode = 'wake'; R.wake = 0; R.speed = 1; R.goldMul = 1; R.talkT = 0; R.toss = null;
  // 남은 도둑은 놀라서 훔친 금화를 떨어뜨리고 사라진다
  R.th.forEach(t => { if (!t.dead) { R.hoard += t.carry; R.fx.push({ k: 'poof', x: t.x, y: t.y, t: 0 }); t.dead = true; } });
  text(135, 286, '용이 깨어났다', '#ff6b5a', 14, 1.6);
  intensity(0); musicStop(0.35); SFX.dragonRoar(1);
  game.shake = 10; game.kick = 6; R.quake = 1.4;
  R.fx.push({ k: 'roar', t: 0 }); R.fx.push({ k: 'wakeflash', t: 0 });
};

const finish = () => {
  const R = game.R;
  game.mode = 'idle';
  const st = game.st, round = save.round, pass = R.hoard >= R.target;
  let gain, bonus = 0, saved = false, newWeekBest = false, prevRelics = null;
  save.playMs = (save.playMs || 0) + R.dur * 1000;
  if (pass) {
    const excess = R.hoard - R.target;
    bonus = Math.round(R.hoard * st.settle + excess * st.hoarder + Math.min(save.wallet * st.interest, R.hoard));
    gain = R.hoard + bonus;
    save.best = Math.max(save.best, round); save.round = round + 1;
    const w = weekId(), prevWeek = save.weekBest?.[w] || 0;
    if (round > prevWeek) { save.weekBest = { [w]: round }; newWeekBest = true; }
  } else {
    gain = Math.floor(R.hoard * st.failKeep);
    if (st.heart2 && !save.heart2Used) { save.heart2Used = true; saved = true; }  // 두 번째 심장: 같은 라운드 재도전
    else { prevRelics = save.relics; save.round = 1; save.relics = []; save.heart2Used = false; }
  }
  save.wallet += gain;
  persist();
  pass ? SFX.pass() : SFX.fail();
  if (pass) HAPTIC.pass();
  emit('combo', R.maxCombo); if (pass) emit('pass', round);
  onFinish({ pass, saved, bonus, newWeekBest, prevRelics, found: R.found, round, gain, hoard: R.hoard, target: R.target, kills: R.kills, lost: R.lost, maxCombo: R.maxCombo, bossDown: R.boss && R.boss.leader && R.boss.leader.dead && R.boss.leader.hp <= 0 });
};

// ---- 도둑 이동 ----
const moveThief = (t, dt) => {
  const { R, st } = game;
  t.an += dt * (t.T.sp / 9);
  t.fl = Math.max(0, t.fl - dt);
  t.ph += dt;
  if (t.stun > 0) { t.stun -= dt; return; }
  if (t.dodgeCd > 0) t.dodgeCd -= dt;
  if (t.dropping) { t.y += 75 * dt; if (t.y >= t.dropTo) t.dropping = false; return; }
  if (t.T.healer) {
    t.healT -= dt;
    if (t.healT <= 0) {
      t.healT = 3;
      const near = R.th.filter(o => o !== t && !o.dead && !o.sh && !o.T.boss && Math.hypot(o.x - t.x, o.y - t.y) < 75)
        .sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y)).slice(0, 3);
      if (near.length) {
        R.fx.push({ k: 'heal', x: t.x, y: t.y, t: 0 });
        near.forEach(o => { o.sh = true; R.fx.push({ k: 'bolt', x: t.x, y: t.y, x2: o.x, y2: o.y, t: 0, c: 'heal' }); });
        text(t.x, t.y - 24, '보호막!', '#8fffc0', 8, 0.7); SFX.block();
      }
    }
  }
  // 땅굴: 위로 나왔다(up) 숨었다(down) 반복. 화면 밖에선 항상 보임.
  if (t.T.burrow) {
    const down = B.burrow.down * (1 - st.hideCut), cyc = B.burrow.up + down, p = t.ph % cyc;
    t.hidden = p > B.burrow.up && t.x > 4 && t.x < W - 4;
  }
  if (t.T.shadow) {
    const cyc = B.shadow.show + B.shadow.hide * (1 - st.hideCut), p = t.ph % cyc;
    t.hidden = p > B.shadow.show;
  }
  let sp = t.T.sp * st.slow * (t.out ? B.thief.escapeSpeedMul : 1) * (t.hidden && t.T.burrow ? B.burrow.speedMul : 1);

  if (t.T.boss) {
    // 용사 파티: 용 앞까지 올라와서 찌른다
    const dx = t.gx - t.x, dy = t.gy - t.y, d = Math.hypot(dx, dy) || 1;
    if (d > 3) { t.x += (dx / d) * sp * dt; t.y += (dy / d) * sp * dt; }
    else if (t.T.leader) {
      t.stab += dt;
      if (t.stab >= B.boss.stabEvery) {
        t.stab = 0;
        const g = B.boss.stabGauge;
        R.t = Math.min(R.dur - 0.5, R.t + g);
        R.fx.push({ k: 'stab', x: t.x, y: t.y - 14, t: 0 });
        text(t.x, t.y - 26, `찌르기! 잠 -${g}초`, '#ff6b5a', 9, 0.9);
        game.shake = Math.max(game.shake, 5); SFX.crit();
      }
    }
    t.y = Math.max(FLOOR_TOP - 4, Math.min(H - 10, t.y));
    return;
  }

  const tx = t.out ? (t.side < 0 ? -14 : W + 14) : t.gx, ty = t.out ? t.y : t.gy;
  const dx = tx - t.x, dy = ty - t.y, d = Math.hypot(dx, dy) || 1;
  t.x += (dx / d) * sp * dt; t.y += (dy / d) * sp * dt;
  if (t.T.zig) t.y += Math.sin(t.an * 1.3) * 22 * dt;
  t.y = Math.max(FLOOR_TOP, Math.min(H - 10, t.y));
  if (!t.out && d < 6 && t.T.bomb) {
    // 폭탄이 보물산에서 터진다: 금화가 사방으로 날아가 사라진다
    const a = Math.min(R.hoard, Math.ceil(t.loot * B.thief.stealMul * 2 * st.steal));
    R.hoard -= a; R.lost += a; t.dead = true;
    R.fx.push({ k: 'boom', x: t.x, y: t.y, t: 0 });
    for (let i = 0; i < 18; i++) R.fx.push({ k: 'rock', x: t.x, y: t.y - 6, vx: rand(-1, 1) * 160, vy: -rand(80, 200), t: 0, c: '#ffd23f', s: 2 });
    text(t.x, t.y - 18, '펑! -' + fmt(a), '#e04858', 10, 1); game.shake = Math.max(game.shake, 7); SFX.boom();
    return;
  }
  if (!t.out && d < 6) {
    const a = Math.min(R.hoard, Math.ceil(t.loot * B.thief.stealMul * (t.T.steal || 1) * st.steal));
    R.hoard -= a; t.carry = a; t.out = true;
    if (a) text(t.x, t.y - 14, '-' + fmt(a), '#e04858', 8);
  }
  if (t.out && (t.x < -12 || t.x > W + 12)) {
    t.dead = true;
    if (t.carry) {
      let lost = t.carry;
      if (st.thorn) { const back = Math.floor(lost * st.thorn); R.hoard += back; lost -= back; }
      R.lost += lost;
      text(t.side < 0 ? 28 : 242, t.y, '도망 -' + fmt(lost), '#e04858', 8);
    }
  }
};

// 공격 주기(똬리: 마지막 10초 빨라짐)
export const clawInterval = () => {
  const { R, st } = game;
  return st.iv * (st.coil && R.dur - R.t < B.tech.coilLast ? B.tech.coilMul : 1);
};

// 도둑이 가장 많이 몰린 지점 n곳
const hotSpots = n => {
  const { R, st } = game, r2 = (st.rad + 6) ** 2, out = [];
  const ts = R.th.filter(t => !t.dead && hittable(t) && t.x > 0 && t.x < W);
  const used = new Set();
  for (let k = 0; k < n; k++) {
    let best = null, bs = 0;
    ts.forEach(c => {
      if (used.has(c)) return;
      let sc = 0;
      ts.forEach(t => { const dx = t.x - c.x, dy = (t.y - c.y) * 1.3; if (!used.has(t) && dx * dx + dy * dy < r2) sc++; });
      if (sc > bs) { bs = sc; best = c; }
    });
    if (!best) break;
    out.push({ x: best.x, y: best.y });
    ts.forEach(t => { const dx = t.x - best.x, dy = (t.y - best.y) * 1.3; if (dx * dx + dy * dy < r2) used.add(t); });
  }
  return out;
};

const wingBeat = () => {
  const { R, st } = game, T = B.tech;
  const d = Math.round(st.dmg * T.wingDmgMul + st.wingDmg);
  hotSpots(T.wingSpots).forEach(p => {
    R.th.forEach(t => { if (!t.dead) { const dx = t.x - p.x, dy = (t.y - p.y) * 1.3; if (dx * dx + dy * dy < (st.rad + 8) ** 2) hit(t, d, false, 6); } });
    R.fx.push({ k: 'gust', x: p.x, y: p.y, r: st.rad + 8, t: 0 });
  });
  game.shake = Math.max(game.shake, 4); SFX.tail();
};

const breathFire = () => {
  const { R, st, claw } = game, T = B.tech;
  R.breath = 0;
  const y = claw.y, d = Math.round(st.dmg * T.breathDmgMul * st.breathMul);
  R.fx.push({ k: 'breath', y, t: 0 });
  R.th.forEach(t => { if (!t.dead && Math.abs(t.y - y) < T.breathBand + 6) { t.hidden = false; hit(t, d, true, 3); } });
  text(135, y - 18, '용의 숨결!', '#ffb060', 14, 1);
  game.shake = 8; game.stop = 0.05; SFX.wake(); SFX.crit();
};

const roar = () => {
  const { R, st } = game;
  R.th.forEach(t => { if (!t.dead) t.stun = st.roarLen; });
  R.fx.push({ k: 'roar', t: 0 });
  text(135, 286, '포효!', '#ff6b5a', 14, 0.9);
  game.shake = 6; SFX.roar();
};

const updateTech = dt => {
  const { R, st } = game;
  if (st.wing) {
    R.wingT += dt;
    if (R.wingT >= st.wingEvery) { R.wingT = 0; wingBeat(); if (st.echo) R.echoT = 0.45; }
    if (R.echoT > 0) { R.echoT -= dt; if (R.echoT <= 0) wingBeat(); }
  }
  if (st.breath && R.breath >= B.tech.breathMax) breathFire();
  if (st.roar) { R.roarT += dt; if (R.roarT >= B.tech.roarEvery) { R.roarT = 0; roar(); } }
};

export const update = dt => {
  const R = game.R;
  if (!R || game.mode === 'idle' || game.paused) return;
  if (game.stop > 0) { game.stop -= dt; return; }
  dt *= game.slow;
  game.slow = Math.min(1, game.slow + dt * 1.6);
  const st = game.st, claw = game.claw, playing = game.mode === 'play';
  R.t += dt * (playing ? R.speed : 1);
  R.disp += (R.hoard - R.disp) * Math.min(1, dt * 8);
  const f = Math.min(1, dt * st.follow);
  claw.x += (claw.tx - claw.x) * f; claw.y += (claw.ty - claw.y) * f;

  if (playing) {
    const r = save.round;
    R.spawn -= dt;
    if (R.spawn <= 0) {
      spawn();
      R.spawn = Math.max(B.spawn.min, B.spawn.base * B.spawn.perRound ** (r - 1)) * rand(...B.spawn.jitter) / (R.boss ? B.boss.spawnRateMul : 1);
    }
    if (R.boss && !R.boss.spawned && R.t >= B.boss.spawnAt) spawnBoss();
    if (R.summon && R.t >= R.summon) { R.summon = 0; const g = makeThief('gold'); text(g.side < 0 ? 40 : 230, g.y - 14, '소환된 황금 도둑!', '#ffd23f', 11); SFX.golden(); }
    const iv = clawInterval();
    R.ct = R.ct.map((c, i) => { c += dt; if (c >= iv) { const q = clawPos(i); strike(q.x, q.y); c -= iv; } return c; });
    if (st.tail) {
      R.tail += dt;
      if (R.tail >= st.tailEvery) {
        R.tail = 0; R.fx.push({ k: 'sweep', t: 0 }); game.shake = 5; SFX.tail();
        R.th.forEach(t => {
          if (t.dead) return;
          const c = st.spike && Math.random() < st.crit;
          if (hit(t, Math.round((st.dmg + st.tailDmg) * (c ? st.critMul : 1)), c, 0)) t.x += t.side * B.tail.push;
        });
      }
    }
    updateTech(dt);
    updateEvents(dt);
    if (!R.hurry && R.dur - R.t < 6) { R.hurry = true; hurry(true); }
    { const left = Math.ceil((R.dur - R.t) / R.speed); if (left <= 5 && left >= 1 && left !== R.beat) { R.beat = left; SFX.heart(5 - left); if (left <= 3) { text(135, 120, String(left), '#ff6b5a', 30, 0.8); game.shake = Math.max(game.shake, 2 + (3 - left)); } } }
    intensity(R.combo >= 25 ? 2 : R.combo >= 10 ? 1 : 0);
    if (R.teaser && R.t > R.teaser) { R.teaser = 0; text(135, 140, '새로운 도둑이 냄새를 맡았다…', '#c9b8ff', 10, 1.8); SFX.whoosh(); }
    if (R.stageUp && R.t > 0.6) { text(135, 312, `발톱 진화: ${STAGE_NAME[R.stageUp]}!`, STAGE_COLOR[R.stageUp], 13, 1.8); R.stageUp = 0; game.shake = 4; SFX.relic(); }
    if (R.t >= R.dur) wakeUp();
  }

  if (R.comboT > 0) { R.comboT -= dt; if (R.comboT <= 0) R.combo = 0; }

  R.th.forEach(t => { if (!t.dead) moveThief(t, dt); });
  R.th = R.th.filter(t => !t.dead);

  // 금화: 튀어 오른 뒤 보물산 꼭대기로 빨려 들어간다
  const top = HY - moundH();
  R.coins.forEach(c => {
    c.t += dt;
    if (c.t < (c.rain ? 0.9 : 0.35)) { c.vy += (c.rain ? 120 : 260) * dt; c.x += c.vx * dt; c.y += c.vy * dt; }
    else {
      c.v += dt * 5;
      const k = Math.min(1, c.v);
      c.x += (HX + (Math.random() - 0.5) * 20 - c.x) * k * 0.25;
      c.y += (top - c.y) * k * 0.25;
      if (Math.abs(c.y - top) < 4 || c.t > 3) {
        c.done = true;
        R.bump = Math.min(1, (R.bump || 0) + 0.12);
        if (game.tm - game.lastCoin > 0.035) { game.lastCoin = game.tm; SFX.coin(R.combo); }
      }
    }
  });
  if (R.coins.length > 400) R.coins.splice(0, R.coins.length - 400);
  R.coins = R.coins.filter(c => !c.done);

  R.bump = Math.max(0, (R.bump || 0) - dt * 4);
  R.fx.forEach(f => {
    f.t += dt;
    if (f.k === 'corpse') { f.vy += 520 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.r += f.vr * dt; return; }
    if (f.k === 'dust' || f.k === 'ember') { f.x += f.vx * dt; f.y += f.vy * dt; }
    else if (f.k === 'rock' || f.k === 'shard') { f.vy += 380 * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
  });
  const LIFE = { boom: 0.45, smoke: 0.35, heal: 0.5, corpse: 0.7, ring: 0.6, impact: 0.16, rock: 0.5, shard: 0.5, spark: 0.16, ember: 0.7, wakeflash: 1.2, sweep: 0.4, goldflash: 0.9, tierflash: 0.5, flash: 0.12, breath: 0.5, roar: 0.6 };
  R.fx = R.fx.filter(f => f.t < (LIFE[f.k] || 0.35));
  R.tx.forEach(o => { o.t += dt; o.y -= dt * 22; });
  R.tx = R.tx.filter(o => o.t < o.life);

  if (game.mode === 'wake') { if (R.wake < (R.quake || 0)) game.shake = Math.max(game.shake, 6 * (1 - R.wake / R.quake)); R.wake += dt; if (R.wake > 2.2 && !R.coins.length) finish(); }
};

// 개발용: 원하는 도둑 바로 소환
export const debugSpawn = (k, opt) => makeThief(k, opt);
