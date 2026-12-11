// 유물 3개 중 1개 선택 (3라운드 통과마다). 등급이 높을수록 덜 나온다.
import { RELICS, GRADE } from '../data/relics.js';
import { save, persist, hasRelic } from '../core/save.js';
import { SFX } from '../core/audio.js';
import { show, $$ } from '../ui/overlay.js';
import { go } from './router.js';
import { stats } from '../game/stats.js';
import { showRewarded, adsOn } from '../core/ads.js';
import { on } from '../ui/overlay.js';

const BASE_W = { 1: 6, 2: 3, 3: 1 };
let WEIGHT = BASE_W;

// 가중치 비복원 추출
const draw = (pool, n) => {
  const left = [...pool], out = [];
  while (out.length < n && left.length) {
    let x = Math.random() * left.reduce((a, r) => a + WEIGHT[r.g], 0);
    const i = left.findIndex(r => (x -= WEIGHT[r.g]) < 0);
    out.push(left.splice(i < 0 ? 0 : i, 1)[0]);
  }
  return out;
};

export const relics = (opt = {}) => {
  const st = stats(), boost = 1 + 0.4 * st.luck;  // 행운의 뿔: 희귀·영웅 가중치 증가
  WEIGHT = { 1: BASE_W[1], 2: BASE_W[2] * boost, 3: BASE_W[3] * boost };
  const pool = draw(RELICS.filter(r => !hasRelic(r.id)), st.relicPick);
  if (!pool.length) return go('tree');
  show(`<h2 class="gold">유물 발견</h2><p class="sub">하나를 고르세요. 분노하기 전까지 유지됩니다</p>
    <div class="cards">${pool.map(r => `<button class="card" data-r="${r.id}" style="border-color:${GRADE[r.g].c}55">
      <b style="color:${GRADE[r.g].c}">${r.n} <small style="font-weight:400;opacity:.8">${GRADE[r.g].n}</small></b>${r.d}</button>`).join('')}</div>
    ${adsOn() && !opt.rerolled ? '<button class="btn ad" id="rr">광고 보고 다시 뽑기</button>' : ''}`);
  on('#rr', async () => { if (await showRewarded('유물 다시 뽑기')) relics({ rerolled: true }); });
  $$('.card').forEach(b => { b.onclick = () => { save.relics.push(b.dataset.r); persist(); SFX.relic(); go('tree'); }; });
};
