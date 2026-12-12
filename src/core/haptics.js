// 진동: 앱(Capacitor)에서는 네이티브 Haptics 플러그인, 웹에서는 navigator.vibrate.
// 기획: 진동은 치명타·잭팟·정산 통과에만 쓴다. 설정에서 끌 수 있게 save.haptics를 본다.
import { save } from './save.js';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

const native = () => (Capacitor.isNativePlatform() ? Haptics : null);
let lastAt = 0;

const run = (style, ms) => {
  if (save.haptics === false) return;
  const now = performance.now();
  if (now - lastAt < 60) return; // 연속 치명타로 진동이 뭉개지지 않게
  lastAt = now;
  try {
    const h = native();
    if (h) {
      if (style === 'success') h.notification({ type: NotificationType.Success });
      else h.impact({ style: { LIGHT: ImpactStyle.Light, MEDIUM: ImpactStyle.Medium, HEAVY: ImpactStyle.Heavy }[style] });
    } else if (navigator.vibrate) navigator.vibrate(ms);
  } catch (e) { /* 진동 미지원 */ }
};

export const HAPTIC = {
  hit: () => run('LIGHT', 8),
  tap: () => run('LIGHT', 6),
  crit: () => run('MEDIUM', 18),
  jackpot: () => run('HEAVY', [40, 30, 60]),
  pass: () => run('success', [30, 40, 30]),
};
