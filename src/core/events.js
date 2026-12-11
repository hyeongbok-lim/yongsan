// 게임 이벤트(미션·도감 집계용). round.js 등은 emit만 하고, 누가 듣는지는 모른다.
const subs = new Map();
export const on = (name, fn) => { if (!subs.has(name)) subs.set(name, new Set()); subs.get(name).add(fn); };
export const emit = (name, data) => { (subs.get(name) || []).forEach(f => { try { f(data); } catch (e) { /* 무시 */ } }); };
