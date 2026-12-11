// 라운드 정산 화면
import { BALANCE as B } from '../config/balance.js';
import { SKILLS, LINKS, skillCost } from '../data/skills.js';
import { save, lv } from '../core/save.js';
import { gold } from '../core/format.js';
import { show, on } from '../ui/overlay.js';
import { go } from './router.js';

// 다음 목표: 지금 살 수 있는 비늘 중 가장 싼 것
const nextGoal = () => {
  const open = s => s.id === 'heart' || LINKS.some(([a, b]) => (a === s.id && lv(b)) || (b === s.id && lv(a)));
  const cands = SKILLS.filter(s => open(s) && lv(s.id) < s.max).map(s => ({ s, c: skillCost(s, lv(s.id)) }));
  if (!cands.length) return '';
  const big = cands.filter(x => x.s.big).sort((a, b) => a.c - b.c)[0];
  const cheap = cands.sort((a, b) => a.c - b.c)[0];
  const pick = big && big.c - save.wallet < save.wallet * 2 ? big : cheap;
  const need = pick.c - save.wallet;
  return need <= 0
    ? `<p class="sub"><b class="gold">${pick.s.full}</b> 지금 강화할 수 있어요</p>`
    : `<p class="sub"><b class="gold">${gold(need)}</b> 더 모으면 <b class="gold">${pick.s.full}</b></p>`;
};

export const result = r => {
  const keepPct = Math.round(B.round.failKeep * 100);
  const shortPct = Math.max(1, Math.ceil((1 - r.hoard / r.target) * 100));
  show(`<h2 class="${r.pass ? 'gold' : 'red'}">${r.pass ? '통과!' : '용이 분노했다'}</h2>
    <p class="sub">${r.pass ? '용이 만족하고 다시 잠든다' : '1라운드로 돌아간다. 비늘은 그대로 남는다'}</p>
    <div class="rows">
      <div><span>라운드</span><b>${r.round}</b></div>
      <div><span>보물산</span><b class="gold">${gold(r.hoard)}</b></div>
      <div><span>용의 탐욕</span><b>${gold(r.target)}</b></div>
      <div><span>잡은 도둑</span><b>${r.kills}</b></div>
      ${r.maxCombo > 1 ? `<div><span>최고 콤보</span><b>${r.maxCombo}</b></div>` : ''}
      ${r.bossDown ? '<div><span>용사 파티</span><b class="gold">격파</b></div>' : ''}
      ${r.lost ? `<div><span>도망친 금화</span><b class="red">-${gold(r.lost)}</b></div>` : ''}
      <div><span>받은 금화${r.pass ? '' : ` (${keepPct}%)`}</span><b class="gold">+${gold(r.gain)}</b></div>
    </div>
    ${!r.pass ? `<p class="sub">목표까지 <b class="red">${shortPct}%</b> 부족했어요</p>` : ''}
    ${nextGoal()}
    <button class="btn" id="nx">용의 비늘 강화</button>`);
  on('#nx', () => go(r.pass && r.round % B.round.relicEvery === 0 ? 'relics' : 'tree'));
};
