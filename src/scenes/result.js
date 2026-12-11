// 라운드 정산 화면
import { BALANCE as B } from '../config/balance.js';
import { gold } from '../core/format.js';
import { show, on } from '../ui/overlay.js';
import { go } from './router.js';

export const result = r => {
  const keepPct = Math.round(B.round.failKeep * 100);
  show(`<h2 class="${r.pass ? 'gold' : 'red'}">${r.pass ? '통과!' : '용이 분노했다'}</h2>
    <p class="sub">${r.pass ? '용이 만족하고 다시 잠든다' : '1라운드로 돌아간다. 비늘은 그대로 남는다'}</p>
    <div class="rows">
      <div><span>라운드</span><b>${r.round}</b></div>
      <div><span>보물산</span><b class="gold">${gold(r.hoard)}</b></div>
      <div><span>용의 탐욕</span><b>${gold(r.target)}</b></div>
      <div><span>잡은 도둑</span><b>${r.kills}</b></div>
      ${r.lost ? `<div><span>도망친 금화</span><b class="red">-${gold(r.lost)}</b></div>` : ''}
      <div><span>받은 금화${r.pass ? '' : ` (${keepPct}%)`}</span><b class="gold">+${gold(r.gain)}</b></div>
    </div>
    ${!r.pass && r.target > 0 ? `<p class="sub">목표까지 ${Math.max(1, Math.ceil((1 - r.hoard / r.target) * 100))}% 부족했어요</p>` : ''}
    <button class="btn" id="nx">용의 비늘 강화</button>`);
  on('#nx', () => go(r.pass && r.round % B.round.relicEvery === 0 ? 'relics' : 'tree'));
};
