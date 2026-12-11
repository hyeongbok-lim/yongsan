// 스프라이트 (480px 기준): 팔레트 + 도형 데이터로 코드에서 직접 그린다. 에셋 파일 없음.
// 도둑은 같은 몸통 설계도에 팔레트만 바꿔 여러 종을 만든다. 걷기 4프레임.
// spr[이름+프레임], spr[이름+프레임+'W'](피격 번쩍임)
import { grid, gset, gget, toCanvas, whiteOf, ellipse, ball, ramp, shade, softOutline, rect, line, dither } from '../core/pixel.js';

export const FRAMES = 4;
export const spr = {};
const add = (name, g) => { const c = toCanvas(g); spr[name] = c; spr[name + 'W'] = whiteOf(c); };

// 걷기 프레임별 다리·팔 흔들림
const STEP = [{ l: 2, r: -2, a: 1 }, { l: 0, r: 0, a: 0 }, { l: -2, r: 2, a: -1 }, { l: 0, r: 0, a: 0 }];

// ── 고블린 계열 ──
// p: skin, cloth, eye, hood(선택), belt, blade(선택)
const goblin = (p, f) => {
  const g = grid(24, 26), S = ramp(p.skin, 5, -0.6, 0.35), C = ramp(p.cloth, 4, -0.6, 0.25), st = STEP[f];
  const bob = f % 2 ? 0 : 1;
  // 다리
  rect(g, 8 + st.l, 20, 3, 5 - (st.l < 0 ? 1 : 0), (i, j) => (j === 4 ? shade(p.cloth, -0.7) : C[1]));
  rect(g, 13 + st.r, 20, 3, 5 - (st.r < 0 ? 1 : 0), (i, j) => (j === 4 ? shade(p.cloth, -0.7) : C[0]));
  // 몸통
  ball(g, 12, 17 - bob, 6, 5.5, C);
  rect(g, 7, 18 - bob, 11, 1, p.belt || '#3a2210');
  gset(g, 12, 18 - bob, '#d8b040');
  // 팔
  ball(g, 6, 16 - bob + st.a, 2, 3, S); ball(g, 18, 16 - bob - st.a, 2, 3, S);
  if (p.blade) { line(g, 19, 15 - bob - st.a, 22, 11 - bob - st.a, '#c8d0e0'); gset(g, 22, 10 - bob - st.a, '#ffffff'); }
  // 귀(뾰족)
  for (let k = 0; k < 6; k++) { gset(g, 4 - k * 0.6, 8 - bob - k * 0.5, S[k < 2 ? 2 : 1]); gset(g, 19 + k * 0.6, 8 - bob - k * 0.5, S[k < 2 ? 3 : 2]); gset(g, 5 - k * 0.6, 9 - bob - k * 0.5, S[1]); gset(g, 18 + k * 0.6, 9 - bob - k * 0.5, S[2]); }
  // 머리
  ball(g, 12, 9 - bob, 7, 6, S);
  if (p.hood) { ellipse(g, 12, 7 - bob, 7.5, 5, (nx, ny, x, y) => (ny > 0.35 ? null : ramp(p.hood, 4, -0.6, 0.25)[ny < -0.5 ? 3 : nx < 0 ? 2 : 1])); }
  // 눈(빛나는 눈) + 이빨
  [[9, 9], [14, 9]].forEach(([x, y]) => { gset(g, x, y - bob, '#120408'); gset(g, x + 1, y - bob, p.eye); gset(g, x, y + 1 - bob, '#120408'); gset(g, x + 1, y + 1 - bob, shade(p.eye, -0.3)); });
  rect(g, 10, 12 - bob, 4, 1, '#200810'); gset(g, 10, 13 - bob, '#f0e8d0'); gset(g, 13, 13 - bob, '#f0e8d0');
  softOutline(g, -0.85);
  return g;
};

const GOB = {
  gob:  { skin: '#5a9a3a', cloth: '#6b4423', eye: '#ffd23f', blade: true },
  gold: { skin: '#e0a820', cloth: '#c8901a', eye: '#ffffff', belt: '#8a5a10' },
  bur:  { skin: '#8a6a3a', cloth: '#3a3a48', eye: '#ffb040', hood: '#5a5a6a' },
  sac:  { skin: '#3f6e2a', cloth: '#5a2020', eye: '#ffd23f', hood: '#a83a3a' },
  sha:  { skin: '#3a2a5a', cloth: '#1a1030', eye: '#ff3060', hood: '#2a1a48' },
};
for (const [k, p] of Object.entries(GOB)) for (let f = 0; f < FRAMES; f++) add(k + f, goblin(p, f));

// ── 쥐도둑 ──
const rat = f => {
  const g = grid(26, 16), M = ramp('#7a7088', 5, -0.6, 0.35), st = STEP[f];
  line(g, 1, 12, 6, 10, '#d890a0'); line(g, 0, 13, 2, 12, '#d890a0');            // 꼬리
  ball(g, 12, 9, 8, 4.5, M);                                                      // 몸
  ball(g, 20, 8, 4.5, 3.5, M);                                                    // 머리
  ball(g, 19, 4, 2, 2, M); gset(g, 19, 4, '#d890a0');                            // 귀
  gset(g, 24, 8, '#e8a0b0'); gset(g, 21, 7, '#ff3a30'); gset(g, 22, 7, '#120408'); // 코·눈
  [6 + st.l, 10 - st.l, 14 + st.r, 18 - st.r].forEach((x, i) => rect(g, x, 12, 2, 3, i % 2 ? M[0] : M[1]));
  softOutline(g, -0.85);
  return g;
};
for (let f = 0; f < FRAMES; f++) add('rat' + f, rat(f));

// ── 용사 파티 ──
const knight = (p, f) => {
  const g = grid(28, 34), A = ramp(p.armor, 5, -0.65, 0.4), Cp = ramp(p.cape, 4, -0.6, 0.2), st = STEP[f];
  // 망토(뒤)
  for (let y = 12; y < 30; y++) for (let x = 7 - Math.floor((y - 12) / 5); x <= 20 + Math.floor((y - 12) / 5); x++) gset(g, x, y, Cp[(x + y + f) % 7 === 0 ? 0 : 1]);
  // 다리
  rect(g, 10 + st.l, 26, 3, 7, (i, j) => (j > 5 ? '#3a2410' : A[1]));
  rect(g, 15 + st.r, 26, 3, 7, (i, j) => (j > 5 ? '#3a2410' : A[0]));
  // 몸통 갑옷
  ball(g, 14, 20, 7, 7, A);
  line(g, 14, 15, 14, 25, A[4]); gset(g, 14, 20, p.gem);
  // 팔 + 검
  ball(g, 6, 19 + st.a, 2.5, 3.5, A); ball(g, 22, 19 - st.a, 2.5, 3.5, A);
  line(g, 23, 18 - st.a, 23, 4 - st.a, (t) => (t > 0.85 ? '#7a5a20' : t > 0.8 ? '#d8b040' : '#dce4f0'));
  rect(g, 21, 17 - st.a, 5, 1, '#d8b040'); gset(g, 23, 5 - st.a, '#ffffff');
  // 투구 + 깃털
  ball(g, 14, 9, 6.5, 6.5, A);
  rect(g, 9, 9, 11, 2, '#100810'); gset(g, 11, 9, p.eye); gset(g, 16, 9, p.eye);
  for (let k = 0; k < 7; k++) { gset(g, 14 - k * 0.4, 2 - k * 0.2 + k * 0.5, Cp[3]); gset(g, 15 - k * 0.6, 2 + k * 0.4, Cp[2]); }
  softOutline(g, -0.85);
  return g;
};
for (let f = 0; f < FRAMES; f++) {
  add('hero' + f, knight({ armor: '#b8c4d8', cape: '#b02838', gem: '#2a7aff', eye: '#5ad0ff' }, f));
  add('sq' + f, knight({ armor: '#b8864a', cape: '#2f5a9a', gem: '#e0284a', eye: '#f0e8d8' }, f));
}

// ── 소품 ──
const shield = () => {
  const g = grid(12, 14), A = ramp('#9aa4b8', 5, -0.6, 0.4);
  ellipse(g, 6, 7, 5.5, 6.5, (nx, ny, x, y) => (Math.abs(nx) > 0.75 || Math.abs(ny) > 0.8 ? A[1] : A[Math.max(0, Math.min(4, Math.round(2.5 - nx * 1.4 - ny * 1.2)))]));
  ball(g, 6, 7, 2, 2, ramp('#d8b040', 4, -0.5, 0.3));
  softOutline(g, -0.85); return g;
};
add('shield', shield());

const sack = (w, h) => {
  const g = grid(w + 2, h + 3), Bn = ramp('#8a5a30', 5, -0.6, 0.3);
  ball(g, (w + 2) / 2, h / 2 + 2, w / 2, h / 2, Bn);
  rect(g, (w + 2) / 2 - 1, 0, 3, 3, Bn[1]); gset(g, (w + 2) / 2, 1, '#ffd23f'); gset(g, (w + 2) / 2 + 1, 0, '#fff3a0');
  softOutline(g, -0.85); return g;
};
add('sack', sack(9, 8));
add('bigsack', sack(18, 16));

const mound = () => {
  const g = grid(22, 10), D = ramp('#5a4430', 5, -0.6, 0.25);
  ellipse(g, 11, 9, 10, 7, (nx, ny, x, y) => (ny > 0 ? null : D[Math.max(0, Math.min(4, Math.round(2 - nx * 1.5 - ny * 1.5 + (dither(x, y, 0.5) ? 0.4 : 0))))]));
  softOutline(g, -0.85); return g;
};
add('mound', mound());

// ── 용의 발톱: 기본 / 눌림(내려찍은 순간 납작하게) ──
const claw = pressed => {
  const g = grid(38, 32), Sc = ramp('#9a2236', 6, -0.85, 0.08), T = ramp('#e6d6a8', 5, -0.65, 0.25);
  const sy = pressed ? 0.78 : 1, sx = pressed ? 1.12 : 1;
  // 손등(작은 반원) + 손가락 마디 3개
  ball(g, 19, 7 * sy + 2, 11 * sx, 6 * sy, Sc, { gain: 0.9 });
  [-9, 0, 9].forEach(ox => ball(g, 19 + ox * sx, 12 * sy + 2, 4.5, 5 * sy, Sc, { gain: 0.95 }));
  // 비늘 점
  for (let x = 10; x < 29; x += 3) for (let y = 3; y < 12 * sy; y += 3) if (gget(g, x, y)) gset(g, x, y, shade('#9a2236', -0.5));
  // 발톱 3개: 길고 안쪽으로 굽은 원뿔
  [-9, 0, 9].forEach((ox, i) => {
    for (let t = 0; t <= 1; t += 0.03) {
      const x = 19 + ox * sx + Math.sin(t * 1.4) * (1 - i) * -3, y = (16 + t * 13) * sy + 2, r = 2.8 * (1 - t) + 0.5;
      ellipse(g, x, y, r, r, (nx) => T[Math.max(0, Math.min(4, Math.round(2.8 - nx * 2 - t * 1.8)))]);
    }
  });
  softOutline(g, -0.9);
  return g;
};
add('claw', claw(false));
add('clawP', claw(true));

// ── 금화 회전 8프레임 ──
const COINW = [4, 3.6, 2.6, 1, 2.6, 3.6, 4, 4];
const G5 = ['#7a4a08', '#c8901a', '#f5c232', '#ffe27a', '#fff6c8'];
COINW.forEach((w, i) => {
  const g = grid(10, 10);
  if (w <= 1) rect(g, 4, 1, 2, 8, (x) => (x ? G5[1] : G5[3]));
  else ellipse(g, 5, 5, w, 4, (nx, ny) => (Math.hypot(nx, ny) > 0.72 ? G5[1] : G5[Math.max(1, Math.min(4, Math.round(2.6 - nx * 1.2 - ny * 1.2)))]));
  softOutline(g, -0.8);
  add('coin' + i, g);
});
