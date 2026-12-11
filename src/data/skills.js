// 스킬트리: 용의 비늘 60개(역린 8개), 8부위.
// x·y: 트리 화면 위치(%), from: 이어진 비늘(이 중 하나라도 열려 있으면 살 수 있음)
// fx: 단계당 효과. 능력치 계산은 game/stats.js의 규칙을 따른다.
// 비용: 심장에서 몇 칸 떨어졌는지(깊이)로 자동 계산 → skillCost()
import { BALANCE } from '../config/balance.js';

export const PARTS = {
  heart: { n: '심장', c: '#ff6b7a' },
  claw:  { n: '발톱', c: '#ff9a3c' },
  wing:  { n: '날개', c: '#6cb8ff' },
  tail:  { n: '꼬리', c: '#b07aff' },
  eye:   { n: '눈',   c: '#ffe14a' },
  horn:  { n: '뿔',   c: '#e8d8a8' },
  belly: { n: '배',   c: '#7dff8a' },
  mouth: { n: '입',   c: '#ff5a3c' },
};

const pct = v => `${Math.round(v * 100)}%`;

export const SKILLS = [
  // ── 심장: 시작·수면 ──
  { id: 'heart',  p: 'heart', n: '심장', full: '심장 비늘',   max: 5, x: 50, y: 52, from: [],          fx: { greed: 0.04 }, d: '용의 탐욕 목표를 낮춘다', e: l => `목표 -${pct(1 - 0.96 ** l)}` },
  { id: 'sleep',  p: 'heart', n: '잠',   full: '깊은 잠',     max: 5, x: 50, y: 62, from: ['heart'],   fx: { dur: 2 }, d: '라운드 시간이 길어진다', e: l => `라운드 +${2 * l}초` },
  { id: 'vigor',  p: 'heart', n: '맥박', full: '끈질긴 맥박', max: 5, x: 41, y: 57, from: ['heart'],   fx: { failKeep: 0.06 }, d: '분노해도 더 많은 금화를 지킨다', e: l => `분노 시 ${50 + 6 * l}% 보존` },
  { id: 'warmth', p: 'heart', n: '체온', full: '용의 체온',   max: 5, x: 59, y: 57, from: ['heart'],   fx: { startGold: 0.03 }, d: '라운드를 금화가 쌓인 채로 시작한다', e: l => `시작 금화 목표의 ${3 * l}%` },
  { id: 'calm',   p: 'heart', n: '고요', full: '고요한 숨',   max: 5, x: 41, y: 47, from: ['heart'],   fx: { slow: 0.04 }, d: '도둑이 느려진다', e: l => `도둑 이동 -${pct(1 - 0.96 ** l)}` },
  { id: 'heart2', p: 'heart', n: '역린', full: '역린: 두 번째 심장', max: 3, up: { failKeep: 0.05 }, ue: l => `분노 시 보존 +${5 * l}%`, big: true, x: 59, y: 47, from: ['heart'], fx: { heart2: true }, d: '도전마다 한 번, 분노해도 1라운드로 돌아가지 않는다', e: l => (l ? '분노 1회 무시' : '-') },

  // ── 발톱: 공격 (왼팔) ──
  { id: 'dmg',    p: 'claw', n: '발톱', full: '날카로운 발톱', max: 5, x: 32, y: 61, from: ['vigor'], fx: { dmg: 1 }, d: '한 번에 주는 피해', e: l => `공격력 +${l}` },
  { id: 'speed',  p: 'claw', n: '속도', full: '민첩한 앞발',   max: 5, x: 24, y: 66, from: ['dmg'],   fx: { iv: 0.08 }, d: '더 자주 내려찍는다', e: l => `주기 -${pct(1 - 0.92 ** l)}` },
  { id: 'sharp',  p: 'claw', n: '예리', full: '예리한 끝',     max: 3, x: 16, y: 71, from: ['speed'], fx: { critMul: 0.5 }, d: '치명타 피해가 커진다', e: l => `치명타 ×${(3 + 0.5 * l).toFixed(1)}` },
  { id: 'claw2',  p: 'claw', n: '역린', full: '역린: 두 번째 발톱', max: 3, up: { dmg: 1 }, ue: l => `공격력 +${l}`, big: true, x: 9, y: 79, from: ['sharp'], fx: { claws: 1 }, d: '발톱이 하나 더 생긴다', e: l => (l ? '발톱 2개' : '발톱 1개') },
  { id: 'grip',   p: 'claw', n: '악력', full: '움켜쥐기',      max: 3, x: 24, y: 77, from: ['speed'], fx: { follow: 0.25 }, d: '발톱이 손가락을 더 빨리 따라온다', e: l => `따라오는 속도 +${25 * l}%` },
  { id: 'claw3',  p: 'claw', n: '셋째', full: '세 번째 발톱',  max: 3, up: { dmg: 1 }, ue: l => `공격력 +${l}`, x: 17, y: 88, from: ['claw2', 'grip'], fx: { claws: 1 }, d: '발톱이 셋이 된다', e: l => (l ? '발톱 +1' : '-') },
  // (오른팔)
  { id: 'dmg2',   p: 'claw', n: '강철', full: '강철 발톱',     max: 5, x: 68, y: 61, from: ['warmth'], fx: { dmg: 1 }, d: '한 번에 주는 피해', e: l => `공격력 +${l}` },
  { id: 'speed2', p: 'claw', n: '연타', full: '연속 할퀴기',   max: 5, x: 76, y: 66, from: ['dmg2'],   fx: { iv: 0.06 }, d: '더 자주 내려찍는다', e: l => `주기 -${pct(1 - 0.94 ** l)}` },
  { id: 'shatter',p: 'claw', n: '파편', full: '비늘 파편',     max: 3, x: 84, y: 71, from: ['speed2'], fx: { splash: 1 }, d: '내려찍은 자리 주변에도 절반 피해', e: l => (l ? `주변 범위 +${25 * l}%` : '-') },
  { id: 'crush',  p: 'claw', n: '분쇄', full: '분쇄',          max: 3, x: 91, y: 79, from: ['shatter'], fx: { crush: 0.33 }, d: '방패를 부수고 바로 피해를 준다', e: l => `방패 무시 ${Math.min(99, 33 * l)}%` },
  { id: 'slayer', p: 'claw', n: '사냥', full: '용사 사냥',     max: 4, x: 76, y: 77, from: ['speed2'], fx: { bossMul: 0.25 }, d: '용사 파티에게 주는 피해', e: l => `보스 피해 +${25 * l}%` },
  { id: 'claw4',  p: 'claw', n: '넷째', full: '네 번째 발톱',  max: 3, up: { dmg: 1 }, ue: l => `공격력 +${l}`, x: 85, y: 85, from: ['crush', 'slayer'], fx: { claws: 1 }, d: '발톱이 넷이 된다', e: l => (l ? '발톱 +1' : '-') },

  // ── 날개: 범위·속도 ──
  { id: 'range',  p: 'wing', n: '날개', full: '넓은 날개',     max: 5, x: 31, y: 45, from: ['calm'],  fx: { rad: 0.1 }, d: '내려찍는 범위', e: l => `범위 +${10 * l}%` },
  { id: 'range2', p: 'wing', n: '거대', full: '거대한 날개',   max: 5, x: 22, y: 40, from: ['range'], fx: { rad: 0.08 }, d: '내려찍는 범위', e: l => `범위 +${8 * l}%` },
  { id: 'wingbeat',p:'wing', n: '역린', full: '역린: 날갯짓',  max: 3, up: { wingDmg: 1 }, ue: l => `날갯짓 피해 +${l}`, big: true, x: 13, y: 33, from: ['range2'], fx: { wing: true }, d: '8초마다 도둑이 몰린 세 곳을 동시에 후려친다', e: l => (l ? '날갯짓 해금' : '-') },
  { id: 'storm',  p: 'wing', n: '폭풍', full: '폭풍 날개',     max: 3, x: 6, y: 24, from: ['wingbeat'], fx: { wingEvery: 0.12 }, d: '날갯짓이 더 자주', e: l => `주기 -${pct(1 - 0.88 ** l)}` },
  { id: 'gale',   p: 'wing', n: '돌풍', full: '돌풍',          max: 3, x: 16, y: 22, from: ['wingbeat'], fx: { wingDmg: 1 }, d: '날갯짓 피해', e: l => `날갯짓 피해 +${l}` },
  { id: 'wind',   p: 'wing', n: '바람', full: '바람의 장막',   max: 5, x: 71, y: 45, from: ['heart2'], fx: { slow: 0.04 }, d: '도둑이 느려진다', e: l => `도둑 이동 -${pct(1 - 0.96 ** l)}` },
  { id: 'swift',  p: 'wing', n: '비행', full: '날쌘 비행',     max: 3, x: 78, y: 40, from: ['wind'], fx: { follow: 0.2 }, d: '발톱이 손가락을 더 빨리 따라온다', e: l => `따라오는 속도 +${20 * l}%` },
  { id: 'tempo',  p: 'wing', n: '박자', full: '사냥의 박자',   max: 5, x: 87, y: 33, from: ['swift'], fx: { comboWindow: 0.3 }, d: '콤보가 더 오래 유지된다', e: l => `콤보 유지 +${(0.3 * l).toFixed(1)}초` },
  { id: 'shade',  p: 'wing', n: '그늘', full: '날개 그늘',     max: 3, x: 94, y: 24, from: ['tempo'], fx: { hideCut: 0.2 }, d: '땅굴·그림자 도둑이 덜 숨는다', e: l => `숨는 시간 -${20 * l}%` },
  { id: 'echo',   p: 'wing', n: '울림', full: '메아리 날갯짓', max: 3, up: { wingEvery: 0.06 }, ue: l => `날갯짓 주기 -${6 * l}%`, x: 84, y: 22, from: ['tempo'], fx: { echo: true }, d: '날갯짓이 한 번 더 이어진다', e: l => (l ? '날갯짓 2연타' : '-') },

  // ── 눈: 치명·탐지 ──
  { id: 'crit',   p: 'eye', n: '눈',   full: '용의 눈빛',     max: 5, x: 50, y: 42, from: ['heart'], fx: { crit: 0.04 }, d: '치명타 확률', e: l => `치명타 +${4 * l}%` },
  { id: 'combo',  p: 'eye', n: '콤보', full: '사냥 본능',     max: 5, x: 40, y: 38, from: ['crit'], fx: { combo: 0.02 }, d: '연속 처치 보너스', e: l => `콤보당 +${3 + 2 * l}%` },
  { id: 'focus',  p: 'eye', n: '집중', full: '집중',          max: 3, x: 33, y: 31, from: ['combo'], fx: { comboCap: 15 }, d: '콤보 배율 상한이 높아진다', e: l => `콤보 상한 ${40 + 15 * l}` },
  { id: 'golden', p: 'eye', n: '황금', full: '황금 냄새',     max: 3, x: 60, y: 38, from: ['crit'], fx: { goldChance: 0.005 }, d: '황금 도둑 등장 확률', e: l => `황금 도둑 ${(1 + 0.5 * l).toFixed(1)}%` },
  { id: 'dragoneye',p:'eye', n: '역린', full: '역린: 용의 눈', max: 3, up: { goldChance: 0.005 }, ue: l => `황금 도둑 +${(0.5 * l).toFixed(1)}%`, big: true, x: 67, y: 31, from: ['golden'], fx: { reveal: true, goldX: 1 }, d: '숨은 도둑이 드러나고 황금 도둑이 두 배로 나온다', e: l => (l ? '탐지 + 황금 도둑 ×2' : '-') },
  { id: 'insight',p: 'eye', n: '혜안', full: '꿰뚫는 눈',     max: 3, x: 73, y: 23, from: ['dragoneye'], fx: { critMul: 0.5 }, d: '치명타 피해가 커진다', e: l => `치명타 피해 +${(0.5 * l).toFixed(1)}` },

  // ── 뿔: 희귀 드롭 ──
  { id: 'bounty', p: 'horn', n: '뿔',   full: '황금 뿔',       max: 5, x: 29, y: 23, from: ['focus'], fx: { loot: 0.15 }, d: '도둑이 떨구는 금화', e: l => `금화 +${15 * l}%` },
  { id: 'bounty2',p: 'horn', n: '왕관', full: '왕관 뿔',       max: 5, x: 25, y: 14, from: ['bounty'], fx: { loot: 0.12 }, d: '도둑이 떨구는 금화', e: l => `금화 +${12 * l}%` },
  { id: 'relic4', p: 'horn', n: '역린', full: '역린: 보물 감정', max: 3, up: { luck: 1 }, ue: l => `좋은 유물 확률 +${40 * l}%`, big: true, x: 21, y: 5, from: ['bounty2'], fx: { relicPick: 1 }, d: '유물을 4개 중에서 고른다', e: l => (l ? '유물 4택1' : '유물 3택1') },
  { id: 'jackpot',p: 'horn', n: '보물', full: '보물 냄새',     max: 3, x: 35, y: 9, from: ['bounty'], fx: { jackpotMul: 0.5 }, d: '황금 도둑이 더 많이 떨군다', e: l => `황금 도둑 금화 +${50 * l}%` },
  { id: 'luck',   p: 'horn', n: '행운', full: '행운의 뿔',     max: 3, x: 77, y: 14, from: ['insight'], fx: { luck: 1 }, d: '희귀·영웅 유물이 더 자주 나온다', e: l => `좋은 유물 확률 +${40 * l}%` },
  { id: 'trophy', p: 'horn', n: '전리', full: '전리품',        max: 3, x: 81, y: 5, from: ['luck'], fx: { trophy: 0.5 }, d: '용사 파티가 더 많이 떨군다', e: l => `보스 금화 +${50 * l}%` },

  // ── 배: 재화·방치 ──
  { id: 'settle', p: 'belly', n: '포만', full: '포만감',        max: 5, x: 50, y: 70, from: ['sleep'], fx: { settle: 0.05 }, d: '통과 시 정산 금화 보너스', e: l => `정산 +${5 * l}%` },
  { id: 'hoarder',p: 'belly', n: '수집', full: '수집가',        max: 3, x: 41, y: 74, from: ['settle'], fx: { hoarder: 0.1 }, d: '목표를 넘긴 금화에 보너스', e: l => `초과분 +${10 * l}%` },
  { id: 'interest',p:'belly', n: '이자', full: '용의 이자',     max: 3, x: 59, y: 74, from: ['settle'], fx: { interest: 0.01 }, d: '통과 시 가진 금화에 이자 (이번 라운드 수입까지)', e: l => `이자 ${l}%` },
  { id: 'dream',  p: 'belly', n: '역린', full: '역린: 꿈 보물', max: 3, up: { dreamRate: 0.25 }, ue: l => `꿈 보물 +${25 * l}%`, big: true, x: 50, y: 80, from: ['hoarder', 'interest'], fx: { dream: true }, d: '접속하지 않는 동안 꿈 보물이 쌓인다(최대 8시간)', e: l => (l ? '오프라인 수익' : '-') },
  { id: 'dream2', p: 'belly', n: '긴꿈', full: '긴 꿈',         max: 2, x: 42, y: 86, from: ['dream'], fx: { dreamHours: 2 }, d: '꿈 보물이 더 오래 쌓인다', e: l => `최대 ${8 + 2 * l}시간` },
  { id: 'dreamrate',p:'belly',n: '단꿈', full: '달콤한 꿈',     max: 4, x: 58, y: 86, from: ['dream'], fx: { dreamRate: 0.25 }, d: '꿈 보물이 더 빨리 쌓인다', e: l => `꿈 보물 +${25 * l}%` },
  { id: 'feast',  p: 'belly', n: '잔치', full: '잔치',          max: 3, up: { loot: 0.05 }, ue: l => `금화 +${5 * l}%`, x: 50, y: 92, from: ['dream2', 'dreamrate'], fx: { feast: true }, d: '25콤보 이상이면 금화 +25%', e: l => (l ? '잔치 해금' : '-') },

  // ── 꼬리: 광역 ──
  { id: 'guard',  p: 'tail', n: '수호', full: '두꺼운 비늘',   max: 5, x: 59, y: 96, from: ['feast'], fx: { steal: 0.1 }, d: '도둑이 훔치는 양을 줄인다', e: l => `훔치는 양 -${pct(1 - 0.9 ** l)}` },
  { id: 'tail',   p: 'tail', n: '역린', full: '역린: 꼬리치기', max: 3, up: { tailDmg: 1 }, ue: l => `꼬리 피해 +${l}`, big: true, x: 70, y: 97, from: ['guard'], fx: { tail: true }, d: '5초마다 모든 도둑을 후려친다', e: l => (l ? '꼬리치기 해금' : '-') },
  { id: 'tailpow',p: 'tail', n: '근육', full: '꼬리 근육',     max: 5, x: 81, y: 94, from: ['tail'], fx: { tailDmg: 1 }, d: '꼬리치기 피해', e: l => `꼬리 피해 +${l}` },
  { id: 'tailspd',p: 'tail', n: '채찍', full: '채찍 꼬리',     max: 5, x: 89, y: 99, from: ['tailpow'], fx: { tailEvery: 0.08 }, d: '꼬리치기가 더 자주', e: l => `주기 -${pct(1 - 0.92 ** l)}` },
  { id: 'spike',  p: 'tail', n: '가시', full: '가시 꼬리',     max: 3, up: { critMul: 0.25 }, ue: l => `치명타 피해 +${(0.25 * l).toFixed(2)}`, x: 95, y: 91, from: ['tailspd'], fx: { spike: true }, d: '꼬리치기에도 치명타가 터진다', e: l => (l ? '꼬리 치명타' : '-') },
  { id: 'thorn',  p: 'tail', n: '역가시',full: '역가시',        max: 3, x: 41, y: 96, from: ['feast'], fx: { thorn: 0.15 }, d: '도망친 도둑이 금화 일부를 흘린다', e: l => `도망 금화 ${15 * l}% 회수` },
  { id: 'coil',   p: 'tail', n: '똬리', full: '똬리',          max: 3, up: { iv: 0.03 }, ue: l => `공격 주기 -${3 * l}%`, x: 31, y: 98, from: ['thorn'], fx: { coil: true }, d: '마지막 6초 동안 공격 주기 -25%', e: l => (l ? '막판 몰아치기' : '-') },

  // ── 입: 특수 기술 ──
  { id: 'fang',   p: 'mouth', n: '독니', full: '독니',          max: 5, x: 50, y: 34, from: ['crit'], fx: { fang: 0.1 }, d: '치명타로 잡으면 금화 보너스', e: l => `치명타 처치 금화 +${10 * l}%` },
  { id: 'breath', p: 'mouth', n: '역린', full: '역린: 용의 숨결', max: 3, up: { breathMul: 0.5 }, ue: l => `숨결 피해 +${50 * l}%`, big: true, x: 50, y: 25, from: ['fang'], fx: { breath: true }, d: '처치할 때마다 숨결이 차고, 가득 차면 발톱 높이로 화염을 뿜는다', e: l => (l ? '숨결 해금' : '-') },
  { id: 'breathpow',p:'mouth',n: '화염', full: '화염 강화',     max: 3, x: 42, y: 17, from: ['breath'], fx: { breathMul: 0.5 }, d: '숨결 피해', e: l => `숨결 피해 +${50 * l}%` },
  { id: 'breathfill',p:'mouth',n:'불씨', full: '불씨',          max: 3, x: 58, y: 17, from: ['breath'], fx: { breathFill: 0.2 }, d: '숨결이 더 빨리 찬다', e: l => `충전 +${20 * l}%` },
  { id: 'roar',   p: 'mouth', n: '포효', full: '포효',          max: 3, up: { roarLen: 0.25 }, ue: l => `정지 +${(0.25 * l).toFixed(2)}초`, x: 50, y: 10, from: ['breathpow', 'breathfill'], fx: { roar: true }, d: '10초마다 모든 도둑을 1초 얼어붙게 한다', e: l => (l ? '포효 해금' : '-') },
  { id: 'roarlen',p: 'mouth', n: '울음', full: '울부짖음',      max: 2, x: 50, y: 2, from: ['roar'], fx: { roarLen: 0.5 }, d: '포효가 더 오래 얼린다', e: l => `정지 ${1 + 0.5 * l}초` },
];

export const skillById = id => SKILLS.find(s => s.id === id);

// 효과 설명: 기본 효과 + (Lv2부터 붙는) 강화 효과
export const effectText = (s, l) => {
  const base = s.up ? s.e(Math.min(l, 1)) : s.e(l);
  return s.up && l > 1 ? `${base} · ${s.ue(l - 1)}` : base;
};
export const LINKS = SKILLS.flatMap(s => s.from.map(f => [f, s.id]));

// 심장에서의 깊이(가장 짧은 경로)
const DEPTH = (() => {
  const d = { heart: 0 }, q = ['heart'];
  while (q.length) {
    const cur = q.shift();
    SKILLS.filter(s => s.from.includes(cur)).forEach(s => { if (d[s.id] == null) { d[s.id] = d[cur] + 1; q.push(s.id); } });
  }
  return d;
})();
export const depthOf = id => DEPTH[id] ?? 0;

// 비용 = base × tierGrowth^깊이 × (역린 bigMul, 1단계짜리 singleMul) × levelGrowth^단계 × inflation^(지금까지 산 총 단계)
// inflation: 비늘을 살 때마다 모든 비늘 값이 오른다 → 한 도전에서 트리를 몰아 사지 못하고, 실패를 거듭하며 천천히 채운다
let ownedLevels = () => 0;
export const setOwnedLevels = fn => { ownedLevels = fn; };
// 앞쪽 inflationKnee 단계까지는 가파르게, 그 뒤는 lateInflation으로 완만하게
const inflationAt = n => {
  const k = BALANCE.skills, a = Math.min(n, k.inflationKnee);
  return k.inflation ** a * k.lateInflation ** Math.max(0, n - k.inflationKnee);
};
export const skillCost = (s, level) => {
  const k = BALANCE.skills;
  return Math.round(k.base * k.tierGrowth ** depthOf(s.id) * (s.big ? k.bigMul : 1) * (s.up && !s.big ? k.singleMul : 1)
    * k.levelGrowth ** level * inflationAt(ownedLevels()));
};

// 트리 배경: 부위별 실루엣 조각(0~100 좌표). 부위 완성도만큼 금빛으로 채워진다.
export const SILHOUETTE = {
  wing:  ['36,50 30,36 20,26 8,14 0,22 2,38 10,46 22,52', '64,50 70,36 80,26 92,14 100,22 98,38 90,46 78,52'],
  horn:  ['40,30 34,20 28,10 20,0 24,14 30,26', '60,30 66,20 72,10 82,0 78,14 70,26'],
  eye:   ['36,44 34,34 42,28 50,30 58,28 66,34 64,44 50,46', '66,34 72,26 76,30 70,38'],
  mouth: ['44,40 42,26 44,14 48,2 52,2 56,14 58,26 56,40'],
  heart: ['50,42 62,50 62,60 50,66 38,60 38,50'],
  claw:  ['38,58 28,62 16,68 6,78 10,90 22,92 30,80 38,66', '62,58 72,62 84,68 94,78 90,90 78,92 70,80 62,66'],
  belly: ['40,64 60,64 62,80 56,92 44,92 38,80'],
  tail:  ['56,90 70,94 84,92 96,94 92,100 70,100 56,98', '44,90 36,94 28,96 30,100 44,100'],
};
