// 유물: 이번 도전(분노 전까지)에만 유지되는 보너스.
export const RELICS = [
  { id: 'crown', n: '탐욕의 왕관', d: '금화 +30%' },
  { id: 'bolt',  n: '번개 발톱',   d: '공격 주기 -20%' },
  { id: 'giant', n: '거인의 손톱', d: '범위 +30%' },
  { id: 'ruby',  n: '피의 루비',   d: '치명타 +15%' },
  { id: 'glass', n: '모래시계',    d: '라운드 +10초' },
  { id: 'bait',  n: '끈끈한 금화', d: '도둑 이동 -20%' },
  { id: 'scale', n: '용비늘 자물쇠', d: '훔치는 양 -40%' },
  { id: 'lucky', n: '행운의 동전', d: '황금 도둑 확률 ×3' },
];
export const relicById = id => RELICS.find(r => r.id === id);
