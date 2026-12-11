// 스킬트리: 용 실루엣 위의 비늘을 사서 채운다. 부위를 다 채울수록 그 부위가 금빛이 된다.
import { SKILLS, LINKS, PARTS, SILHOUETTE, skillCost, skillById } from '../data/skills.js';
import { relicById } from '../data/relics.js';
import { save, persist, lv, resetSave } from '../core/save.js';
import { gold } from '../core/format.js';
import { SFX } from '../core/audio.js';
import { show, on, ov, $$ } from '../ui/overlay.js';
import { game } from '../game/state.js';
import { go } from './router.js';

const cost = s => skillCost(s, lv(s.id));
const isOpen = s => s.id === 'heart' || s.from.some(f => lv(f) > 0);
const levels = arr => arr.reduce((a, s) => a + lv(s.id), 0);
const maxLevels = arr => arr.reduce((a, s) => a + s.max, 0);
const partFill = p => { const a = SKILLS.filter(s => s.p === p); return levels(a) / maxLevels(a); };

let sel = 'heart';
let confirmWipe = false;
let justBought = null;

export const tree = () => {
  game.mode = 'idle';
  const keepScroll = ov.hidden ? 0 : ov.scrollTop;
  const owned = SKILLS.filter(s => lv(s.id)).length;
  const total = levels(SKILLS) / maxLevels(SKILLS);
  const s = skillById(sel) || skillById('heart'), L = lv(s.id), c = cost(s), ok = isOpen(s), maxed = L >= s.max;
  const canBuy = ok && !maxed && save.wallet >= c;

  // 부위 실루엣: 기본은 어둡고, 완성도만큼 금빛
  const parts = Object.keys(SILHOUETTE).map(p => {
    const f = partFill(p), pulse = justBought && skillById(justBought).p === p ? ' class="pulse"' : '';
    return SILHOUETTE[p].map(pts => `<polygon${pulse} points="${pts}" fill="${f >= 1 ? '#ffd23f' : '#c8901a'}" fill-opacity="${(0.05 + f * 0.55).toFixed(2)}" stroke="${f >= 1 ? '#fff3a0' : '#3a2a55'}" stroke-width="${f >= 1 ? 0.8 : 0.5}"/>`).join('');
  }).join('');

  const lines = LINKS.map(([a, b]) => {
    const A = skillById(a), Bn = skillById(b), lit = lv(a) && lv(b);
    return `<line x1="${A.x}" y1="${A.y}" x2="${Bn.x}" y2="${Bn.y}" stroke="${lit ? '#ffd23f' : '#2e2248'}" stroke-width="${lit ? 1.2 : 0.7}" vector-effect="non-scaling-stroke"/>`;
  }).join('');

  const nodes = SKILLS.map(k => {
    const l = lv(k.id), o = isOpen(k);
    const cls = ['nd', k.big ? 'big' : '', l >= k.max ? 'max' : l ? 'own' : '', o ? 'open' : 'lock',
      o && l < k.max && save.wallet >= cost(k) ? 'can' : '', k.id === sel ? 'sel' : '', k.id === justBought ? 'pop' : ''].join(' ');
    return `<button class="${cls}" style="left:${k.x}%;top:${k.y}%;--pc:${PARTS[k.p].c}" data-k="${k.id}" aria-label="${k.full} ${l}/${k.max}"><i></i><span>${k.n}</span>${k.max > 1 && l ? `<em>${l}</em>` : ''}</button>`;
  }).join('');

  const part = PARTS[s.p];
  show(`<div class="bar"><b>용의 비늘 ${owned}/${SKILLS.length} · ${Math.floor(total * 100)}%</b><b class="gold">${gold(save.wallet)}</b></div>
    <div class="tree"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${parts}${lines}</svg>${nodes}</div>
    <div class="det">
      <div class="row"><b class="gold">${s.full}</b><span>Lv ${L}/${s.max}</span></div>
      <p><span style="color:${part.c}">${part.n}</span> · ${s.d}</p>
      <p>${maxed ? s.e(L) + ' (최대)' : `${L ? s.e(L) + ' → ' : ''}<b style="color:#f3e9d2">${s.e(L + 1)}</b>`}</p>
      <div class="row"><span>${!ok ? '이어진 비늘을 먼저 여세요' : maxed ? '완성' : '비용 ' + gold(c)}</span><button class="btn" id="buy" ${canBuy ? '' : 'disabled'}>강화</button></div>
    </div>
    ${save.relics.length ? `<p class="sub">유물: ${save.relics.map(r => relicById(r)?.n).filter(Boolean).join(', ')}</p>` : ''}
    <button class="btn" id="go">${save.round}라운드 시작</button>
    <button class="btn ghost" id="wp">${confirmWipe ? '정말 지울까요? 한 번 더 누르면 삭제' : '기록 초기화'}</button>`, { top: true });
  ov.scrollTop = keepScroll;
  justBought = null;

  $$('.nd').forEach(b => { b.onclick = () => { sel = b.dataset.k; confirmWipe = false; tree(); }; });
  on('#buy', () => {
    if (!canBuy) return;
    save.wallet -= c; save.sk[s.id] = L + 1; persist(); SFX.buy();
    justBought = s.id;
    if (partFill(s.p) >= 1) SFX.pass();
    tree();
  });
  on('#go', () => { confirmWipe = false; go('play'); });
  on('#wp', () => {
    if (confirmWipe) { resetSave(); confirmWipe = false; sel = 'heart'; go('title'); }
    else { confirmWipe = true; tree(); }
  });
};
