// 주간 랭킹(최고 라운드). 매주 월요일 0시(한국 시간)에 새로 시작.
import { show, on, esc } from '../ui/overlay.js';
import { save } from '../core/save.js';
import { weekId } from '../core/week.js';
import { go } from './router.js';

let net = null;
export const setRankNet = m => { net = m; };

export const ranking = async () => {
  const w = weekId();
  show(`<h2 class="gold">주간 랭킹</h2><p class="sub">${w.replace('-W', '년 ')}주차 · 최고 라운드</p><p class="sub">불러오는 중…</p><button class="btn" id="back">돌아가기</button>`, { top: true });
  on('#back', () => go('title'));
  let rows = [], err = '';
  try { rows = net ? await net.fetchRanking() : []; } catch (e) { err = '랭킹을 불러오지 못했어요'; }
  const mine = save.weekBest?.[w] || 0;
  show(`<h2 class="gold">주간 랭킹</h2><p class="sub">${w.replace('-W', '년 ')}주차 · 최고 라운드</p>
    <div class="rows rank">${rows.length ? rows.map(r => `<div class="${r.me ? 'me' : ''}"><span>${r.rank}. ${esc(r.name)}</span><b>${r.best}R</b></div>`).join('') : `<div><span>${err || '아직 기록이 없어요. 첫 번째 주인공이 되세요'}</span></div>`}</div>
    <p class="sub">내 이번 주 기록: <b class="gold">${mine ? mine + '라운드' : '없음'}</b></p>
    <button class="btn" id="back">돌아가기</button>`, { top: true });
  on('#back', () => go('title'));
};
