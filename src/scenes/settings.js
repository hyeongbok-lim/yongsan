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

const providerName = { guest: '게스트', google: '구글 계정', apple: 'Apple 계정' };

export const settings = () => {
  const o = net?.online, native = !!globalThis.Capacitor?.isNativePlatform?.();
  const status = !o ? '연결 중…' : o.banned ? '이용이 제한된 계정입니다' : o.user ? providerName[o.provider] : '오프라인';
  show(`<h2 class="gold">설정</h2>
    <div class="rows">
      <div><span>계정</span><b>${esc(status)}</b></div>
      <div><span>닉네임</span><b>${esc(save.name)}</b></div>
    </div>
    ${o && o.provider === 'guest' && o.user && !native ? `<p class="sub" style="max-width:250px">게스트 기록은 이 기기에만 묶여 있어요. 계정을 연동하면 기기를 바꿔도 이어서 할 수 있어요.</p>
      <button class="btn" id="g">구글 계정 연동</button>
      ${o.config.appleEnabled ? '<button class="btn" id="a">Apple로 계속하기</button>' : ''}` : ''}
    ${busy ? `<p class="sub">${esc(busy)}</p>` : ''}
    <div class="det">
      <div class="row"><span>닉네임 바꾸기</span></div>
      <div class="row"><input id="nm" maxlength="12" value="${esc(save.name)}" aria-label="닉네임"><button class="btn" id="nmok" style="font-size:13px;padding:8px 12px">저장</button></div>
      <div class="row"><span>배경음악</span><button class="btn ghost" id="bgm">${save.bgm === false ? '꺼짐' : '켜짐'}</button></div>
      <div class="row"><span>효과음</span><button class="btn ghost" id="sfx">${save.sfx === false ? '꺼짐' : '켜짐'}</button></div>
      <div class="row"><span>진동</span><button class="btn ghost" id="hp">${save.haptics === false ? '꺼짐' : '켜짐'}</button></div>
    </div>
    <p class="sub"><a class="gold" href="./privacy.html" target="_blank" rel="noopener">개인정보처리방침</a> · <a class="gold" href="./terms.html" target="_blank" rel="noopener">이용약관</a></p>
    <button class="btn" id="back">돌아가기</button>
    <button class="btn ghost" id="del">${confirmDelete ? '정말 삭제할까요? 클라우드 기록과 랭킹까지 모두 지워지고 되돌릴 수 없어요. 한 번 더 누르면 삭제' : '계정 삭제'}</button>
    <span class="ver">v${APP_VERSION}</span>`);

  const act = async (label, fn) => {
    busy = label; settings();
    try { await fn(); busy = ''; }
    catch (e) { busy = e.message === 'native-pending' ? '앱 로그인은 다음 업데이트에서 지원돼요' : e.code === 'auth/popup-closed-by-user' ? '' : `실패: ${e.code || e.message}`; }
    settings();
  };
  on('#g', () => act('구글 계정 연결 중…', () => net.linkGoogle()));
  on('#a', () => act('Apple 계정 연결 중…', () => net.linkApple()));
  on('#nmok', () => { const v = $('#nm').value; net ? net.setName(v) : (save.name = v.trim().slice(0, 16) || save.name, persist()); settings(); });
  on('#bgm', () => { save.bgm = save.bgm === false; persist(); applyAudioPrefs(); settings(); });
  on('#sfx', () => { save.sfx = save.sfx === false; persist(); settings(); });
  on('#hp', () => { save.haptics = save.haptics === false; persist(); settings(); });
  on('#back', () => { confirmDelete = 0; go('title'); });
  on('#del', () => {
    if (!confirmDelete) { confirmDelete = 1; settings(); return; }
    confirmDelete = 0;
    act('계정 삭제 중…', async () => { await net.deleteAccount(); location.reload(); });
  });
  unlock();
};
