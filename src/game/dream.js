// 꿈 보물(오프라인 수익): 꿈 보물 역린을 연 뒤, 접속하지 않은 시간만큼 금화가 쌓인다.
import { BALANCE as B } from '../config/balance.js';
import { save, persist } from '../core/save.js';
import { stats, targetFor } from './stats.js';

// 앱을 열 때 한 번: 마지막 접속 이후 쌓인 양을 계산해 dreamPending에 더한다
export const accrueDream = (now = Date.now()) => {
  const st = stats();
  if (!st.dream || !save.lastSeen) return 0;
  const minutes = (now - save.lastSeen) / 60000;
  if (minutes < B.dream.minMinutes) return 0;
  const hours = Math.min(minutes / 60, st.dreamHours);
  const perHour = targetFor(Math.max(1, save.best), st) * B.dream.rateOfBest * st.dreamRate;
  const amount = Math.round(perHour * hours);
  save.dreamPending = (save.dreamPending || 0) + amount;
  persist();
  return amount;
};

export const claimDream = (mul = 1) => {
  const v = Math.round((save.dreamPending || 0) * mul);
  save.wallet += v; save.dreamPending = 0; persist();
  return v;
};
