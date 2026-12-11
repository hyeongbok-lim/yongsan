// 비늘(영구)과 유물(이번 도전)을 합쳐 최종 능력치를 계산한다.
import { BALANCE as B } from '../config/balance.js';
import { lv, hasRelic } from '../core/save.js';

export const stats = () => {
  const c = B.claw, R = hasRelic;
  return {
    dmg: 1 + lv('dmg') + (R('heavy') ? 2 : 0),
    iv: c.interval * c.intervalPerLv ** lv('speed') * (R('bolt') ? 0.8 : 1) * (R('heavy') ? 1.15 : 1),
    rad: c.radius * (1 + c.radiusPerLv * lv('range')) * (R('giant') ? 1.3 : 1),
    crit: c.critBase + c.critPerLv * lv('crit') + (R('ruby') ? 0.15 : 0),
    loot: (1 + 0.2 * lv('bounty')) * (R('crown') ? 1.3 : 1) * (R('pact') ? 1.7 : 1),
    gold: (B.golden.chance + B.golden.perLv * lv('golden')) * (R('lucky') ? B.golden.luckyMul : 1),
    jackpotMul: R('dream') ? 2 : 1,
    dur: B.round.duration + 5 * lv('sleep') + (R('glass') ? 10 : 0),
    combo: B.combo.base + B.combo.perLv * lv('combo'),
    comboWindow: B.combo.window + (R('rhythm') ? 1 : 0),
    steal: 0.88 ** lv('guard') * (R('scale') ? 0.6 : 1),
    claws: 1 + lv('claw2') + lv('claw3'),
    tail: lv('tail') > 0,
    slow: R('bait') ? 0.8 : 1,
    greed: (1 - 0.05 * lv('heart')) * (R('pact') ? 1.25 : 1),
    reveal: R('eye'),
    pierce: R('breaker'),
    thorn: R('thorn'),
    dawn: R('dawn'),
    dusk: R('dusk'),
    windfall: R('windfall'),
    chain: R('chain'),
    bossMul: R('slayer') ? 2 : 1,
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
