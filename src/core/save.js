// 저장: 지금은 기기 안(localStorage)에만. 6단계에서 Firebase 클라우드 저장과 동기화한다.
const KEY = 'yongsan-save';
const VERSION = 1;

const fresh = () => ({ v: VERSION, wallet: 0, sk: {}, best: 0, round: 1, relics: [], seenFirst: false, heart2Used: false, lastSeen: Date.now(), dreamPending: 0, createdAt: Date.now() });

const load = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && typeof raw === 'object') return { ...fresh(), ...raw, v: VERSION };
  } catch (e) { /* 손상된 저장은 무시 */ }
  return fresh();
};

// 다른 모듈이 같은 객체를 참조하므로 교체하지 않고 내용만 바꾼다.
export const save = load();

export const persist = () => {
  save.lastSeen = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 저장 공간 없음 등 */ }
};

export const resetSave = () => {
  Object.keys(save).forEach(k => delete save[k]);
  Object.assign(save, fresh());
  persist();
};

export const lv = id => save.sk[id] || 0;
export const totalLevels = () => Object.values(save.sk).reduce((a, v) => a + (v || 0), 0);
export const hasRelic = id => save.relics.includes(id);
