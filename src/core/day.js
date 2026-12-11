// 한국 시간 기준 날짜 키(출석·일일 미션·하루 1회 보상)
export const dayKey = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
export const prevDayKey = (key) => new Date(Date.parse(key + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
