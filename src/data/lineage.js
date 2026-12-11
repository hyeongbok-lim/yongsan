// 용 계보(환생): 한 용의 비늘을 다 채우면 다음 용을 깨울 수 있다. 금화·비늘은 초기화, 영구 보너스는 누적.
export const DRAGONS = [
  { id: 'fire',    n: '화염룡', cave: '용암 동굴',   bonus: '금화 +25%',        body: '#a3263c', horn: '#e6d6a8', eye: '#ffcf3a', glow: '#ff7a1a', tint: 'rgba(255,80,40,.06)' },
  { id: 'ice',     n: '빙룡',   cave: '얼음 동굴',   bonus: '도둑 이동 -10%',   body: '#2f6aa8', horn: '#e8f4ff', eye: '#a8f0ff', glow: '#5ad0ff', tint: 'rgba(120,200,255,.08)' },
  { id: 'poison',  n: '독룡',   cave: '늪지대',      bonus: '치명타 +5%',       body: '#3f7a2a', horn: '#d8e0a0', eye: '#e8ff5a', glow: '#9aff3a', tint: 'rgba(120,255,80,.06)' },
  { id: 'thunder', n: '뇌룡',   cave: '폭풍 봉우리', bonus: '공격 주기 -10%',   body: '#5a3a9a', horn: '#e0d0ff', eye: '#fff07a', glow: '#c08aff', tint: 'rgba(180,120,255,.07)' },
  { id: 'ancient', n: '고룡',   cave: '무너진 왕성', bonus: '정산 금화 ×2',     body: '#6a6a72', horn: '#f0e0b0', eye: '#ffd23f', glow: '#ffb020', tint: 'rgba(200,200,210,.05)' },
];
export const currentDragon = save => DRAGONS[Math.min(save.lineage || 0, DRAGONS.length - 1)];
