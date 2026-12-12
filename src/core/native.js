// 앱(iOS·Android) 전용 시작 처리: 상태 표시줄 숨김, 광고 준비, 안드로이드 뒤로 단추
import { Capacitor } from '@capacitor/core';
import { initAds } from './ads.js';

export const IS_NATIVE = Capacitor.isNativePlatform();

export const initNative = async ({ onBack }) => {
  if (!IS_NATIVE) return;
  document.documentElement.classList.add('native', Capacitor.getPlatform());
  try { const { StatusBar } = await import('@capacitor/status-bar'); await StatusBar.hide(); } catch (e) { /* 무시 */ }
  try {
    const { App } = await import('@capacitor/app');
    App.addListener('backButton', () => { if (onBack() === 'exit') App.minimizeApp(); });
  } catch (e) { /* 무시 */ }
  // 광고 동의·추적 허용 문구는 첫 화면이 뜬 뒤에
  setTimeout(() => initAds(), 1500);
};
