// 팔레트: 문자 → 색. 색을 바꾸려면 여기만 고치면 된다.
export const INK = '#140a18'; // 외곽선

export const PAL = {
  k: INK, g: '#4f8a35', G: '#8fd14f', d: '#2f5a24', r: '#ff4a3d', b: '#6b4423', B: '#9a6a35',
  y: '#ffd23f', Y: '#fff3a0', o: '#c8901a', m: '#6e6478', M: '#a89fb5', n: '#e8a0b0',
  s: '#8a94a6', S: '#d0d8e8', w: '#f0e8d8',
};

// 황금 도둑: 고블린 맵을 금색 팔레트로 다시 칠한다
export const GOLD_PAL = { ...PAL, g: '#e0a820', G: '#fff08a', d: '#9a6a10', b: '#c8901a', B: '#ffd23f' };

// 발톱(화염룡 비늘색)
export const CLAW_PAL = { ...PAL, L: '#c23a4e', R: '#8e2236', r: '#55142a' };

// 용 몸통: L 밝은 비늘, R 기본, r 그늘, h·H 뿔
export const DRAGON = { L: '#c23a4e', R: '#8e2236', r: '#55142a', h: '#e2d3a8', H: '#a8916a' };

export const HOARD = ['#ffd23f', '#f5b82e', '#c8901a', '#ffe680'];

export const UI = { gold: '#ffd23f', goldHi: '#fff3a0', red: '#e04858', crit: '#ff6b5a', ok: '#7dff8a', sleep: '#7a5cff', dim: '#9b8fb3', shadow: '#0a0612' };
