// 스킬트리: 용의 비늘. x·y는 용 실루엣 위의 위치(%), c는 1단계 비용(G).
// 비용은 단계마다 ×COST_GROWTH. big은 역린(판도를 바꾸는 큰 노드).
import { BALANCE } from '../config/balance.js';

export const skillCost = (s, level) => Math.round(s.c * BALANCE.skills.costMul * BALANCE.skills.costGrowth ** level);

export const SKILLS = [
  { id: 'heart',  n: '심장', full: '심장 비늘',        max: 5, c: 60,   x: 50, y: 50, d: '용의 탐욕 목표를 낮춘다', e: l => `목표 -${5 * l}%` },
  { id: 'dmg',    n: '발톱', full: '날카로운 발톱',     max: 5, c: 45,   x: 31, y: 58, d: '한 번에 주는 피해', e: l => `공격력 ${1 + l}` },
  { id: 'speed',  n: '속도', full: '민첩한 앞발',       max: 5, c: 55,   x: 18, y: 70, d: '더 자주 내려찍는다', e: l => `주기 ${(BALANCE.claw.interval * BALANCE.claw.intervalPerLv ** l).toFixed(2)}초` },
  { id: 'claw2',  n: '역린', full: '역린: 두 번째 발톱', max: 1, c: 600,  x: 11, y: 84, big: true, d: '발톱이 하나 더 생긴다', e: l => (l ? '발톱 2개' : '발톱 1개') },
  { id: 'claw3',  n: '역린', full: '역린: 세 번째 발톱', max: 1, c: 4000, x: 24, y: 95, big: true, d: '발톱이 셋이 된다', e: l => (l ? '발톱 +1' : '-') },
  { id: 'crit',   n: '눈',   full: '용의 눈',          max: 5, c: 90,   x: 50, y: 34, d: '치명타 확률', e: l => `치명타 ${5 + 5 * l}%` },
  { id: 'combo',  n: '콤보', full: '사냥 본능',         max: 5, c: 140,  x: 35, y: 21, d: '연속 처치 보너스', e: l => `콤보당 +${3 + 2 * l}%` },
  { id: 'bounty', n: '뿔',   full: '황금 뿔',          max: 5, c: 110,  x: 65, y: 21, d: '도둑이 떨구는 금화', e: l => `금화 +${20 * l}%` },
  { id: 'golden', n: '황금', full: '황금 냄새',         max: 3, c: 400,  x: 65, y: 7,  d: '황금 도둑 등장 확률', e: l => `황금 도둑 ${(1 + 0.5 * l).toFixed(1)}%` },
  { id: 'range',  n: '날개', full: '넓은 날개',         max: 5, c: 50,   x: 69, y: 58, d: '내려찍는 범위', e: l => `범위 +${12 * l}%` },
  { id: 'guard',  n: '수호', full: '두꺼운 비늘',       max: 5, c: 120,  x: 82, y: 71, d: '도둑이 훔치는 양을 줄인다', e: l => `훔치는 양 -${Math.round((1 - 0.88 ** l) * 100)}%` },
  { id: 'sleep',  n: '수면', full: '깊은 잠',          max: 5, c: 80,   x: 50, y: 67, d: '라운드 시간이 길어진다', e: l => `라운드 ${60 + 5 * l}초` },
  { id: 'tail',   n: '역린', full: '역린: 꼬리치기',     max: 1, c: 1500, x: 50, y: 84, big: true, d: '7초마다 모든 도둑을 후려친다', e: l => (l ? '꼬리치기 해금' : '-') },
];

export const LINKS = [
  ['heart', 'dmg'], ['dmg', 'speed'], ['speed', 'claw2'], ['claw2', 'claw3'],
  ['heart', 'crit'], ['crit', 'combo'], ['crit', 'bounty'], ['bounty', 'golden'],
  ['heart', 'range'], ['range', 'guard'], ['heart', 'sleep'], ['sleep', 'tail'],
];

export const skillById = id => SKILLS.find(s => s.id === id);

// 용 실루엣(스킬트리 배경). 0~100 좌표.
export const DRAGON_SILHOUETTE = '50,2 57,10 59,19 67,16 80,8 97,20 93,40 80,45 70,47 66,57 74,67 66,80 58,88 53,97 50,100 47,97 42,88 34,80 26,67 34,57 30,47 20,45 7,40 3,20 20,8 33,16 41,19 43,10';
