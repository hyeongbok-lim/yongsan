// 관리자 페이지: 유저 조회, 재화 지급·회수, 이용 제한, 앱 설정(광고·실제 광고·웹 플레이 차단·인앱결제 스위치·공지)
// 권한은 Firestore 보안 규칙이 막는다(admins/{uid} 문서가 있는 계정만). 이 화면은 편의 도구일 뿐이다.
import { onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, orderBy, limit, getDocs, increment } from 'firebase/firestore';
import { auth, db } from '../net/firebase.js';
import { weekId } from '../core/week.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = n => Math.floor(n || 0).toLocaleString('ko-KR');
const msg = (t, bad) => { $('msg').textContent = t; $('msg').className = bad ? 'bad' : ''; };
const ago = ms => { if (!ms) return '-'; const m = (Date.now() - ms) / 60000; return m < 60 ? `${Math.floor(m)}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`; };

const TOGGLES = [
  ['adsEnabled', '광고 켜기', '끄면 모든 광고(보상형 포함)가 나오지 않아요'],
  ['realAds', '실제 광고 내보내기', '끄면 테스트 광고만 나와요. 스토어 출시 후에 켜세요'],
  ['webPlayBlocked', '웹 플레이 차단', '켜면 웹(GitHub Pages)에서는 플레이할 수 없고 앱만 돼요'],
  ['iapEnabled', '인앱결제 켜기', '개인사업자 등록 후에만 켜세요'],
  ['appleEnabled', 'Apple 로그인 버튼 표시', 'Apple 로그인 설정(8단계)을 마친 뒤 켜세요'],
];
let config = {};
let users = [];

const cfgRef = doc(db, 'config', 'app');
const loadConfig = async () => {
  const s = await getDoc(cfgRef);
  config = s.exists() ? s.data() : {};
  $('toggles').innerHTML = TOGGLES.map(([k, n, d]) => `<div class="toggle"><div>${n}<small>${d}</small></div>
    <div class="row"><b class="${config[k] ? 'on' : 'off'}">${config[k] ? '켜짐' : '꺼짐'}</b><button class="ghost" data-t="${k}">${config[k] ? '끄기' : '켜기'}</button></div></div>`).join('');
  $('notice').value = config.notice || '';
  document.querySelectorAll('[data-t]').forEach(b => b.onclick = async () => {
    const k = b.dataset.t;
    if (k === 'realAds' && !config[k] && !confirm('실제 광고를 내보낼까요? 스토어 출시 전에는 켜지 마세요.')) return;
    if (k === 'iapEnabled' && !config[k] && !confirm('인앱결제를 켤까요? 유료 앱 계약이 끝난 뒤에만 켜세요.')) return;
    await setDoc(cfgRef, { [k]: !config[k] }, { merge: true });
    msg(`${TOGGLES.find(t => t[0] === k)[1]}: ${!config[k] ? '켜짐' : '꺼짐'}`);
    loadConfig();
  });
};
$('saveNotice').onclick = async () => { await setDoc(cfgRef, { notice: $('notice').value.trim().slice(0, 200) }, { merge: true }); msg('공지를 저장했어요'); };

const loadUsers = async () => {
  const s = await getDocs(query(collection(db, 'users'), orderBy('updatedAt', 'desc'), limit(100)));
  users = s.docs.map(d => ({ uid: d.id, ...d.data() }));
  renderList();
};
const renderList = () => {
  const q = $('q').value.trim().toLowerCase();
  const rows = users.filter(u => !q || u.uid.toLowerCase().includes(q) || (u.name || '').toLowerCase().includes(q));
  $('list').innerHTML = rows.map(u => {
    const lv = Object.values(u.save?.sk || {}).reduce((a, v) => a + v, 0);
    return `<tr><td>${esc(u.name)}${u.banned ? ' <b class="bad">제한</b>' : ''}</td><td>${esc(u.provider)} · ${esc(u.platform || '')}</td><td>${u.best || 0}R</td>
      <td>${fmt(u.save?.wallet)}G</td><td>${lv}</td><td>${ago(u.updatedAt)}</td><td><button class="ghost" data-u="${esc(u.uid)}">관리</button></td></tr>`;
  }).join('') || '<tr><td colspan="7">유저가 없어요</td></tr>';
  document.querySelectorAll('[data-u]').forEach(b => b.onclick = () => openUser(b.dataset.u));
};
$('q').oninput = renderList;
$('reload').onclick = loadUsers;

const openUser = async uid => {
  const s = await getDoc(doc(db, 'users', uid));
  if (!s.exists()) return msg('유저를 찾을 수 없어요', true);
  const u = s.data(), el = $('detail');
  el.classList.remove('hidden');
  el.innerHTML = `<h2>${esc(u.name)} <small style="color:var(--dim)">${esc(uid)}</small></h2>
    <p>계정 ${esc(u.provider)} · 최고 ${u.best || 0}R · 현재 ${u.save?.round || 1}라운드 · 금화 <b>${fmt(u.save?.wallet)}G</b> · 관리자 변경 ${u.adminRev || 0}회</p>
    <div class="row"><input id="amt" type="number" placeholder="금화 (음수면 회수)" style="width:200px"><button id="give">지급/회수</button>
      <button class="${u.banned ? 'ghost' : 'danger'}" id="ban">${u.banned ? '제한 해제' : '이용 제한'}</button>
      <button class="ghost" id="unrank">이번 주 랭킹에서 삭제</button></div>
    <details style="margin-top:10px"><summary>저장 데이터 보기</summary><pre style="white-space:pre-wrap;font-size:12px">${esc(JSON.stringify(u.save, null, 1))}</pre></details>
    <p style="color:var(--dim);font-size:12px">지급·회수는 유저가 다음에 게임을 열 때 반영돼요.</p>`;
  $('give').onclick = async () => {
    const n = Math.round(Number($('amt').value));
    if (!n) return;
    const next = Math.max(0, (u.save?.wallet || 0) + n);
    if (!confirm(`${u.name}의 금화를 ${fmt(u.save?.wallet)} → ${fmt(next)}G로 바꿀까요?`)) return;
    await updateDoc(doc(db, 'users', uid), { 'save.wallet': next, 'save.adminRev': increment(1), adminRev: increment(1), updatedAt: Date.now() });
    msg(`${u.name}: ${n > 0 ? '지급' : '회수'} ${fmt(Math.abs(n))}G`); openUser(uid); loadUsers();
  };
  $('ban').onclick = async () => {
    if (!confirm(u.banned ? '이용 제한을 풀까요?' : '이 유저의 클라우드 저장·랭킹 등록을 막을까요?')) return;
    await updateDoc(doc(db, 'users', uid), { banned: !u.banned });
    msg(u.banned ? '제한을 풀었어요' : '이용을 제한했어요'); openUser(uid); loadUsers();
  };
  $('unrank').onclick = async () => {
    if (!confirm('이번 주 랭킹 기록을 지울까요?')) return;
    await deleteDoc(doc(db, 'weekly', weekId(), 'scores', uid));
    msg('랭킹 기록을 지웠어요');
  };
};

$('signin').onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch(e => msg(e.code || e.message, true));

onAuthStateChanged(auth, async u => {
  const signedIn = u && !u.isAnonymous;
  $('who').innerHTML = signedIn ? `<span>${esc(u.email)}</span><button class="ghost" id="out">로그아웃</button>` : '';
  if ($('out')) $('out').onclick = () => signOut(auth);
  if (!signedIn) { ['cfg', 'users', 'detail'].forEach(id => $(id).classList.add('hidden')); $('login').classList.remove('hidden'); $('notadmin').classList.add('hidden'); return; }
  const isAdmin = (await getDoc(doc(db, 'admins', u.uid)).catch(() => null))?.exists();
  if (!isAdmin) { $('notadmin').classList.remove('hidden'); $('myuid').textContent = u.uid; return; }
  $('login').classList.add('hidden');
  ['cfg', 'users'].forEach(id => $(id).classList.remove('hidden'));
  await loadConfig(); await loadUsers();
});
