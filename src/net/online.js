// 온라인 기능: 게스트(익명) 자동 로그인 → 구글 계정 연동, 클라우드 저장, 주간 랭킹, 앱 설정, 계정 삭제.
// 게임 본체는 이 모듈 없이도 돌아간다(오프라인). main.js에서 부팅 뒤 동적으로 불러온다.
import {
  onAuthStateChanged, signInAnonymously, GoogleAuthProvider, OAuthProvider, linkWithPopup, signInWithCredential,
  reauthenticateWithPopup, deleteUser,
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

const providerOf = u => (!u ? 'guest' : u.isAnonymous ? 'guest' : u.providerData.some(p => p.providerId === 'apple.com') ? 'apple' : 'google');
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

export const initOnline = () => new Promise(resolve => {
  loadConfig().then(emit);
  onAuthStateChanged(auth, async u => {
    if (!u) { try { await signInAnonymously(auth); } catch (e) { online.error = e.code || String(e); resolve(online); emit(); } return; }
    online.user = u; online.provider = providerOf(u);
    try { await sync(); } catch (e) { online.error = e.code || String(e); }
    online.ready = true;
    resolve(online); emit();
  });
  onPersist(schedulePush);
});

// 구글 계정 연동: 게스트 계정에 구글을 붙인다. 이미 다른 기록이 있는 구글 계정이면 그 계정으로 전환해 진행이 많은 쪽을 쓴다.
const link = async provider => {
  if (isNative()) throw new Error('native-pending'); // 앱에서는 8단계에서 네이티브 로그인으로 연결
  try {
    const r = await linkWithPopup(auth.currentUser, provider);
    online.user = r.user; online.provider = providerOf(r.user);
    await setDoc(userRef(), payload(), { merge: true });
  } catch (e) {
    if (e.code === 'auth/credential-already-in-use' || e.code === 'auth/email-already-in-use') {
      const cred = (provider.providerId === 'apple.com' ? OAuthProvider : GoogleAuthProvider).credentialFromError(e);
      if (!cred) throw e;
      const r = await signInWithCredential(auth, cred);
      online.user = r.user; online.provider = providerOf(r.user);
      await sync();
    } else throw e;
  }
  emit();
};
export const linkGoogle = () => link(new GoogleAuthProvider());
export const linkApple = () => { const p = new OAuthProvider('apple.com'); p.addScope('email'); return link(p); };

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
    if (e.code === 'auth/requires-recent-login' && !isNative()) {
      await reauthenticateWithPopup(u, providerOf(u) === 'apple' ? new OAuthProvider('apple.com') : new GoogleAuthProvider());
      await deleteUser(u);
    } else throw e;
  }
  resetSave();
  online.user = null; online.provider = 'guest';
  emit();
};
