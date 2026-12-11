// 장면 관리: 장면끼리 서로 import하지 않고 이름으로 이동한다.
const scenes = {};

export const register = (name, fn) => { scenes[name] = fn; };

export const go = (name, arg) => {
  const fn = scenes[name];
  if (!fn) throw new Error(`없는 장면: ${name}`);
  fn(arg);
};
