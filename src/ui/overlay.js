// 게임 화면 위에 얹는 메뉴 레이어.
export const ov = document.getElementById('ov');

export const show = (html, { top = false, fit = false, cls = '' } = {}) => {
  ov.innerHTML = html;
  ov.classList.toggle('clear', cls === 'clear');
  ov.classList.toggle('top', top);
  ov.classList.toggle('fit', fit);
  ov.hidden = false;
  ov.scrollTop = 0;
};

export const hide = () => { ov.hidden = true; ov.innerHTML = ''; };

export const $ = sel => ov.querySelector(sel);
export const $$ = sel => [...ov.querySelectorAll(sel)];
export const on = (sel, fn) => { const el = $(sel); if (el) el.onclick = fn; };

// HTML 이스케이프(사용자 입력이 들어갈 자리에서 사용)
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
