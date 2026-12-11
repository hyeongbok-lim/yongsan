// 게임 전역 상태. R은 진행 중인 라운드(없으면 null).
// mode: 'idle'(메뉴) | 'play'(라운드 진행) | 'wake'(용이 깨어나 정산 연출)
export const game = {
  mode: 'idle',
  R: null,
  st: null,       // 이번 라운드 시작 시점의 능력치
  tm: 0,          // 누적 시간(초)
  shake: 0,       // 화면 흔들림 세기
  kick: 0,        // 내려찍을 때 화면이 아래로 쿵 내려앉는 양
  stop: 0,        // 히트스톱 남은 시간
  slow: 1,        // 슬로모션 배율
  lastCoin: 0,
  claw: { x: 135, y: 330, tx: 135, ty: 330 },
};
