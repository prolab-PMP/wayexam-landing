// 진행: 지도 → 섬 탐험(장면 보고 문제 풀이, 채굴) → 대왕전 → 천상계
import { THREE, Stage, loads, file, sound, calm, noise } from './fx.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { buildWorld, ZONES, START, SEA } from './world.js';
import { makeKit } from './kit.js';
import { makeCast } from './cast.js';
import { makeFight } from './boss.js';
import { SCENES } from './scenes.js';
import { MEP_QS } from './mep.js';
import { STUDY } from './study.js';
import { SUBJECTS, REGIONS, MODES, CUT, AVG, PLANS, SEASON, SHOP, STORY } from './data.js';

self.createImageBitmap = undefined;                  // 모델 안의 그림을 <img>로 읽게 한다
const $ = s => document.querySelector(s), { clamp } = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z);
/* 과목 0~4 건설안전, 5 건축설비 맛보기, 6 천상계 맛보기 */
const sky = MEP_QS[0], SUB = [...SUBJECTS, { name: '건축설비 맛보기', qs: MEP_QS }, { name: '천상계', qs: [{ ...sky, q: sky.essay + ' 답안에 꼭 들어갈 핵심어가 아닌 것은?', o: [sky.k[0], sky.k[1], sky.x[0], sky.k[2]], a: 2 }] }];
const SCN = [...SCENES, MEP_QS.map(q => [q.say, q.scene]), [[STORY.sky[0], sky.scene]]];
const EXAMS = { con: { subs: [0, 1, 2, 3, 4], cut: CUT, avg: AVG, title: '건설안전기사' }, mep: { subs: [5], cut: 60, avg: 60, title: '건축설비기사' }, sky: { subs: [6], cut: 100, avg: 100, title: '천상계' } };

/* ---------- 저장 ---------- */
let save = { pass: false, mep: false, seen: {}, runs: {}, gold: 5, life: 1, bonus: 0, day: { d: '', used: 0, mined: [] }, plan: 'free', own: {}, look: { char: 0, hat: -1, vest: -1, suit: -1, helper: 'dok' }, fp: false, story: false, season: '', study: true, learn: {} };
try { const o = JSON.parse(localStorage.getItem('gwarak') || '{}'); save = { ...save, ...o, look: { ...save.look, ...o.look }, day: { ...save.day, ...o.day } }; } catch {}
const keep = () => { try { localStorage.setItem('gwarak', JSON.stringify(save)); } catch {} };
const slot = () => sel + (save.study && sel !== 'sky' ? 'S' : '');
const today = () => { const d = new Date(), k = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; if (save.day.d !== k) { save.day = { d: k, used: 0, mined: [] }; keep(); } return save.day; };
const tickets = () => Math.max(0, PLANS[save.plan].daily - today().used) + save.bonus;
const spend = () => { const d = today(); if (d.used < PLANS[save.plan].daily) d.used++; else save.bonus = Math.max(0, save.bonus - 1); };

/* ---------- 준비 ---------- */
loads.onProgress = (u, a, b) => { $('#bar i').style.width = Math.round(a / b * 100) + '%'; };
const U = { t: { value: 0 }, thick: { value: .15 }, lid: { value: .06 }, sea: { value: SEA }, me: { value: V(0, 0, 0) }, air: { value: new THREE.Color(.33, .37, .47) }, mask: { value: null }, depth: { value: null }, noise: { value: noise } };
const ST = new Stage($('#v'), U), clock = new THREE.Clock();
await Promise.race([Promise.all([document.fonts.load('40px "Black Han Sans"', '안전제일1234567과목' + SUB.map(s => s.name).join('')), document.fonts.load('700 40px "IBM Plex Sans KR"', '가나다')]).catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
const hdr = await new HDRLoader(loads).loadAsync(file('sky.hdr')); hdr.mapping = THREE.EquirectangularReflectionMapping;
const pm = new THREE.PMREMGenerator(ST.r), env = pm.fromEquirectangular(hdr).texture; hdr.dispose(); pm.dispose();
const W = await buildWorld(env, U), P = W.me.root.position, C = makeCast(W, U); W.stage = makeKit(W, U); W.addSpots(C.plant.spots); W.addSpots(C.heaven.spots);
ST.use(W.scene, W.glow); ST.bloom.strength = .42; ST.u.expo.value = .95;

/* ---------- 시간 ---------- */
let sel = 'con', speed = 1, slowT = 0, T = 0, tweens = [], run = null, ready = false, skip = null, overview = true, base = 1;
const ease = t => t * t * (3 - 2 * t);
const tween = (d, fn, e = ease, raw) => new Promise(res => tweens.push({ t: 0, d, fn, e, res, raw })), wait = (s, raw) => tween(s, () => {}, ease, raw);
const uni = (k, to, d, raw) => { const o = ST.u[k], a = o.value; return tween(d, t => { o.value = a + (to - a) * t; }, ease, raw); };
const slow = (k, ms) => { if (calm) return; speed = k; slowT = ms / 1000; };
W.extra = (dt, t, raw) => { C.step(dt, t, raw); if (W.mode === 'stage') W.stage.step(dt, t); fight.step(dt, raw); };
function advance(raw) {
  if (slowT > 0 && (slowT -= raw) <= 0) speed = 1; const dt = raw * speed * base; T += dt;
  for (const w of [...tweens]) { w.t += w.raw ? raw : dt; const k = Math.min(1, w.t / w.d); w.fn(w.e(k)); if (k >= 1) { const i = tweens.indexOf(w); if (i >= 0) tweens.splice(i, 1); w.res(); } }
  keys(); W.step(dt, ST.cam, T, ST.fov, raw); overview ? labels() : guide();
}
function frame() { const raw = Math.min(clock.getDelta(), .5); advance(Math.min(raw, .05)); ST.draw(Math.min(raw, .05), W.mode === 'stage' ? .25 : 1); if (ready) ST.tune(raw); }

/* ---------- 화면 배치 ---------- */
let sheet = null, talking = null;
function show(id) { for (const s of document.querySelectorAll('.sheet')) s.classList.toggle('out', s.id !== id); sheet = id ? $('#' + id) : null; if (sheet) sheet.scrollTop = 0; fit(); pads(); }
function fit() {
  const w = innerWidth, h = innerHeight, top = overview || W.mode === 'win' ? 60 : 104;
  if (!sheet) { const b = talking && W.mode === 'stage' ? $('#talk').offsetHeight + 24 : 0; Object.assign(ST.focus, b ? { x: 0, y: top / h, w: 1, h: Math.max(.3, 1 - (top + b) / h) } : { x: 0, y: 0, w: 1, h: 1 }); }
  else if (w >= 900) Object.assign(ST.focus, { x: 0, y: top / h, w: (w - 470) / w, h: 1 - top / h });
  else Object.assign(ST.focus, { x: 0, y: top / h, w: 1, h: Math.max(h * .22, h - sheet.offsetHeight - top - 14) / h });
}
for (const id of ['#qc', '#mapc', '#shop']) new ResizeObserver(fit).observe($(id)); addEventListener('resize', fit);
function pads() {
  const on = !!run && !overview && !sheet && !talking && W.free; if (sheet) $('#toast').classList.remove('on');
  $('#joy').hidden = $('#near').hidden = !on; $('#hint').style.visibility = on ? '' : 'hidden'; $('#hud').hidden = !run || overview || sheet?.id === 'res' || sheet?.id === 'shop' || sheet?.id === 'stat' || fight.on; $('#mapb').hidden = !run || overview; $('#fpb').hidden = !run || overview; $('#ttl').textContent = overview ? '과락도 락(樂)' : '';
  $('#wallet').hidden = !(overview || on || sheet?.id === 'shop'); $('#acts').hidden = !on; purse();
}
function purse() { $('#w1').textContent = tickets(); $('#w2').textContent = save.life; $('#w3').textContent = save.gold; }
let tt; const toast = (s, ms = 2200) => { $('#toast').textContent = s; $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), ms); };
/* 도우미의 말풍선. 누르면 다음으로 넘어간다 */
function say(list, btn = '다음', mid = {}) {
  return new Promise(res => { let i = 0; const box = $('#talk'), go = () => { if (i >= list.length) { box.hidden = true; talking = null; C.talk = false; fit(); pads(); res(); return; } $('#talk b').textContent = C.name; $('#talk p').textContent = list[i++]; $('#talk button').textContent = i < list.length ? mid[i - 1] || '다음' : btn; C.talk = true; sound.tone(520 + i * 60, .12, .08, 'triangle'); sound.tone(700 + i * 60, .1, .06, 'triangle', .09); setTimeout(() => { if (talking === go) C.talk = false; }, 1900); fit(); };
    box.hidden = false; talking = go; box.onclick = go; go(); pads(); });
}
const hush = () => { $('#talk').hidden = $('#more').hidden = true; talking = null; C.talk = false; };

/* ---------- 지도 이름표 ---------- */
const pv = V(0, 0, 0), tags = REGIONS.map(g => { const b = document.createElement(g.mep ? 'button' : 'b'); b.textContent = g.name; if (g.open) b.className = 'main'; if (g.mep) b.onclick = () => { sel = 'mep'; begin(save.runs[slot()] ? save.runs[slot()].mode : save.study ? 'study' : 'mep', { old: save.runs[slot()] || undefined }); }; $('#labels').append(b); return b; }), skyTag = document.createElement('button'); skyTag.textContent = '천상계'; skyTag.className = 'sky'; skyTag.onclick = () => begin('sky'); $('#labels').append(skyTag);
const ztags = ZONES.map((z, s) => { const b = document.createElement('button'); b.onclick = () => enter(s); $('#labels').append(b); return b; });
function pin(el, x, y, z) { pv.set(x, y, z).project(ST.cam); const a = (pv.x * .5 + .5) * innerWidth, b = (-pv.y * .5 + .5) * innerHeight, on = pv.z < 1 && a > -70 && a < innerWidth + 70 && b > 124; el.style.display = on ? '' : 'none'; if (on) el.style.transform = `translate(${a.toFixed(1)}px,${b.toFixed(1)}px) translate(-50%,-50%)`; return on; }
function labels() {
  ST.cam.updateMatrixWorld(); const r = run?.ex === 'con' && !run.demo && !run.boss;
  REGIONS.forEach((g, i) => { if (g.open) { r ? tags[i].style.display = 'none' : pin(tags[i], 0, 26, 0); return; } pin(tags[i], g.p.x, g.p.y + (g.mep ? 16 : 34), g.p.z); });
  C.heaven.g.visible ? pin(skyTag, 0, C.heaven.y + 8, 0) : skyTag.style.display = 'none';
  ztags.forEach((b, s) => { if (!r) { b.style.display = 'none'; return; } b.innerHTML = `${s + 1}과목<small>${Object.keys(run.ans[s]).length}/${run.per}</small>`; pin(b, ZONES[s].x, 5, ZONES[s].z); });
}

/* ---------- 도전 ---------- */
const E = () => EXAMS[run.ex], lives = () => run.per - Math.ceil(run.per * E().cut / 100), res = s => Object.values(run.ans[s]), okN = s => res(s).filter(a => a[0]).length, badN = s => res(s).filter(a => !a[0]).length, score = s => Math.round(okN(s) * 100 / run.per), done = s => res(s).length === run.per, total = () => Math.round(E().subs.reduce((a, s) => a + score(s), 0) / E().subs.length);
const seeded = str => { let h = 7; for (const c of str) h = (h * 31 + c.charCodeAt(0)) % 2147483647; return () => (h = h * 16807 % 2147483647) / 2147483647; };
/* 틀린 문항 → 안 푼 문항 → 맞힌 문항 순. 도전장이면 코드로 정해진 같은 문항 */
const pick = (s, per, r) => { const l = SUB[s].qs.map((_, i) => { const v = save.seen[s + '-' + i]; return [i, r ? r() : (v === 0 ? 0 : v === undefined ? 1 : 2) + Math.random() * .9]; }).sort((a, b) => a[1] - b[1]).slice(0, per).map(x => x[0]); return r ? l : l.sort(() => Math.random() - .5); };
const pos = (s, j) => W.spots[s][j];
function paint() {
  W.clear(); if (save.pass) W.hole(0, 0, 105, true); if (save.mep) W.hole(118, 92, 62, true);
  if (run) for (const s of E().subs) { for (let j = 0; j < run.per; j++) { const a = run.ans[s][j]; W.set(s, j, a ? a[0] ? 'ok' : 'no' : 'on'); if (a?.[0]) { const p = pos(s, j); W.hole(p.x, p.z, run.per > 5 ? 9 : 12, true); } } if (done(s) && ZONES[s]) W.hole(ZONES[s].x, ZONES[s].z, 26, true); }
  W.refresh(); const d = today(); C.ores.forEach(o => { o.g.visible = !d.mined.includes(o.i); o.hp = 3; });
}
async function begin(mode, o = {}) {
  sel = mode === 'mep' || mode === 'sky' ? mode : mode === 'study' ? sel === 'mep' ? 'mep' : 'con' : 'con'; const study = mode === 'study' || !!o.old?.study; save.study = sel === 'sky' ? save.study : study; sound.start(); hush(); fight.stop(); W.stage.close(); C.ride(false); const ex = sel, per = study ? SUB[EXAMS[ex].subs[0]].qs.length : { full: MODES.full, quick: MODES.quick, mep: MEP_QS.length, sky: 1 }[mode], subs = EXAMS[ex].subs, r = o.code && seeded(o.code);
  run = o.old || { ex, mode, per, study, picks: Object.fromEntries(subs.map(s => [s, study ? SUB[s].qs.map((_, i) => i) : pick(s, per, r)])), ans: Object.fromEntries(subs.map(s => [s, {}])), code: o.code, vs: o.vs }; run.id = Math.random(); run.athome = false; if (ex !== 'sky') save.runs[slot()] = run; keep(); if (ex === 'sky') C.heaven.g.visible = true; paint();
  if (run.boss) { land(START); return fight.start(); }
  const s = subs.find(i => !done(i)) ?? subs[0]; if (o.old && ex === 'con') enter(s); else land(ex === 'mep' ? C.plant.start : ex === 'sky' ? C.heaven.start : START);
  if (!o.old) { const h = $('#hint'); h.hidden = false; h.style.opacity = 1; h.textContent = matchMedia('(pointer: coarse)').matches ? '왼쪽 원을 끌어 이동, 빈 곳을 끌어 둘러보기, 땅을 눌러 걸어가기' : 'WASD로 이동, 끌어서 둘러보기, 땅을 눌러 걸어가기'; setTimeout(() => { h.style.opacity = 0; }, 9000); }
  if (ex === 'con' && !study && !o.old && save.season !== SEASON.id) { save.season = SEASON.id; keep(); meteors(); }
}
function land(p) { W.warp(p.x, p.z, p.y + 3); W.yaw = 0; W.face = Math.PI; down(); }
function enter(s) { const z = ZONES[s], d = Math.hypot(z.x, z.z), k = 1 - (z.r + 4) / d; let x = z.x * k, y = z.z * k; if (s === 4) { x = -3; y = -19; } W.warp(x, y); W.collide(W.pos); W.yaw = Math.atan2(x - z.x, y - z.z); W.face = W.yaw + Math.PI; down(); }
function down() { overview = false; tweens = []; normal(); hush(); W.stage.close(); $('#labels').style.opacity = 0; for (const b of [...ztags, ...tags, skyTag]) b.style.display = 'none'; W.floorY = run.ex === 'con' ? undefined : W.pos.y - 9; W.mode = 'play'; W.free = true; W.fp = save.fp; W.pitch = .24; W.me.tilt.rotation.set(0, 0, 0); if (!W.ride) W.me.tilt.position.set(0, 0, 0); skip = null; sound.wind(.12); show(null); hud(); }
const normal = () => { speed = 1; slowT = 0; base = 1; for (const [k, v] of [['radial', 0], ['red', 0], ['ca', 0], ['black', 0], ['white', 0], ['vig', 1], ['expo', .95], ['sat', 1.06], ['chill', 0]]) ST.u[k].value = v; W.crack.visible = W.beamO.visible = false; W.debris.forEach(d => d.visible = false); C.met.forEach(m => m.visible = false); };
function toMap() {
  tweens = []; normal(); hush(); fight.stop(); W.stage.close(); C.ride(false); overview = true; W.mode = 'over'; W.free = false; W.fp = false; W.floorY = undefined; W.far = .95; $('#labels').style.opacity = 1; C.heaven.g.visible = true; run = save.runs[slot()] || null; if (P.y < SEA || !run || run.ex !== 'con') W.warp(START.x, START.z); W.me.tilt.rotation.set(0, 0, 0); W.me.play('idle'); paint(); info(); show('mapc');
}
function info() {
  const r = save.runs[slot()], n = Object.entries(save.seen).filter(([k, v]) => v === 1 && +k.split('-')[0] < 5).length, con = sel === 'con'; $('#mname').textContent = '과락도(科落島)';
  $('#exams').innerHTML = [['con', '건설안전기사', '100문항'], ['mep', '건축설비기사', '맛보기 12문항'], ['sky', '천상계', '기술사 개념']].map(([k, t, d]) => `<button data-x="${k}" class="${sel === k ? 'on' : ''}">${t}<small>${d}</small></button>`).join('');
  $('#modes').hidden = sel === 'sky'; $('#modes').innerHTML = [[1, '공부모드', '보고 듣고 외우기'], [0, '시험모드', '4지선다, 과락 있음']].map(([k, t, d]) => `<button data-m="${k}" class="${+save.study === k ? 'on' : ''}">${t}<small>${d}</small></button>`).join('');
  const stu = slot().endsWith('S'), all = EXAMS[sel].subs.reduce((a, s) => a + SUB[s].qs.length, 0), ln = EXAMS[sel].subs.reduce((a, s) => a + SUB[s].qs.filter((_, i) => save.learn[s + '-' + i]).length, 0); for (const id of ['#goBoss', '#duelo', '#goDie']) $(id).hidden = stu;
  if (stu) { $('#mtxt').textContent = `장면을 보면 도우미가 이게 뭔지, 대책이 뭔지 알려 줍니다. 틀릴 일도 풀이권도 없습니다. ${ln}/${all}장면을 봤습니다.`; $('#start').textContent = r ? `이어서 공부 ${Object.values(r.ans).reduce((a, x) => a + Object.keys(x).length, 0)}/${all}` : `공부 시작 ${all}장면`; $('#full').hidden = !r; $('#full').textContent = '처음부터 다시 보기'; return fit(); }
  $('#mtxt').textContent = r ? `진행 중: ${Object.values(r.ans).reduce((a, x) => a + Object.keys(x).length, 0)}/${r.per * EXAMS[sel].subs.length}문항${r.boss ? ', 대왕이 기다립니다.' : '.'}` : con ? `안개 속 문제를 찾아 풀고 대왕을 물리치세요. 한 과목이라도 ${CUT}점 미만이면 추락합니다.${n ? ` ${n}문항을 맞혀 봤습니다.` : ''}` : sel === 'mep' ? '옆 섬의 설비 마당에서 배관, 공조, 제연 장면을 보고 풉니다. 60점 미만이면 추락합니다.' : '구름 위 기술사의 섬입니다. 핵심어 찾기 한 문항만 두었습니다.';
  $('#start').textContent = r ? '이어하기' : con ? '빠른 도전 25문항' : sel === 'mep' ? '12문항 풀기' : '올라가 보기'; $('#full').hidden = !con && !r; $('#full').textContent = r ? '그만두고 새로 시작' : '실전 100문항'; $('#goDie').textContent = save.pass && !r ? '안개 다시 덮기' : '과락 장면 보기'; fit();
}
$('#exams').onclick = e => { const b = e.target.closest('button'); if (!b) return; sel = b.dataset.x; run = save.runs[slot()] || null; paint(); info(); };
$('#modes').onclick = e => { const b = e.target.closest('button'); if (!b) return; save.study = b.dataset.m === '1'; keep(); run = save.runs[slot()] || null; paint(); info(); };
const zoneAt = () => { if (run.ex !== 'con') return E().subs[0]; let b = 0, d = 1e9; ZONES.forEach((z, s) => { const k = Math.hypot(P.x - z.x, P.z - z.z) - z.r; if (k < d) { d = k; b = s; } }); return b; };
let hudS = -1;
function hud(s = zoneAt()) {
  if (!run) return; hudS = s; if (run.study) { const n = res(s).length; $('#hz').textContent = `${run.ex === 'con' ? s + 1 + '과목 ' : ''}${SUB[s].name}`; $('#ropet').textContent = `공부 ${n}/${run.per}`; $('#rope').innerHTML = Array.from({ length: run.per }, (_, i) => `<i class="${i < n ? 'st' : 'un'}"></i>`).join(''); return; } const left = lives() + 1 - badN(s); $('#hz').textContent = `${run.ex === 'con' ? s + 1 + '과목 ' : ''}${SUB[s].name} ${res(s).length}/${run.per}`; $('#ropet').textContent = run.ex === 'sky' ? '기술사 맛보기' : done(s) ? `통과 ${score(s)}점` : `과락까지 ${Math.max(0, left)}개`;
  $('#rope').innerHTML = Array.from({ length: lives() + 1 }, (_, i) => `<i class="${i < badN(s) ? 'cut' : ''}"></i>`).join('');
}
const nextSpot = only => { let b = null, d = 1e9; for (const s of only !== undefined && !done(only) ? [only] : E().subs) for (let j = 0; j < run.per; j++) { if (run.ans[s][j]) continue; const p = pos(s, j), h = Math.hypot(p.x - P.x, p.z - P.z), k = h + Math.abs(p.y - P.y) * 3; if (skip === s * 20 + j) { if (h > 3) skip = null; else continue; } if (k < d) { d = k; b = [s, j, h, p]; } } return b; };
let ore = null;
function guide() {
  if (!run || !W.free || talking || sheet) return; const z = zoneAt(); if (z !== hudS) hud(z); const b = nextSpot();
  ore = run.ex === 'con' ? C.ores.find(o => o.g.visible && o.p.distanceTo(P) < 2.3) : null; $('#dig').hidden = !ore; if (ore) $('#dig').textContent = `${C.KIND[ore.k].name} 캐기`; $('#ridb').hidden = !save.own.car; $('#ridb').textContent = W.ride ? '내리기' : '자동차 타기'; $('#homeb').hidden = !save.own.house || run.ex !== 'con' || run.study;
  if (!b) { $('#near').hidden = true; return; } $('#near').hidden = false;
  if (b[2] < (W.ride ? 2 : 1.45) && Math.abs(b[3].y - P.y) < 1) { ask(b[0], b[1]); return; }
  const a = Math.atan2(b[3].x - P.x, b[3].z - P.z) - W.yaw - Math.PI, up = b[3].y - P.y; $('#near svg').style.transform = `rotate(${(-a * 180 / Math.PI).toFixed(0)}deg)`; $('#near span').textContent = `다음 지점 ${Math.round(b[2])}m${up > 2 ? ' 위층' : up < -2 ? ' 아래' : ''}`;
}

/* ---------- 문제: 장면 재현 → 도우미의 말 → 보기 ---------- */
async function ask(s, j) {
  if (!run.study && tickets() < 1) { skip = s * 20 + j; W.goal = null; quota('오늘 풀이권을 다 썼습니다. 풀이 광석을 캐면 더 풀 수 있습니다.'); return; }
  $('#toast').classList.remove('on'); const id = run.id; W.free = false; W.goal = null; W.mv.x = W.mv.y = 0; if (!W.ride) W.me.play('idle', .25); run.now = [s, j]; W.set(s, j, 'cur'); W.refresh(); hud(s); pads(); sound.tone(660, .25, .1, 'triangle'); const qi = run.picks[s][j], q = SUB[s].qs[qi], sc = SCN[s][qi];
  await uni('black', 1, .16); if (run?.id !== id) return; W.stage.open(sc[1], T); W.mode = 'stage'; W.snap = true; uni('black', 0, .35);
  if (run.study) return learn(s, j, qi, id);
  if (run.ex === 'sky') await say([...STORY.sky], '문제 보기'); else await say([sc[0]], '문제 풀기'); if (run?.id !== id) return; card(q); $('#later').hidden = false; run.open = true; show('qc');
}
/* 공부모드: 어 저건 뭐지? → 이건 히빙이라는 거야 → 대책은 */
async function learn(s, j, qi, id) {
  const [a, b] = STUDY[s][qi], ask1 = SCN[s][qi][0];
  await say([ask1], '이게 뭐야?'); if (run?.id !== id) return; W.stage.reveal(); sound.good(); await say([a, b], '외웠어', { 0: '그럼 어떻게 해?' }); if (run?.id !== id) return;
  run.ans[s][j] = [1, 0]; save.learn[s + '-' + qi] = 1; keep(); W.set(s, j, 'ok'); W.refresh(); const p = pos(s, j); W.hole(p.x, p.z, 9); back(); W.free = false; hud(s); pads();
  if (E().subs.every(done)) { save.runs[slot()] = null; keep(); W.mode = 'win'; W.fp = false; C.ride(false); W.me.play('cheer', .3); sound.win(); await wait(2.4); if (run?.id !== id) return; return result({ title: '공부 완료', text: `${E().title} ${E().subs.length * run.per}장면을 다 봤습니다. 이제 시험모드에서 4지선다로 확인해 보세요.`, a: ['시험모드로 가기', () => { save.study = false; keep(); quit(); }], b: ['지도로 나가기', quit] }); }
  if (done(s) && run.ex === 'con') { W.hole(ZONES[s].x, ZONES[s].z, 26); sound.win(); toast(`${s + 1}과목 공부 끝`); }
  const n = nextSpot(s); skip = null; const go = await more(n && SCN[n[0]][run.picks[n[0]][n[1]]] ? `다음은 "${SUB[n[0]].qs[run.picks[n[0]][n[1]]].t}"` : ''); if (run?.id !== id) return;
  if (go && n) { C.ride(false); W.warp(n[3].x + .8, n[3].z, n[3].y + .4); W.snap = true; W.free = true; ask(n[0], n[1]); } else { W.free = true; pads(); }
}
/* 다음 장면으로 바로 갈지, 섬을 걸어 다닐지 */
const more = t => new Promise(res => { $('#moret').textContent = t; const box = $('#more'), end = v => { box.hidden = true; talking = null; pads(); res(v); }; box.hidden = false; talking = () => {}; $('#mgo').onclick = () => end(true); $('#mwalk').onclick = () => end(false); });
function card(q, onPick = answer) {
  $('#tag span').textContent = q.t; $('#q').textContent = q.q; $('#why').hidden = true; const o = $('#opts'); o.className = q.o.every(x => x.length < 11) ? 'two' : '';
  o.replaceChildren(...q.o.map((t, k) => { const b = document.createElement('button'); b.id = 'o' + k; const n = document.createElement('i'), x = document.createElement('span'); n.textContent = k + 1; x.textContent = t; b.append(n, x); b.onclick = () => onPick(k); return b; }));
}
function mark(q, k, ok, txt) { const o = $('#opts'); o.classList.add('lock'); [...o.children].forEach((b, i) => { b.classList.remove('pick'); if (i === q.a) b.classList.add('right'); else if (i === k) b.classList.add('wrong'); }); $('#why').className = ok ? 'ok' : 'ng'; $('#why').hidden = false; $('#why b').textContent = txt || (ok ? '정답입니다' : `오답입니다. 정답은 ${q.a + 1}번`); $('#why p').textContent = q.e; $('#later').hidden = true; }
const back = () => { W.stage.close(); W.mode = 'play'; W.snap = true; W.free = true; W.fp = save.fp; show(null); };
$('#later').onclick = () => { if (!run?.open) return; run.open = false; run.athome = false; W.set(...run.now, 'on'); W.refresh(); skip = run.now[0] * 20 + run.now[1]; back(); };
async function answer(k) {
  if (!run?.open) return; run.open = false; const id = run.id, [s, j] = run.now, qi = run.picks[s][j], q = SUB[s].qs[qi], ok = k === q.a; $('#later').hidden = true; $('#o' + k)?.classList.add('pick'); sound.hit(1200, .06, .5); run.ans[s][j] = [ok ? 1 : 0, k]; run.ok = ok;
  if (!run.demo) { spend(); if (ok) { save.gold += run.hot?.includes(s + '-' + j) ? 2 : 1; } if (s < 6) save.seen[s + '-' + qi] = ok ? 1 : 0; keep(); } await wait(.35); if (run?.id !== id) return; W.set(s, j, ok ? 'ok' : 'no'); W.refresh(); hud(s); W.stage.reveal();
  if (ok) { sound.good(); mark(q, k, true, run.demo ? '' : `정답입니다. 금 +${run.hot?.includes(s + '-' + j) ? 2 : 1}`); run.go = true; show('qc'); return; }
  /* 오답: 현장에 낙하물 */
  show(null); W.mode = 'crash'; W.snap = true; await wait(.3); const side = V(Math.cos(W.yaw), 0, -Math.sin(W.yaw)).multiplyScalar(1.15), b = W.beamO, g = P.y; b.visible = true; b.rotation.set(.1, W.yaw + .5, .35); b.position.set(P.x + side.x, g + 15, P.z + side.z); sound.tone(1400, .75, .08, 'sine', 0, 380);
  await tween(.8, t => { b.position.y = g + 15 - 14.7 * t; b.rotation.z = .35 * (1 - t); }, t => t * t); if (run?.id !== id) return;
  slow(.3, 380); W.shake = .5; ST.u.ca.value = .022; uni('ca', 0, .6); sound.thud(); sound.crack(); W.sparks.emit(b.position, 110, { speed: 5, up: 2, life: 1.2, spread: 1.6 }); if (!W.ride) W.me.play('nervous', .1, 1.6);
  if (badN(s) > lives()) {
    await wait(1); if (run?.id !== id) return;
    if (!run.demo && save.life > 0) { save.life--; delete run.ans[s][j]; keep(); W.beamO.visible = false; W.sparks.emit(P.clone().setY(P.y + 1), 160, { speed: 4, up: 2, col: [6, .8, 1.4], life: 1.5, grav: 1, spread: 1 }); sound.win(); W.set(s, j, 'on'); W.refresh(); hud(s); skip = s * 20 + j; run.athome = false; back(); toast('생명석이 깨지며 살아났습니다. 그 문제를 다시 풀 수 있습니다', 3400); return; }
    die(s); return;
  }
  await wait(.8); if (run?.id !== id) return; W.mode = 'stage'; W.snap = true; mark(q, k, false); run.go = true; show('qc');
}
$('#next').onclick = async () => {
  if (fight.on) return fight.next(); if (!run?.go) return; run.go = false; const [s, j] = run.now, id = run.id; W.beamO.visible = false; if (!W.ride) W.me.play('idle'); back(); hud(s);
  if (run.ok) { const p = pos(s, j); W.hole(p.x, p.z, run.per > 5 ? 9 : 12); W.sparks.emit(p.clone().setY(p.y + 1.4), 70, { speed: 3, up: 1.4, col: [5, 4.6, 1.2], life: 1.3, grav: 2 }); }
  if (done(s)) { if (run.ex === 'con') { W.hole(ZONES[s].x, ZONES[s].z, 26); sound.win(); toast(`${s + 1}과목 통과, ${score(s)}점`); if (!run.demo) await say([STORY.clear[E().subs.filter(done).length - 1]], '좋았어'); if (run?.id !== id) return; } if (E().subs.every(done)) return finish(); }
  if (run.athome) home(); else pads();
};
/* 집: 다음 문제를 문 앞까지 배달받는다 */
async function home() { const id = run.id; if (!run.athome) { run.athome = true; C.ride(false); const h = C.house.p; W.warp(h.x - 2, h.z + 4.6); W.collide(W.pos); W.yaw = .3; W.face = W.yaw + Math.PI; W.snap = true; toast('집으로 문제가 배달됩니다'); } W.free = false; pads(); await wait(.7); if (run?.id !== id) return; const b = nextSpot(); if (!b) { W.free = true; return pads(); } W.free = true; ask(b[0], b[1]); if (!run.study && tickets() < 1) run.athome = false; }

/* ---------- 끝 ---------- */
async function finish() {
  const id = run.id, avg = total(), win = avg >= E().avg, demo = run.demo; W.free = false; pads();
  if (run.ex === 'con') { if (win) { run.boss = true; run.avg = avg; keep(); return fight.start(); } save.runs[slot()] = null; keep(); W.me.play('nervous', .3); await wait(1.6); if (run?.id !== id) return; return result({ title: `불합격, 평균 ${avg}점`, text: `과락은 없지만 평균 ${AVG}점에 못 미쳤습니다. 틀린 문항이 다음 도전에 먼저 나옵니다.`, a: ['다시 도전하기', () => begin('quick')], b: ['지도로 나가기', quit] }); }
  if (run.ex === 'mep') { save.mep = true; save.runs[slot()] = null; keep(); }
  W.mode = 'win'; W.fp = false; C.ride(false); W.me.play('cheer', .3); sound.win(); W.hole(118, 92, 62); await wait(3); if (run?.id !== id) return;
  result(run.ex === 'mep' ? { title: `통과, ${avg}점`, text: '건축설비 섬의 안개가 걷혔습니다. 12문항 맛보기라 실제 시험의 과목별 과락은 적용하지 않았습니다.', a: ['지도로 나가기', quit], b: ['다시 풀기', () => begin('mep')] } : { title: '천상계 맛보기', text: '기술사 섬은 개념만 잡아 두었습니다. 핵심어를 고르고 개조식 답안을 짓는 방식으로 넓힐 자리입니다.', a: ['지도로 나가기', quit], b: ['다시 보기', () => begin('sky')] });
}
async function cleared() {                           // 대왕을 물리친 뒤
  const id = run.id, demo = run.demo, avg = demo ? 76 : run.avg; if (!demo) { save.pass = true; save.runs[slot()] = null; save.gold += 10; keep(); } W.mode = 'win'; W.fp = false; W.me.play('cheer', .3); sound.win(); await wait(2.6); if (run?.id !== id) return; overview = true; W.mode = 'over'; W.far = 1; W.hole(0, 0, 105); sound.win(); pads(); await wait(2.4); if (run?.id !== id) return; await say(STORY.win, '좋아'); if (run?.id !== id) return; $('#labels').style.opacity = 1;
  const vs = run.vs !== undefined ? ` 도전장 상대는 ${run.vs}점, ${avg > run.vs ? '이겼습니다.' : avg === run.vs ? '비겼습니다.' : '졌습니다.'}` : '';
  result({ title: `클리어, 평균 ${avg}점`, text: (demo ? '대왕전 미리보기입니다. 점수는 예시입니다.' : '과락대왕을 물리치고 안개를 모두 걷었습니다. 금 +10') + vs, code: run.code && !demo ? `${run.code}-${avg}` : '', a: ['지도로 나가기', quit], b: ['다시 도전하기', () => begin('quick')] });
}
const quit = () => { run = null; toMap(); };
async function die(s) {                               // 과락: 땅이 무너지고 구름 아래로 떨어진다
  const id = run.id, me = W.me; W.stage.close(); C.ride(false); const a = P.clone(); W.mode = 'crash'; show(null); $('#mapb').hidden = $('#fpb').hidden = true; const c = W.crack; c.visible = true; c.position.set(a.x, a.y + .03, a.z); sound.hit(500, 1.4, 2.4); sound.tone(60, 1.4, .5, 'sawtooth', 0, 34); uni('red', .3, 1.2); uni('sat', .5, 1.2);
  await tween(1.3, t => { c.scale.setScalar(.1 + t); W.shake = .1 + t * .22; }, t => t); if (run?.id !== id) return;
  W.sparks.emit(a, 120, { speed: 4, up: 2.4, col: [.7, .55, .4], life: 1.4, spread: 3 }); W.debris.forEach((d, i) => { d.visible = true; d.position.set(a.x + Math.sin(i * 2.4) * (1 + i % 3), a.y + .1, a.z + Math.cos(i * 2.4) * (1 + i % 3)); d.v.set(Math.sin(i * 2.4) * 1.6, 2 + i % 4, Math.cos(i * 2.4) * 1.6); }); sound.thud(); sound.wind(1); me.play('run', .1, 1.5); slow(.35, 700);
  await tween(.75, t => { P.y = a.y - 5 * t * t; me.tilt.rotation.x = -.5 * t; W.shake = .3; }, t => t); if (run?.id !== id) return;
  c.visible = false; W.beamO.visible = false; W.mode = 'under'; W.snap = true; const y0 = 14, X = 78, Z = 22; P.set(X, y0, Z); W.debris.forEach((d, i) => { d.position.set(X - 1.2 + Math.sin(i * 2.4) * (2.6 + i % 5), y0 + 7 - (i % 9) * 1.3, Z - 1.6 + Math.cos(i * 2.4) * (2.6 + i % 5)); if (d.position.x > X + .2 && d.position.z > Z) d.position.x = X - 4; d.v.set(0, -3, 0); });
  await tween(2.3, t => { const u = t * 2.3; P.y = y0 - 3 * u - 3.2 * u * u; me.tilt.rotation.x = -.75 - Math.sin(u * 2) * .2; me.tilt.rotation.z = Math.sin(u * 4) * .4; me.tilt.position.y = -.3; ST.u.radial.value = .05 + t * .2; W.shake = .1 + t * .15; ST.u.black.value = Math.max(0, t - .8) * 5; }, t => t); if (run?.id !== id) return;
  ST.u.black.value = 1; ST.u.radial.value = 0; sound.thud(); sound.wind(.05); await wait(1); if (run?.id !== id) return; W.debris.forEach(d => d.visible = false); W.mode = 'over'; W.far = .55; W.snap = true; $('#labels').style.opacity = 0; ST.u.red.value = .9; ST.u.vig.value = 1.7; uni('black', .2, 1.4);
  const demo = run.demo; if (!demo) { save.runs[slot()] = null; keep(); }
  result({ die: true, title: '사망', text: `${run.ex === 'con' ? s + 1 + '과목 ' : ''}${SUB[s].name} 과락. ${run.per}문항 중 ${badN(s)}문항을 틀려 ${E().cut}점을 넘을 수 없습니다.${demo ? ' (과락 장면 미리보기)' : ''}`, a: demo ? ['처음부터 도전하기', () => begin('quick')] : [run.ex === 'con' ? '이 과목부터 다시' : '다시 풀기', () => { const r = run; r.ans[s] = {}; r.picks[s] = pick(s, r.per, r.code && seeded(r.code + s)); begin(r.mode, { old: r }); }], b: ['지도로 나가기', quit] });
}
function result({ title, text, a, b, die: d, code }) {
  const r = $('#res'), S = E().subs; r.classList.toggle('die', !!d); r.querySelector('h2').textContent = title; r.querySelector('p').textContent = text;
  $('#bars').innerHTML = run.ex === 'sky' || run.study ? '' : S.map(s => res(s).length ? `<div class="${(done(s) || badN(s) > lives()) && score(s) < E().cut ? 'bad' : ''}"><span>${run.ex === 'con' ? s + 1 + '과목 ' : ''}${SUB[s].name}</span><s>${score(s)}점</s><u style="--c:${E().cut}%"><i style="width:${score(s)}%"></i></u></div>` : '').join('');
  const miss = run.demo ? [] : S.flatMap(s => Object.entries(run.ans[s]).filter(e => !e[1][0]).map(e => SUB[s].qs[run.picks[s][e[0]]])), w = {}; miss.forEach(q => { w[q.t] = (w[q.t] || 0) + 1; });
  $('#weak').textContent = miss.length ? '약한 항목: ' + Object.entries(w).sort((x, y) => y[1] - x[1]).slice(0, 4).map(x => x[0]).join(', ') : ''; $('#weak').hidden = !miss.length; $('#duelr').hidden = !code; if (code) $('#duelc').textContent = code;
  $('#rev').hidden = !miss.length; $('#rev').open = false; $('#rev summary').textContent = `틀린 문제 ${miss.length}개 다시 보기`; $('#rev ol').innerHTML = miss.map(q => `<li>${q.q}<strong>${q.a + 1}번 ${q.o[q.a]}</strong>${q.e}</li>`).join('');
  $('#r1').textContent = a[0]; $('#r1').onclick = a[1]; $('#r2').textContent = b[0]; $('#r2').onclick = b[1]; $('#hud').hidden = true; show('res');
}
W.onFall = async () => {
  if (!W.free) return; W.free = false; pads(); const id = run?.id; sound.thud(); W.shake = .4; ST.u.ca.value = .02; uni('ca', 0, .5); await uni('black', 1, .35); if (run?.id !== id) return; let b = 1e9, q = START; if (run.ex === 'con') { for (const p of W.spots[zoneAt()]) { const d = p.distanceTo(P); if (d < b && p.y < W.by + 1) { b = d; q = p; } } } else q = run.ex === 'mep' ? C.plant.start : C.heaven.start; W.warp(q.x + (run.ex === 'con' ? 1.7 : 0), q.z, q.y + 3); W.collide(W.pos); W.snap = true; if (!W.ride) W.me.play('idle'); toast('실족했습니다. 난간 없는 끝을 조심하세요', 2800); await uni('black', 0, .6); if (run?.id !== id) return; W.free = true; pads();
};
/* 새 시즌: 하늘에서 문제가 떨어진다. 그 자리를 맞히면 금이 두 배 */
async function meteors() {
  const id = run.id; run.hot = []; toast(`${SEASON.name}. 하늘에서 새 문제가 떨어집니다`, 4200); sound.wind(.5); const l = []; for (let i = 0; i < 8; i++) { const s = i % 5, j = Math.floor(i / 5) * 2 + (i % 2); if (j < run.per) { l.push(pos(s, j)); run.hot.push(s + '-' + j); } } if (SEASON.drops.length) SEASON.drops.forEach((d, i) => { const [s, q] = d.split('-').map(Number); if (run.hot[i]) { const [a, b] = run.hot[i].split('-').map(Number); if (a === s) run.picks[a][b] = q; } });
  await Promise.all(l.map(async (p, i) => { const m = C.met[i]; await wait(.5 + i * .35); if (run?.id !== id) return; m.visible = true; const a = V(p.x + 34, p.y + 75, p.z - 48); await tween(1.7, t => m.position.lerpVectors(a, p, t), t => t * t); m.visible = false; if (run?.id !== id) return; W.sparks.emit(p.clone().setY(p.y + .5), 40, { speed: 6, up: 3, life: 1.3, spread: 1 }); const d = p.distanceTo(P); W.shake = Math.max(W.shake, Math.min(.35, 5 / d)); sound.hit(300, .8, Math.min(2.5, 30 / d)); })); sound.wind(.12);
}

/* ---------- 대왕전 ---------- */
const fight = makeFight({ W, C, ST, P, V, T: () => T, save, keep, sound, SUB, pick, tween, wait, uni, say, show, card, mark, toast, STORY, $, normal, pads, result, cleared, quit, START, get run() { return run; }, setRun(r) { run = r; }, base: v => { base = v; }, down, fpOn: () => save.fp });

/* ---------- 채굴·탈것·집 ---------- */
$('#dig').onclick = async () => { const o = ore; if (!o || o.busy) return; o.busy = 1; if (W.ride) C.ride(false); W.free = false; const id = run.id; W.face = Math.atan2(o.p.x - P.x, o.p.z - P.z); W.me.root.rotation.y = W.face; W.me.play('mid', .1, 2.2); $('#dig').textContent = '캐는 중';
  for (let i = 0; i < 3; i++) { await wait(.42); if (run?.id !== id) { o.busy = 0; return; } sound.hit(3200, .1, 1.1, 'highpass'); sound.tone(900 + i * 200, .16, .16, 'triangle'); W.shake = .06; W.sparks.emit(o.p.clone().setY(o.p.y + .6), 26, { speed: 3, up: 1.8, life: .8, col: { ticket: [.6, 5, 1.8], life: [6, .6, 1.2], gold: [6, 3.6, .7] }[o.k], spread: .4 }); o.g.scale.setScalar(1 - i * .14); }
  o.g.visible = false; o.g.scale.setScalar(1); o.busy = 0; today().mined.push(o.i); const m = { ticket: '풀이권 +2', life: '라이프 +1', gold: '금 +2' }[o.k]; if (o.k === 'ticket') save.bonus += 2; else if (o.k === 'life') save.life++; else save.gold += 2; keep(); sound.good(); toast(m); W.free = true; W.me.play('idle'); pads(); };
$('#ridb').onclick = () => { C.ride(!W.ride); sound.tone(W.ride ? 90 : 60, .5, .3, 'sawtooth', 0, W.ride ? 160 : 40); };
$('#homeb').onclick = () => { if (W.free) home(); };

/* ---------- 꾸미기와 상점 ---------- */
const HAT = ['#ffffff', '#f2b705', '#e4572e', '#2b62b5', '#2f8f57', '#1d242c'], VEST = ['#e8f03a', '#ff7a1a', '#ff3f7a', '#2fc6a0', '#7a5af0', '#e9edf0'], SUIT = ['#1f4fa8', '#3a4048', '#5a3a22', '#26543a', '#6a1f2a', '#8a8f96'];
function dress() { const l = save.look, p = W.me.paint, set = (u, i, a) => { i < 0 ? u.value.setRGB(...(u === p.hat ? [1, 1, 1] : [0, 0, 0])) : u.value.set(a[i]); }; W.me.pick(l.char); set(p.hat, l.hat, HAT); set(p.vest, l.vest, VEST); set(p.suit, l.suit, SUIT); C.setHelper(l.helper); C.buyHouse(!!save.own.house); }
function shop() {
  const l = save.look, row = (name, key, a, cost) => `<h3>${name}<small>${cost ? `바꾸기 금 ${cost}` : ''}</small></h3><div class="sw">${a.map((c, i) => `<button data-k="${key}" data-i="${i}" class="${l[key] === i ? 'on' : ''}" style="--c:${c}" aria-label="${name} ${i + 1}번 색"></button>`).join('')}</div>`, tri = (name, key, a, sel) => `<h3>${name}</h3><div class="tri">${a.map(([v, t, s]) => `<button data-k="${key}" data-i="${v}" class="${String(sel) === String(v) ? 'on' : ''}">${t}<small>${s}</small></button>`).join('')}</div>`, own = save.own, hl = k => own[k] || k === 'dok' ? '보유' : `금 ${SHOP.helper}`;
  $('#shopb').innerHTML = tri('캐릭터', 'char', [[0, '작업반장', '무료'], [1, '신호수', '무료'], [2, '안전관리자', '무료']], l.char) + tri('도우미', 'helper', [['dok', '도깨비', hl('dok')], ['hae', '해태', hl('hae')], ['dron', '드론', hl('dron')]], l.helper) + row('안전모', 'hat', HAT, SHOP.color) + row('조끼', 'vest', VEST, SHOP.color) + row('작업복', 'suit', SUIT, SHOP.color) + tri('탈것과 집', 'own', [['car', '자동차', own.car ? '보유' : `금 ${SHOP.car}`], ['house', '집', own.house ? '보유' : `금 ${SHOP.house}`]], '');
}
$('#shopb').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k, v = b.dataset.i, pay = c => { if (save.gold < c) { toast(`금이 ${c - save.gold} 부족합니다`); return false; } save.gold -= c; sound.good(); return true; };
  if (k === 'char') save.look.char = +v; else if (k === 'helper') { if (v !== 'dok' && !save.own[v]) { if (!pay(SHOP.helper)) return; save.own[v] = 1; } save.look.helper = v; } else if (k === 'own') { if (save.own[v]) return; if (!pay(SHOP[v])) return; save.own[v] = 1; toast(v === 'car' ? '자동차를 샀습니다. 섬에서 탈 수 있습니다' : '집을 샀습니다. 문제가 집으로 배달됩니다'); } else { if (save.look[k] === +v) return; if (!pay(SHOP.color)) return; save.look[k] = +v; }
  keep(); dress(); W.me.play('cheer', .2, 1.4); setTimeout(() => sheet?.id === 'shop' && W.me.play('idle', .4), 1300); const t = $('#shop').scrollTop; shop(); purse(); $('#shop').scrollTop = t; };
$('#shopo').onclick = () => { sound.start(); overview = false; $('#labels').style.opacity = 0; [...ztags, ...tags, skyTag].forEach(b => b.style.display = 'none'); W.warp(START.x, START.z); W.mode = 'win'; W.yaw = 0; W.face = .5; W.me.root.rotation.y = .5; W.snap = true; W.hole(START.x, START.z, 16, true); shop(); show('shop'); };
$('#shopx').onclick = toMap;

/* ---------- 풀이권과 요금제 ---------- */
function quota(msg) { $('#quom').textContent = msg || `오늘 남은 풀이권은 ${tickets()}개입니다.`; $('#quol').innerHTML = Object.entries(PLANS).map(([k, p]) => `<button data-p="${k}" class="${save.plan === k ? 'on' : ''}">${p.name}<small>하루 ${p.daily}문항</small></button>`).join(''); W.free = false; show('quo'); }
$('#quol').onclick = e => { const b = e.target.closest('button'); if (!b) return; save.plan = b.dataset.p; keep(); quota(); purse(); };
$('#quox').onclick = () => { if (overview) return show('mapc'); W.free = true; show(null); };
$('#wallet').onclick = () => { if (!sheet || sheet.id === 'mapc') status(); };
/* ---------- 상태창 ---------- */
const TITLE = ['신입', '조공', '기능공', '반장', '안전담당자', '안전관리자', '현장소장', '과락도의 수호자'];
function status() {
  const A = Object.entries(save.seen), ok = A.filter(a => a[1] === 1), lv = Math.floor(ok.length / 5) + 1, st = SUBJECTS.map((S, s) => { const l = A.filter(a => +a[0].split('-')[0] === s), n = l.filter(a => a[1] === 1).length; return { n, all: l.length, v: Math.round(n / S.qs.length * 100) }; }), R = 78, at = (i, r) => { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; return [150 + Math.cos(a) * r, 104 + Math.sin(a) * r]; }, poly = f => st.map((x, i) => at(i, f(x)).map(v => v.toFixed(1)).join(',')).join(' '), nm = ['재해예방', '인간공학', '재료', '시공', '안전관리'];
  const w = {}; A.filter(a => a[1] === 0).forEach(a => { const [s, i] = a[0].split('-'), t = SUB[s].qs[i].t; w[t] = (w[t] || 0) + 1; }); const weak = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]), low = st.map((x, i) => [x.v, i]).sort((a, b) => a[0] - b[0])[0][1];
  $('#stlv').innerHTML = `<b>Lv.${lv}</b><span>${save.pass ? '과락대왕을 물리친 ' : ''}${TITLE[Math.min(TITLE.length - 1, Math.floor(lv / 3))]}</span>`; $('#stxp i').style.width = ok.length % 5 * 20 + '%';
  $('#strad').innerHTML = [1, .7, .4].map(k => `<polygon points="${poly(() => R * k)}" fill="none" stroke="${k === .4 ? '#ff7460' : '#ffffff45'}" stroke-width="${k === .4 ? 1.6 : 1.2}"/>`).join('') + `<polygon points="${poly(x => Math.max(4, R * x.v / 100))}" fill="#d8f23a80" stroke="#d8f23a" stroke-width="2"/>` + st.map((x, i) => { const [X, Y] = at(i, R + 17); return `<text x="${X.toFixed(0)}" y="${(Y + 4).toFixed(0)}" text-anchor="${Math.abs(X - 150) < 8 ? 'middle' : X > 150 ? 'start' : 'end'}">${nm[i]} ${x.n}</text>`; }).join('');
  $('#stls').innerHTML = [['맞혀 본 문항', `${ok.length}/${SUB.slice(0, 6).reduce((a, S) => a + S.qs.length, 0)}`], ['정답률', A.length ? Math.round(ok.length / A.length * 100) + '%' : '기록 없음'], ['공부한 장면', `${Object.keys(save.learn).length}/${SUB.slice(0, 6).reduce((a, S) => a + S.qs.length, 0)}`], ['오늘 푼 문항', `${today().used}개`], ['풀이권', `${tickets()}개`], ['라이프', `${save.life}개`], ['금', save.gold]].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
  $('#stw').textContent = A.length ? `${weak.length ? '약한 항목: ' + weak.join(', ') + '. ' : ''}다음은 ${low + 1}과목을 추천합니다.` : '문제를 풀면 과목별 능력치가 채워집니다. 빨간 선은 과락선 40점입니다.'; W.free = false; show('stat');
}
$('#statq').onclick = () => quota(); $('#statx').onclick = () => { if (overview) return show('mapc'); W.free = true; show(null); };

/* ---------- 도전장 ---------- */
$('#duelo').onclick = () => { $('#duele').textContent = ''; show('duel'); };
$('#duelx').onclick = () => show('mapc');
$('#duelm').onclick = () => { sel = 'con'; save.study = false; save.runs.con = null; begin('quick', { code: Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('') }); toast('도전장 문제로 시작합니다. 끝나면 코드가 나옵니다', 3600); };
$('#duelg').onclick = () => { const m = $('#dueli').value.trim().toUpperCase().match(/^([A-Z0-9]{4})-?(\d{1,3})?$/); if (!m) { $('#duele').textContent = '코드는 ABCD-76 같은 모양입니다.'; return; } sel = 'con'; save.study = false; save.runs.con = null; begin('quick', { code: m[1], vs: m[2] === undefined ? undefined : +m[2] }); };
$('#duelcp').onclick = async e => { try { await navigator.clipboard.writeText(`과락도 락(樂) 도전장 ${$('#duelc').textContent}\n같은 25문제로 나를 이겨 봐!`); e.target.textContent = '복사했습니다'; } catch { e.target.textContent = '코드를 길게 눌러 복사하세요'; } };

/* ---------- 조작 ---------- */
const ptr = new Map(), cv = $('#v'), stick = $('#joy i'), JR = 46; let pinch = 0;
const joyC = () => { const r = $('#joy').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
cv.addEventListener('pointerdown', e => { if (talking) { talking(); return; } const c = joyC(), j = W.free && !$('#joy').hidden && Math.hypot(e.clientX - c[0], e.clientY - c[1]) < 88; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, m: 0, j, c }); if (j) joy(e, c); try { cv.setPointerCapture(e.pointerId); } catch {} });
function joy(e, c) { let x = e.clientX - c[0], y = e.clientY - c[1]; const n = Math.hypot(x, y); if (n > JR) { x *= JR / n; y *= JR / n; } stick.style.transform = `translate(${x}px,${y}px)`; W.mv.x = x / JR; W.mv.y = y / JR; }
cv.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.m += Math.abs(dx) + Math.abs(dy); if (p.j) return joy(e, p.c); const l = [...ptr.values()].filter(q => !q.j);
  if (l.length > 1) { const d = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y); if (pinch) zoom(pinch / d); pinch = d; return; }
  if (p.m < 6) return; W.dragging = true; if (overview) W.orbit -= dx * .005; else if (W.mode === 'play') { W.yaw -= dx * .0062; W.pitch = clamp(W.pitch + dy * .0045, W.fp ? -.9 : -.22, 1.1); }
});
const zoom = k => { if (overview) W.far = clamp((W.far || 1) * k, .5, 2.2); else W.dist = clamp(W.dist * k, 2.6, 11); };
function lift(e) { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); pinch = 0; if (p?.j) { W.mv.x = W.mv.y = 0; stick.style.transform = ''; } if (![...ptr.values()].some(q => !q.j)) W.dragging = false; return p; }
cv.addEventListener('pointercancel', lift); cv.addEventListener('wheel', e => zoom(1 + Math.sign(e.deltaY) * .1), { passive: true });
cv.addEventListener('pointerup', e => {
  const p = lift(e); if (!p || p.j || p.m > 10 || !W.free || overview) return; let best = null, bd = 46;
  for (const s of E().subs) for (let j = 0; j < run.per; j++) { if (run.ans[s][j]) continue; const q = pos(s, j); if (q.distanceTo(P) > 45) continue; pv.copy(q); pv.y += 1.4; pv.project(ST.cam); if (pv.z > 1) continue; const d = Math.hypot((pv.x * .5 + .5) * innerWidth - e.clientX, (-pv.y * .5 + .5) * innerHeight - e.clientY); if (d < bd) { bd = d; best = q; } }
  if (best) { W.goal = best.clone(); W.stuck = 0; return; } const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), ST.cam); W.goal = W.aim(r.ray); W.stuck = 0;
});
const dn = new Set(); let kb = false;
function keys() { const f = (a, b) => (dn.has(a) || dn.has(b) ? 1 : 0), x = f('KeyD', 'ArrowRight') - f('KeyA', 'ArrowLeft'), y = f('KeyS', 'ArrowDown') - f('KeyW', 'ArrowUp'); if (x || y) { W.mv.x = x; W.mv.y = y; kb = true; } else if (kb) { W.mv.x = W.mv.y = 0; kb = false; } }
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; dn.add(e.code); const k = '1234'.indexOf(e.key); if (k >= 0) { if (fight.on) fight.answer(k); else if (run?.open) answer(k); } if (e.key === 'Enter' && document.activeElement === document.body) { if (talking) talking(); else if (!$('#why').hidden && sheet?.id === 'qc') $('#next').click(); } if (e.code.startsWith('Arrow') && W.free) e.preventDefault(); });
addEventListener('keyup', e => dn.delete(e.code)); addEventListener('blur', () => dn.clear());

/* ---------- 버튼 ---------- */
$('#start').onclick = () => save.runs[slot()] ? begin(save.runs[slot()].mode, { old: save.runs[slot()] }) : begin(slot().endsWith('S') ? 'study' : sel === 'con' ? 'quick' : sel);
$('#full').onclick = () => { if (save.runs[slot()]) { save.runs[slot()] = run = null; keep(); paint(); info(); } else begin('full'); };
const sample = bad => { sel = 'con'; save.study = false; sound.start(); hush(); const A = n => Object.fromEntries([0, 1, 2, 3, 4].map(j => [j, [j < n ? 1 : 0, 0]])); run = { ex: 'con', mode: 'quick', per: 5, demo: true, id: Math.random(), picks: Object.fromEntries([0, 1, 2, 3, 4].map(s => [s, [0, 1, 2, 3, 4]])), ans: bad ? [A(4), A(4), A(3), A(4), { 0: [0, 0], 1: [0, 0], 2: [0, 0] }] : [A(4), A(4), A(3), A(4), A(4)] }; paint(); };
$('#goBoss').onclick = () => { sample(false); land(START); fight.start(); };
$('#goDie').onclick = async () => { if (save.pass && !save.runs[slot()]) { save.pass = save.mep = false; keep(); run = null; paint(); return info(); } sample(true); const id = run.id; enter(4); W.warp(-15, -25); W.yaw = .5; W.face = W.yaw + Math.PI; W.snap = true; W.free = false; W.fp = false; pads(); $('#hud').hidden = false; await wait(1); if (run?.id !== id) return; run.now = [4, 3]; run.open = true; $('#opts').replaceChildren(); answer((SUBJECTS[4].qs[3].a + 1) % 4); };
$('#mapb').onclick = () => { if (run?.open) { run.open = false; } if (run) { run.go = false; if (run.now && !run.ans[run.now[0]][run.now[1]]) W.set(...run.now, 'on'); } if (run?.ex === 'con' && !run.study && !run.demo && !run.boss && E().subs.every(done)) return finish(); toMap(); };
$('#fpb').onclick = () => { save.fp = !save.fp; keep(); W.fp = save.fp; W.pitch = .24; W.snap = true; $('#fpb').textContent = save.fp ? '3인칭' : '1인칭'; };
$('#snd').onclick = e => { sound.start(); sound.mute(sound.on); e.currentTarget.classList.toggle('off', !sound.on); };
$('#qual').onclick = () => { const o = ['자동', '높음', '보통', '낮음'], k = (o.indexOf($('#qual').textContent.slice(3)) + 1) % 4; $('#qual').textContent = '화질 ' + o[k]; ST.auto = !k; ST.quality(k ? 3 - k : ST.max); };

/* ---------- 시작 ---------- */
$('#ltxt').textContent = '안개를 까는 중'; $('#fpb').textContent = save.fp ? '3인칭' : '1인칭'; dress(); if (save.runs[slot()]) run = save.runs[slot()]; C.heaven.g.visible = true; paint(); await ST.r.compileAsync(W.scene, ST.cam);
toMap(); W.orbit = -.62; W.far = .86; W.snap = true; Object.assign(ST.shift, ST.focus); self.__g = { ST, W, U, C, SUB, SCN, fight, advance, begin, enter, answer, ask, toMap, save, get run() { return run; }, get talking() { return talking; } };
ST.r.setAnimationLoop(frame); $('#load')?.classList.add('off'); setTimeout(() => { $('#load')?.remove(); ready = true; }, 900);
if (!save.story) { save.story = true; keep(); show(null); say(STORY.intro, '출발').then(() => { if (overview) show('mapc'); }); }
