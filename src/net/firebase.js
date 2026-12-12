// Firebase 초기화. 웹 설정값은 공개돼도 되는 값이다(접근 제어는 firestore.rules).
// 게임은 오프라인으로도 돌아가야 하므로, 이 모듈은 부팅 뒤에 동적으로 불러온다.
import { initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, indexedDBLocalPersistence, browserLocalPersistence } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyDq3IaVyvNbjhdqwCRb2_AmQxPvjpwsh_E',
  authDomain: 'yongsan-c26e2.firebaseapp.com',
  projectId: 'yongsan-c26e2',
  storageBucket: 'yongsan-c26e2.firebasestorage.app',
  messagingSenderId: '140167722107',
  appId: '1:140167722107:web:953b4148203827838d9ede',
};

export const app = initializeApp(firebaseConfig);
// 앱(WKWebView) 안에서는 팝업용 숨은 iframe을 쓰지 않는 방식으로 초기화해야 로그인이 멈추지 않는다
const nativeEnv = !!globalThis.Capacitor?.isNativePlatform?.();
export const auth = nativeEnv ? initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] }) : getAuth(app);
auth.languageCode = 'ko'; // 비밀번호 재설정 메일 등
let db;
try { db = initializeFirestore(app, { localCache: persistentLocalCache() }); }
catch (e) { db = initializeFirestore(app, {}); }
export { db };

// 앱(Capacitor) 안에서 도는지
export const isNative = () => !!globalThis.Capacitor?.isNativePlatform?.();
export const platform = () => (isNative() ? globalThis.Capacitor.getPlatform() : 'web');
