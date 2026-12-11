// 팔레트: 문자 → 색. 색을 바꾸려면 여기만 고치면 된다.
export const INK = '#140a18'; // 외곽선

export const PAL = {
  k: INK, g: '#4f8a35', G: '#8fd14f', d: '#2f5a24', r: '#ff4a3d', b: '#6b4423', B: '#9a6a35',
  y: '#ffd23f', Y: '#fff3a0', o: '#c8901a', m: '#6e6478', M: '#a89fb5', n: '#e8a0b0',
  s: '#8a94a6', S: '#d0d8e8', w: '#f0e8d8',
};

// 황금 도둑: 고블린 맵을 금색 팔레트로 다시 칠한다
export const GOLD_PAL = { ...PAL, g: '#e0a820', G: '#fff08a', d: '#9a6a10', b: '#c8901a', B: '#ffd23f' };

// 땅굴 도둑: 흙빛 고블린 + 회색 두건
export const BURROW_PAL = { ...PAL, g: '#8a6a3a', G: '#b8945a', d: '#5a4220', b: '#3a3a48', B: '#5a5a6a', r: '#ffb040' };
// 자루 도둑: 짙은 초록 + 붉은 두건
export const SACK_PAL = { ...PAL, g: '#3f6e2a', G: '#6aa040', b: '#7a2a2a', B: '#a83a3a' };
// 그림자 도둑: 보라 그림자 + 붉은 눈
export const SHADOW_PAL = { ...PAL, g: '#3a2a5a', G: '#6a4a9a', d: '#1a1030', r: '#ff3060', b: '#20142e', B: '#3a2850' };
// 용사: 은빛 갑옷 + 붉은 망토 / 견습 용사: 청동 + 푸른 망토
export const HERO_PAL = { ...PAL, S: '#d0d8e8', s: '#8a94a6', r: '#b02838', w: '#f0c8a0', y: '#ffd23f', b: '#5a3a20', e: '#5ad0ff' };
export const SQUIRE_PAL = { ...HERO_PAL, S: '#c8945a', s: '#7a5428', r: '#2f5a9a', e: '#f0e8d8' };

// 발톱(화염룡 비늘색)
export const CLAW_PAL = { ...PAL, L: '#c23a4e', R: '#8e2236', r: '#55142a' };

// 용 몸통: L 밝은 비늘, R 기본, r 그늘, h·H 뿔
export const DRAGON = { L: '#c23a4e', R: '#8e2236', r: '#55142a', h: '#e2d3a8', H: '#a8916a' };

export const HOARD = ['#ffd23f', '#f5b82e', '#c8901a', '#ffe680'];

export const UI = { gold: '#ffd23f', goldHi: '#fff3a0', red: '#e04858', crit: '#ff6b5a', ok: '#7dff8a', sleep: '#7a5cff', dim: '#9b8fb3', shadow: '#0a0612' };
