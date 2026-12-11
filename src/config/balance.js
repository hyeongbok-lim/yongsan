// 밸런스 테이블: 게임의 모든 수치를 이 파일 한 곳에서 조정한다.
// 기준점은 프로토타입(내부 해상도 270px) 수치.

export const VIEW = {
  W: 270,
  H: 480,
  HOARD_X: 135,      // 보물산 중심 x
  HOARD_Y: 448,      // 보물산 바닥 y
  FLOOR_TOP: 225,    // 도둑이 다닐 수 있는 가장 위쪽 y
  CLAW_MIN_Y: 240,   // 발톱이 올라갈 수 있는 가장 위쪽 y
};

export const BALANCE = {
  // 용의 탐욕(라운드 목표) = base × growth^(라운드-1) × 심장 비늘 보정
  target: { base: 110, growth: 1.32 },

  round: {
    duration: 60,      // 초
    failKeep: 0.5,     // 분노 시 받는 금화 비율
    relicEvery: 3,     // N라운드 통과마다 유물 선택
  },

  claw: {
    interval: 1.1,     // 내려찍기 주기(초)
    intervalPerLv: 0.9,// 비늘 1단계마다 곱
    radius: 17,        // 범위 반지름(px)
    radiusPerLv: 0.12, // 비늘 1단계마다 +12%
    critBase: 0.05,
    critPerLv: 0.05,
    critMul: 3,        // 치명타 피해 배율
    follow: 14,        // 손가락을 따라오는 속도(클수록 빠름)
    hitPad: 6,         // 판정 여유(px)
    extraOrbitX: 30,   // 추가 발톱 궤도 반경
    extraOrbitY: 16,
  },

  thief: {
    lootGrowth: 1.22,  // 라운드마다 도둑이 들고 오는 금화 배율
    hpGrowth: 0.15,    // 라운드마다 체력 +15%
    lootJitter: [0.8, 1.2],
    stealMul: 1.5,     // 보물산에서 훔치는 양 = loot × stealMul
    escapeSpeedMul: 1.15,
    maxOnScreen: 40,
  },

  spawn: {
    base: 1.5,         // 침입 간격(초)
    perRound: 0.9,     // 라운드마다 곱
    min: 0.32,
    jitter: [0.6, 1.4],
  },

  golden: { chance: 0.01, perLv: 0.01, luckyMul: 3 },
  combo: { window: 1.6, base: 0.03, perLv: 0.02 },
  tail: { every: 7, push: 14 },
};
