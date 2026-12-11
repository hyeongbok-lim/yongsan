// 유물 3개 중 1개 선택 (3라운드 통과마다)
import { RELICS } from '../data/relics.js';
import { save, persist, hasRelic } from '../core/save.js';
import { SFX } from '../core/audio.js';
import { show, $$ } from '../ui/overlay.js';
import { go } from './router.js';

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export const relics = () => {
  const pool = shuffle(RELICS.filter(r => !hasRelic(r.id))).slice(0, 3);
  if (!pool.length) return go('tree');
  show(`<h2 class="gold">유물 발견</h2><p class="sub">하나를 고르세요. 분노하기 전까지 유지됩니다</p>
    <div class="cards">${pool.map(r => `<button class="card" data-r="${r.id}"><b>${r.n}</b>${r.d}</button>`).join('')}</div>`);
  $$('.card').forEach(b => { b.onclick = () => { save.relics.push(b.dataset.r); persist(); SFX.relic(); go('tree'); }; });
};
