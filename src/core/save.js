// 저장: 지금은 기기 안(localStorage)에만. 6단계에서 Firebase 클라우드 저장과 동기화한다.
const KEY = 'yongsan-save';
const VERSION = 1;

const newName = () => '용사냥꾼' + String(Math.floor(1000 + Math.random() * 9000));
const fresh = () => ({ v: VERSION, name: newName(), weekBest: {}, adminRev: 0, wallet: 0, sk: {}, best: 0, round: 1, relics: [], seenFirst: false, heart2Used: false, lastSeen: Date.now(), dreamPending: 0, createdAt: Date.now() });

const load = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && typeof raw === 'object') {
      const s = { ...fresh(), ...raw, v: VERSION }; if (!s.name) s.name = newName();
      // 도둑 도감 이전 저장: 원래 있던 도둑 중 이미 지나온 라운드의 도둑은 만난 것으로 친다(새 도둑 소개가 옛 도둑에게 뜨지 않게)
      if (!raw.seenThieves) {
        const reach = Math.max(s.best || 0, s.round || 1), OLD = { gob: 1, rat: 2, shield: 3, burrow: 5, sack: 8, shadow: 12 };
        s.seenThieves = {};
        for (const [k, r] of Object.entries(OLD)) if (r <= reach) s.seenThieves[k] = 1;
      }
      return s;
    }
  } catch (e) { /* 손상된 저장은 무시 */ }
  return fresh();
};

// 다른 모듈이 같은 객체를 참조하므로 교체하지 않고 내용만 바꾼다.
export const save = load();

// 저장할 때 알림 받기(클라우드 동기화용)
const persistHooks = new Set();
export const onPersist = fn => persistHooks.add(fn);

export const persist = (opt = {}) => {
  save.lastSeen = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 저장 공간 없음 등 */ }
  if (!opt.silent) persistHooks.forEach(f => { try { f(); } catch (e) { /* 무시 */ } });
};

export const resetSave = () => {
  Object.keys(save).forEach(k => delete save[k]);
  Object.assign(save, fresh());
  persist();
};

export const lv = id => save.sk[id] || 0;
export const totalLevels = () => Object.values(save.sk).reduce((a, v) => a + (v || 0), 0);
export const hasRelic = id => save.relics.includes(id);
