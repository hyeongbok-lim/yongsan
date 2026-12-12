// 온라인 기능: 게스트(익명) 자동 로그인 → 구글 계정 연동, 클라우드 저장, 주간 랭킹, 앱 설정, 계정 삭제.
// 게임 본체는 이 모듈 없이도 돌아간다(오프라인). main.js에서 부팅 뒤 동적으로 불러온다.
import {
  onAuthStateChanged, signInAnonymously, GoogleAuthProvider, OAuthProvider, linkWithPopup, signInWithCredential,
  reauthenticateWithPopup, deleteUser, EmailAuthProvider, linkWithCredential, signInWithEmailAndPassword,
  sendPasswordResetEmail, signOut, reauthenticateWithCredential, revokeAccessToken,
} from 'firebase/auth';
import { doc, getDoc, setDoc, deleteDoc, collection, query, orderBy, limit, getDocs, Timestamp } from 'firebase/firestore';
import { auth, db, isNative, platform } from './firebase.js';
import { save, persist, resetSave, onPersist } from '../core/save.js';
import { weekId } from '../core/week.js';

export const online = {
  ready: false, user: null, provider: 'guest', banned: false, error: '',
  config: { adsEnabled: true, realAds: false, webPlayBlocked: false, iapEnabled: false, appleEnabled: false, notice: '' },
};
const listeners = new Set();
export const onOnline = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(f => { try { f(online); } catch (e) { /* 무시 */ } });

const providerOf = u => (!u ? 'guest' : u.isAnonymous ? 'guest' : u.providerData.some(p => p.providerId === 'apple.com') ? 'apple' : u.providerData.some(p => p.providerId === 'google.com') ? 'google' : 'email');
const progress = s => (s ? Object.values(s.sk || {}).reduce((a, v) => a + v, 0) * 1e6 + (s.best || 0) * 1e3 + Math.log10(1 + (s.wallet || 0)) : 0);

export { weekId };

const userRef = () => doc(db, 'users', online.user.uid);
const payload = () => ({
  save: JSON.parse(JSON.stringify(save)), name: save.name, best: Math.min(999, save.best | 0),
  updatedAt: Date.now(), adminRev: save.adminRev || 0, provider: online.provider, platform: platform(),
});

// 로그인 직후: 클라우드와 기기 저장을 맞춘다
const sync = async () => {
  const snap = await getDoc(userRef());
  if (!snap.exists()) {
    save.adminRev = 0;
    await setDoc(userRef(), { ...payload(), createdAt: Date.now(), adminRev: 0 });
    return;
  }
  const d = snap.data();
  online.banned = !!d.banned;
  const cloud = d.save || {};
  const adminChanged = (d.adminRev || 0) > (save.adminRev || 0);
  if (adminChanged || progress(cloud) > progress(save)) {
    // 관리자가 재화를 지급·회수했거나, 클라우드 쪽 진행이 더 많으면 클라우드를 받는다
    Object.keys(save).forEach(k => delete save[k]);
    Object.assign(save, cloud, { adminRev: d.adminRev || 0 });
    persist({ silent: true });
    online.reloaded = true;
  } else if (!online.banned) {
    await setDoc(userRef(), payload(), { merge: true });
  }
};

// 저장할 때마다 클라우드로 (몰아서 3초 뒤)
let pushT = 0;
const schedulePush = () => {
  if (!online.user || online.banned) return;
  clearTimeout(pushT);
  pushT = setTimeout(() => setDoc(userRef(), payload(), { merge: true }).catch(e => { online.error = e.code || String(e); }), 3000);
};

const loadConfig = async () => {
  try { const s = await getDoc(doc(db, 'config', 'app')); if (s.exists()) Object.assign(online.config, s.data()); } catch (e) { /* 오프라인 */ }
};

let initP = null;
export const initOnline = () => initP || (initP = new Promise(resolve => {
  loadConfig().then(emit);
  onAuthStateChanged(auth, async u => {
    if (!u) { try { await signInAnonymously(auth); } catch (e) { online.error = e.code || String(e); resolve(online); emit(); } return; }
    online.user = u; online.provider = providerOf(u);
    try { await sync(); } catch (e) { online.error = e.code || String(e); }
    online.ready = true;
    resolve(online); emit();
  });
  onPersist(schedulePush);
}));

// 앱(iOS)의 네이티브 로그인 창: 구글·애플에서 받은 토큰으로 Firebase 자격 증명을 만든다
const GOOGLE_IOS = '140167722107-rdqnql9vdq5mq4sdp706haam037ue15l.apps.googleusercontent.com';
const GOOGLE_WEB = '140167722107-2g70pvopkv38fofsskiup8f7rmov5shh.apps.googleusercontent.com';
let slReady = null;
const social = async () => {
  const { SocialLogin } = await import('@capgo/capacitor-social-login');
  if (!slReady) slReady = SocialLogin.initialize({ google: { iOSClientId: GOOGLE_IOS, iOSServerClientId: GOOGLE_WEB, webClientId: GOOGLE_WEB }, apple: {} });
  await slReady;
  return SocialLogin;
};
const sha256 = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
let lastAppleCode = '';
const nativeCredential = async kind => {
  const SL = await social();
  if (kind === 'google') {
    const r = await SL.login({ provider: 'google', options: { scopes: ['email', 'profile'] } });
    if (!r.result?.idToken) throw { code: 'auth/cancelled-popup-request' };
    return GoogleAuthProvider.credential(r.result.idToken);
  }
  // 애플: 원래 값(rawNonce)은 Firebase에, 해시한 값은 애플에 보낸다
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('');
  const r = await SL.login({ provider: 'apple', options: { scopes: ['email', 'name'], nonce: await sha256(raw) } });
  if (!r.result?.idToken) throw { code: 'auth/cancelled-popup-request' };
  lastAppleCode = r.result.authorizationCode || r.result.accessToken?.token || '';
  return new OAuthProvider('apple.com').credential({ idToken: r.result.idToken, rawNonce: raw });
};

// 구글·애플 연동: 지금 계정(게스트 등)에 붙여 기록을 이어 간다. 이미 다른 기록이 있는 계정이면 그 계정으로 전환해 진행이 많은 쪽을 쓴다.
const link = async kind => {
  const Cls = kind === 'apple' ? OAuthProvider : GoogleAuthProvider;
  try {
    let r;
    if (isNative()) r = await linkWithCredential(auth.currentUser, await nativeCredential(kind));
    else { const p = kind === 'apple' ? new OAuthProvider('apple.com') : new GoogleAuthProvider(); if (kind === 'apple') p.addScope('email'); r = await linkWithPopup(auth.currentUser, p); }
    online.user = r.user; online.provider = providerOf(r.user);
    await setDoc(userRef(), payload(), { merge: true });
  } catch (e) {
    if (e.code === 'auth/credential-already-in-use' || e.code === 'auth/email-already-in-use') {
      const cred = Cls.credentialFromError(e);
      if (!cred) throw e;
      const r = await signInWithCredential(auth, cred);
      online.user = r.user; online.provider = providerOf(r.user);
      await sync();
    } else throw e;
  }
  emit();
};
export const linkGoogle = () => link('google');
export const linkApple = () => link('apple');

// 이메일: 게스트로 하던 기록을 그대로 새 계정에 붙여 가입
export const signUpEmail = async (email, pw) => {
  const cred = EmailAuthProvider.credential(email.trim(), pw);
  const u = auth.currentUser;
  if (u && u.isAnonymous) {
    const r = await linkWithCredential(u, cred);
    online.user = r.user; online.provider = providerOf(r.user);
    await setDoc(userRef(), payload(), { merge: true });
  } else {
    const { createUserWithEmailAndPassword } = await import('firebase/auth');
    await createUserWithEmailAndPassword(auth, email.trim(), pw);
  }
  emit();
};
// 이메일 로그인: 그 계정의 기록과 이 기기 기록 중 진행이 많은 쪽을 쓴다
export const signInEmail = async (email, pw) => {
  const r = await signInWithEmailAndPassword(auth, email.trim(), pw);
  online.user = r.user; online.provider = providerOf(r.user);
  await sync(); emit();
};
export const resetPassword = email => sendPasswordResetEmail(auth, email.trim());
// 로그아웃: 이 기기 기록을 비우고 새 게스트로 시작(계정 기록은 클라우드에 남는다)
export const logOut = async () => {
  clearTimeout(pushT);
  if (online.user && !online.banned) await setDoc(userRef(), payload(), { merge: true }).catch(() => {});
  await signOut(auth);
  resetSave(); save.authChosen = ''; persist({ silent: true });
  online.user = null; online.provider = 'guest';
  emit();
};
// 로그인 오류를 한국어로
export const authError = e => ({
  'auth/invalid-email': '이메일 형식이 올바르지 않아요',
  'auth/missing-password': '비밀번호를 입력해 주세요',
  'auth/weak-password': '비밀번호는 6자 이상이어야 해요',
  'auth/email-already-in-use': '이미 가입된 이메일이에요. 로그인해 주세요',
  'auth/credential-already-in-use': '이미 다른 기록에 연결된 계정이에요',
  'auth/invalid-credential': '이메일 또는 비밀번호가 맞지 않아요',
  'auth/wrong-password': '이메일 또는 비밀번호가 맞지 않아요',
  'auth/user-not-found': '가입되지 않은 이메일이에요',
  'auth/too-many-requests': '시도가 너무 많아요. 잠시 뒤 다시 해 주세요',
  'auth/network-request-failed': '인터넷 연결을 확인해 주세요',
  'auth/popup-closed-by-user': '로그인을 취소했어요',
  'auth/cancelled-popup-request': '로그인을 취소했어요',
  'native-pending': '앱에서는 곧 지원돼요',
}[e && (e.code || e.message)] || (/cancel|1001|12501/i.test(String(e && (e.message || e.code))) ? '로그인을 취소했어요' : '잠시 뒤 다시 시도해 주세요'));

export const setName = async name => {
  name = String(name).trim().slice(0, 16);
  if (!name) return;
  save.name = name; persist();
};

// 주간 랭킹: 최고 라운드 갱신 시 제출
export const submitScore = async () => {
  if (!online.user || online.banned || !(save.best > 0)) return;
  const ref = doc(db, 'weekly', weekId(), 'scores', online.user.uid);
  try {
    const cur = await getDoc(ref);
    const weekBest = save.weekBest?.[weekId()] || 0;
    if (!weekBest) return;
    if (cur.exists() && cur.data().best >= weekBest) return;
    await setDoc(ref, { name: save.name, best: Math.min(999, weekBest), at: Timestamp.now() });
  } catch (e) { online.error = e.code || String(e); }
};

export const fetchRanking = async () => {
  const q = query(collection(db, 'weekly', weekId(), 'scores'), orderBy('best', 'desc'), limit(50));
  const s = await getDocs(q);
  return s.docs.map((d, i) => ({ rank: i + 1, uid: d.id, ...d.data(), me: online.user && d.id === online.user.uid }));
};

// 계정 삭제(스토어 정책): 클라우드 기록·랭킹·로그인 계정을 지우고, 기기 기록도 초기화
export const deleteAccount = async () => {
  const u = auth.currentUser;
  if (!u) { resetSave(); return; }
  await deleteDoc(doc(db, 'weekly', weekId(), 'scores', u.uid)).catch(() => {});
  await deleteDoc(doc(db, 'users', u.uid)).catch(() => {});
  try { await deleteUser(u); }
  catch (e) {
    if (e.code === 'auth/requires-recent-login' && providerOf(u) === 'email') throw e;
    if (e.code === 'auth/requires-recent-login' && isNative()) {
      const kind = providerOf(u);
      await reauthenticateWithCredential(u, await nativeCredential(kind));
      if (kind === 'apple' && lastAppleCode) await revokeAccessToken(auth, lastAppleCode).catch(() => {});
      await deleteUser(u);
    } else if (e.code === 'auth/requires-recent-login' && !isNative()) {
      await reauthenticateWithPopup(u, providerOf(u) === 'apple' ? new OAuthProvider('apple.com') : new GoogleAuthProvider());
      await deleteUser(u);
    } else throw e;
  }
  resetSave();
  online.user = null; online.provider = 'guest';
  emit();
};

// 이메일 계정 삭제 전 비밀번호 확인
export const reauthEmail = async pw => { const u = auth.currentUser; await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, pw)); };
export const currentEmail = () => auth.currentUser?.email || '';
