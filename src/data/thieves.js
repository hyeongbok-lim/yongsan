// 도둑 종류. hp·sp(px/초)·loot(1라운드 기준 금화)는 밸런스 기준값.
// weight: 등장 풀 가중치(0이면 일반 풀에 안 나옴), from: 첫 등장 라운드.
// 특수 성질
//   zig     지그재그 이동
//   shield  첫 공격을 막음
//   burrow  땅속으로 숨었다 나왔다 함, 숨은 동안 무적 (눈 계열로 드러남)
//   shadow  반투명, 가끔만 실체화 (실체화했을 때만 맞음, 눈 계열로 드러남)
//   steal   보물산에서 훔치는 양 배율
//   jackpot 잭팟 연출
//   boss    보스(용사 파티). 용 앞까지 와서 찌르면 수면 게이지가 급상승
export const THIEVES = {
  gob:    { name: '꼬마 고블린', hp: 1, sp: 22, loot: 8,   spr: 'gob',  from: 1, weight: 4 },
  rat:    { name: '쥐도둑',     hp: 1, sp: 40, loot: 6,   spr: 'rat',  from: 2, weight: 2, zig: true },
  shield: { name: '방패 고블린', hp: 2, sp: 17, loot: 15,  spr: 'gob',  from: 3, weight: 2, shield: true },
  burrow: { name: '땅굴 도둑',   hp: 2, sp: 26, loot: 14,  spr: 'bur',  from: 4, weight: 2, burrow: true },
  sack:   { name: '자루 도둑',   hp: 4, sp: 14, loot: 45,  spr: 'sac',  from: 6, weight: 1, steal: 3 },
  shadow: { name: '그림자 도둑', hp: 2, sp: 30, loot: 20,  spr: 'sha',  from: 8, weight: 2, shadow: true },
  gold:   { name: '황금 도둑',   hp: 3, sp: 58, loot: 160, spr: 'gold', from: 1, weight: 0, jackpot: true },
  hero:   { name: '용사',       hp: 30, sp: 13, loot: 500, spr: 'hero', from: 5, weight: 0, boss: true, leader: true },
  squire: { name: '견습 용사',   hp: 8,  sp: 17, loot: 90,  spr: 'sq',   from: 5, weight: 0, boss: true },
};
