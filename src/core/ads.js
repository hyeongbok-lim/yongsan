// 광고: 앱에서는 AdMob(@capacitor-community/admob), 웹에서는 테스트용 가짜 광고 화면.
// 개발 중에는 구글 공식 테스트 광고 ID만 쓴다. 실제 ID는 관리자 페이지의 '실제 광고 내보내기'를 켜야 쓰인다.
import { save, persist } from './save.js';
import { Capacitor } from '@capacitor/core';
import { AdMob, RewardAdPluginEvents, BannerAdSize, BannerAdPosition, AdmobConsentStatus } from '@capacitor-community/admob';

// 구글 공식 테스트 광고 단위 ID
const TEST = {
  ios: { rewarded: 'ca-app-pub-3940256099942544/1712485313', interstitial: 'ca-app-pub-3940256099942544/4411468910', banner: 'ca-app-pub-3940256099942544/2934735716' },
  android: { rewarded: 'ca-app-pub-3940256099942544/5224354917', interstitial: 'ca-app-pub-3940256099942544/1033173712', banner: 'ca-app-pub-3940256099942544/6300978111' },
};
// 용산겜 전용 실제 광고 단위 ID: 7단계 AdMob 앱 등록 후 채운다(피쉬&칩스 ID 재사용 금지)
const REAL = { ios: { rewarded: '', interstitial: '', banner: '' }, android: { rewarded: '', interstitial: '', banner: '' } };

let cfg = { adsEnabled: true, realAds: false };
export const setAdConfig = c => { cfg = { ...cfg, ...c }; };

const NATIVE = Capacitor.isNativePlatform();
let ready = false;
const plugin = () => (NATIVE && ready ? AdMob : null);
const plat = () => Capacitor.getPlatform();

// 앱 시작 시 한 번: 광고 SDK 준비 → (유럽 등) 동의 화면 → iOS 추적 허용 문구
export const initAds = async () => {
  if (!NATIVE || ready) return;
  try {
    await AdMob.initialize({ initializeForTesting: !cfg.realAds });
    try {
      const c = await AdMob.requestConsentInfo();
      if (c.isConsentFormAvailable && c.status === AdmobConsentStatus.REQUIRED) await AdMob.showConsentForm();
    } catch (e) { /* 동의 화면 실패해도 진행 */ }
    if (plat() === 'ios') {
      const t = await AdMob.trackingAuthorizationStatus();
      if (t.status === 'notDetermined') await AdMob.requestTrackingAuthorization();
    }
    ready = true;
  } catch (e) { ready = false; }
};
const unitId = kind => { const p = plat() === 'android' ? 'android' : 'ios'; return (cfg.realAds && REAL[p][kind]) || TEST[p][kind]; };
const noAds = () => !!save.noAds; // 광고 제거 상품: 전면·배너만 제거, 보상형은 유지

export const adsOn = () => cfg.adsEnabled !== false;

// 웹 테스트 광고: 3초짜리 가짜 화면
const fakeAd = label => new Promise(res => {
  const el = document.createElement('div');
  el.className = 'fakead';
  el.innerHTML = `<b>테스트 광고</b><span>${label}</span><i>3</i>`;
  document.getElementById('wrap').appendChild(el);
  let n = 3; const t = setInterval(() => { n--; el.querySelector('i').textContent = n; if (n <= 0) { clearInterval(t); el.remove(); res(true); } }, 1000);
});

// 보상형: 끝까지 보면 true
export const showRewarded = async (label = '보상형 광고') => {
  if (!adsOn()) return false;
  const P = plugin();
  if (!P) return fakeAd(label);
  // 보상은 '보상 받음' 이벤트가 왔을 때만, 광고가 닫힌 뒤에 준다
  let got = false; const hs = [];
  try {
    hs.push(await P.addListener(RewardAdPluginEvents.Rewarded, () => { got = true; }));
    const closed = new Promise(res => {
      P.addListener(RewardAdPluginEvents.Dismissed, res).then(h => hs.push(h));
      P.addListener(RewardAdPluginEvents.FailedToShow, res).then(h => hs.push(h));
    });
    await P.prepareRewardVideoAd({ adId: unitId('rewarded'), isTesting: !cfg.realAds });
    await P.showRewardVideoAd();
    await closed;
    return got;
  } catch (e) { return false; }
  finally { hs.forEach(h => h.remove()); }
};

// 전면: 라운드 5번마다, 첫 플레이 7분 동안은 띄우지 않음
const FIRST_FREE_MS = 7 * 60e3, EVERY = 5;
export const maybeInterstitial = async () => {
  if (!adsOn() || noAds()) return;
  save.playMs = save.playMs || 0;
  save.roundsSinceAd = (save.roundsSinceAd || 0) + 1;
  if (save.playMs < FIRST_FREE_MS || save.roundsSinceAd < EVERY) { persist({ silent: true }); return; }
  save.roundsSinceAd = 0; persist({ silent: true });
  const P = plugin();
  if (!P) return; // 웹에서는 전면 광고를 띄우지 않는다
  try { await P.prepareInterstitial({ adId: unitId('interstitial'), isTesting: !cfg.realAds }); await P.showInterstitial(); } catch (e) { /* 무시 */ }
};

// 배너: 메뉴 화면에서만
export const banner = async show => {
  const P = plugin();
  if (!P || !adsOn() || noAds()) return;
  try {
    if (show) await P.showBanner({ adId: unitId('banner'), adSize: BannerAdSize.ADAPTIVE_BANNER, position: BannerAdPosition.BOTTOM_CENTER, isTesting: !cfg.realAds });
    else await P.hideBanner();
  } catch (e) { /* 무시 */ }
};
