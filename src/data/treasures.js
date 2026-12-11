// 보물 도감: 라운드 중 낮은 확률로 드러나는 보물. 모을수록 영구 보너스, 세트를 채우면 추가 보너스.
// g: 등급(1 일반 2 희귀 3 영웅 4 전설), 하나 모을 때마다 금화 +bonus%
export const TGRADE = { 1: { n: '일반', c: '#c8c0d8', bonus: 1, w: 60 }, 2: { n: '희귀', c: '#6cb8ff', bonus: 2, w: 28 }, 3: { n: '영웅', c: '#ff9a3c', bonus: 4, w: 10 }, 4: { n: '전설', c: '#ffd23f', bonus: 8, w: 2 } };
export const TREASURES = [
  { id: 'ring',    n: '왕의 반지',       g: 1, set: 'king' },
  { id: 'scepter', n: '왕홀',           g: 2, set: 'king' },
  { id: 'crown',   n: '잃어버린 왕관',   g: 3, set: 'king' },
  { id: 'dagger',  n: '녹슨 단검',       g: 1, set: 'cursed' },
  { id: 'axe',     n: '피 묻은 도끼',    g: 2, set: 'cursed' },
  { id: 'sword',   n: '저주받은 검',     g: 3, set: 'cursed' },
  { id: 'candle',  n: '꺼지지 않는 촛불', g: 1, set: 'holy' },
  { id: 'relic',   n: '성인의 유골함',   g: 2, set: 'holy' },
  { id: 'chalice', n: '황금 성배',       g: 3, set: 'holy' },
  { id: 'tooth',   n: '고룡의 이빨',     g: 2, set: 'dragon' },
  { id: 'dscale',  n: '오색 비늘',       g: 3, set: 'dragon' },
  { id: 'egg',     n: '용의 알',         g: 4, set: 'dragon' },
];
export const SETS = {
  king:   { n: '왕의 보물',    d: '정산 금화 +10%' },
  cursed: { n: '저주받은 무기', d: '치명타 +5%' },
  holy:   { n: '성물',         d: '라운드 +2초' },
  dragon: { n: '용의 유산',     d: '황금 도둑 확률 +1%' },
};
// 처치 1번당 보물 확률(황금 도둑·용사 격파는 훨씬 높음)
export const dropChance = t => (t.T.leader ? 0.6 : t.T.jackpot ? 0.25 : 0.003);
export const rollTreasure = () => {
  const total = TREASURES.reduce((a, t) => a + TGRADE[t.g].w, 0);
  let x = Math.random() * total;
  return TREASURES.find(t => (x -= TGRADE[t.g].w) < 0) || TREASURES[0];
};
export const setDone = (owned, set) => TREASURES.filter(t => t.set === set).every(t => owned[t.id]);
