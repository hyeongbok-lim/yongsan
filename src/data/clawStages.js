// 발톱 진화 단계(공격력 기준 8단계). 그림은 art/claw.js가 이 단계에 맞춰 바꾼다.
export const STAGE_NAME = ['붉은 발톱', '진홍 발톱', '달아오른 발톱', '불꽃 발톱', '용암 발톱', '흑요석 발톱', '마력 발톱', '심연의 발톱'];
export const STAGE_COLOR = ['#f3e9d2', '#ff8a8a', '#ffb060', '#ff9a40', '#ffc860', '#fff2b0', '#d8a8ff', '#f0e0ff'];
export const clawStage = dmg => Math.max(0, Math.min(STAGE_NAME.length - 1, Math.floor((dmg - 1) / 2)));
