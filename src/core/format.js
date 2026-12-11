// 금액 표시: 1만 미만은 쉼표, 그 이상은 K·M·B·T 단위.
const UNITS = ['K', 'M', 'B', 'T'];
export const fmt = n => {
  n = Math.floor(n);
  if (n < 1e4) return n.toLocaleString('ko-KR');
  let i = -1;
  while (n >= 1e3 && i < UNITS.length - 1) { n /= 1e3; i++; }
  return n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) + UNITS[i];
};
export const gold = n => fmt(n) + 'G';
