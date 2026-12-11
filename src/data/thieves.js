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
//   fly     공중을 날아다닌다(맞히는 기준은 바닥 그림자)
//   time    잡으면 용이 그만큼(초) 더 잔다
//   bomb    잡으면 주변 도둑까지 폭발, 보물산에 닿으면 금화가 날아간다
//   split   잡으면 꼬마 슬라임 N마리로 나뉜다
//   drop    천장에서 실을 타고 내려온다
//   healer  주기적으로 주변 도둑에게 방패를 씌운다
//   dodge   발톱이 내려오면 그 확률로 순간이동해 피한다
//   armor   한 번에 1씩만 다친다(분쇄 확률만큼 관통)
//   treasureMul 보물 발견 확률 배율
//   d       도감·첫 등장 설명
export const THIEVES = {
  gob:    { name: '꼬마 고블린', hp: 1, sp: 22, loot: 8,   spr: 'gob',  from: 1, weight: 4, d: '가장 흔한 좀도둑' },
  rat:    { name: '쥐도둑',     hp: 1, sp: 40, loot: 6,   spr: 'rat',  from: 2, weight: 2, zig: true, d: '빠르게 지그재그로 달린다' },
  shield: { name: '방패 고블린', hp: 2, sp: 17, loot: 15,  spr: 'shd',  from: 3, weight: 2, shield: true, d: '첫 공격은 방패로 막는다' },
  bat:    { name: '박쥐 도둑',   hp: 1, sp: 36, loot: 10,  spr: 'bat',  from: 4, weight: 1.5, fly: true, d: '날아다닌다. 바닥 그림자를 노려라' },
  fairy:  { name: '시간 요정',   hp: 1, sp: 48, loot: 5,   spr: 'fairy', from: 7, weight: 0.45, zig: true, time: 2, sc: 0.8, d: '잡으면 용이 2초 더 잔다' },
  burrow: { name: '땅굴 도둑',   hp: 2, sp: 26, loot: 14,  spr: 'bur',  from: 5, weight: 2, burrow: true, d: '땅속에 숨었다 나왔다 한다' },
  bomb:   { name: '폭탄 고블린', hp: 2, sp: 20, loot: 18,  spr: 'bomb', from: 6, weight: 1.3, bomb: true, d: '잡으면 주변까지 펑! 보물산에 닿으면 금화가 날아간다' },
  slime:  { name: '분열 슬라임', hp: 3, sp: 16, loot: 22,  spr: 'slime', from: 9, weight: 1.4, split: 2, d: '잡으면 둘로 나뉜다' },
  sack:   { name: '자루 도둑',   hp: 4, sp: 14, loot: 45,  spr: 'sac',  from: 8, weight: 1, steal: 3, d: '한 번에 세 배를 훔친다' },
  spider: { name: '천장 거미',   hp: 2, sp: 24, loot: 20,  spr: 'spider', from: 11, weight: 1.3, drop: true, d: '천장에서 실을 타고 내려온다' },
  shaman: { name: '고블린 주술사', hp: 3, sp: 12, loot: 30, spr: 'sham', from: 13, weight: 1, healer: true, d: '주변 도둑에게 방패를 씌운다. 먼저 잡아라' },
  shadow: { name: '그림자 도둑', hp: 2, sp: 30, loot: 20,  spr: 'sha',  from: 12, weight: 2, shadow: true, d: '가끔만 실체가 된다' },
  mimic:  { name: '미믹',       hp: 6, sp: 11, loot: 70,  spr: 'mimic', from: 15, weight: 0.8, steal: 4, treasureMul: 3, d: '느리지만 한입에 네 배. 보물이 잘 나온다' },
  ninja:  { name: '닌자 도둑',   hp: 2, sp: 34, loot: 28,  spr: 'ninja', from: 17, weight: 1.2, dodge: 0.45, d: '발톱이 내려오면 순간이동으로 피한다' },
  knight: { name: '갑옷 기사',   hp: 7, sp: 14, loot: 55,  spr: 'knight', from: 19, weight: 1, armor: true, d: '한 번에 1씩만 다친다. 분쇄로 뚫어라' },
  slimeS: { name: '꼬마 슬라임', hp: 1, sp: 26, loot: 7,   spr: 'slime', from: 99, weight: 0, sc: 0.6, d: '분열 슬라임의 조각' },
  gold:   { name: '황금 도둑',   hp: 3, sp: 58, loot: 160, spr: 'gold', from: 1, weight: 0, jackpot: true, d: '드물게 나타나는 금화 덩어리' },
  hero:   { name: '용사',       hp: 30, sp: 13, loot: 500, spr: 'hero', from: 5, weight: 0, boss: true, leader: true, d: '5라운드마다 용을 찌르러 온다' },
  squire: { name: '견습 용사',   hp: 8,  sp: 17, loot: 90,  spr: 'sq',   from: 5, weight: 0, boss: true, d: '용사를 지키는 동료' },
};
