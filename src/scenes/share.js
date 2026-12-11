// 결과 자랑하기: 둥지 그림 + 기록을 4:5(1080×1350) 카드 이미지로 만들어 공유한다.
// 공유 시트(navigator.share)가 파일을 받으면 바로 공유, 아니면 이미지로 저장.
import { save } from '../core/save.js';
import { fmt } from '../core/format.js';
import { lairFor } from '../art/lair.js';
import { currentDragon } from '../data/lineage.js';
import { hoardStage } from '../art/stage.js';
import { hoardImage, hoardHeight } from '../art/hoard.js';

export const GAME_URL = 'https://hyeongbok-lim.github.io/yongsan/';
const CW = 1080, CH = 1350, S = 2.25; // 480 격자 → 1080

const txt = (g, s, x, y, size, color, w = 700, stroke = 10) => {
  g.font = `${w} ${size}px Galmuri11, monospace`; g.textAlign = 'center';
  g.lineJoin = 'round'; g.lineWidth = stroke; g.strokeStyle = '#0a0612'; g.strokeText(s, x, y);
  g.fillStyle = color; g.fillText(s, x, y);
};

export const makeCard = r => {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.fillStyle = '#0d0818'; g.fillRect(0, 0, CW, CH);
  const lair = lairFor(currentDragon(save));
  if (lair) g.drawImage(lair, 0, 0, lair.width * S, lair.height * S);
  // 보물산(이번 판 금화만큼)
  const h = hoardHeight(r.hoard), m = hoardStage(h) || hoardImage(h);
  g.drawImage(m, Math.round(CW / 2 - (m.width * S) / 2), Math.round(900 - m.height * S), m.width * S, m.height * S);
  const gr = g.createLinearGradient(0, 760, 0, 960); gr.addColorStop(0, 'rgba(13,8,24,0)'); gr.addColorStop(1, 'rgba(13,8,24,1)');
  g.fillStyle = gr; g.fillRect(0, 760, CW, 200); g.fillStyle = '#0d0818'; g.fillRect(0, 960, CW, CH - 960);
  // 픽셀 테두리
  g.fillStyle = '#ffd23f'; g.fillRect(24, 24, CW - 48, 6); g.fillRect(24, CH - 30, CW - 48, 6); g.fillRect(24, 24, 6, CH - 48); g.fillRect(CW - 30, 24, 6, CH - 48);
  txt(g, '용산겜', CW / 2, 118, 92, '#ffd23f', 700, 14);
  txt(g, '용의 보물산', CW / 2, 170, 34, '#c9b8ff', 400, 8);
  txt(g, r.pass ? `${r.round}라운드 통과!` : `${r.round}라운드에서 용이 깨어났다`, CW / 2, 1010, r.pass ? 60 : 50, r.pass ? '#7dff8a' : '#ff6b5a');
  txt(g, fmt(r.hoard) + 'G', CW / 2, 1120, 110, '#fff3a0', 700, 16);
  const facts = [`도둑 ${r.kills}마리`, r.maxCombo > 1 ? `최고 콤보 ${r.maxCombo}` : '', `최고 ${save.best}라운드`].filter(Boolean).join(' · ');
  txt(g, facts, CW / 2, 1190, 36, '#d8c8a8', 400, 8);
  txt(g, save.name, CW / 2, 1250, 32, '#9b8fb3', 400, 6);
  txt(g, GAME_URL.replace('https://', ''), CW / 2, 1300, 26, '#6e5a90', 400, 6);
  return c;
};

export const shareResult = async r => {
  const c = makeCard(r);
  const blob = await new Promise(res => c.toBlob(res, 'image/png'));
  if (!blob) return 'fail';
  const text = r.pass ? `용산겜 ${r.round}라운드 통과! 금화 ${fmt(r.hoard)}G 지켜냈다` : `용산겜 ${r.round}라운드에서 용이 깨어났다… 금화 ${fmt(r.hoard)}G`;
  const file = new File([blob], 'yongsan.png', { type: 'image/png' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: `${text}\n${GAME_URL}` }); return 'shared'; }
  } catch (e) { if (e.name === 'AbortError') return 'cancel'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'yongsan.png';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return 'saved';
};
