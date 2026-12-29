// 진행: 마을 산책 → 가까운 자리의 장면과 입체 안내판 → 공부(설명) 또는 시험(4지선다)
import { THREE, Stage, loads, file, sound, calm, noise } from './fx.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { buildWorld, START } from './world.js';
import { ZONES } from './town.js';
import { makeKit } from './kit.js';
import { makeLife } from './life.js';
import { CUT, AVG, MODES, PLANS, SHOP, SUBJECTS } from './data.js';
import { POOL, NAMES, label, often, draw, shuffle } from './exam.js';
import { FREQ } from './db.js';
import { makeWeather, SKIES } from './weather.js';
import { THEORY, PAIRS } from './theory.js';
import { makeSchool } from './school.js';
import { makeGems } from './gems.js';
import { PETS } from './pets.js';

self.createImageBitmap = undefined;                  // 모델 안의 그림을 <img>로 읽게 한다
const $ = s => document.querySelector(s), { clamp } = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z), BY = Object.fromEntries(POOL.flat().map(q => [q.id, q]));
const EXAMS = { con: { subs: [0, 1, 2, 3, 4], title: '건설안전기사' }, mep: { subs: [5], title: '건축설비기사' } };

/* ---------- 저장 ---------- */
let save = { v: 3, seen: {}, learn: {}, run: {}, gold: 5, bonus: 0, day: { d: '', used: 0 }, walk: 0, paid: 0, plan: 'free', own: {}, look: { char: 3, cloth: -1, pet: 'som' }, wx: 'clear', ride: true, info: false, best: 0, fp: false, study: true, auto: true, pass: false };
try { const o = JSON.parse(localStorage.getItem('gwarak') || '{}'); if (o.v !== 3) { delete o.run; delete o.look; delete o.ride; if (!SKIES[o.wx]) delete o.wx; o.v = 3; } save = { ...save, ...o, look: { ...save.look, ...o.look }, day: { ...save.day, ...o.day } }; } catch {}
const keep = () => { try { localStorage.setItem('gwarak', JSON.stringify(save)); } catch {} };
const today = () => { const d = new Date(), k = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; if (save.day.d !== k) { save.day = { d: k, used: 0 }; keep(); } return save.day; };
const tickets = () => Math.max(0, PLANS[save.plan].daily - today().used) + save.bonus, spend = () => { const d = today(); if (d.used < PLANS[save.plan].daily) d.used++; else save.bonus = Math.max(0, save.bonus - 1); };

/* ---------- 준비 ---------- */
loads.onProgress = (u, a, b) => { const o = $('#bar i'); if (o) o.style.width = Math.round(a / b * 100) + '%'; };
const U = { t: { value: 0 }, thick: { value: .0026 }, air: { value: new THREE.Color(.62, .76, .92) }, wet: { value: 0 }, white: { value: 0 }, wind: { value: .4 }, sunK: { value: 1 }, vivid: { value: 1 }, depth: { value: null }, noise: { value: noise }, swings: [] };
const ST = new Stage($('#v'), U), clock = new THREE.Clock();
await Promise.race([Promise.all([document.fonts.load('40px "Black Han Sans"', '안전제일1234567과목공사장마당숲길' + NAMES.join('')), document.fonts.load('700 40px "IBM Plex Sans KR"', '가나다')]).catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
const hdr = await new HDRLoader(loads).loadAsync(file('sky.hdr')); hdr.mapping = THREE.EquirectangularReflectionMapping;
const pm = new THREE.PMREMGenerator(ST.r), env = pm.fromEquirectangular(hdr).texture; hdr.dispose(); pm.dispose();
const W = await buildWorld(env, U), P = W.me.root.position; W.stage = makeKit(W, U); const L = makeLife(W, U), T = W.T, S0 = makeSchool(W), GEM = makeGems(W.scene, T.places, U), WX = makeWeather(W, U, ST);
ST.use(W.scene, W.glow); ST.bloom.strength = .16; ST.u.expo.value = .78; ST.u.rays.value = .25; ST.u.sat.value = 1.08;

/* ---------- 시간 ---------- */
let sel = 'con', run = null, home = true, ready = false, T0 = 0, tweens = [];
const tween = (d, fn) => new Promise(res => tweens.push({ t: 0, d, fn, res })), wait = s => tween(s, () => {});
W.extra = (dt, t, raw) => { L.step(dt, t, raw); W.stage.step(dt, t); W.level = ST.level; WX.step(raw, ST.cam); L.snowy = WX.c.white; S0.step(dt, t, P); GEM.step(dt, t, W.mode === 'over' ? V(1e4, 0, 0) : P, gemState); };
function advance(dt) { T0 += dt; for (const w of [...tweens]) { w.t += dt; const k = Math.min(1, w.t / w.d); w.fn(k * k * (3 - 2 * k)); if (k >= 1) { tweens.splice(tweens.indexOf(w), 1); w.res(); } } keys(); if (!home) { around(dt); stroll(dt); } W.step(dt, ST.cam, T0, ST.fov, dt); panel(dt); talk(dt); }
function frame() { const raw = Math.min(clock.getDelta(), .5); advance(Math.min(raw, .05)); ST.draw(Math.min(raw, .05)); if (ready) ST.tune(raw); }

/* ---------- 화면 ---------- */
let sheet = null;
function show(id) { for (const s of document.querySelectorAll('.sheet')) s.classList.toggle('out', s.id !== id); sheet = id ? $('#' + id) : null; if (sheet) sheet.scrollTop = 0; fit(); pads(); }
function fit() {                                     // 말풍선은 장면 위, 보기는 장면 아래. 그 사이에 장면이 들어온다
  const w = innerWidth, h = innerHeight, F = ST.focus, q = sheet?.id === 'qc', st = W.mode === 'stage' && !!act?.open, cls = act?.cls, dn = $('#pan').offsetHeight, top = home ? 60 : cls && !q ? 70 : st || cls ? 74 + dn + 14 : 104; if (sheet?.id === 'tile') return void Object.assign(F, { x: 0, y: 0, w: 1, h: 1 }); if (cls && !sheet) return void Object.assign(F, { x: 0, y: top / h, w: 1, h: (h - top - dn - 34) / h }); if (!sheet && !st) return void Object.assign(F, { x: 0, y: 0, w: 1, h: 1 });
  if (w >= 900) Object.assign(F, { x: 0, y: top / h, w: sheet ? (w - 470) / w : 1, h: 1 - (top + 24) / h }); else Object.assign(F, { x: 0, y: top / h, w: 1, h: Math.max(h * .2, h - (sheet ? sheet.offsetHeight : 40) - top - 18) / h });
}
for (const id of ['#qc', '#mapc', '#shop', '#pan']) new ResizeObserver(fit).observe($(id)); addEventListener('resize', fit);
function pads() { const on = !home && !sheet, sit = W.mode === 'bench'; $('#joy').hidden = !(on && W.free); $('#acts').hidden = !on || !!act?.open; for (const b of ['#board', '#auto', '#info']) $(b).hidden = sit; $('#bench').hidden = !sit && !nearB; $('#bench').textContent = sit ? '일어나기' : '벤치에 앉기'; $('#info').classList.toggle('on', save.info); $('#info').textContent = save.info ? '정보 켜짐' : '정보 켜기'; $('#info').setAttribute('aria-pressed', save.info); $('#wx').hidden = home || !!sheet; if (!on) $('#wxp').hidden = true; $('#board').classList.toggle('on', save.ride); $('#board').setAttribute('aria-pressed', save.ride); $('#tip').hidden = !(act?.open && !act.cls && !sheet); $('#fpb').hidden = home || W.mode !== 'play'; $('#hud').hidden = home || !!sheet || !!act?.open; $('#mapb').hidden = home; $('#ttl').textContent = home ? '과락도 락(樂)' : ''; $('#auto').classList.toggle('on', save.auto); $('#auto').textContent = save.auto ? '자동 산책 중' : '자동 산책'; $('#auto').setAttribute('aria-pressed', save.auto); }
let tt; const toast = (s, ms = 2400) => { $('#toast').textContent = s; $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), ms); };

/* ---------- 시작 화면 ---------- */
function toHome() {
  cur = null; L.bench.stop(); if (les) endClass(true); leave(); home = true; run = null; W.free = false; W.goal = null; W.mode = 'over'; W.far = 1; $('#pan').classList.add('off'); info(); show('mapc');
}
const all = () => EXAMS[sel].subs.flatMap(s => POOL[s]);
function info() {
  const r = save.run[sel], st = save.study, l = all(), ln = l.filter(q => save.learn[q.id]).length;
  $('#exams').innerHTML = [['con', '건설안전기사', `${POOL.slice(0, 5).flat().length}문항`], ['mep', '건축설비기사', '맛보기 12문항']].map(([k, t, d]) => `<button data-x="${k}" class="${sel === k ? 'on' : ''}">${t}<small>${d}</small></button>`).join('');
  $('#modes').innerHTML = [[1, '공부모드', '산책하며 구경하기'], [0, '시험모드', '4지선다로 풀기']].map(([k, t, d]) => `<button data-m="${k}" class="${+st === k ? 'on' : ''}">${t}<small>${d}</small></button>`).join('');
  $('#mtxt').textContent = st ? `반짝이는 보석을 누르거나 다가가면 설명이 열립니다. 지금까지 ${ln}/${l.length}개를 봤습니다.` : r ? `진행 중: ${Object.keys(r.ans).length}/${r.per * EXAMS[sel].subs.length}문항` : `과목마다 ${CUT}점, 평균 ${AVG}점을 넘으면 합격입니다. 틀려도 다치지 않습니다.`;
  $('#start').textContent = st ? '산책 나가기' : r ? '이어서 풀기' : sel === 'con' ? '빠른 시험 25문항' : '12문항 풀기'; $('#full').hidden = st || sel === 'mep' && !r; $('#full').textContent = r ? '그만두고 새로 시작' : '실전 100문항'; $('#duelo').hidden = st || sel === 'mep'; $('#freqo').hidden = false;
  $('#zones').hidden = sel === 'mep'; $('#zones').innerHTML = '<h3>여기서부터 걷기</h3>' + [['park', '해안 언덕길'], ...EXAMS.con.subs.map(s => [s, ZONES[s].name]), ['class', '배움터 수업'], ['tile', '짝 맞추기']].map(([k, n]) => `<button data-z="${k}">${n}</button>`).join(''); fit();
}
$('#exams').onclick = e => { const b = e.target.closest('button'); if (b) { sel = b.dataset.x; info(); } };
$('#modes').onclick = e => { const b = e.target.closest('button'); if (b) { save.study = b.dataset.m === '1'; keep(); info(); } };
$('#zones').onclick = e => { const b = e.target.closest('button'); const z = b?.dataset.z; if (z === 'class') { save.study = true; go('school'); classSheet(); } else if (z === 'tile') tiles(-1); else if (z) go(z); };
$('#start').onclick = () => go();
$('#full').onclick = () => { if (save.run[sel]) { delete save.run[sel]; keep(); info(); } else { newRun(MODES.full); go(); } };
$('#mapb').onclick = toHome;

/* ---------- 시험 한 판 ---------- */
const seeded = str => { let h = 7; for (const c of str) h = (h * 31 + c.charCodeAt(0)) % 2147483647; return () => (h = h * 16807 % 2147483647) / 2147483647; };
function newRun(per, code, vs) { const r = code && seeded(code), qs = {}; for (const s of EXAMS[sel].subs) { const l = [...POOL[s]], o = []; while (o.length < per && l.length) { const q = draw(l, r ? {} : save.seen, r || Math.random); l.splice(l.indexOf(q), 1); o.push(q.id); } qs[s] = o; } return save.run[sel] = { per, qs, ans: {}, code, vs }; }
const left = s => run ? run.qs[s].filter(id => run.ans[id] === undefined) : [], okN = s => run.qs[s].filter(id => run.ans[id] === 1).length, score = s => Math.round(okN(s) * 100 / run.per);
function go(z) {
  sound.start(); home = false; run = save.study ? null : save.run[sel] || newRun(sel === 'con' ? MODES.quick : 12); keep(); W.mode = 'play'; W.fp = save.fp; W.free = true; W.pitch = .16; for (const p of T.places) p.at = -1e9; T.ads.forEach(f => f(!!run));
  if (z === undefined && sel === 'con') z = 'park'; if (sel === 'mep') z = 5;
  if (z === 'park') { W.warp(START.x, START.z); W.face = START.f; } else if (z === 'school') { W.warp(...S0.door); W.face = 0; } else { const q = ZONES[z], s = Math.sign(q.rows[0]); W.warp(q.cx, q.rows[0] - s * (z == 5 ? 11 : 8)); W.face = s > 0 ? 0 : Math.PI; }
  W.yaw = W.face + Math.PI; W.snap = true; if (z === 'park' && !self.__skip) { W.mode = 'intro'; W.introT = 0; W.free = false; W.onIntro = () => { if (W.mode !== 'intro') return; W.mode = 'play'; W.free = true; pads(); }; } path = []; target = null; idle = 9; show(null); hud(); sound.wind(.02); setTimeout(() => home || act?.open || W.mode !== 'play' || toast('반짝이는 보석을 누르거나 다가가 보세요', 4200), W.mode === 'intro' ? 7600 : 0);
}
function hud() { const s = zoneAt(); let t = s < 0 ? '과락도' : ZONES[s].name; if (run) { const n = Object.keys(run.ans).length; t = `${s >= 0 && run.qs[s] ? (s < 5 ? s + 1 + '과목 ' : '') + (run.per - left(s).length) + '/' + run.per : '전체 ' + n + '/' + run.per * EXAMS[sel].subs.length}`; } if ($('#hz').textContent !== t) $('#hz').textContent = t; }
const zoneAt = () => ZONES.findIndex(q => Math.abs(P.x - q.cx) < 21 && P.z > Math.min(...q.rows) - 13 && P.z < Math.max(...q.rows) + 13);

/* ---------- 자리: 보석이 반짝이고, 누르거나 다가가면 커진다 ---------- */
let act = null, recent = [], tick = 0, nearB = null, infoAt = -99;   // act = { p, q, step, t, on: 말풍선, open: 크게 보기, cls: 수업 }
const fieldQ = POOL.map(l => l.filter(q => !THEORY.has(q.id) && !(q.plain && q.board))), thQ = POOL.slice(0, 5).map(l => l.filter(q => THEORY.has(q.id) || q.plain && q.board)), isTh = Object.fromEntries(thQ.flat().map(q => [q.id, 1]));
const leftF = s => left(s).filter(id => !isTh[id]), leftT = () => run ? EXAMS[sel].subs.flatMap(s => left(s).filter(id => isTh[id])) : [];
const usable = p => p.school ? sel === 'con' && (!run || leftT().length > 0) : p.sign ? !run && sel === 'con' : EXAMS[sel].subs.includes(p.s) && (!run || leftF(p.s).length > 0);
const learned = l => Object.fromEntries(l.filter(q => save.learn[q.id]).map(q => [q.id, 1]));
function next(p) { if (p.school) return thQ[0][0]; if (p.sign) { const l = p.ids.map(id => BY[id]).filter(Boolean); return l.find(q => !save.learn[q.id]) || l[Math.floor(Math.random() * l.length)]; } if (run) { const l = leftF(p.s).filter(id => id !== run.last); return BY[(l.length ? l : leftF(p.s))[0]]; } const l = fieldQ[p.s].filter(q => !recent.includes(q.id)); return draw(l.length ? l : fieldQ[p.s], learned(fieldQ[p.s])); }
const gemState = p => home || les || W.mode === 'bench' || act?.open || !usable(p) ? null : { old: T0 - p.at < 90 && p !== act?.p || act?.p === p && act.done, on: p === act?.p && act.on, y: p === act?.p && !p.sign && !p.school ? W.stage.top + .6 : p.school ? 2.6 : 0 };
/* 지금 화면에 보이는가: 화면에 보이는 자리만 고르고 설명한다 */
const gv = V(0, 0, 0), sees = p => { GEM.pos(p, gv).project(ST.cam); return gv.z < 1 && Math.abs(gv.x) < .9 && gv.y < .92 && gv.y > -.8; };
function around(dt) {
  if ((tick -= dt) > 0) return; tick = .2; hud(); const D = p => Math.hypot(p.x - P.x, p.z - P.z), nb = W.mode === 'bench' ? nearB : W.free ? (U.benches.find(b => Math.hypot(b[0] - P.x, b[2] - P.z) < 2.4) || null) : null; if (nb !== nearB) { nearB = nb; pads(); }
  if (les || W.mode === 'bench' || act?.open || W.mode !== 'play') return; if (act && D(act.p) > (act.p.sign ? 19 : 34)) leave(); if (act?.on && !act.byNear && !act.info) return;
  let b = null, bd = 1e9; for (const p of T.places) { if (!usable(p)) continue; const d = D(p), R = p.sign ? 15 : p.school ? 20 : 27; if (d > R) continue; const c = d + (sees(p) ? 0 : 16) + (T0 - p.at < 45 ? 40 : 0) - (p === act?.p ? 5 : 0); if (c < bd) { bd = c; b = p; } } if (b && b !== act?.p && !act?.on) { leave(); enter(b); }
  if (!act) return; const d = D(act.p), N = act.p.sign ? 3.3 : act.p.school ? 4.4 : 5.6; if (!act.on && !act.hide && d < N) { act.on = act.byNear = true; act.t = 0; text(); } else if (act.byNear && d > N + 1.8) { act.on = act.byNear = false; } if (act.hide && d > N + 3) act.hide = false;
  /* 정보 켜기: 화면에 보이는 것을 상태창으로 하나씩, 사이를 두고 설명한다 */
  if (save.info && !run && !act.on && !act.done && !act.p.school && T0 - infoAt > 6 && d < (act.p.sign ? 13 : 19) && sees(act.p)) { act.on = act.info = true; act.t = 0; text(); }
}
function enter(p, q = next(p)) { if (!q) return; if (run && !p.school) run.last = q.id; if (!p.school) { recent.push(q.id); if (recent.length > 40) recent.shift(); } act = { p, q, step: 0, t: 0, open: false, on: false }; if (!p.sign && !p.school) W.stage.open(q.scene, T0, p, q.plain); text(); }
function leave() { if (!act) return; if (act.done || act.seen) act.p.at = T0; if (act.info) infoAt = T0; if (act.open && W.mode === 'stage') { W.mode = 'play'; W.free = true; } W.stage.close(); act = null; $('#pan').classList.add('off'); pads(); }
/* 공부 대사: 어 저건 뭐지 → 이건 이런 거야 → 대책은. 수업에서는 설명만 */
const lines = q => [...(q.say && !les && !act?.p.sign ? [q.say] : []), ...q.study];
function text() {
  const { q, p, step, cls } = act, l = lines(q), sc = p.school && !cls; if (!run && !p.sign && !p.school && (act.on || act.open) && step >= l.length - 2) reveal(); $('#pan .h b').textContent = sc ? '배움터' : run ? `${q.s < 5 ? q.s + 1 + '과목 ' : ''}문제` : label(q.k); $('#pan .h span').textContent = sc ? '' : p.sign ? `${p.name} · ${often(q)}` : often(q);
  $('#pan p').textContent = sc ? (run ? `교실에서 푸는 이론 문제가 ${leftT().length}개 남았어요.` : '현장에서 보기 어려운 이론은 여기서 배워요.') : cur ? cur.q.q : run ? (q.say || '이 주제의 문제가 기다리고 있어.') : l[step];
  $('#pmore').hidden = run || p.sign || p.school; $('#pmore').textContent = act.open ? '다시 보기' : '크게 보기'; $('#px').hidden = !!cur || !(act.open || act.info); $('#pan .r').hidden = !!cur; $('#phy').textContent = act.open && !cls && !cur ? W.stage.fact : ''; $('#phy').hidden = !$('#phy').textContent; $('#pan').classList.toggle('q', !!cur); if (act.open && !run && !cls) W.stage.shot(step === 0 ? 0 : step < l.length - 1 ? 1 : 2);
  $('#pnext').textContent = sc ? (run ? '문제 풀러 가기' : '수업 들어가기') : run ? '문제 풀기' : step < l.length - 1 ? '다음' : cls ? (les.i < les.l.length - 1 ? '다음 주제' : '짝 맞추기') : act.open ? '계속 걷기' : '알겠어'; if (cls && !run) S0.write(q, step >= l.length - 1); fit();
}
const readT = s => 1.8 + s.length * .09;
function forward() {
  if (!act) return; if (act.p.school && !act.cls) return run ? enterClass(-1) : classSheet(); if (run) return ask(); const l = lines(act.q); if (act.step < l.length - 1) { act.step++; act.t = 0; text(); return; }
  if (!act.done || act.cls) { act.done = true; if (!save.learn[act.q.id]) save.learn[act.q.id] = 1; keep(); } if (act.cls) return nextTopic(); if (act.info) infoAt = T0; if (act.open) close(); act.on = act.byNear = act.info = false; act.hide = true;
}
function replay() { const q = act.q; W.stage.open(q.scene, T0, act.p, q.plain); if (cur?.k !== undefined) W.stage.reveal(); text(); }
/* 답이 드러날 때 보석 가루가 내려앉는다 */
function reveal() { if (W.stage.shown || act.rt > T0 - .5) return; act.rt = T0; const q = act.q, to = W.stage.target(), fr = GEM.pos(act.p, V(0, 0, 0)), n = 10; sound.tone(880, .5, .035, 'sine'); sound.tone(1320, .6, .025, 'sine', .1); tween(.55, k => { const p = fr.clone().lerp(to, k); W.sparks.emit(p, 3, { speed: .5, up: .5, col: [3, 2.6, 4], life: .7, grav: .6, spread: .1 }); }).then(() => { if (act?.q !== q) return; W.sparks.emit(to, 40, { speed: 2, up: 1.4, col: [4, 3.4, 1.6], life: 1, grav: 1.6, spread: .2 }); W.stage.reveal(); }); }
function look() { if (!act || act.open) return; if (act.p.school) return forward(); if (run) return ask(); if (act.p.sign) { act.on = true; act.t = 0; act.hide = false; return text(); } act.open = act.on = true; act.info = false; if (act.done) { act.done = false; act.step = 0; } $('#wxp').hidden = true; W.mode = 'stage'; W.free = false; W.goal = null; W.mv.x = W.mv.y = 0; W.me.play('idle'); act.t = 0; $('#toast').classList.remove('on'); replay(); pads(); fit(); }
function close() { if (!act) return; act.open = act.on = act.byNear = false; act.hide = true; W.mode = 'play'; W.free = true; idle = 9; act.p.at = T0; path = []; target = null; show(null); }
$('#pnext').onclick = forward; $('#pmore').onclick = () => { if (act?.open) { act.t = 0; replay(); } else look(); }; $('#px').onclick = () => { if (!act || cur) return; if (act.cls) return endClass(); if (act.open) return close(); act.on = act.info = false; act.hide = true; act.done = true; infoAt = T0; }; $('#pan').onclick = e => { if (!e.target.closest('button') && act && !act.open) act.p.sign ? forward() : look(); }; $('#hint').onclick = () => look();
$('#info').onclick = () => { save.info = !save.info; keep(); infoAt = -99; if (!save.info && act?.info) { act.on = act.info = false; act.hide = true; } pads(); toast(save.info ? '보이는 것을 하나씩 설명해 드려요' : '조용히 산책할게요'); };

/* 말풍선은 장면 위, 상태창은 화면 위쪽에서 지시선으로, 수업 자막은 아래쪽 */
const pv = V(0, 0, 0), pan = $('#pan'), hint = $('#hint'), ln = $('#lead line'), dotL = $('#lead circle'), S = { x: 0, y: 0, k: 1, rx: 0, ry: 0 };
function panel(dt) {
  const w = innerWidth, h = innerHeight, p = act?.p, vis = act && !home && W.mode !== 'intro' && !(sheet && sheet.id !== 'qc'), on = vis && (act.on || act.open) && (!act.hide || act.open), d = p ? Math.hypot(P.x - p.x, P.z - p.z) : 99; let gx = 0, gy = 0, gs = false; if (vis && !act.open) { gs = sees(p); gx = (gv.x * .5 + .5) * w; gy = (-gv.y * .5 + .5) * h; }
  /* 작은 이름표: 가까울수록 커진다 */
  const R = vis && (p.sign ? 13 : p.school ? 18 : 22), hs = vis && !on && gs && !act.done && d < R && !act.open && W.mode === 'play'; hint.classList.toggle('off', !hs); if (hs) { const k = clamp(1.12 - (d - 4) / (R - 4) * .34, .78, 1.12), t = p.school ? '수업 듣기' : run ? '문제' : label(act.q.k); if (hint.textContent !== t) hint.textContent = t; hint.style.transform = `translate(${clamp(gx, 60, w - 60).toFixed(1)}px,${clamp(gy - 20, 120, h - 150).toFixed(1)}px) translate(-50%,-100%) scale(${k.toFixed(3)})`; }
  $('#lead').classList.toggle('off', !(on && act.info && gs)); if (!on) { pan.classList.add('off'); return; } act.t += dt;
  const sway = Math.sin(T0 * .22) * 9 + Math.sin(T0 * .6) * 1.5; let x, y, k = 1, rx, ry; const pw = pan.offsetWidth, ph = pan.offsetHeight, dock = act.open || act.info; if (act.cls && !cur) { x = w / 2; y = h - 16; rx = 2; ry = 0; } else if (act.open) { x = w >= 900 && sheet ? (w - 470) / 2 : w / 2; y = 74 + ph; rx = -2.4; ry = -sway * .5; } else if (act.info) { x = w / 2; y = 112 + ph; rx = 0; ry = -sway * .3; }
  else { if (!gs && gv.z > 1) { pan.classList.add('off'); return; } k = clamp(1.1 - (d - 3) * .022, .84, 1.08); const f = clamp((gx / w - .5) * -40, -24, 24); rx = 2; ry = f; x = clamp(gx, pw * k * .5 + 8, w - pw * k * .5 - 8); y = clamp(gy - 18, 112 + ph * k, h * .62); pan.style.setProperty('--tx', clamp((gx - x) / k + pw / 2, 26, pw - 26).toFixed(0) + 'px'); }
  if (pan.classList.contains('off')) { Object.assign(S, { x, y: y + (act.cls ? 0 : 16), k: k * .7, rx, ry }); pan.classList.remove('off'); } const e = 1 - Math.exp(-dt * 7); S.x += (x - S.x) * e; S.y += (y - S.y) * e; S.k += (k - S.k) * e; S.rx += (rx - S.rx) * e; S.ry += (ry - S.ry) * e; pan.classList.toggle('up', !!dock); pan.classList.toggle('st', !!act.info);
  pan.style.transform = `translate(${S.x.toFixed(1)}px,${S.y.toFixed(1)}px) translate(-50%,-100%) perspective(760px) rotateX(${S.rx.toFixed(2)}deg) rotateY(${S.ry.toFixed(2)}deg) scale(${S.k.toFixed(3)})`; if (act.info && gs) { const X = clamp(gx, 24, w - 24); ln.setAttribute('x1', clamp(X, w / 2 - pw / 2 + 20, w / 2 + pw / 2 - 20)); ln.setAttribute('y1', S.y); ln.setAttribute('x2', X); ln.setAttribute('y2', Math.max(S.y + 8, gy - 8)); dotL.setAttribute('cx', X); dotL.setAttribute('cy', Math.max(S.y + 8, gy)); }
  const auto = !run && !cur && !p.school | act.cls && (act.info || act.open); act.seen = true; $('#pan .g').hidden = !auto || run; if (!auto || run) return; const L2 = lines(act.q), tm = readT(L2[act.step]) + (act.open && act.step === 0 ? 1 : 0) + (act.cls ? 1 : 0); $('#pan .g i').style.width = Math.min(100, act.t / tm * 100) + '%'; if (act.t > tm && !(act.cls && act.step === L2.length - 1 && !save.auto) && !(act.open && !act.cls && act.step === L2.length - 1 && !save.auto)) forward();
}
/* 사람들의 말: 머리 위에 작은 말풍선 */
const says = [], sayE = [...document.querySelectorAll('.say')]; L.say3 = (at, s, t) => { while (says.length > 1) says.shift(); says.push({ at, s, t }); };
function talk(dt) { for (let i = says.length - 1; i >= 0; i--) if ((says[i].t -= dt) < 0) says.splice(i, 1); sayE.forEach((e, i) => { const s = says[i], ok = s && !home && !sheet && !act?.open; if (ok) { pv.copy(s.at()).project(ST.cam); if (e.textContent !== s.s) e.textContent = s.s; e.style.transform = `translate(${clamp((pv.x * .5 + .5) * innerWidth, 80, innerWidth - 80).toFixed(1)}px,${clamp((-pv.y * .5 + .5) * innerHeight, 130, innerHeight - 60).toFixed(1)}px) translate(-50%,-100%)`; } e.classList.toggle('off', !ok || pv.z > 1); }); }

/* ---------- 배움터: 수업과 교실 문제 ---------- */
let les = null; const seatMe = (x, y, z, f) => { const c = W.me.cast[W.me.i]; W.pos.set(x, y + (c.sitY || 0), z); P.copy(W.pos); P.y0 = y; W.face = f; W.me.root.rotation.y = f; W.me.tilt.position.y = 0; W.me.tilt.rotation.y = 0; W.me.play('sit'); };
function classSheet() { $('#clsb').innerHTML = thQ.map((l, i) => `<button data-s="${i}">${['재해예방', '인간공학', '재료', '시공', '안전관리'][i]}<small>${l.filter(q => save.learn[q.id]).length}/${l.length}개 배움</small></button>`).join('') + '<button data-s="-2">짝 맞추기<small>타일 게임</small></button>'; show('cls'); }
$('#clsb').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = +b.dataset.s; s === -2 ? tiles(-1) : enterClass(s); }; $('#clsx').onclick = () => { show(null); if (act) { act.on = act.byNear = false; act.hide = true; } };
function enterClass(s) { const un = l => [...l].sort((a, b) => (save.learn[a.id] ? 1 : 0) - (save.learn[b.id] ? 1 : 0) || b.f[1] - a.f[1]), l = run ? leftT().map(id => BY[id]) : un(thQ[s]).slice(0, 4); if (!l.length) return; W.stage.close(); les = { l, i: 0, s }; const p = T.places.find(p => p.school); act = { p, q: l[0], step: 0, t: 0, on: true, open: true, cls: true }; W.mode = 'class'; W.seat = S0.view; W.free = false; W.goal = null; W.mv.x = W.mv.y = 0; W.snap = true; seatMe(S0.seat[0], .06, S0.seat[1], -Math.PI / 2); L.wantRide = false; $('#toast').classList.remove('on'); show(null); if (run) { S0.write(act.q, false); ask(); } else text(); }
function nextTopic() { les.i++; if (les.i >= les.l.length) { if (run) return endClass(); const s = les.s; $('#pan').classList.add('off'); act.on = false; return tiles(s, true); } act.q = les.l[les.i]; act.step = 0; act.t = 0; act.done = false; if (run) { S0.write(act.q, false); ask(); } else text(); }
function endClass(q) { les = null; act = null; $('#pan').classList.add('off'); W.stage.close(); L.wantRide = save.ride; P.y0 = undefined; W.warp(...S0.door); W.face = Math.PI; W.yaw = 0; W.snap = true; W.mode = 'play'; W.free = true; idle = 9; path = []; target = null; T.places.find(p => p.school).at = T0; if (!q) show(null); }

/* ---------- 짝 맞추기: 용어와 답을 이어 타일을 없앤다 ---------- */
let tg = null; function tiles(s, cls) {
  const all = s < 0 ? PAIRS.flat() : PAIRS[s], l = [], u = new Set(); while (l.length < 6) { const p = all[Math.floor(Math.random() * all.length)]; if (u.has(p[1]) || u.has(p[0])) continue; u.add(p[0]); u.add(p[1]); l.push(p); } const t = l.flatMap(([a, b], i) => [[a, i, 0], [b, i, 1]]).sort(() => Math.random() - .5); tg = { s, cls, left: 6, t0: performance.now(), miss: 0, pick: null };
  $('#tg').replaceChildren(...t.map(([x, i, v]) => { const b = document.createElement('button'); b.textContent = x; b.dataset.i = i; if (v) b.className = 'v'; return b; })); $('#tm').textContent = '용어와 답을 차례로 누르세요'; $('#tr').hidden = true; $('#tg').hidden = false; if (home) { W.mode = 'over'; } show('tile');
}
$('#tg').onclick = e => { const b = e.target.closest('button'); if (!b || b.classList.contains('ok')) return; const a = tg.pick; if (!a) { tg.pick = b; b.classList.add('on'); sound.tone(620, .1, .06, 'sine'); return; } if (a === b) { a.classList.remove('on'); tg.pick = null; return; } if (a.classList.contains('v') === b.classList.contains('v')) { a.classList.remove('on'); b.classList.add('on'); tg.pick = b; return; } tg.pick = null; a.classList.remove('on'); if (a.dataset.i === b.dataset.i) { for (const x of [a, b]) x.classList.add('ok'); sound.tone(784, .3, .09, 'triangle'); sound.tone(1175, .4, .07, 'triangle', .07); if (!--tg.left) tileEnd(); } else { tg.miss++; for (const x of [a, b]) { x.classList.add('no'); setTimeout(() => x.classList.remove('no'), 420); } sound.tone(220, .2, .07, 'sine', 0, 170); } };
function tileEnd() { const t = (performance.now() - tg.t0) / 1000, rec = !save.best || t < save.best; if (rec) save.best = +t.toFixed(1); save.gold += 2; keep(); sound.win(); setTimeout(() => { $('#tg').hidden = true; $('#tr').hidden = false; $('#tr p').textContent = `${t.toFixed(1)}초, 틀린 횟수 ${tg.miss}번. 금 +2${rec ? '. 새 기록입니다' : `. 최고 기록 ${save.best}초`}`; $('#tm').textContent = '모두 맞췄습니다'; fit(); }, 500); }
$('#t1').onclick = () => tiles(tg.s, tg.cls); $('#t2').onclick = $('#tx').onclick = () => { if (home) return toHome(); if (les) endClass(); else show(null); };

/* ---------- 벤치: 앉으면 지나가는 사람들이 시험 이야기를 한다 ---------- */
function sit(b, rest) { const [x, y, z, , ry] = b, fx = Math.sin(ry), fz = Math.cos(ry); leave(); nearB = b; W.mode = 'bench'; W.free = false; W.goal = null; W.mv.x = W.mv.y = 0; W.sat = rest ? 34 : 0; L.wantRide = false; seatMe(x + fx * .05, y + .02, z + fz * .05, ry); W.seat = t => ({ c: V(x - fx * 3 + fz * .75, y + 1.75 + Math.sin(t * .4) * .04, z - fz * 3 - fx * .75), l: V(x + fx * 5, y + 1.0, z + fz * 5), fh: 27, f: 27 }); L.bench.start(b); path = []; target = null; pads(); if (!rest) toast('지나가는 사람들의 이야기를 들어 보세요', 3200); }
function stand() { const [x, , z, , ry] = nearB; L.bench.stop(); says.length = 0; P.y0 = undefined; L.wantRide = save.ride; W.warp(x + Math.sin(ry) * 1.1, z + Math.cos(ry) * 1.1); W.face = ry; W.yaw = ry + Math.PI; W.mode = 'play'; W.free = true; idle = 9; restAt = T0; path = []; target = null; pads(); }
let restAt = 0; $('#bench').onclick = () => { if (W.mode === 'bench') stand(); else if (nearB) sit(nearB); };

/* ---------- 자동 산책 ---------- */
let path = [], target = null, idle = 9, said = '';
$('#auto').onclick = () => { save.auto = !save.auto; keep(); path = []; target = null; W.goal = null; idle = 9; pads(); toast(save.auto ? '알아서 걸을게요. 쉬면서 보세요' : '직접 걸어 보세요'); };
let trail = [];                                      // 최근에 들른 구역. 숲길 표지 세 번이면 현장으로, 한 현장 다섯 번이면 다른 곳으로
function choose() {
  const near = f => T.places.filter(p => f(p) && usable(p) && T0 - p.at > 90).map(p => [Math.hypot(p.x - P.x, p.z - P.z) + (p === act?.p ? 60 : 0), p]).sort((a, b) => a[0] - b[0]), l = [...near(p => p.sign).slice(0, 5), ...near(p => !p.sign && (!p.school || run)).slice(0, 6), ...near(p => !p.sign && !p.school && p.s !== trail.at(-1)).slice(0, 4)], key = p => p.sign ? 'park' : p.s, same = k => { let n = 0; for (let i = trail.length - 1; i >= 0 && trail[i] === k; i--) n++; return n; }; if (!l.length) { T.places.forEach(p => { p.at = Math.min(p.at, T0 - 60); }); return null; }
  const a = T.near(P.x, P.z); let b = null, bd = 1e9; for (const [, p] of l) { const r = T.route(a, p.node), n = same(key(p)), d = r.d * (1 + Math.random() * .3) + (n >= (p.sign ? 3 : 5) ? 260 : 0) + trail.slice(0, -n || undefined).filter(k => k === key(p)).length * 14; if (d < bd) { bd = d; b = { p, l: r.l }; } } if (b) trail = [...trail.slice(-9), key(b.p)]; if (b) b.l.unshift({ x: T.nodes[a].x, z: T.nodes[a].z, i: a }); return b;
}
function stroll(dt) {
  save.walk += W.walked; W.walked = 0; if (save.walk - save.paid >= 300) { save.paid = save.walk; save.bonus++; keep(); toast('300m를 걸었습니다. 풀이권 +1'); }
  const moving = Math.hypot(W.mv.x, W.mv.y) > .08 || W.dragging && !W.goal && idle < 3; if (moving) { idle = 0; path = []; target = null; } else idle += dt; W.hold = false; arrow();
  if (W.mode === 'bench' && W.sat > 0 && (W.sat -= dt) <= 0) stand();
  if (!save.auto || !W.free || sheet || act?.open || les || act?.on && !act.info && !act.byNear || idle < 2.5) return; if (nearB && !run && !act?.on && T0 - restAt > 150 && T0 > 60) return sit(nearB, true);
  if (!target) { const c = choose(); if (!c) return; target = c.p; path = c.l; if (path.length > 1) { const [a, b] = path; if (Math.hypot(b.x - P.x, b.z - P.z) < Math.hypot(b.x - a.x, b.z - a.z) && !b.cross) path.shift(); } }
  const n = path[0]; if (n) { const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < .8) { path.shift(); return; } if (n.cross && !n.on) { const g = L.walk(n.cross); if (g < 8.4) { W.goal = null; W.hold = true; W.face += Math.atan2(Math.sin(Math.atan2(n.x - P.x, n.z - P.z) - W.face), Math.cos(Math.atan2(n.x - P.x, n.z - P.z) - W.face)) * Math.min(1, dt * 3); if (said !== 'x') { said = 'x'; toast('초록불을 기다리는 중', 6000); } return; } n.on = true; if (said === 'x') { said = ''; toast('초록불입니다. 건너가요', 1800); } } if (!W.goal || W.goal.n !== n) W.goal = Object.assign(V(n.x, 0, n.z), { n }); W.goal.v = n.cross ? 1.85 : (act?.info ? 1.1 : 1.6) * (W.ride ? act?.info ? 1.2 : 2.1 : 1); return; }
  const d = Math.hypot(target.sx - P.x, target.sz - P.z), here = act?.p === target; if (d > .5 && !W.arrived) { if (!W.goal) W.goal = Object.assign(V(target.sx, 0, target.sz), { v: 1.3 }); W.stay = 0; return; }
  W.goal = null; const f = Math.atan2(target.x - P.x, target.z - P.z); W.face += Math.atan2(Math.sin(f - W.face), Math.cos(f - W.face)) * Math.min(1, dt * 3); W.yaw += Math.atan2(Math.sin(f + Math.PI - W.yaw), Math.cos(f + Math.PI - W.yaw)) * Math.min(1, dt * 1.4); W.stay = (W.stay || 0) + dt; if (!here) { if (W.stay > 3) { target.at = T0; target = null; } return; }
  if (act.info && act.on) return; if (W.stay > (run ? 9 : 3.2)) { target.at = T0; act.p.at = T0; target = null; }
}
function arrow() { let b = null, bd = 1e9; if (target) b = target; else for (const p of T.places) { if (!usable(p) || T0 - p.at < 60) continue; const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < bd) { bd = d; b = p; } } $('#near').style.display = b ? '' : 'none'; if (!b) return; const a = Math.atan2(b.x - P.x, b.z - P.z) - W.yaw - Math.PI; $('#near svg').style.transform = `rotate(${(-a * 57.3).toFixed(0)}deg)`; const t = Math.round(Math.hypot(b.x - P.x, b.z - P.z)) + 'm'; if ($('#near em').textContent !== t) $('#near em').textContent = t; }

/* ---------- 문제 ---------- */
let cur = null;
function ask() {
  if (!act || cur) return; if (tickets() < 1) { save.auto = false; act.p.at = T0; quota('오늘 풀이권을 다 썼습니다. 300m를 걸을 때마다 하나씩 생깁니다.'); return; }
  const q = act.q, s = shuffle(q); act.open = act.on = true; act.info = false; W.mode = act.cls ? 'class' : 'stage'; W.free = false; W.goal = null; W.mv.x = W.mv.y = 0; W.me.play(act.cls ? 'sit' : 'idle'); cur = { q, ...s }; $('#tag span').textContent = [NAMES[q.s], often(q)].filter(Boolean).join(' · '); $('#why').hidden = true; $('#later').hidden = false; const o = $('#opts'); o.className = s.o.every(x => x.length < 11) ? 'pair' : '';
  o.replaceChildren(...s.o.map((t, k) => { const b = document.createElement('button'), n = document.createElement('i'), x = document.createElement('span'); n.textContent = k + 1; x.textContent = t; b.append(n, x); b.onclick = () => answer(k); return b; })); $('#toast').classList.remove('on'); show('qc'); text();
}
function answer(k) {
  if (!cur || cur.k !== undefined) return; cur.k = k; const { q, a } = cur, ok = k === a, o = $('#opts'); run.ans[q.id] = ok ? 1 : 0; save.seen[q.id] = ok ? 1 : 0; spend(); if (ok) save.gold++; keep(); hud(); act.cls ? S0.write(q, true) : reveal(); o.classList.add('lock'); [...o.children].forEach((b, i) => { if (i === a) b.classList.add('right'); else if (i === k) b.classList.add('wrong'); });
  if (ok) sound.good(); else sound.tone(330, .5, .08, 'sine', 0, 250); $('#why').className = ok ? 'ok' : 'ng'; $('#why b').textContent = ok ? '정답입니다. 금 +1' : `괜찮아요. 정답은 ${a + 1}번입니다`; $('#why p').textContent = q.e; $('#why').hidden = false; $('#later').hidden = true; act.done = true; $('#qc .f').scrollTop = 0; fit();
}
const resume = () => { cur = null; if (act.cls) { if (les.i >= les.l.length - 1) return endClass(); show(null); return nextTopic(); } close(); leave(); };
$('#later').onclick = () => { if (act.cls) { cur = null; endClass(); } else resume(); }; $('#next').onclick = () => { if (cur?.k === undefined) return; const s = cur.q.s; resume(); if (EXAMS[sel].subs.every(x => !left(x).length)) return finish(); if (!left(s).length) toast(`${s < 5 ? s + 1 + '과목을 ' : ''}다 풀었습니다. ${score(s)}점`); };
function finish() {
  const S = EXAMS[sel].subs, avg = Math.round(S.reduce((a, s) => a + score(s), 0) / S.length), low = S.filter(s => score(s) < CUT), win = !low.length && avg >= AVG, r = run; if (win && sel === 'con') save.pass = true; delete save.run[sel]; keep(); W.free = false; W.mode = 'win'; W.fp = false; W.me.play(win ? 'cheer' : 'idle', .3); if (win) sound.win(); L.woof();
  const miss = S.flatMap(s => r.qs[s].filter(id => !r.ans[id]).map(id => BY[id])), w = {}; miss.forEach(q => { w[label(q.k)] = (w[label(q.k)] || 0) + 1; });
  $('#res h2').textContent = win ? `합격, 평균 ${avg}점` : low.length && sel === 'con' ? `과락, 평균 ${avg}점` : `불합격, 평균 ${avg}점`; $('#res>p').textContent = (win ? '모든 과목이 합격선을 넘었습니다.' : low.length ? `${low.map(s => NAMES[s]).join(', ')}이(가) ${CUT}점에 못 미쳤습니다. 공부모드로 한 바퀴 더 걸어 보세요.` : `평균 ${AVG}점에 조금 모자랍니다.`) + (r.vs !== undefined ? ` 도전장 상대는 ${r.vs}점, ${avg > r.vs ? '이겼습니다.' : avg === r.vs ? '비겼습니다.' : '졌습니다.'}` : '');
  $('#bars').innerHTML = S.map(s => `<div class="${score(s) < CUT ? 'bad' : ''}"><span>${NAMES[s]}</span><s>${score(s)}점</s><u><i style="width:${score(s)}%"></i></u></div>`).join(''); $('#weak').textContent = miss.length ? '약한 주제: ' + Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]).join(', ') : ''; $('#weak').hidden = !miss.length; $('#duelr').hidden = !r.code; if (r.code) $('#duelc').textContent = `${r.code}-${avg}`;
  $('#rev').hidden = !miss.length; $('#rev').open = false; $('#rev summary').textContent = `틀린 문제 ${miss.length}개 다시 보기`; $('#rev ol').innerHTML = miss.map(q => `<li>${q.q}<strong>${q.o[q.a]}</strong>${q.e}</li>`).join(''); $('#r1').textContent = '공부하며 걷기'; $('#r1').onclick = () => { save.study = true; keep(); go(); }; $('#r2').textContent = '처음 화면으로'; $('#r2').onclick = toHome; show('res');
}

/* ---------- 꾸미기 ---------- */
const CLOTH = ['#3f9f86', '#e8604a', '#f2b81c', '#3a7bd0', '#8a63c9', '#2b333b'], CHARS = [['다람이', '다람쥐 배낭족'], ['토리', '복숭아빛 토끼'], ['노바', '우주탐험가'], ['하루', '모자 쓴 여행자'], ['나래', '배낭 멘 여행자'], ['안전관리자', '현장 차림']];
function dress() { const l = save.look, m = W.me; l.char = CHARS[l.char] ? l.char : 0; m.pick(l.char); const c = m.cast[l.char]; c.color(l.cloth < 0 || l.cloth === undefined ? c.base   : CLOTH[l.cloth]); L.setPet(PETS[l.pet]?.name ? l.pet : 'som'); L.wantRide = save.ride; }
function shop() { const l = save.look, tri = (name, key, a, sel) => `<h3>${name}</h3><div class="tri${a.length === 4 ? ' q4' : ''}">${a.map(([v, t, s]) => `<button data-k="${key}" data-i="${v}" class="${String(sel) === String(v) ? 'on' : ''}">${t}<small>${s}</small></button>`).join('')}</div>`, free = k => k === 'som' || k === 'kong' || save.own[k];
  $('#shopb').innerHTML = tri('캐릭터', 'char', CHARS.map((c, i) => [i, ...c]), l.char) + (l.char < 3 ? `<h3>옷 색<small>바꾸기 금 ${SHOP.color}</small></h3><div class="sw">${CLOTH.map((c, i) => `<button data-k="cloth" data-i="${i}" class="${l.cloth === i ? 'on' : ''}" style="--c:${c}" aria-label="옷 색 ${i + 1}번"></button>`).join('')}</div>` : '') + tri('반려동물', 'pet', Object.entries(PETS).filter(([, p]) => p.name).map(([k, p]) => [k, p.name, free(k) ? p.note : `금 ${SHOP.helper}`]), l.pet); }
$('#shopb').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k, v = b.dataset.i, pay = c => { if (save.gold < c) { toast(`금이 ${c - save.gold} 부족합니다. 시험모드에서 맞히면 생깁니다`); return false; } save.gold -= c; sound.good(); return true; };
  if (k === 'char') save.look.char = +v; else if (k === 'pet') { if (v !== 'som' && v !== 'kong' && !save.own[v]) { if (!pay(SHOP.helper)) return; save.own[v] = 1; } save.look.pet = v; } else { if (save.look.cloth === +v) return; if (!pay(SHOP.color)) return; save.look.cloth = +v; } keep(); dress(); W.me.play('cheer', .2); clearTimeout(shop.t); shop.t = setTimeout(() => { if (W.mode === 'win') W.me.play('idle', .3); }, 1500); const t = $('#shop').scrollTop; shop(); $('#shop').scrollTop = t; };

/* ---------- 날씨와 보드 ---------- */
const wxl = () => { $('#wx').textContent = WX.auto ? '날씨 자동' : SKIES[WX.id].name; $('#wxp').innerHTML = [...Object.entries(SKIES).map(([k, o]) => [k, o.name]), ['auto', '자동 변화']].map(([k, n]) => `<button data-w="${k}" class="${(WX.auto ? 'auto' : WX.id) === k ? 'on' : ''}">${n}</button>`).join(''); };
$('#wx').onclick = () => { wxl(); $('#wxp').hidden = !$('#wxp').hidden; }; $('#wxp').onclick = e => { const k = e.target.closest('button')?.dataset.w; if (!k) return; save.wx = k; keep(); WX.auto = k === 'auto'; if (WX.auto) WX.left = 4; else WX.set(k); wxl(); $('#wxp').hidden = true; };
$('#board').onclick = () => { save.ride = L.wantRide = !save.ride; keep(); pads(); if (save.ride) toast('보드에 올랐어요. 비탈에서 조심하세요'); }; L.say = t => toast(t, 2200);
$('#shopo').onclick = () => { sound.start(); W.warp(26, 26); W.mode = 'win'; W.yaw = 2.6; W.face = 3.1; W.me.root.rotation.y = 3.1; W.me.play('idle'); W.snap = true; shop(); show('shop'); }; $('#shopx').onclick = toHome;

/* ---------- 상태, 통계, 풀이권 ---------- */
$('#stato').onclick = () => { const A = POOL.slice(0, 5).map(l => ({ n: l.filter(q => save.learn[q.id] || save.seen[q.id] === 1).length, all: l.length })), tot = A.reduce((a, x) => a + x.n, 0), lv = Math.floor(tot / 6) + 1, R = 78, at = (i, r) => { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; return [150 + Math.cos(a) * r, 104 + Math.sin(a) * r]; }, poly = f => A.map((x, i) => at(i, f(x)).map(v => v.toFixed(1)).join(',')).join(' '), nm = ['재해예방', '인간공학', '재료', '시공', '안전관리'], E2 = Object.values(save.seen), km = (save.walk / 1000).toFixed(1);
  $('#stlv').innerHTML = `<b>Lv.${lv}</b><span>${save.pass ? '모의시험 합격, ' : ''}${km}km 산책</span>`; $('#stxp i').style.width = tot % 6 / 6 * 100 + '%'; $('#strad').innerHTML = [1, .7, .4].map(k => `<polygon points="${poly(() => R * k)}" fill="none" stroke="#ffffff45" stroke-width="1.2"/>`).join('') + `<polygon points="${poly(x => Math.max(4, R * x.n / x.all))}" fill="#d8f23a80" stroke="#d8f23a" stroke-width="2"/>` + A.map((x, i) => { const [X, Y] = at(i, R + 17); return `<text x="${X.toFixed(0)}" y="${(Y + 4).toFixed(0)}" text-anchor="${Math.abs(X - 150) < 8 ? 'middle' : X > 150 ? 'start' : 'end'}">${nm[i]} ${x.n}</text>`; }).join('');
  $('#stls').innerHTML = [['공부한 문항', `${Object.keys(save.learn).length}개`], ['맞힌 비율', E2.length ? Math.round(E2.filter(v => v === 1).length / E2.length * 100) + '%' : '기록 없음'], ['풀이권', `${tickets()}개`], ['금', save.gold]].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join(''); const low = A.map((x, i) => [x.n / x.all, i]).sort((a, b) => a[0] - b[0])[0][1]; $('#stw').textContent = `다음은 ${ZONES[low].name}을 추천합니다.`; show('stat'); };
$('#statx').onclick = $('#freqx').onclick = $('#duelx').onclick = $('#quox').onclick = () => { if (home) show('mapc'); else { W.free = true; show(null); } }; $('#statq').onclick = () => quota();
let fs = 0; const freq = () => { $('#fsub').innerHTML = ['재해예방', '인간공학', '재료', '시공', '안전관리'].map((n, i) => `<button data-f="${i}" class="${i === fs ? 'on' : ''}">${n}</button>`).join(''); const l = Object.entries(FREQ[fs]).slice(0, 10), m = l[0][1][0]; $('#top3').innerHTML = l.map(([k, [n]]) => `<div><span>${label(k)}</span><u><i style="width:${n / m * 100}%"></i></u><s>${n}</s></div>`).join(''); }; $('#fsub').onclick = e => { const b = e.target.closest('button'); if (b) { fs = +b.dataset.f; freq(); } }; $('#freqo').onclick = () => { freq(); show('freq'); };
function quota(m) { $('#quom').textContent = m || `오늘 남은 풀이권은 ${tickets()}개입니다. 300m를 걸으면 하나씩 생깁니다.`; $('#quol').innerHTML = Object.entries(PLANS).map(([k, p]) => `<button data-p="${k}" class="${save.plan === k ? 'on' : ''}">${p.name}<small>하루 ${p.daily}문항</small></button>`).join(''); show('quo'); }
$('#quol').onclick = e => { const b = e.target.closest('button'); if (b) { save.plan = b.dataset.p; keep(); quota(); } };
/* 도전장 */
$('#duelo').onclick = () => { $('#duele').textContent = ''; show('duel'); }; const duel = (c, vs) => { sel = 'con'; save.study = false; newRun(MODES.quick, c, vs); go(); }; $('#duelm').onclick = () => duel(Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('')); $('#duelg').onclick = () => { const m = $('#dueli').value.trim().toUpperCase().match(/^([A-Z0-9]{4})-?(\d{1,3})?$/); if (!m) { $('#duele').textContent = '코드는 ABCD-76 같은 모양입니다.'; return; } duel(m[1], m[2] === undefined ? undefined : +m[2]); };
$('#duelcp').onclick = async e => { try { await navigator.clipboard.writeText(`과락도 락(樂) 도전장 ${$('#duelc').textContent}\n같은 25문제로 나를 이겨 봐!`); e.target.textContent = '복사했습니다'; } catch { e.target.textContent = '길게 눌러 복사'; } };

/* ---------- 조작 ---------- */
const ptr = new Map(), cv = $('#v'), stick = $('#joy i'), JR = 44; let pinch = 0;
const joyC = () => { const r = $('#joy').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
cv.addEventListener('pointerdown', e => { const c = joyC(), j = W.free && !$('#joy').hidden && Math.hypot(e.clientX - c[0], e.clientY - c[1]) < 84; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, m: 0, j, c }); if (j) joy(e, c); try { cv.setPointerCapture(e.pointerId); } catch {} });
function joy(e, c) { let x = e.clientX - c[0], y = e.clientY - c[1]; const n = Math.hypot(x, y); if (n > JR) { x *= JR / n; y *= JR / n; } stick.style.transform = `translate(${x}px,${y}px)`; W.mv.x = x / JR; W.mv.y = y / JR; }
cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.m += Math.abs(dx) + Math.abs(dy); if (p.j) return joy(e, p.c); const l = [...ptr.values()].filter(q => !q.j); if (l.length > 1) { const d = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y); if (pinch) zoom(pinch / d); pinch = d; return; } if (p.m < 6) return; W.dragging = true; if (home) W.orbit -= dx * .005; else if (W.mode === 'stage') { const o = W.stage.orbit; o.a = clamp(o.a - dx * .006, -1.25, 1.25); o.p = clamp(o.p + dy * .004, -.45, .8); act.hold = 4; } else if (W.mode === 'play') { W.yaw -= dx * .0058; W.pitch = clamp(W.pitch + dy * .004, W.fp ? -.8 : -.12, 1); } });
const zoom = k => { if (W.mode === 'stage') { const o = W.stage.orbit; o.k = clamp(o.k * k, .55, 2.4); return; } if (home) W.far = clamp((W.far || 1) * k, .5, 1.8); else W.dist = clamp(W.dist * k, 2.2, 14); };
function lift(e) { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); pinch = 0; if (p?.j) { W.mv.x = W.mv.y = 0; stick.style.transform = ''; } if (![...ptr.values()].some(q => !q.j)) W.dragging = false; return p; }
cv.addEventListener('pointercancel', lift); cv.addEventListener('wheel', e => zoom(1 + Math.sign(e.deltaY) * .1), { passive: true });
cv.addEventListener('pointerup', e => { const p = lift(e); if (!p || p.j || p.m > 10 || !W.free || home) return; const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), ST.cam); if (L.tap(r.ray)) return; if (act && !act.open && usable(act.p) && r.ray.distanceToPoint(GEM.pos(act.p, V(0, 0, 0))) < .75) return look(); const g = W.aim(r.ray); if (g && act && !act.open && !act.p.sign && !act.p.school && Math.hypot(g.x - act.p.x, g.z - act.p.z) < 4.6 && Math.hypot(P.x - act.p.x, P.z - act.p.z) < 24) return look(); if (g) { W.goal = Object.assign(g, { v: 2.1 }); W.stuck = 0; idle = -4; path = []; target = null; } });
const dn = new Set(); let kb = false;
function keys() { const f = (a, b) => (dn.has(a) || dn.has(b) ? 1 : 0), x = f('KeyD', 'ArrowRight') - f('KeyA', 'ArrowLeft'), y = f('KeyS', 'ArrowDown') - f('KeyW', 'ArrowUp'); if (x || y) { W.mv.x = x; W.mv.y = y; kb = true; } else if (kb) { W.mv.x = W.mv.y = 0; kb = false; } }
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; dn.add(e.code); const k = '1234'.indexOf(e.key); if (k >= 0 && cur) answer(k); if (e.key === 'Enter' && document.activeElement === document.body) { if (cur) $('#next').click(); else if (act && !act.hide) forward(); } if (e.code.startsWith('Arrow') && W.free) e.preventDefault(); });
addEventListener('keyup', e => dn.delete(e.code)); addEventListener('blur', () => dn.clear());
$('#fpb').onclick = () => { save.fp = !save.fp; keep(); W.fp = save.fp; W.pitch = .16; W.snap = true; $('#fpb').textContent = save.fp ? '3인칭' : '1인칭'; };
$('#snd').onclick = e => { sound.start(); sound.mute(sound.on); e.currentTarget.classList.toggle('off', !sound.on); };
$('#qual').onclick = () => { const o = ['자동', '높음', '보통', '낮음'], k = (o.indexOf($('#qual').textContent.slice(3)) + 1) % 4; $('#qual').textContent = '화질 ' + o[k]; ST.auto = !k; ST.quality(k ? 3 - k : ST.max); };

/* ---------- 시작 ---------- */
$('#ltxt').textContent = '아침 공기를 채우는 중'; $('#fpb').textContent = save.fp ? '3인칭' : '1인칭'; dress(); WX.auto = save.wx === 'auto'; WX.set(WX.auto ? 'clear' : save.wx, true); wxl(); await ST.r.compileAsync(W.scene, ST.cam); toHome(); W.snap = true; Object.assign(ST.shift, ST.focus);
self.__g = { ST, W, U, L, T, WX, SKIES, POOL, BY, advance, start: go, ask, answer, look, forward, enter, enterQ: enter, classSheet, enterClass, endClass, tiles, sit, stand, S0, GEM, thQ, fieldQ, get les() { return les; }, leave, toHome, save, set auto(v) { save.auto = v; }, get act() { return act; }, get run() { return run; }, get cur() { return cur; }, get target() { return target; }, set sel(v) { sel = v; } };
ST.r.setAnimationLoop(frame); $('#load')?.classList.add('off'); setTimeout(() => { $('#load')?.remove(); ready = true; }, 900);
