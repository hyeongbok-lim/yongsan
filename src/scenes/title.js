// 타이틀(메뉴 허브): 출석, 꿈 보물, 오늘의 임무, 주간 도전, 하루 1회 황금 도둑, 공지
import { save } from '../core/save.js';
import { gold } from '../core/format.js';
import { unlock, SFX } from '../core/audio.js';
import { show, on, $$, esc } from '../ui/overlay.js';
import { game } from '../game/state.js';
import { go } from './router.js';
import { claimDream } from '../game/dream.js';
import { showRewarded, adsOn, banner } from '../core/ads.js';
import {
  checkAttendance, attendReward, canClaimAttend, claimAttend, ATTEND,
  dailyMissions, missionName, missionReward, claimMission,
  weekly, weeklyProgress, weeklyReward, claimWeekly, canSummonGolden, useSummonGolden,
} from '../game/meta.js';

export const APP_VERSION = '0.11.0';
let notice = '';
export const setNotice = t => { notice = t || ''; };

const firstPlay = () => !save.best && !Object.keys(save.sk).length && !save.wallet;

export const title = () => {
  game.mode = 'idle'; game.R = null;
  banner(true);
  // 첫 플레이: 설명 없이 바로 시작
  if (firstPlay() && !save.seenFirst) { go('play'); return; }
  checkAttendance();
  const a = save.attend, missions = dailyMissions(), wk = weekly();
  const ad = adsOn();
  const attendHtml = canClaimAttend() ? `<div class="panel"><div class="m"><b class="gold">출석 ${a.streak}일차</b><span>${ATTEND.map((_, i) => (i < a.streak ? '■' : '□')).join('')}</span></div>
      <div class="m"><span>${a.streak === 7 ? '7일 개근 보상!' : '오늘의 출석 보상'} <b class="gold">${gold(attendReward())}</b></span>
      <span><button class="btn" id="att" style="font-size:12px;padding:6px 10px">받기</button>${ad ? '<button class="btn ad" id="att2" style="font-size:12px;padding:6px 10px">2배</button>' : ''}</span></div></div>` : '';
  const dreamHtml = save.dreamPending > 0 ? `<div class="panel" style="border-color:#7dff8a88"><div class="m"><b style="color:#7dff8a">꿈 보물</b><b class="gold">${gold(save.dreamPending)}</b></div>
      <div class="m"><span>잠든 용이 꿈에서 모았어요</span><span><button class="btn" id="dr" style="font-size:12px;padding:6px 10px">받기</button>${ad ? '<button class="btn ad" id="dr2" style="font-size:12px;padding:6px 10px">2배</button>' : ''}</span></div></div>` : '';
  const missionHtml = `<div class="panel"><div class="m"><b>오늘의 임무</b><span class="sub">보상 ${gold(missionReward())}</span></div>
    ${missions.map((m, i) => `<div class="m"><span>${missionName(m)} <small class="sub">${m.prog}/${m.goal}</small></span>${m.claimed ? '<span class="sub">완료</span>' : m.done ? `<button class="btn" data-mi="${i}" style="font-size:12px;padding:5px 9px">받기</button>` : ''}</div>
      <div class="prog"><i style="width:${(100 * m.prog / m.goal).toFixed(0)}%"></i></div>`).join('')}
    <div class="m"><span>주간 도전: ${wk.goal}라운드 도달 <small class="sub">${weeklyProgress()}/${wk.goal}</small></span>${wk.claimed ? '<span class="sub">완료</span>' : weeklyProgress() >= wk.goal ? '<button class="btn" id="wk" style="font-size:12px;padding:5px 9px">받기</button>' : `<span class="sub">${gold(weeklyReward())}</span>`}</div></div>`;

  show(`<h1>용산겜</h1><p class="sub">용의 보물산</p>
    ${notice ? `<p class="sub" style="color:#7dff8a;max-width:260px">${esc(notice)}</p>` : ''}
    <div class="rows"><div><span>보유 금화</span><b class="gold">${gold(save.wallet)}</b></div><div><span>최고 라운드</span><b>${save.best}</b></div></div>
    ${attendHtml}${dreamHtml}
    <button class="btn" id="go">${save.round > 1 ? save.round + '라운드 이어하기' : '시작하기'}</button>
    ${ad && canSummonGolden() && save.best >= 1 ? '<button class="btn ad" id="sg" style="font-size:13px">황금 도둑 소환 (하루 1회)</button>' : ''}
    ${save.summonGolden ? '<p class="sub gold">다음 라운드에 황금 도둑이 나타나요</p>' : ''}
    ${missionHtml}
    <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center"><button class="btn ghost" id="tr">용의 비늘</button><button class="btn ghost" id="cx">보물 도감</button><button class="btn ghost" id="rk">랭킹</button><button class="btn ghost" id="st">설정</button></div>
    <span class="ver">v${APP_VERSION}</span>`, { top: true });

  const reward = (fn, mul) => async () => {
    unlock();
    if (mul > 1 && !(await showRewarded('보상 2배'))) return;
    fn(mul); SFX.jackpot(); title();
  };
  on('#go', () => { banner(false); go('play'); });
  on('#att', reward(claimAttend, 1)); on('#att2', reward(claimAttend, 2));
  on('#dr', reward(claimDream, 1)); on('#dr2', reward(claimDream, 2));
  on('#wk', () => { claimWeekly(); SFX.jackpot(); title(); });
  on('#sg', async () => { unlock(); if (await showRewarded('황금 도둑 소환')) { useSummonGolden(); SFX.golden(); title(); } });
  $$('[data-mi]').forEach(b => { b.onclick = () => { claimMission(+b.dataset.mi); SFX.buy(); title(); }; });
  on('#tr', () => { unlock(); go('tree'); });
  on('#cx', () => go('codex'));
  on('#rk', () => go('ranking'));
  on('#st', () => go('settings'));
};
