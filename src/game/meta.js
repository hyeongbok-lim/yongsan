// 리텐션: 출석 7일, 일일 미션 3개, 주간 도전, 하루 1회 보상 상태.
// 보상 금화는 최고 라운드 목표에 비례해서 언제나 '쓸 만한' 크기가 되게 한다.
import { save, persist } from '../core/save.js';
import { on } from '../core/events.js';
import { dayKey, prevDayKey } from '../core/day.js';
import { weekId } from '../core/week.js';
import { targetFor } from './stats.js';

const unit = () => targetFor(Math.max(1, save.best || 1)); // 보상 기준 금액

// ── 출석 ──
export const ATTEND = [0.5, 0.7, 1, 1.3, 1.6, 2, 4]; // 1~7일차 배율(7일차 크게)
export const checkAttendance = () => {
  const today = dayKey();
  const a = save.attend || (save.attend = { last: '', streak: 0, claimed: '' });
  if (a.last === today) return a;
  a.streak = a.last === prevDayKey(today) ? (a.streak % 7) + 1 : 1;
  a.last = today;
  persist();
  return a;
};
export const attendReward = () => Math.round(unit() * ATTEND[(save.attend?.streak || 1) - 1]);
export const canClaimAttend = () => save.attend && save.attend.claimed !== save.attend.last;
export const claimAttend = (mul = 1) => {
  if (!canClaimAttend()) return 0;
  const v = attendReward() * mul;
  save.wallet += v; save.attend.claimed = save.attend.last;
  if (save.attend.streak === 7) save.title7 = true; // 7일 개근 칭호
  persist();
  return v;
};

// ── 일일 미션 ──
const POOL = [
  { id: 'kill',   n: g => `도둑 ${g}마리 잡기`,      goal: [60, 120, 200] },
  { id: 'pass',   n: g => `라운드 ${g}번 통과`,      goal: [3, 6, 10] },
  { id: 'combo',  n: g => `한 라운드 ${g}콤보 달성`, goal: [15, 25, 40], max: true },
  { id: 'golden', n: g => `황금 도둑 ${g}마리 잡기`, goal: [1, 2, 3] },
  { id: 'buy',    n: g => `비늘 ${g}번 강화`,        goal: [2, 4, 6] },
  { id: 'crit',   n: g => `치명타 ${g}번`,           goal: [30, 60, 100] },
  { id: 'boss',   n: g => `용사 파티 ${g}번 격파`,   goal: [1, 1, 2] },
];
const rnd = (seed, i) => { let h = 0; for (const c of seed + i) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

export const dailyMissions = () => {
  const today = dayKey();
  if (save.daily?.day === today) return save.daily.list;
  // 날짜로 정해지는 3개(같은 날엔 다시 열어도 같음)
  const pool = POOL.filter(m => m.id !== 'boss' || (save.best || 0) >= 5);
  const picks = [];
  for (let i = 0; picks.length < 3 && i < 30; i++) { const m = pool[rnd(today, i) % pool.length]; if (!picks.includes(m)) picks.push(m); }
  const tier = (save.best || 0) >= 15 ? 2 : (save.best || 0) >= 6 ? 1 : 0;
  save.daily = { day: today, list: picks.map(m => ({ id: m.id, goal: m.goal[tier], prog: 0, done: false, claimed: false })) };
  persist();
  return save.daily.list;
};
export const missionName = m => POOL.find(p => p.id === m.id).n(m.goal);
export const missionReward = () => Math.round(unit() * 0.8);
export const claimMission = i => {
  const m = dailyMissions()[i];
  if (!m || !m.done || m.claimed) return 0;
  const v = missionReward(); m.claimed = true; save.wallet += v; persist();
  return v;
};

const bump = (id, n = 1, isMax = false) => {
  const list = dailyMissions();
  list.forEach(m => {
    if (m.id !== id || m.done) return;
    m.prog = isMax ? Math.max(m.prog, n) : m.prog + n;
    if (m.prog >= m.goal) { m.prog = m.goal; m.done = true; }
  });
};

// ── 주간 도전: 이번 주 최고 라운드를 (지난 최고 + 2)까지 ──
export const weekly = () => {
  const w = weekId();
  if (save.weekly?.w !== w) { save.weekly = { w, goal: Math.max(5, (save.best || 0) + 2), claimed: false }; persist(); }
  return save.weekly;
};
export const weeklyProgress = () => save.weekBest?.[weekId()] || 0;
export const weeklyReward = () => Math.round(unit() * 5);
export const claimWeekly = () => {
  const w = weekly();
  if (w.claimed || weeklyProgress() < w.goal) return 0;
  const v = weeklyReward(); w.claimed = true; save.wallet += v; persist();
  return v;
};

// ── 하루 1회: 광고 보고 황금 도둑 소환 ──
export const canSummonGolden = () => save.goldenDay !== dayKey();
export const useSummonGolden = () => { save.goldenDay = dayKey(); save.summonGolden = true; persist(); };

// 이벤트 집계
on('kill', t => { bump('kill'); if (t.T.jackpot) bump('golden'); if (t.T.leader) bump('boss'); });
on('crit', () => bump('crit'));
on('combo', n => bump('combo', n, true));
on('pass', () => bump('pass'));
on('buy', () => { bump('buy'); persist({ silent: true }); });
