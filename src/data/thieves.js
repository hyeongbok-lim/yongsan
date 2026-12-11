// 도둑 종류. hp·sp(px/초)·loot(1라운드 기준 금화)는 밸런스 기준값.
// weight: 등장 풀 가중치, from: 첫 등장 라운드. golden은 확률로 따로 뽑는다.
export const THIEVES = {
  gob:    { name: '꼬마 고블린', hp: 1, sp: 22, loot: 8,   spr: 'gob',  from: 1, weight: 2 },
  rat:    { name: '쥐도둑',     hp: 1, sp: 40, loot: 6,   spr: 'rat',  from: 2, weight: 1, zig: true },
  shield: { name: '방패 고블린', hp: 2, sp: 17, loot: 15,  spr: 'gob',  from: 3, weight: 1, shield: true },
  gold:   { name: '황금 도둑',   hp: 3, sp: 58, loot: 300, spr: 'gold', from: 1, weight: 0, jackpot: true },
};
