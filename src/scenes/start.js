// 시작 화면(타이틀): 잠든 용 위에 로고. 처음이면 로그인 방법을 고르고, 다음부터는 터치해서 시작.
import { save, persist } from '../core/save.js';
import { unlock, SFX } from '../core/audio.js';
import { show, on, $$, esc } from '../ui/overlay.js';
import { game } from '../game/state.js';
import { go } from './router.js';
import { APP_VERSION } from './title.js';

const isNative = () => !!globalThis.Capacitor?.isNativePlatform?.();
const NAME = { guest: '게스트', email: '이메일 계정', google: '구글 계정', apple: 'Apple 계정' };
const net = () => import('../net/online.js');

const enter = () => { unlock(); SFX.relic(); go('title'); };

// 로그인 방법 고르기
const choose = async () => {
  const m = await net();
  const o = m.online;
  const native = isNative();
  show(`<div class="start">
    <div class="logo"><h1>용산겜</h1><p>용의 보물산</p></div>
    <div class="auth">
      <button class="btn" id="g">게스트로 시작</button>
      <button class="btn ghost" id="em">이메일로 계속</button>
      ${native ? '<button class="btn apple" id="ap"> Apple로 계속</button>' : ''}
      <button class="btn ghost" id="gg">Google로 계속</button>
      ${o.config.appleEnabled && !native ? '<button class="btn ghost" id="ap">Apple로 계속</button>' : ''}
      <p class="sub" id="msg">게스트 기록은 이 기기에만 저장돼요. 나중에 설정에서 계정을 연결할 수 있어요.</p>
      <p class="legal"><a href="./privacy.html" target="_blank">개인정보처리방침</a> · <a href="./terms.html" target="_blank">이용약관</a></p>
    </div></div>`, { cls: 'clear' });
  const msg = t => { const p = document.getElementById('msg'); if (p) p.textContent = t; };
  on('#g', () => { save.authChosen = 'guest'; persist(); enter(); });
  on('#em', () => emailForm());
  const oauth = fn => async () => {
    msg('연결 중…');
    try { await m.initOnline(); await fn(); save.authChosen = m.online.provider; persist(); enter(); }
    catch (e) { msg(m.authError(e)); }
  };
  on('#gg', oauth(() => m.linkGoogle()));
  on('#ap', oauth(() => m.linkApple()));
};

// 이메일 가입·로그인
const emailForm = async () => {
  const m = await net();
  show(`<div class="start">
    <div class="logo small"><h1>용산겜</h1></div>
    <form class="auth" id="f" autocomplete="on" onsubmit="return false">
      <input id="e" type="email" inputmode="email" autocomplete="email" placeholder="이메일" maxlength="80">
      <input id="p" type="password" autocomplete="current-password" placeholder="비밀번호 (6자 이상)" maxlength="64">
      <div class="row2"><button class="btn" id="in" type="button">로그인</button><button class="btn ghost" id="up" type="button">가입하기</button></div>
      <p class="sub" id="msg">가입하면 지금 이 기기의 기록이 새 계정으로 옮겨져요.</p>
      <div class="row2"><button class="btn ghost small" id="fg" type="button">비밀번호 찾기</button><button class="btn ghost small" id="bk" type="button">뒤로</button></div>
    </form></div>`, { cls: 'clear' });
  const v = id => document.getElementById(id).value;
  const msg = (t, bad) => { const p = document.getElementById('msg'); if (p) { p.textContent = t; p.className = bad ? 'sub red' : 'sub'; } };
  const busy = on => $$('.auth .btn').forEach(b => { b.disabled = on; });
  const run = (fn, done) => async () => {
    busy(true); msg('잠시만요…');
    try { await m.initOnline(); await fn(); done(); }
    catch (e) { msg(m.authError(e), true); SFX.deny(); }
    busy(false);
  };
  const ok = () => { save.authChosen = m.online.provider; persist(); enter(); };
  // 형식이 틀리면 서버에 묻기 전에 알려 준다
  const check = () => { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('e').trim())) throw { code: 'auth/invalid-email' }; if (v('p').length < 6) throw { code: v('p') ? 'auth/weak-password' : 'auth/missing-password' }; };
  on('#in', run(() => { check(); return m.signInEmail(v('e'), v('p')); }, ok));
  on('#up', run(() => { check(); return m.signUpEmail(v('e'), v('p')); }, ok));
  on('#fg', run(() => { if (!v('e')) throw { code: 'auth/invalid-email' }; return m.resetPassword(v('e')); }, () => msg(`${v('e')}로 재설정 메일을 보냈어요. 스팸함도 확인해 주세요.`)));
  on('#bk', () => choose());
};

export const start = () => {
  game.mode = 'idle'; game.R = null;
  if (!save.authChosen) { choose(); return; }
  show(`<div class="start tap" id="tap">
    <div class="logo"><h1>용산겜</h1><p>용의 보물산</p></div>
    <div class="auth"><p class="blink">화면을 터치해서 시작</p><p class="sub" id="who">${esc(save.name)} · ${NAME[save.authChosen] || '게스트'}</p><p class="ver">v${APP_VERSION}</p></div>
  </div>`, { cls: 'clear' });
  on('#tap', enter);
};
