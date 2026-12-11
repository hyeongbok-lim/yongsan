// 밸런스 시뮬레이터: 실제 라운드 코드(src/game/round.js)를 노드에서 돌린다.
// 봇이 발톱을 도둑이 가장 많이 모인 곳으로 옮기고(사람처럼 0.15초 반응 지연),
// 라운드가 끝나면 살 수 있는 비늘을 사고 유물은 무작위로 고른다.
// 사용법: npm run sim -- [도전 횟수=30] [최대 라운드=25]
import { save, lv, resetSave, totalLevels } from '../src/core/save.js';
import { game } from '../src/game/state.js';
import { newRound, update, setOnFinish } from '../src/game/round.js';
import { SKILLS, skillCost, setOwnedLevels } from '../src/data/skills.js';
setOwnedLevels(totalLevels);
import { RELICS } from '../src/data/relics.js';
import { BALANCE as B, VIEW } from '../src/config/balance.js';

// 수치 실험: SIM_OVERRIDE='{"target":{"growth":1.4}}' 처럼 BALANCE 일부를 덮어쓴다
const merge = (a, b) => { for (const k in b) (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) ? merge(a[k], b[k]) : (a[k] = b[k]); };
if (process.env.SIM_OVERRIDE) merge(B, JSON.parse(process.env.SIM_OVERRIDE));
const RUNS = +process.argv[2] || 30, MAXR = +process.argv[3] || 25, DT = 1 / 30, REACT = +process.env.SIM_REACT || 0.15, JITTER = +process.env.SIM_JITTER || 0;

const open = s => s.id === 'heart' || s.from.some(f => lv(f) > 0);
const cost = s => skillCost(s, lv(s.id));
const shop = () => {
  if (process.env.SIM_NOSHOP) return;
  for (;;) {
    const c = SKILLS.filter(s => open(s) && lv(s.id) < s.max && cost(s) <= save.wallet);
    if (!c.length) return;
    const big = c.find(s => s.big);
    const s = big || c.sort((a, b) => cost(a) - cost(b))[0];
    save.wallet -= cost(s); save.sk[s.id] = lv(s.id) + 1;
  }
};

// 봇 조준: 맞출 수 있는 도둑이 가장 많이 들어오는 지점(돈 든 도둑·보스 가중)
const aim = () => {
  if (process.env.SIM_PARK) { game.claw.tx = VIEW.HOARD_X; game.claw.ty = VIEW.HOARD_Y - 10; return; }
  const R = game.R, st = game.st, r = st.rad + 4;
  let best = null, bs = -1;
  const ts = R.th.filter(t => (st.reveal || !t.hidden) && t.y > VIEW.CLAW_MIN_Y - 10 && t.x > 0 && t.x < VIEW.W);
  ts.forEach(c => {
    let s = 0;
    ts.forEach(t => { const dx = t.x - c.x, dy = (t.y - c.y) * 1.3; if (dx * dx + dy * dy < r * r) s += 1 + (t.carry ? 1.5 : 0) + (t.T.boss ? 2 : 0) + (t.T.jackpot ? 5 : 0); });
    if (s > bs) { bs = s; best = c; }
  });
  if (best) { game.claw.tx = best.x + (Math.random() - 0.5) * JITTER; game.claw.ty = Math.max(VIEW.CLAW_MIN_Y, best.y + (Math.random() - 0.5) * JITTER); }
};

let last = null;
setOnFinish(r => { last = r; });

const playRound = () => {
  newRound(); last = null;
  let react = 0;
  while (!last) {
    game.tm += DT; react -= DT;
    if (react <= 0 && game.mode === 'play') { aim(); react = REACT; }
    update(DT);
  }
  return last;
};

const rows = {};
const firstReach = {};
let totalRounds = 0;
const reached = [];
let treeDoneAt = null;
resetSave();
for (let run = 1; run <= RUNS; run++) {
  for (;;) {
    const r = playRound(); totalRounds++;
    if (process.env.SIM_TRACE) console.log(run, r.round, r.pass ? 'PASS' : 'FAIL', 'hoard', r.hoard, 'target', r.target, 'kills', r.kills, 'combo', r.maxCombo);
    const row = rows[r.round] ??= { n: 0, pass: 0, ratio: 0, boss: 0 };
    row.n++; row.pass += r.pass; row.ratio += r.hoard / r.target; row.boss += r.bossDown ? 1 : 0;
    if (r.pass && !firstReach[r.round + 1]) firstReach[r.round + 1] = { run, rounds: totalRounds, min: (totalRounds * 62 / 60).toFixed(0) };
    if (r.pass && r.round + 1 > MAXR) { save.round = 1; save.relics = []; break; }
    if (!r.pass && !r.saved) {
      reached.push(r.round);
      const lvSum = SKILLS.reduce((a, s) => a + lv(s.id), 0), lvMax = SKILLS.reduce((a, s) => a + s.max, 0);
      if (process.env.SIM_RUNLOG) console.log(`도전 ${run}: ${r.round}R 도달, 누적 ${Math.round(totalRounds * 62 / 60)}분, 트리 ${Math.round(100 * lvSum / lvMax)}%`);
      if (lvSum === lvMax && !treeDoneAt) treeDoneAt = { run, min: Math.round(totalRounds * 62 / 60) };
      break;
    }
    if (!r.pass) { shop(); continue; }
    if (r.round % B.round.relicEvery === 0) {
      const pool = RELICS.filter(x => !save.relics.includes(x.id));
      if (!process.env.SIM_NORELIC) save.relics.push(pool[(Math.random() * pool.length) | 0].id);
    }
    shop();
  }
  shop();
}

console.log(`도전 ${RUNS}번, 총 ${totalRounds}라운드 (약 ${Math.round(totalRounds * 62 / 60)}분)`);
console.log('라운드 | 시도 | 통과율 | 평균 금화/목표 | 보스 격파');
Object.entries(rows).forEach(([k, v]) => console.log(`${String(k).padStart(5)} | ${String(v.n).padStart(4)} | ${(100 * v.pass / v.n).toFixed(0).padStart(5)}% | ${(v.ratio / v.n).toFixed(2).padStart(6)} | ${B.boss && k % B.boss.every === 0 ? (100 * v.boss / v.n).toFixed(0) + '%' : ''}`));
console.log('처음 도달(라운드: 도전번째, 누적 라운드, 분):', Object.entries(firstReach).map(([k, v]) => `${k}R:${v.run}/${v.rounds}/${v.min}분`).join('  '));
console.log('도전별 도달 라운드:', reached.join(' '));
console.log('트리 완성:', treeDoneAt ? `${treeDoneAt.run}번째 도전, 누적 ${treeDoneAt.min}분` : '미완성');
console.log('최종 비늘:', JSON.stringify(save.sk), '보유', save.wallet);
