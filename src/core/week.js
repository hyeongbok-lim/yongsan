// 이번 주(한국 시간, 월요일 시작) 주차 ID: 2026-W50 — 주간 랭킹에 쓴다
export const weekId = (now = Date.now()) => {
  const d = new Date(now + 9 * 3600e3);
  const day = (d.getUTCDay() + 6) % 7; // 월=0
  const thu = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day + 3));
  const yearStart = Date.UTC(thu.getUTCFullYear(), 0, 1);
  const wk = Math.ceil(((thu - yearStart) / 864e5 + 1) / 7);
  return `${thu.getUTCFullYear()}-W${String(wk).padStart(2, '0')}`;
};
