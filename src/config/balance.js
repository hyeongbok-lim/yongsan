// 밸런스 테이블: 게임의 모든 수치를 이 파일 한 곳에서 조정한다.
// 기준점은 프로토타입(내부 해상도 270px) 수치. 바꾼 뒤에는 `npm run sim`으로 확인한다.
// 기준(봇 시뮬레이션, 30초 라운드): 도전 1·2·3번째에 4·8·9라운드, 트리 완성까지 약 17번 도전(봇 약 4시간, 사람 약 1주),
// 트리를 다 채우면 20~24라운드에서 정체 → 다음 용(계보)으로 넘어갈 때.

export const VIEW = {
  W: 270,
  H: 480,
  HOARD_X: 135,      // 보물산 중심 x
  HOARD_Y: 448,      // 보물산 바닥 y
  FLOOR_TOP: 225,    // 도둑이 다닐 수 있는 가장 위쪽 y
  CLAW_MIN_Y: 240,   // 발톱이 올라갈 수 있는 가장 위쪽 y
};

// 화면(그림) 해상도: 판정 좌표(VIEW)를 RENDER.P배로 그린다
export const RENDER = { W: 480, H: 854, P: 480 / 270 };

export const BALANCE = {
  // 용의 탐욕(라운드 목표) = base × growth^(라운드-1) × early[라운드] × 심장 비늘 보정
  // early: 1~3라운드는 거의 실패하지 않게 낮춘다
  target: { base: 80, growth: 1.85, early: [0.7, 0.8, 0.9] },

  // 보스 라운드(용사 파티)
  boss: {
    every: 5,          // N라운드마다
    spawnAt: 2.5,      // 라운드 시작 후 등장(초)
    hpGrowth: 1.55,    // 보스 라운드마다 체력 배율
    lootGrowth: 1.5,
    stabEvery: 2.5,    // 용사가 용 앞에서 찌르는 주기(초)
    stabGauge: 2,      // 한 번 찌를 때 수면 게이지가 앞당겨지는 시간(초)
    stabY: 238,        // 이 높이까지 올라오면 용을 찌른다
    squires: 2,
    targetMul: 0.85,   // 보스 라운드는 목표를 조금 낮춘다
    spawnRateMul: 0.7, // 일반 도둑 침입 빈도
  },

  // 라운드 중 이벤트
  events: {
    toss:  { from: 2, chance: 0.5, warn: 1.0 },          // 뒤척임: 한쪽을 불길로 쓸어 처치
    talk:  { from: 3, chance: 0.45, dur: 4, speed: 1.6, goldMul: 2 }, // 잠꼬대: 게이지 빨라지는 대신 금화 2배
  },

  // 땅굴·그림자 도둑 주기(초)
  burrow: { up: 1.6, down: 1.2, speedMul: 1.3 },
  shadow: { show: 0.9, hide: 1.4 },

  // 첫 플레이 후킹: 첫 도둑이 금화를 많이 들고 온다
  firstThiefLootMul: 8,

  round: {
    duration: 30,      // 초 (60초는 길어서 30초로)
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
    hpGrowth: 1.11,    // 라운드마다 체력 ×1.11 (후반엔 공격력 성장이 필요해짐)
    lootJitter: [0.8, 1.2],
    stealMul: 1.5,
    grabInner: 10,     // 훔치는 지점: 보물산 중심에서 최소 거리(px)
    grabSpread: 1.3,   // 산 높이 1px당 훔치는 지점이 바깥으로 벌어지는 정도     // 보물산에서 훔치는 양 = loot × stealMul
    escapeSpeedMul: 1.15,
    maxOnScreen: 40,
  },

  spawn: {
    base: 1.0,         // 침입 간격(초)
    perRound: 0.9,     // 라운드마다 곱
    min: 0.22,
    jitter: [0.6, 1.4],
  },

  golden: { chance: 0.01, perLv: 0.005, luckyMul: 2 },
  // 비늘 비용 = base × tierGrowth^깊이(심장에서 몇 칸) × (역린 bigMul) × levelGrowth^단계
  skills: { base: 100, tierGrowth: 1.25, bigMul: 4, singleMul: 2.5, levelGrowth: 1.3, inflation: 1.1, inflationKnee: 60, lateInflation: 1.042 },

  // 특수 기술
  tech: {
    wingEvery: 8, wingSpots: 3, wingDmgMul: 2,   // 날갯짓: 주기, 동시 타격 지점, 피해 배율(발톱 대비)
    breathMax: 30, breathDmgMul: 3, breathBand: 14, // 숨결: 처치 30번에 1회, 발톱 피해 ×3, 위아래 폭(px)
    roarEvery: 10, roarLen: 1,                    // 포효
    coilLast: 6, coilMul: 0.75,                  // 똬리: 마지막 10초 주기 ×0.75
    feastCombo: 25, feastMul: 1.25,
    splashDmg: 0.5, splashPerLv: 0.25,
  },

  // 꿈 보물(오프라인 수익): 시간당 = 최고 라운드 목표 × rateOfBest
  dream: { hours: 8, rateOfBest: 0.6, minMinutes: 5 },

  combo: { window: 1.6, base: 0.03, perLv: 0.02, cap: 40, tiers: [10, 25, 50, 100] }, // cap: 배율에 반영되는 최대 콤보 수
  tail: { every: 5, push: 14 },
};
