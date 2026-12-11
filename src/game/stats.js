// 비늘(영구)과 유물(이번 도전)을 합쳐 최종 능력치를 계산한다.
// 비늘 효과(fx) 규칙: MUL에 있는 항목은 ×(1-값)^단계, true는 켜기, 나머지는 +값×단계.
import { BALANCE as B } from '../config/balance.js';
import { SKILLS } from '../data/skills.js';
import { save, lv, hasRelic } from '../core/save.js';
import { TREASURES, TGRADE, setDone } from '../data/treasures.js';

const MUL = new Set(['greed', 'iv', 'slow', 'steal', 'wingEvery', 'tailEvery']);

const base = () => ({
  dmg: 1, iv: 1, rad: 0, crit: 0, critMul: B.claw.critMul, claws: 1, follow: 0,
  loot: 0, greed: 1, dur: 0, slow: 1, steal: 1,
  combo: 0, comboWindow: 0, comboCap: 0, goldChance: 0, goldX: 0, jackpotMul: 0,
  failKeep: 0, startGold: 0, settle: 0, hoarder: 0, interest: 0, fang: 0,
  splash: 0, crush: 0, bossMul: 0, hideCut: 0,
  wing: false, wingEvery: 1, wingDmg: 0, echo: false,
  tail: false, tailDmg: 0, tailEvery: 1, spike: false, thorn: 0, coil: false,
  breath: false, breathMul: 0, breathFill: 0, roar: false, roarLen: 0,
  reveal: false, relicPick: 0, luck: 0, trophy: 0,
  heart2: false, dream: false, dreamHours: 0, dreamRate: 0, feast: false,
});

export const stats = () => {
  const s = base();
  SKILLS.forEach(n => {
    const l = lv(n.id);
    if (!l) return;
    const apply = (fx, times) => {
      for (const [k, v] of Object.entries(fx)) {
        if (v === true) s[k] = true;
        else if (MUL.has(k)) s[k] *= (1 - v) ** times;
        else s[k] += v * times;
      }
    };
    if (n.up) { apply(n.fx, 1); if (l > 1) apply(n.up, l - 1); }  // 역린 등: Lv1 해금, Lv2~ 강화
    else apply(n.fx, l);
  });
  // 보물 도감: 보물 1종당 금화 보너스 + 세트 보너스
  const own = save.treasures || {};
  const tLoot = TREASURES.reduce((a, t) => a + (own[t.id] ? TGRADE[t.g].bonus / 100 : 0), 0);
  if (setDone(own, 'king')) s.settle += 0.1;
  if (setDone(own, 'cursed')) s.crit += 0.05;
  if (setDone(own, 'holy')) s.dur += 2;
  if (setDone(own, 'dragon')) s.goldChance += 0.01;
  // 용 계보: 깨운 용마다 영구 보너스(누적)
  const L = save.lineage || 0;
  if (L >= 1) s.loot += 0.25;
  if (L >= 2) s.slow *= 0.9;
  if (L >= 3) s.crit += 0.05;
  if (L >= 4) s.iv *= 0.9;
  if (L >= 5) s.settle += 1;
  s.loot += tLoot;
  const R = hasRelic, c = B.claw;
  return {
    dmg: s.dmg + (R('heavy') ? 2 : 0),
    iv: c.interval * s.iv * (R('bolt') ? 0.8 : 1) * (R('heavy') ? 1.15 : 1),
    rad: c.radius * (1 + s.rad) * (R('giant') ? 1.3 : 1),
    crit: c.critBase + s.crit + (R('ruby') ? 0.15 : 0),
    critMul: s.critMul,
    claws: s.claws,
    follow: c.follow * (1 + s.follow),
    loot: (1 + s.loot) * (R('crown') ? 1.3 : 1) * (R('pact') ? 1.7 : 1),
    gold: (B.golden.chance + s.goldChance) * (1 + s.goldX) * (R('lucky') ? B.golden.luckyMul : 1),
    jackpotMul: (1 + s.jackpotMul) * (R('dream') ? 2 : 1),
    dur: B.round.duration + s.dur + (R('glass') ? 5 : 0),
    combo: B.combo.base + s.combo,
    comboWindow: B.combo.window + s.comboWindow + (R('rhythm') ? 1 : 0),
    comboCap: B.combo.cap + s.comboCap,
    steal: s.steal * (R('scale') ? 0.6 : 1),
    slow: s.slow * (R('bait') ? 0.8 : 1),
    greed: s.greed * (R('pact') ? 1.25 : 1),
    reveal: s.reveal || R('eye'),
    pierce: R('breaker'),
    crush: s.crush,
    thorn: Math.min(1, s.thorn + (R('thorn') ? 0.5 : 0)),
    dawn: R('dawn'), dusk: R('dusk'), windfall: R('windfall'), chain: R('chain'),
    bossMul: (1 + s.bossMul) * (R('slayer') ? 2 : 1),
    splash: s.splash, hideCut: Math.min(0.8, s.hideCut), fang: s.fang,
    failKeep: Math.min(0.95, B.round.failKeep + s.failKeep),
    startGold: s.startGold, settle: s.settle, hoarder: s.hoarder, interest: s.interest,
    wing: s.wing, wingEvery: B.tech.wingEvery * s.wingEvery, wingDmg: s.wingDmg, echo: s.echo,
    tail: s.tail, tailDmg: s.tailDmg, tailEvery: B.tail.every * s.tailEvery, spike: s.spike, coil: s.coil,
    breath: s.breath, breathMul: 1 + s.breathMul, breathFill: 1 + s.breathFill,
    roar: s.roar, roarLen: B.tech.roarLen + s.roarLen,
    relicPick: 3 + s.relicPick, luck: s.luck, trophy: 1 + s.trophy,
    heart2: s.heart2, dream: s.dream, dreamHours: B.dream.hours + s.dreamHours, dreamRate: 1 + s.dreamRate, feast: s.feast,
  };
};

export const isBossRound = r => r % B.boss.every === 0;

// 용의 탐욕: 기본 곡선 × 초반 완화 × 보스 라운드 보정 × 심장 비늘
export const targetFor = (round, st = stats()) => {
  const t = B.target;
  const ease = t.early[round - 1] ?? 1;
  const boss = isBossRound(round) ? B.boss.targetMul : 1;
  return Math.round(t.base * t.growth ** (round - 1) * ease * boss * st.greed);
};
