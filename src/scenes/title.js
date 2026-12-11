import { save } from '../core/save.js';
import { gold } from '../core/format.js';
import { unlock } from '../core/audio.js';
import { show, on } from '../ui/overlay.js';
import { game } from '../game/state.js';
import { go } from './router.js';
import { claimDream } from '../game/dream.js';
import { SFX } from '../core/audio.js';

export const APP_VERSION = '0.6.0';

export const title = () => {
  game.mode = 'idle'; game.R = null;
  const returning = Object.keys(save.sk).length > 0 || save.wallet > 0;
  show(`<h1>용산겜</h1><p class="sub">용의 보물산</p>
    <p style="max-width:250px;margin:8px 0">손가락으로 <b class="gold">용의 발톱</b>을 옮기면 자동으로 내려찍어요. 보물을 훔치는 도둑을 잡아 금화를 모으고, 용이 깨어나기 전에 <b class="gold">탐욕 목표</b>를 채우세요.</p>
    <div class="rows"><div><span>보유 금화</span><b class="gold">${gold(save.wallet)}</b></div><div><span>최고 라운드</span><b>${save.best}</b></div></div>
    ${save.dreamPending > 0 ? `<button class="card" id="dream" style="max-width:260px;border-color:#7dff8a88"><b style="color:#7dff8a">꿈 보물이 쌓였어요</b>잠든 용이 꿈에서 <b class="gold">${gold(save.dreamPending)}</b>을 모았어요. 눌러서 받기</button>` : ''}
    <button class="btn" id="go">${save.round > 1 ? save.round + '라운드 이어하기' : '시작하기'}</button>
    ${returning ? '<button class="btn ghost" id="tr">용의 비늘 보기</button>' : ''}
    <div style="display:flex;gap:6px"><button class="btn ghost" id="rk">주간 랭킹</button><button class="btn ghost" id="st">설정</button></div>
    <span class="ver">v${APP_VERSION} · 개발 중</span>`);
  on('#go', () => go('play'));
  on('#dream', () => { unlock(); claimDream(); SFX.jackpot(); title(); });
  on('#tr', () => { unlock(); go('tree'); });
  on('#rk', () => go('ranking'));
  on('#st', () => go('settings'));
};
