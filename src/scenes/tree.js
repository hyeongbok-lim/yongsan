// 스킬트리: 용 실루엣 위의 비늘을 사서 채운다. 부위를 다 채울수록 그 부위가 금빛이 된다.
import { SKILLS, LINKS, PARTS, SILHOUETTE, skillCost, skillById, effectText } from '../data/skills.js';
import { relicById } from '../data/relics.js';
import { save, persist, lv, resetSave } from '../core/save.js';
import { gold } from '../core/format.js';
import { SFX } from '../core/audio.js';
import { show, on, ov, $$ } from '../ui/overlay.js';
import { game } from '../game/state.js';
import { go } from './router.js';
import { emit } from '../core/events.js';
import { DRAGONS, currentDragon } from '../data/lineage.js';
import { stats } from '../game/stats.js';
import { clawStage, clawThumb, STAGE_NAME } from '../art/claw.js';

// 공격력을 올리는 비늘: 한 단계 더 사면 발톱 그림이 어떻게 바뀌는지
const clawPreview = (s, L) => {
  if (!(s.fx.dmg || (s.up && s.up.dmg && L >= 1)) || L >= s.max) return '';
  const now = clawStage(stats().dmg);
  save.sk[s.id] = L + 1; const next = clawStage(stats().dmg); save.sk[s.id] = L; if (!L) delete save.sk[s.id];
  const a = clawThumb(now), b = clawThumb(next);
  if (!a) return '';
  return `<div class="clawpv"><img src="${a}" alt=""><span>${next > now ? '→' : '·'}</span><img src="${b}" alt="" class="${next > now ? 'up' : ''}"><small>${next > now ? `${STAGE_NAME[next]}로 진화` : `${STAGE_NAME[now]}`}</small></div>`;
};

const cost = s => skillCost(s, lv(s.id));
const isOpen = s => s.id === 'heart' || s.from.some(f => lv(f) > 0);
const levels = arr => arr.reduce((a, s) => a + lv(s.id), 0);
const maxLevels = arr => arr.reduce((a, s) => a + s.max, 0);
const partFill = p => { const a = SKILLS.filter(s => s.p === p); return levels(a) / maxLevels(a); };

let sel = 'heart';
let confirmWipe = false;
let confirmAwake = false;
let justBought = null;

// 남은 공간에 맞춰 트리 크기를 정한다(스크롤 없이 한 화면)
const fitTree = () => {
  const box = ov.querySelector('.treebox'), t = ov.querySelector('.tree');
  if (!box || !t) return;
  const w = Math.min(box.clientWidth, box.clientHeight / 1.35);
  t.style.width = `${Math.floor(w)}px`; t.style.height = `${Math.floor(w * 1.35)}px`;
};
addEventListener('resize', () => { if (ov.querySelector('.treebox')) fitTree(); });

export const tree = () => {
  game.mode = 'idle';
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
  const relicText = save.relics.length ? `유물 ${save.relics.length}개: ${save.relics.map(r => relicById(r)?.n).filter(Boolean).join(', ')}` : '';
  const D = currentDragon(save), canAwake = total >= 1 && (save.lineage || 0) < DRAGONS.length - 1;
  const next = DRAGONS[(save.lineage || 0) + 1];
  show(`<div class="bar"><b>${D.n} · 비늘 ${owned}/${SKILLS.length} · ${Math.floor(total * 100)}%</b><b class="gold">${gold(save.wallet)}</b></div>
    <div class="treebox"><div class="tree"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${parts}${lines}</svg>${nodes}</div></div>
    <div class="det">
      <div class="row"><b class="gold">${s.full}</b><span>Lv ${L}/${s.max}</span></div>
      <p><span style="color:${part.c}">${part.n}</span> · ${s.d}</p>
      ${clawPreview(s, L)}
      <p>${maxed ? effectText(s, L) + ' (최대)' : `${L ? effectText(s, L) + ' → ' : ''}<b style="color:#f3e9d2">${effectText(s, L + 1)}</b>`}</p>
      <div class="row"><span>${!ok ? '이어진 비늘을 먼저 여세요' : maxed ? '완성' : '비용 ' + gold(c)}</span><button class="btn${canBuy ? '' : ' off'}" id="buy" ${maxed ? 'disabled' : ''}>강화</button></div>
    </div>
    ${relicText ? `<p class="sub tiny">${relicText}</p>` : ''}
    ${canAwake ? `<button class="btn ad" id="awake">${confirmAwake ? `정말 깨울까요? 금화·비늘이 초기화돼요` : `${D.n} 완성! ${next.n} 깨우기 (${D.bonus} 영구)`}</button>` : ''}
    <div class="actions"><button class="btn ghost" id="back">뒤로</button><button class="btn" id="go">${save.round}라운드 시작</button><button class="btn ghost" id="wp">${confirmWipe ? '한 번 더 누르면 삭제' : '초기화'}</button></div>`, { fit: true });
  fitTree();
  justBought = null;

  $$('.nd').forEach(b => { b.onclick = () => { sel = b.dataset.k; confirmWipe = false; tree(); }; });
  on('#buy', () => {
    if (!canBuy) {
      const b = ov.querySelector('#buy'); b.classList.remove('deny'); void b.offsetWidth; b.classList.add('deny'); SFX.deny();
      const why = ov.querySelector('.det .row:last-child span');
      if (why && ok) why.innerHTML = `<b class="red">${gold(c - save.wallet)} 부족</b>`;
      return;
    }
    save.wallet -= c; save.sk[s.id] = L + 1; persist(); SFX.buy(); emit('buy');
    justBought = s.id;
    if (partFill(s.p) >= 1) SFX.pass();
    tree();
  });
  on('#back', () => { confirmWipe = false; confirmAwake = false; go('title'); });
  on('#go', () => { confirmWipe = false; confirmAwake = false; go('play'); });
  on('#awake', () => {
    if (!confirmAwake) { confirmAwake = true; tree(); return; }
    confirmAwake = false;
    save.lineage = (save.lineage || 0) + 1;
    save.sk = {}; save.wallet = 0; save.round = 1; save.relics = []; save.heart2Used = false;
    persist(); SFX.jackpot(); sel = 'heart'; go('title');
  });
  on('#wp', () => {
    if (confirmWipe) { resetSave(); confirmWipe = false; sel = 'heart'; go('title'); }
    else { confirmWipe = true; tree(); }
  });
};
