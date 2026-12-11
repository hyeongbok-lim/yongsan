// 비늘(영구)과 유물(이번 도전)을 합쳐 최종 능력치를 계산한다.
import { BALANCE as B } from '../config/balance.js';
import { lv, hasRelic } from '../core/save.js';

export const stats = () => {
  const c = B.claw;
  return {
    dmg: 1 + lv('dmg'),
    iv: c.interval * c.intervalPerLv ** lv('speed') * (hasRelic('bolt') ? 0.8 : 1),
    rad: c.radius * (1 + c.radiusPerLv * lv('range')) * (hasRelic('giant') ? 1.3 : 1),
    crit: c.critBase + c.critPerLv * lv('crit') + (hasRelic('ruby') ? 0.15 : 0),
    loot: (1 + 0.2 * lv('bounty')) * (hasRelic('crown') ? 1.3 : 1),
    gold: (B.golden.chance + B.golden.perLv * lv('golden')) * (hasRelic('lucky') ? B.golden.luckyMul : 1),
    dur: B.round.duration + 5 * lv('sleep') + (hasRelic('glass') ? 10 : 0),
    combo: B.combo.base + B.combo.perLv * lv('combo'),
    steal: 0.88 ** lv('guard') * (hasRelic('scale') ? 0.6 : 1),
    claws: 1 + lv('claw2') + lv('claw3'),
    tail: lv('tail') > 0,
    slow: hasRelic('bait') ? 0.8 : 1,
    greed: 1 - 0.05 * lv('heart'),
  };
};

export const targetFor = (round, st = stats()) =>
  Math.round(B.target.base * B.target.growth ** (round - 1) * st.greed);
