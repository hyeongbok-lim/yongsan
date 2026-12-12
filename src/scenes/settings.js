// 설정·계정: 로그인 상태, 구글(·애플) 계정 연동, 닉네임, 진동, 계정 삭제
import { save, persist } from '../core/save.js';
import { show, on, $, esc } from '../ui/overlay.js';
import { unlock, applyAudioPrefs } from '../core/audio.js';
import { go } from './router.js';
import { APP_VERSION } from './title.js';

let net = null;          // 온라인 모듈(동적 로드)
let confirmDelete = 0;
let busy = '';
export const setNet = m => { net = m; };

const providerName = { guest: '게스트', email: '이메일 계정', google: '구글 계정', apple: 'Apple 계정' };
let delPw = false; // 이메일 계정 삭제 시 비밀번호 확인 단계

export const settings = () => {
  const o = net?.online, native = !!globalThis.Capacitor?.isNativePlatform?.();
  const status = !o ? '연결 중…' : o.banned ? '이용이 제한된 계정입니다' : o.user ? providerName[o.provider] : '오프라인';
  show(`<h2 class="gold">설정</h2>
    <div class="rows">
      <div><span>계정</span><b>${esc(status)}</b></div>
      <div><span>닉네임</span><b>${esc(save.name)}</b></div>
      ${o && o.provider === 'email' ? `<div><span>이메일</span><b>${esc(net.currentEmail())}</b></div>` : ''}
    </div>
    ${o && o.provider === 'guest' && o.user ? `<p class="sub" style="max-width:250px">게스트 기록은 이 기기에만 묶여 있어요. 계정을 연결하면 기기를 바꿔도 이어서 할 수 있어요.</p>
      <button class="btn" id="em">이메일로 가입해 기록 지키기</button>
      ${native ? '<button class="btn ghost" id="a">Apple 계정 연동</button>' : ''}
      <button class="btn ghost" id="g">구글 계정 연동</button>
      ${o.config.appleEnabled && !native ? '<button class="btn ghost" id="a">Apple 계정 연동</button>' : ''}` : ''}
    ${busy ? `<p class="sub">${esc(busy)}</p>` : ''}
    <div class="det">
      <div class="row"><span>닉네임 바꾸기</span></div>
      <div class="row"><input id="nm" maxlength="12" value="${esc(save.name)}" aria-label="닉네임"><button class="btn" id="nmok" style="font-size:13px;padding:8px 12px">저장</button></div>
      <div class="row"><span>배경음악</span><button class="btn ghost" id="bgm">${save.bgm === false ? '꺼짐' : '켜짐'}</button></div>
      <div class="row"><span>효과음</span><button class="btn ghost" id="sfx">${save.sfx === false ? '꺼짐' : '켜짐'}</button></div>
      ${/iPhone|iPad|iPod/.test(navigator.userAgent) || native ? `<div class="row"><span>무음 모드에서도 소리</span><button class="btn ghost" id="slp">${save.silentPlay === false ? '꺼짐' : '켜짐'}</button></div>` : ''}
      <div class="row"><span>진동</span><button class="btn ghost" id="hp">${save.haptics === false ? '꺼짐' : '켜짐'}</button></div>
    </div>
    <p class="sub"><a class="gold" href="./privacy.html" target="_blank" rel="noopener">개인정보처리방침</a> · <a class="gold" href="./terms.html" target="_blank" rel="noopener">이용약관</a></p>
    <button class="btn" id="back">돌아가기</button>
    ${o && o.user && o.provider !== 'guest' ? '<button class="btn ghost" id="out">로그아웃</button>' : ''}
    ${delPw ? '<div class="row"><input id="dpw" type="password" placeholder="비밀번호 확인" aria-label="비밀번호 확인"><button class="btn" id="dpok" style="font-size:13px;padding:8px 12px">삭제</button></div>' : ''}
    <button class="btn ghost" id="del">${confirmDelete ? '정말 삭제할까요? 클라우드 기록과 랭킹까지 모두 지워지고 되돌릴 수 없어요. 한 번 더 누르면 삭제' : '계정 삭제'}</button>
    <span class="ver">v${APP_VERSION}</span>`);

  const act = async (label, fn) => {
    busy = label; settings();
    try { await fn(); busy = ''; }
    catch (e) {
      if (e.code === 'auth/requires-recent-login') { delPw = true; busy = '보안을 위해 비밀번호를 한 번 더 입력해 주세요'; settings(); return; }
      busy = e.code === 'auth/popup-closed-by-user' ? '' : net ? net.authError(e) : '잠시 뒤 다시 시도해 주세요';
    }
    settings();
  };
  on('#g', () => act('구글 계정 연결 중…', () => net.linkGoogle()));
  on('#a', () => act('Apple 계정 연결 중…', () => net.linkApple()));
  on('#em', () => { save.authChosen = ''; persist(); go('start'); });
  on('#out', () => act('로그아웃 중…', async () => { await net.logOut(); location.reload(); }));
  on('#dpok', () => act('계정 삭제 중…', async () => { await net.reauthEmail($('#dpw').value); delPw = false; await net.deleteAccount(); location.reload(); }));
  on('#nmok', () => { const v = $('#nm').value; net ? net.setName(v) : (save.name = v.trim().slice(0, 16) || save.name, persist()); settings(); });
  on('#bgm', () => { save.bgm = save.bgm === false; persist(); applyAudioPrefs(); settings(); });
  on('#sfx', () => { save.sfx = save.sfx === false; persist(); settings(); });
  on('#slp', () => { save.silentPlay = save.silentPlay === false; persist(); applyAudioPrefs(); settings(); });
  on('#hp', () => { save.haptics = save.haptics === false; persist(); settings(); });
  on('#back', () => { confirmDelete = 0; go('title'); });
  on('#del', () => {
    if (!confirmDelete) { confirmDelete = 1; settings(); return; }
    confirmDelete = 0;
    act('계정 삭제 중…', async () => { await net.deleteAccount(); location.reload(); });
  });
  unlock();
};
