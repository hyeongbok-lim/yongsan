// 스킬트리: 용 실루엣 위의 비늘을 사서 채운다.
import { SKILLS, LINKS, COST_GROWTH, skillById, DRAGON_SILHOUETTE } from '../data/skills.js';
import { relicById } from '../data/relics.js';
import { save, persist, lv, resetSave } from '../core/save.js';
import { gold } from '../core/format.js';
import { SFX } from '../core/audio.js';
import { show, on, $$ } from '../ui/overlay.js';
import { game } from '../game/state.js';
import { go } from './router.js';

const cost = s => Math.round(s.c * COST_GROWTH ** lv(s.id));
const isOpen = s => s.id === 'heart' || LINKS.some(([a, b]) => (a === s.id && lv(b)) || (b === s.id && lv(a)));

let sel = 'heart';
let confirmWipe = false;

export const tree = () => {
  game.mode = 'idle';
  const owned = SKILLS.filter(s => lv(s.id)).length;
  const fill = SKILLS.reduce((a, s) => a + lv(s.id), 0) / SKILLS.reduce((a, s) => a + s.max, 0);
  const s = skillById(sel), L = lv(s.id), c = cost(s), ok = isOpen(s), maxed = L >= s.max;
  const canBuy = ok && !maxed && save.wallet >= c;

  const lines = LINKS.map(([a, b]) => {
    const A = skillById(a), Bn = skillById(b), lit = lv(a) && lv(b);
    return `<line x1="${A.x}" y1="${A.y}" x2="${Bn.x}" y2="${Bn.y}" stroke="${lit ? '#ffd23f' : '#3a2a55'}" stroke-width="${lit ? 1.4 : 0.8}" vector-effect="non-scaling-stroke"/>`;
  }).join('');

  const nodes = SKILLS.map(k => {
    const l = lv(k.id), o = isOpen(k);
    const cls = ['nd', k.big ? 'big' : '', l >= k.max ? 'max' : l ? 'own' : '', o ? 'open' : 'lock',
      o && l < k.max && save.wallet >= cost(k) ? 'can' : '', k.id === sel ? 'sel' : ''].join(' ');
    return `<button class="${cls}" style="left:${k.x}%;top:${k.y}%" data-k="${k.id}" aria-label="${k.full} ${l}/${k.max}"><i></i><span>${k.n}</span><em>${l}/${k.max}</em></button>`;
  }).join('');

  show(`<div class="bar"><b>용의 비늘 ${owned}/${SKILLS.length}</b><b class="gold">${gold(save.wallet)}</b></div>
    <div class="tree"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polygon points="${DRAGON_SILHOUETTE}" fill="#ffd23f" fill-opacity="${(0.06 + fill * 0.5).toFixed(2)}" stroke="#3a2a55" stroke-width=".6"/>${lines}</svg>${nodes}</div>
    <div class="det">
      <div class="row"><b class="gold">${s.full}</b><span>Lv ${L}/${s.max}</span></div>
      <p>${s.d}</p>
      <p>${maxed ? s.e(L) + ' (최대)' : `${s.e(L)} → <b style="color:#f3e9d2">${s.e(L + 1)}</b>`}</p>
      <div class="row"><span>${!ok ? '이웃한 비늘을 먼저 여세요' : maxed ? '완성' : '비용 ' + gold(c)}</span><button class="btn" id="buy" ${canBuy ? '' : 'disabled'}>강화</button></div>
    </div>
    ${save.relics.length ? `<p class="sub">유물: ${save.relics.map(r => relicById(r)?.n).filter(Boolean).join(', ')}</p>` : ''}
    <button class="btn" id="go">${save.round}라운드 시작</button>
    <button class="btn ghost" id="wp">${confirmWipe ? '정말 지울까요? 한 번 더 누르면 삭제' : '기록 초기화'}</button>`, { top: true });

  $$('.nd').forEach(b => { b.onclick = () => { sel = b.dataset.k; confirmWipe = false; tree(); }; });
  on('#buy', () => {
    if (!canBuy) return;
    save.wallet -= c; save.sk[s.id] = L + 1; persist(); SFX.buy(); tree();
  });
  on('#go', () => { confirmWipe = false; go('play'); });
  on('#wp', () => {
    if (confirmWipe) { resetSave(); confirmWipe = false; sel = 'heart'; go('title'); }
    else { confirmWipe = true; tree(); }
  });
};
