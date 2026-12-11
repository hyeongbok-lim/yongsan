// 라운드 정산 화면
import { BALANCE as B } from '../config/balance.js';
import { SKILLS, skillCost } from '../data/skills.js';
import { save, lv } from '../core/save.js';
import { gold, fmt } from '../core/format.js';
import { SFX } from '../core/audio.js';
import { show, on, $ } from '../ui/overlay.js';
import { go } from './router.js';
import { stats } from '../game/stats.js';
import { TREASURES, TGRADE } from '../data/treasures.js';
import { save as sv, persist } from '../core/save.js';
import { showRewarded, adsOn, maybeInterstitial } from '../core/ads.js';
import { shareResult } from './share.js';

// 다음 목표: 지금 살 수 있는 비늘 중 가장 싼 것
const nextGoal = () => {
  const open = s => s.id === 'heart' || s.from.some(f => lv(f) > 0);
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
  // 광고 보상: 통과면 정산 2배, 분노면 '분노한 용 달래기'(이번 도전에 1회, 1라운드로 돌아가지 않고 이 라운드 재도전)
  const ad = adsOn() && !r.adUsed;
  let canCalm = false;
  if (!r.pass && !r.saved) { canCalm = !sv.calmUsed; if (!canCalm) { sv.calmUsed = false; persist({ silent: true }); } }
  const adBtn = !ad ? '' : r.pass ? `<button class="btn ad" id="ad2">광고 보고 정산 2배 (+${gold(r.gain)})</button>`
    : canCalm ? `<button class="btn ad" id="calm">분노한 용 달래기 · ${r.round}라운드 다시</button>` : '';
  const keepPct = Math.round(stats().failKeep * 100);
  const shortPct = Math.max(1, Math.ceil((1 - r.hoard / r.target) * 100));
  const sub = r.pass ? '용이 만족하고 다시 잠든다' : r.saved ? '두 번째 심장이 뛰었다. 이 라운드를 다시 도전한다' : '1라운드로 돌아간다. 비늘은 그대로 남는다';
  show(`<h2 class="${r.pass ? 'gold' : 'red'}">${r.pass ? '통과!' : '용이 분노했다'}</h2>
    <p class="sub">${sub}</p>
    <div class="rows">
      <div><span>라운드</span><b>${r.round}</b></div>
    </div>
    <div class="count">
      <b id="cnt" class="gold">0G</b>
      <div class="cbar"><i id="cfill"></i><s style="left:${Math.min(100, (r.target / Math.max(r.hoard, r.target)) * 100).toFixed(1)}%"></s></div>
      <span class="sub">용의 탐욕 ${gold(r.target)}</span>
    </div>
    <div class="rows">
      <div><span>잡은 도둑</span><b>${r.kills}</b></div>
      ${r.maxCombo > 1 ? `<div><span>최고 콤보</span><b>${r.maxCombo}</b></div>` : ''}
      ${r.bossDown ? '<div><span>용사 파티</span><b class="gold">격파</b></div>' : ''}
      ${r.lost ? `<div><span>도망친 금화</span><b class="red">-${gold(r.lost)}</b></div>` : ''}
      ${r.bonus ? `<div><span>정산 보너스</span><b class="gold">+${gold(r.bonus)}</b></div>` : ''}
      <div><span>받은 금화${r.pass ? '' : ` (${keepPct}%)`}</span><b class="gold">+${gold(r.gain)}</b></div>
    </div>
    ${!r.pass ? `<p class="sub">목표까지 <b class="red">${shortPct}%</b> 부족했어요</p>` : ''}
    ${r.found?.length ? `<p class="sub">발견한 보물: ${[...new Set(r.found)].map(id => { const t = TREASURES.find(x => x.id === id); return `<b style="color:${TGRADE[t.g].c}">${t.n}</b>`; }).join(', ')}</p>` : ''}
    ${nextGoal()}
    ${adBtn}
    <button class="btn" id="nx">용의 비늘 강화</button>
    <button class="btn ghost" id="sh">기록 자랑하기</button>`);
  on('#nx', () => { stop = true; maybeInterstitial(); go(r.pass && r.round % B.round.relicEvery === 0 ? 'relics' : 'tree'); });
  on('#sh', async () => { const b = $('#sh'); b.disabled = true; const res = await shareResult(r); b.disabled = false; b.textContent = res === 'saved' ? '이미지로 저장했어요' : res === 'shared' ? '자랑 완료!' : '기록 자랑하기'; });
  on('#ad2', async () => { if (await showRewarded('정산 2배')) { sv.wallet += r.gain; persist(); SFX.jackpot(); result({ ...r, gain: r.gain * 2, adUsed: true }); } });
  on('#calm', async () => {
    if (!(await showRewarded('분노한 용 달래기'))) return;
    sv.round = r.round; sv.relics = r.prevRelics || []; sv.calmUsed = true; persist(); SFX.pass();
    stop = true; go('play');
  });
  countUp(r);
};

// 정산 카운트업: 금액이 빠르게 올라가고, 목표를 넘는 순간 포효
let stop = false;
const countUp = r => {
  stop = false;
  const el = $('#cnt'), bar = $('#cfill'), top = Math.max(r.hoard, r.target);
  const dur = Math.min(1600, 600 + Math.log10(1 + r.hoard) * 150), t0 = performance.now();
  let crossed = false, lastTick = 0;
  const step = now => {
    if (stop || !el.isConnected) return;
    const k = Math.min(1, (now - t0) / dur), e = 1 - (1 - k) ** 3, v = r.hoard * e;
    el.textContent = fmt(v) + 'G';
    bar.style.width = `${(v / top) * 100}%`;
    if (now - lastTick > 45 && k < 1) { lastTick = now; SFX.tick(e); }
    if (!crossed && r.pass && v >= r.target) {
      crossed = true; SFX.roar();
      el.classList.add('hit'); bar.classList.add('hit');
    }
    if (k < 1) requestAnimationFrame(step);
    else if (!r.pass) el.classList.add('miss');
  };
  requestAnimationFrame(step);
};
