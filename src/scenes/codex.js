// 보물 도감 + 용의 둥지(완성한 용)
import { save } from '../core/save.js';
import { show, on } from '../ui/overlay.js';
import { TREASURES, TGRADE, SETS, setDone } from '../data/treasures.js';
import { DRAGONS } from '../data/lineage.js';
import { go } from './router.js';
import { THIEVES } from '../data/thieves.js';
import { spr } from '../art/sprites.js';

// 도둑 그림 → 이미지 주소(못 본 도둑은 검은 실루엣)
const thumb = (k, seen) => {
  const im = spr[THIEVES[k].spr + '0'];
  if (!im) return '';
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  if (!seen) { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#1c1430'; g.fillRect(0, 0, c.width, c.height); }
  return c.toDataURL();
};

export const codex = () => {
  const own = save.treasures || {}, got = TREASURES.filter(t => own[t.id]).length, L = save.lineage || 0;
  const bonus = TREASURES.reduce((a, t) => a + (own[t.id] ? TGRADE[t.g].bonus : 0), 0);
  show(`<h2 class="gold">보물 도감</h2><p class="sub">${got}/${TREASURES.length}종 · 금화 +${bonus}%</p>
    ${Object.entries(SETS).map(([k, st]) => `<div class="panel"><div class="m"><b style="color:${setDone(own, k) ? '#7dff8a' : '#f3e9d2'}">${st.n}</b><span class="sub">${st.d}${setDone(own, k) ? ' ✓' : ''}</span></div>
      ${TREASURES.filter(t => t.set === k).map(t => `<div class="m"><span style="color:${own[t.id] ? TGRADE[t.g].c : '#4a3d63'}">${own[t.id] ? t.n : '???'}</span><span class="sub">${TGRADE[t.g].n}${own[t.id] > 1 ? ` ×${own[t.id]}` : ''}</span></div>`).join('')}</div>`).join('')}
    <h2 class="gold" style="font-size:18px;margin-top:6px">도둑 도감</h2>
    <p class="sub">${Object.keys(THIEVES).filter(k => (save.seenThieves || {})[k]).length}/${Object.keys(THIEVES).length}종 만남</p>
    <div class="mobs">${Object.entries(THIEVES).map(([k, T]) => { const seen = (save.seenThieves || {})[k] || (T.boss && save.best >= 5) || (k === 'gob'); return `<div class="mob"><img src="${thumb(k, seen)}" alt=""><b style="color:${seen ? (T.boss ? '#ff9aa8' : T.jackpot ? '#ffd23f' : '#f3e9d2') : '#4a3d63'}">${seen ? T.name : '???'}</b><span class="sub">${seen ? T.d : T.from < 99 ? `${T.from}라운드부터` : '어딘가에서'}</span></div>`; }).join('')}</div>
    <h2 class="gold" style="font-size:18px;margin-top:6px">용의 둥지</h2>
    <div class="panel">${DRAGONS.map((d, i) => `<div class="m"><span style="color:${i < L ? d.glow : i === L ? '#f3e9d2' : '#4a3d63'}">${i < L || i === L ? d.n : '???'} <small class="sub">${i <= L ? d.cave : ''}</small></span><span class="sub">${i < L ? '완성 · ' + d.bonus : i === L ? '지금 키우는 용' : '잠김'}</span></div>`).join('')}</div>
    <p class="sub" style="max-width:260px">비늘을 모두 채우면 다음 용을 깨울 수 있어요. 금화와 비늘은 처음부터지만, 완성한 용의 보너스는 영원히 남아요.</p>
    <button class="btn" id="back">돌아가기</button>`, { top: true });
  on('#back', () => go('title'));
};
