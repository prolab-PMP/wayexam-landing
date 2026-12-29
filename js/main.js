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

self.createImageBitmap = undefined;                  // 모델 안의 그림을 <img>로 읽게 한다
const $ = s => document.querySelector(s), { clamp } = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z), BY = Object.fromEntries(POOL.flat().map(q => [q.id, q]));
const EXAMS = { con: { subs: [0, 1, 2, 3, 4], title: '건설안전기사' }, mep: { subs: [5], title: '건축설비기사' } };

/* ---------- 저장 ---------- */
let save = { v: 2, seen: {}, learn: {}, run: {}, gold: 5, bonus: 0, day: { d: '', used: 0 }, walk: 0, paid: 0, plan: 'free', own: {}, look: { char: 0, hat: -1, vest: -1, suit: -1, helper: 'dok' }, fp: false, study: true, auto: true, pass: false };
try { const o = JSON.parse(localStorage.getItem('gwarak') || '{}'); if (o.v !== 2) { delete o.run; delete o.auto; o.v = 2; } save = { ...save, ...o, look: { ...save.look, ...o.look }, day: { ...save.day, ...o.day } }; } catch {}
const keep = () => { try { localStorage.setItem('gwarak', JSON.stringify(save)); } catch {} };
const today = () => { const d = new Date(), k = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; if (save.day.d !== k) { save.day = { d: k, used: 0 }; keep(); } return save.day; };
const tickets = () => Math.max(0, PLANS[save.plan].daily - today().used) + save.bonus, spend = () => { const d = today(); if (d.used < PLANS[save.plan].daily) d.used++; else save.bonus = Math.max(0, save.bonus - 1); };

/* ---------- 준비 ---------- */
loads.onProgress = (u, a, b) => { const o = $('#bar i'); if (o) o.style.width = Math.round(a / b * 100) + '%'; };
const U = { t: { value: 0 }, thick: { value: .0026 }, air: { value: new THREE.Color(.62, .76, .92) }, depth: { value: null }, noise: { value: noise }, swings: [] };
const ST = new Stage($('#v'), U), clock = new THREE.Clock();
await Promise.race([Promise.all([document.fonts.load('40px "Black Han Sans"', '안전제일1234567과목공사장마당숲길' + NAMES.join('')), document.fonts.load('700 40px "IBM Plex Sans KR"', '가나다')]).catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
const hdr = await new HDRLoader(loads).loadAsync(file('sky.hdr')); hdr.mapping = THREE.EquirectangularReflectionMapping;
const pm = new THREE.PMREMGenerator(ST.r), env = pm.fromEquirectangular(hdr).texture; hdr.dispose(); pm.dispose();
const W = await buildWorld(env, U), P = W.me.root.position; W.stage = makeKit(W, U); const L = makeLife(W, U), H = L.helper, T = W.T;
ST.use(W.scene, W.glow); ST.bloom.strength = .16; ST.u.expo.value = .78; ST.u.rays.value = .25; ST.u.sat.value = 1.08;

/* ---------- 시간 ---------- */
let sel = 'con', run = null, home = true, ready = false, T0 = 0, tweens = [];
const tween = (d, fn) => new Promise(res => tweens.push({ t: 0, d, fn, res })), wait = s => tween(s, () => {});
W.extra = (dt, t, raw) => { L.step(dt, t, raw); W.stage.step(dt, t); };
function advance(dt) { T0 += dt; for (const w of [...tweens]) { w.t += dt; const k = Math.min(1, w.t / w.d); w.fn(k * k * (3 - 2 * k)); if (k >= 1) { tweens.splice(tweens.indexOf(w), 1); w.res(); } } keys(); if (!home) { around(dt); stroll(dt); } W.step(dt, ST.cam, T0, ST.fov, dt); panel(dt); }
function frame() { const raw = Math.min(clock.getDelta(), .5); advance(Math.min(raw, .05)); ST.draw(Math.min(raw, .05)); if (ready) ST.tune(raw); }

/* ---------- 화면 ---------- */
let sheet = null;
function show(id) { for (const s of document.querySelectorAll('.sheet')) s.classList.toggle('out', s.id !== id); sheet = id ? $('#' + id) : null; if (sheet) sheet.scrollTop = 0; fit(); pads(); }
function fit() {
  const w = innerWidth, h = innerHeight, top = home ? 60 : 104, dock = W.mode === 'stage' && !sheet ? $('#pan').offsetHeight + 26 : 0;
  if (!sheet && !dock) Object.assign(ST.focus, { x: 0, y: 0, w: 1, h: 1 });
  else if (w >= 900) Object.assign(ST.focus, { x: 0, y: top / h, w: (w - 470) / w, h: 1 - top / h });
  else Object.assign(ST.focus, { x: 0, y: top / h, w: 1, h: Math.max(h * .22, h - (sheet ? sheet.offsetHeight : dock) - top - 14) / h });
}
for (const id of ['#qc', '#mapc', '#shop', '#pan']) new ResizeObserver(fit).observe($(id)); addEventListener('resize', fit);
function pads() { const on = !home && !sheet; $('#joy').hidden = !(on && W.free); $('#acts').hidden = !on || !!act?.open; $('#hud').hidden = home || !!sheet && sheet.id !== 'qc'; $('#mapb').hidden = $('#fpb').hidden = home; $('#ttl').textContent = home ? '과락도 락(樂)' : ''; $('#auto').classList.toggle('on', save.auto); $('#auto').textContent = save.auto ? '자동 산책 중' : '자동 산책'; $('#auto').setAttribute('aria-pressed', save.auto); }
let tt; const toast = (s, ms = 2400) => { $('#toast').textContent = s; $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), ms); };

/* ---------- 시작 화면 ---------- */
function toHome() {
  leave(); home = true; run = null; W.free = false; W.goal = null; W.mode = 'over'; W.far = 1; $('#pan').classList.add('off'); info(); show('mapc');
}
const all = () => EXAMS[sel].subs.flatMap(s => POOL[s]);
function info() {
  const r = save.run[sel], st = save.study, l = all(), ln = l.filter(q => save.learn[q.id]).length;
  $('#exams').innerHTML = [['con', '건설안전기사', `${POOL.slice(0, 5).flat().length}문항`], ['mep', '건축설비기사', '맛보기 12문항']].map(([k, t, d]) => `<button data-x="${k}" class="${sel === k ? 'on' : ''}">${t}<small>${d}</small></button>`).join('');
  $('#modes').innerHTML = [[1, '공부모드', '걷다 보면 설명이 떠요'], [0, '시험모드', '4지선다로 풀기']].map(([k, t, d]) => `<button data-m="${k}" class="${+st === k ? 'on' : ''}">${t}<small>${d}</small></button>`).join('');
  $('#mtxt').textContent = st ? `강아지와 걷다가 현장에 들러 보세요. 지금까지 ${ln}/${l.length}개를 봤습니다.` : r ? `진행 중: ${Object.keys(r.ans).length}/${r.per * EXAMS[sel].subs.length}문항` : `과목마다 ${CUT}점, 평균 ${AVG}점을 넘으면 합격입니다. 틀려도 다치지 않습니다.`;
  $('#start').textContent = st ? '산책 나가기' : r ? '이어서 풀기' : sel === 'con' ? '빠른 시험 25문항' : '12문항 풀기'; $('#full').hidden = st || sel === 'mep' && !r; $('#full').textContent = r ? '그만두고 새로 시작' : '실전 100문항'; $('#duelo').hidden = st || sel === 'mep'; $('#freqo').hidden = false;
  $('#zones').hidden = sel === 'mep'; $('#zones').innerHTML = '<h3>여기서부터 걷기</h3>' + [['park', '도토리 숲길'], ...EXAMS.con.subs.map(s => [s, ZONES[s].name])].map(([k, n]) => `<button data-z="${k}">${n}</button>`).join(''); fit();
}
$('#exams').onclick = e => { const b = e.target.closest('button'); if (b) { sel = b.dataset.x; info(); } };
$('#modes').onclick = e => { const b = e.target.closest('button'); if (b) { save.study = b.dataset.m === '1'; keep(); info(); } };
$('#zones').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.z); };
$('#start').onclick = () => go();
$('#full').onclick = () => { if (save.run[sel]) { delete save.run[sel]; keep(); info(); } else { newRun(MODES.full); go(); } };
$('#mapb').onclick = toHome;

/* ---------- 시험 한 판 ---------- */
const seeded = str => { let h = 7; for (const c of str) h = (h * 31 + c.charCodeAt(0)) % 2147483647; return () => (h = h * 16807 % 2147483647) / 2147483647; };
function newRun(per, code, vs) { const r = code && seeded(code), qs = {}; for (const s of EXAMS[sel].subs) { const l = [...POOL[s]], o = []; while (o.length < per && l.length) { const q = draw(l, r ? {} : save.seen, r || Math.random); l.splice(l.indexOf(q), 1); o.push(q.id); } qs[s] = o; } return save.run[sel] = { per, qs, ans: {}, code, vs }; }
const left = s => run ? run.qs[s].filter(id => run.ans[id] === undefined) : [], okN = s => run.qs[s].filter(id => run.ans[id] === 1).length, score = s => Math.round(okN(s) * 100 / run.per);
function go(z) {
  sound.start(); home = false; run = save.study ? null : save.run[sel] || newRun(sel === 'con' ? MODES.quick : 12); keep(); W.mode = 'play'; W.fp = save.fp; W.free = true; W.pitch = .16; for (const p of T.places) p.at = -1e9;
  if (z === undefined && sel === 'con') z = 'park'; if (sel === 'mep') z = 5;
  if (z === 'park') { W.warp(START.x, START.z); W.face = .35; } else { const q = ZONES[z], s = Math.sign(q.rows[0]); W.warp(q.cx, q.rows[0] - s * (z == 5 ? 11 : 8)); W.face = s > 0 ? 0 : Math.PI; }
  W.yaw = W.face + Math.PI; W.snap = true; path = []; target = null; idle = 9; show(null); hud(); sound.wind(.02); toast(save.auto ? '자동 산책 중입니다. 화면을 끌어 둘러보세요' : '왼쪽 원을 끌거나 땅을 눌러 걸어가세요', 4200);
}
function hud() { const s = zoneAt(); let t = s < 0 ? '산책길' : ZONES[s].name; if (run) { const n = Object.keys(run.ans).length; t = `${s >= 0 && run.qs[s] ? (s < 5 ? s + 1 + '과목 ' : '') + (run.per - left(s).length) + '/' + run.per : '전체 ' + n + '/' + run.per * EXAMS[sel].subs.length}`; } if ($('#hz').textContent !== t) $('#hz').textContent = t; }
const zoneAt = () => ZONES.findIndex(q => Math.abs(P.x - q.cx) < 21 && P.z > Math.min(...q.rows) - 13 && P.z < Math.max(...q.rows) + 13);

/* ---------- 가까운 자리: 다가가면 문제가 놓이고, 멀어지면 치워진다 ---------- */
let act = null, recent = [], tick = 0;                // act = { p, q, phase, t, open }
const usable = p => (p.sign ? !run && sel === 'con' : EXAMS[sel].subs.includes(p.s)) && (!run || left(p.s).length > 0);
function next(s) { if (run) { const l = left(s).filter(id => id !== run.last); return BY[(l.length ? l : left(s))[0]]; } const l = POOL[s].filter(q => !recent.includes(q.id)); return draw(l, Object.fromEntries(POOL[s].filter(q => save.learn[q.id]).map(q => [q.id, 1]))); }
function around(dt) {
  if ((tick -= dt) > 0) return; tick = .25; hud();
  const D = p => Math.hypot(p.x - P.x, p.z - P.z); if (act && !act.open && D(act.p) > (act.p.sign ? 16 : 34)) leave();
  if (act?.open) return; let b = null, bd = 1e9; for (const p of T.places) { if (!usable(p) || p === act?.p) continue; const d = D(p) + (T0 - p.at < 45 ? 40 : 0); if (d < bd) { bd = d; b = p; } } const near = b && bd < (b.sign ? 13 : 27);
  if (near && (!act || act.done && bd < D(act.p) + 6 || bd + 5 < D(act.p))) { if (act) leave(); enter(b); }
}
function enter(p, q = next(p.s)) { if (!q) return; if (run) run.last = q.id; recent.push(q.id); if (recent.length > 40) recent.shift(); act = { p, q, step: 0, t: 0, open: false }; if (!p.sign) W.stage.open(q.scene, T0, p, q.plain); text(); }
function leave() { if (!act) return; act.p.at = act.done || act.seen ? T0 : act.p.at; if (act.open && W.mode === 'stage') { W.mode = 'play'; W.free = true; } W.stage.close(); act = null; H.talk = false; $('#pan').classList.add('off'); pads(); }
/* 공부 대사: 어 저건 뭐지 → 이건 이런 거야 → 대책은 */
const lines = q => [...(q.say ? [q.say] : []), ...q.study];
function text() {
  const { q, p, step } = act, l = lines(q); if (!run && !p.sign && step >= l.length - 2) W.stage.reveal(); $('#pan .h b').textContent = run ? `${p.s < 5 ? p.s + 1 + '과목 ' : ''}문제` : label(q.k); $('#pan .h span').textContent = often(q); $('#pan p').textContent = run ? (q.say || '이 주제의 문제가 기다리고 있어.') : l[step];
  $('#pmore').hidden = run || p.sign || act.open; $('#pnext').textContent = run ? '문제 풀기' : step < l.length - 1 ? '다음' : act.open ? '계속 걷기' : '알겠어'; fit();
}
const readT = s => 1.6 + s.length * .085;
function forward() {
  if (!act) return; if (run) return ask(); const l = lines(act.q); if (act.step < l.length - 1) { act.step++; act.t = 0; if (act.step === l.length - 2) { sound.tone(660, .4, .05, 'sine'); sound.tone(990, .5, .035, 'sine', .09); } text(); return; }
  if (!act.done) { act.done = true; if (!save.learn[act.q.id]) save.learn[act.q.id] = 1; keep(); } if (act.open) close(); else $('#pan').classList.add('off'); act.hide = true;
}
function look() { if (!act || act.p.sign) return; act.open = true; W.mode = 'stage'; W.free = false; W.goal = null; W.mv.x = W.mv.y = 0; W.me.play('idle'); act.t = 0; $('#toast').classList.remove('on'); text(); pads(); fit(); }
function close() { if (!act) return; act.open = false; W.mode = 'play'; W.free = true; idle = 9; act.p.at = T0; path = []; target = null; show(null); }
$('#pnext').onclick = forward; $('#pmore').onclick = look;

/* 입체 안내판: 자리 위에 떠서 보는 방향에 따라 기울어진다 */
const pv = V(0, 0, 0), pan = $('#pan'), slabE = $('#slab'), S = { x: 0, y: 0, k: 1, rx: 0, ry: 0 };
function panel(dt) {
  const sway = Math.sin(T0 * .22) * 9 + Math.sin(T0 * .6) * 1.5, tip = 4 + Math.sin(T0 * .5) * 1.8; if (sheet?.id === 'qc') slabE.style.transform = `rotateX(${tip.toFixed(2)}deg) rotateY(${(-sway).toFixed(2)}deg)`;
  if (!act || home || sheet || act.hide) { pan.classList.add('off'); H.talk = false; return; }
  const p = act.p, d = Math.hypot(P.x - p.x, P.z - p.z), w = innerWidth, h = innerHeight, reach = p.sign ? 13 : 14, on = act.open || d < reach; act.t += on ? dt : 0; if (!on) { pan.classList.add('off'); H.talk = false; return; }
  let x, y, k, rx, ry; const pw = pan.offsetWidth, ph = pan.offsetHeight;
  if (act.open) { x = w >= 900 ? w - 235 : w / 2; y = h - 20; k = 1; rx = tip; ry = -sway * 1.2; }
  else { const n = p.sign ? .1 : 2.2; pv.set(p.x + Math.sin(p.ry) * n, p.y + (p.sign ? 1.7 : 3), p.z + Math.cos(p.ry) * n); const cd = pv.distanceTo(ST.cam.position), a = Math.atan2(ST.cam.position.x - pv.x, ST.cam.position.z - pv.z) - p.ry; pv.project(ST.cam); if (pv.z > 1) { pan.classList.add('off'); return; } ry = -clamp(Math.atan2(Math.sin(a), Math.cos(a)) * 57.3 * .7, -34, 34); rx = clamp((ST.cam.position.y - p.y - 3) * -4, -14, 8) + 3; k = clamp(8.5 / cd, .66, 1); x = clamp((pv.x * .5 + .5) * w, pw * k * .5 + 8, w - pw * k * .5 - 8); y = clamp((-pv.y * .5 + .5) * h + 10, 118 + ph * k, h * .66); }
  if (pan.classList.contains('off')) { Object.assign(S, { x, y: y + 30, k: k * .8, rx, ry }); pan.classList.remove('off'); sound.tone(520, .16, .04, 'sine'); sound.tone(780, .2, .03, 'sine', .07); } const e = 1 - Math.exp(-dt * 6); S.x += (x - S.x) * e; S.y += (y - S.y) * e; S.k += (k - S.k) * e; S.rx += (rx - S.rx) * e; S.ry += (ry - S.ry) * e;
  pan.style.transform = `translate(${S.x.toFixed(1)}px,${S.y.toFixed(1)}px) translate(-50%,-100%) perspective(760px) rotateX(${S.rx.toFixed(2)}deg) rotateY(${S.ry.toFixed(2)}deg) scale(${S.k.toFixed(3)})`; H.talk = act.t < 1.9;
  const cur = run ? $('#pan p').textContent : lines(act.q)[act.step], tm = readT(cur); $('#pan .g').hidden = !!run; $('#pan .g i').style.width = Math.min(100, act.t / tm * 100) + '%'; act.seen = true; if (!run && act.t > tm && (save.auto || !act.open || act.step < lines(act.q).length - 1)) forward();
}

/* ---------- 자동 산책 ---------- */
let path = [], target = null, idle = 9, said = '';
$('#auto').onclick = () => { save.auto = !save.auto; keep(); path = []; target = null; W.goal = null; idle = 9; pads(); toast(save.auto ? '알아서 걸을게요. 쉬면서 보세요' : '직접 걸어 보세요'); };
let trail = [];                                      // 최근에 들른 구역. 숲길 표지 세 번이면 현장으로, 한 현장 다섯 번이면 다른 곳으로
function choose() {
  const near = f => T.places.filter(p => f(p) && usable(p) && T0 - p.at > 90).map(p => [Math.hypot(p.x - P.x, p.z - P.z) + (p === act?.p ? 60 : 0), p]).sort((a, b) => a[0] - b[0]), l = [...near(p => p.sign && !p.street).slice(0, 3), ...near(p => !p.sign).slice(0, 6), ...near(p => !p.sign && p.s !== trail.at(-1)).slice(0, 4)], key = p => p.sign ? 'park' : p.s, same = k => { let n = 0; for (let i = trail.length - 1; i >= 0 && trail[i] === k; i--) n++; return n; }; if (!l.length) { T.places.forEach(p => { p.at = Math.min(p.at, T0 - 60); }); return null; }
  const a = T.near(P.x, P.z); let b = null, bd = 1e9; for (const [, p] of l) { const r = T.route(a, p.node), n = same(key(p)), d = r.d * (1 + Math.random() * .3) + (n >= (p.sign ? 2 : 6) ? 260 : 0) + trail.slice(0, -n || undefined).filter(k => k === key(p)).length * 14; if (d < bd) { bd = d; b = { p, l: r.l }; } } if (b) trail = [...trail.slice(-9), key(b.p)]; if (b) b.l.unshift({ x: T.nodes[a].x, z: T.nodes[a].z, i: a }); return b;
}
function stroll(dt) {
  save.walk += W.walked; W.walked = 0; if (save.walk - save.paid >= 300) { save.paid = save.walk; save.bonus++; keep(); toast('300m를 걸었습니다. 풀이권 +1'); }
  const moving = Math.hypot(W.mv.x, W.mv.y) > .08 || W.dragging && !W.goal && idle < 3; if (moving) { idle = 0; path = []; target = null; } else idle += dt; W.hold = false; arrow();
  if (!save.auto || !W.free || sheet || act?.open || idle < 2.5) return;
  if (!target) { const c = choose(); if (!c) return; target = c.p; path = c.l; if (path.length > 1) { const [a, b] = path; if (Math.hypot(b.x - P.x, b.z - P.z) < Math.hypot(b.x - a.x, b.z - a.z) && !b.cross) path.shift(); } }
  const n = path[0]; if (n) { const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < .8) { path.shift(); return; } if (n.cross && !n.on) { const g = L.walk(n.cross); if (g < 8.4) { W.goal = null; W.hold = true; W.face += Math.atan2(Math.sin(Math.atan2(n.x - P.x, n.z - P.z) - W.face), Math.cos(Math.atan2(n.x - P.x, n.z - P.z) - W.face)) * Math.min(1, dt * 3); if (said !== 'x') { said = 'x'; toast('초록불을 기다리는 중', 6000); } return; } n.on = true; if (said === 'x') { said = ''; toast('초록불입니다. 건너가요', 1800); } } if (!W.goal || W.goal.n !== n) W.goal = Object.assign(V(n.x, 0, n.z), { n }); W.goal.v = n.cross ? 1.85 : act?.p.sign && !act.done && !act.hide ? 1.2 : 1.65; return; }
  const d = Math.hypot(target.sx - P.x, target.sz - P.z), here = act?.p === target; if (d > .5 && !W.arrived) { if (!W.goal) W.goal = Object.assign(V(target.sx, 0, target.sz), { v: 1.3 }); W.stay = 0; return; }
  W.goal = null; const f = Math.atan2(target.x - P.x, target.z - P.z); W.face += Math.atan2(Math.sin(f - W.face), Math.cos(f - W.face)) * Math.min(1, dt * 3); W.yaw += Math.atan2(Math.sin(f + Math.PI - W.yaw), Math.cos(f + Math.PI - W.yaw)) * Math.min(1, dt * 1.4); W.stay = (W.stay || 0) + dt; if (!here) { if (W.stay > 3) { target.at = T0; target = null; } return; }
  if (run) { if (W.stay > 1.6) ask(); } else if (!act.p.sign && !act.open && !act.done && W.stay > 1) look(); else if (act.done || W.stay > 40) { target.at = T0; act.p.at = T0; target = null; }
}
function arrow() { let b = null, bd = 1e9; if (target) b = target; else for (const p of T.places) { if (!usable(p) || T0 - p.at < 60) continue; const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < bd) { bd = d; b = p; } } $('#near').style.display = b ? '' : 'none'; if (!b) return; const a = Math.atan2(b.x - P.x, b.z - P.z) - W.yaw - Math.PI; $('#near svg').style.transform = `rotate(${(-a * 57.3).toFixed(0)}deg)`; const t = Math.round(Math.hypot(b.x - P.x, b.z - P.z)) + 'm'; if ($('#near em').textContent !== t) $('#near em').textContent = t; }

/* ---------- 문제 ---------- */
let cur = null;
function ask() {
  if (!act || cur) return; if (tickets() < 1) { save.auto = false; act.p.at = T0; quota('오늘 풀이권을 다 썼습니다. 300m를 걸을 때마다 하나씩 생깁니다.'); return; }
  const q = act.q, s = shuffle(q); act.open = true; W.mode = 'stage'; W.free = false; W.goal = null; W.mv.x = W.mv.y = 0; W.me.play('idle'); cur = { q, ...s }; $('#tag span').textContent = [NAMES[q.s], often(q)].filter(Boolean).join(' · '); $('#q').textContent = q.q; $('#why').hidden = true; $('#later').hidden = false; const o = $('#opts'); o.className = s.o.every(x => x.length < 11) ? 'pair' : '';
  o.replaceChildren(...s.o.map((t, k) => { const b = document.createElement('button'), n = document.createElement('i'), x = document.createElement('span'); n.textContent = k + 1; x.textContent = t; b.append(n, x); b.onclick = () => answer(k); return b; })); show('qc');
}
function answer(k) {
  if (!cur || cur.k !== undefined) return; cur.k = k; const { q, a } = cur, ok = k === a, o = $('#opts'); run.ans[q.id] = ok ? 1 : 0; save.seen[q.id] = ok ? 1 : 0; spend(); if (ok) save.gold++; keep(); hud(); W.stage.reveal(); o.classList.add('lock'); [...o.children].forEach((b, i) => { if (i === a) b.classList.add('right'); else if (i === k) b.classList.add('wrong'); });
  if (ok) sound.good(); else sound.tone(330, .5, .08, 'sine', 0, 250); $('#why').className = ok ? 'ok' : 'ng'; $('#why b').textContent = ok ? '정답입니다. 금 +1' : `괜찮아요. 정답은 ${a + 1}번입니다`; $('#why p').textContent = q.e; $('#why').hidden = false; $('#later').hidden = true; act.done = true; fit();
}
const resume = () => { cur = null; close(); leave(); };
$('#later').onclick = resume; $('#next').onclick = () => { if (cur?.k === undefined) return; const s = act.p.s; resume(); if (EXAMS[sel].subs.every(x => !left(x).length)) return finish(); if (!left(s).length) toast(`${s < 5 ? s + 1 + '과목을 ' : ''}다 풀었습니다. ${score(s)}점`); };
function finish() {
  const S = EXAMS[sel].subs, avg = Math.round(S.reduce((a, s) => a + score(s), 0) / S.length), low = S.filter(s => score(s) < CUT), win = !low.length && avg >= AVG, r = run; if (win && sel === 'con') save.pass = true; delete save.run[sel]; keep(); W.free = false; W.mode = 'win'; W.fp = false; W.me.play(win ? 'cheer' : 'idle', .3); if (win) sound.win(); L.woof();
  const miss = S.flatMap(s => r.qs[s].filter(id => !r.ans[id]).map(id => BY[id])), w = {}; miss.forEach(q => { w[label(q.k)] = (w[label(q.k)] || 0) + 1; });
  $('#res h2').textContent = win ? `합격, 평균 ${avg}점` : low.length && sel === 'con' ? `과락, 평균 ${avg}점` : `불합격, 평균 ${avg}점`; $('#res>p').textContent = (win ? '모든 과목이 합격선을 넘었습니다.' : low.length ? `${low.map(s => NAMES[s]).join(', ')}이(가) ${CUT}점에 못 미쳤습니다. 공부모드로 한 바퀴 더 걸어 보세요.` : `평균 ${AVG}점에 조금 모자랍니다.`) + (r.vs !== undefined ? ` 도전장 상대는 ${r.vs}점, ${avg > r.vs ? '이겼습니다.' : avg === r.vs ? '비겼습니다.' : '졌습니다.'}` : '');
  $('#bars').innerHTML = S.map(s => `<div class="${score(s) < CUT ? 'bad' : ''}"><span>${NAMES[s]}</span><s>${score(s)}점</s><u><i style="width:${score(s)}%"></i></u></div>`).join(''); $('#weak').textContent = miss.length ? '약한 주제: ' + Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]).join(', ') : ''; $('#weak').hidden = !miss.length; $('#duelr').hidden = !r.code; if (r.code) $('#duelc').textContent = `${r.code}-${avg}`;
  $('#rev').hidden = !miss.length; $('#rev').open = false; $('#rev summary').textContent = `틀린 문제 ${miss.length}개 다시 보기`; $('#rev ol').innerHTML = miss.map(q => `<li>${q.q}<strong>${q.o[q.a]}</strong>${q.e}</li>`).join(''); $('#r1').textContent = '공부하며 걷기'; $('#r1').onclick = () => { save.study = true; keep(); go(); }; $('#r2').textContent = '처음 화면으로'; $('#r2').onclick = toHome; show('res');
}

/* ---------- 꾸미기 ---------- */
const HAT = ['#ffffff', '#f2b705', '#e4572e', '#2b62b5', '#2f8f57', '#1d242c'], VEST = ['#e8f03a', '#ff7a1a', '#ff3f7a', '#2fc6a0', '#7a5af0', '#e9edf0'], SUIT = ['#1f4fa8', '#3a4048', '#5a3a22', '#26543a', '#6a1f2a', '#8a8f96'];
function dress() { const l = save.look, p = W.me.paint, set = (u, i, a) => { i < 0 ? u.value.setRGB(...(u === p.hat ? [1, 1, 1] : [0, 0, 0])) : u.value.set(a[i]); }; W.me.pick(l.char); set(p.hat, l.hat, HAT); set(p.vest, l.vest, VEST); set(p.suit, l.suit, SUIT); H.set(l.helper); }
function shop() { const l = save.look, row = (name, key, a) => `<h3>${name}<small>바꾸기 금 ${SHOP.color}</small></h3><div class="sw">${a.map((c, i) => `<button data-k="${key}" data-i="${i}" class="${l[key] === i ? 'on' : ''}" style="--c:${c}" aria-label="${name} ${i + 1}번 색"></button>`).join('')}</div>`, tri = (name, key, a, sel) => `<h3>${name}</h3><div class="tri">${a.map(([v, t, s]) => `<button data-k="${key}" data-i="${v}" class="${String(sel) === String(v) ? 'on' : ''}">${t}<small>${s}</small></button>`).join('')}</div>`, hl = k => save.own[k] || k === 'dok' ? '보유' : `금 ${SHOP.helper}`;
  $('#shopb').innerHTML = tri('캐릭터', 'char', [[0, '작업반장', '무료'], [1, '신호수', '무료'], [2, '안전관리자', '무료'], [3, '산책 언니', '무료'], [4, '산책 삼촌', '무료']], l.char) + tri('도우미', 'helper', [['dok', '도깨비', hl('dok')], ['hae', '해태', hl('hae')], ['dron', '드론', hl('dron')], ['none', '강아지만', '무료']], l.helper) + (l.char < 3 ? row('안전모', 'hat', HAT) + row('조끼', 'vest', VEST) + row('작업복', 'suit', SUIT) : ''); }
$('#shopb').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k, v = b.dataset.i, pay = c => { if (save.gold < c) { toast(`금이 ${c - save.gold} 부족합니다. 시험모드에서 맞히면 생깁니다`); return false; } save.gold -= c; sound.good(); return true; };
  if (k === 'char') save.look.char = +v; else if (k === 'helper') { if (v !== 'dok' && v !== 'none' && !save.own[v]) { if (!pay(SHOP.helper)) return; save.own[v] = 1; } save.look.helper = v; } else { if (save.look[k] === +v) return; if (!pay(SHOP.color)) return; save.look[k] = +v; } keep(); dress(); const t = $('#shop').scrollTop; shop(); $('#shop').scrollTop = t; };
$('#shopo').onclick = () => { sound.start(); W.warp(26, 24); W.mode = 'win'; W.yaw = 2.6; W.face = 3.1; W.me.root.rotation.y = 3.1; W.me.play('idle'); W.snap = true; shop(); show('shop'); }; $('#shopx').onclick = toHome;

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
cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.m += Math.abs(dx) + Math.abs(dy); if (p.j) return joy(e, p.c); const l = [...ptr.values()].filter(q => !q.j); if (l.length > 1) { const d = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y); if (pinch) zoom(pinch / d); pinch = d; return; } if (p.m < 6) return; W.dragging = true; if (home) W.orbit -= dx * .005; else if (W.mode === 'play') { W.yaw -= dx * .0058; W.pitch = clamp(W.pitch + dy * .004, W.fp ? -.8 : -.12, 1); } });
const zoom = k => { if (home) W.far = clamp((W.far || 1) * k, .5, 1.8); else W.dist = clamp(W.dist * k, 2.4, 9); };
function lift(e) { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); pinch = 0; if (p?.j) { W.mv.x = W.mv.y = 0; stick.style.transform = ''; } if (![...ptr.values()].some(q => !q.j)) W.dragging = false; return p; }
cv.addEventListener('pointercancel', lift); cv.addEventListener('wheel', e => zoom(1 + Math.sign(e.deltaY) * .1), { passive: true });
cv.addEventListener('pointerup', e => { const p = lift(e); if (!p || p.j || p.m > 10 || !W.free || home) return; const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), ST.cam); const g = W.aim(r.ray); if (g) { W.goal = Object.assign(g, { v: 2.1 }); W.stuck = 0; idle = -4; path = []; target = null; } });
const dn = new Set(); let kb = false;
function keys() { const f = (a, b) => (dn.has(a) || dn.has(b) ? 1 : 0), x = f('KeyD', 'ArrowRight') - f('KeyA', 'ArrowLeft'), y = f('KeyS', 'ArrowDown') - f('KeyW', 'ArrowUp'); if (x || y) { W.mv.x = x; W.mv.y = y; kb = true; } else if (kb) { W.mv.x = W.mv.y = 0; kb = false; } }
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; dn.add(e.code); const k = '1234'.indexOf(e.key); if (k >= 0 && cur) answer(k); if (e.key === 'Enter' && document.activeElement === document.body) { if (cur) $('#next').click(); else if (act && !act.hide) forward(); } if (e.code.startsWith('Arrow') && W.free) e.preventDefault(); });
addEventListener('keyup', e => dn.delete(e.code)); addEventListener('blur', () => dn.clear());
$('#fpb').onclick = () => { save.fp = !save.fp; keep(); W.fp = save.fp; W.pitch = .16; W.snap = true; $('#fpb').textContent = save.fp ? '3인칭' : '1인칭'; };
$('#snd').onclick = e => { sound.start(); sound.mute(sound.on); e.currentTarget.classList.toggle('off', !sound.on); };
$('#qual').onclick = () => { const o = ['자동', '높음', '보통', '낮음'], k = (o.indexOf($('#qual').textContent.slice(3)) + 1) % 4; $('#qual').textContent = '화질 ' + o[k]; ST.auto = !k; ST.quality(k ? 3 - k : ST.max); };

/* ---------- 시작 ---------- */
$('#ltxt').textContent = '아침 공기를 채우는 중'; $('#fpb').textContent = save.fp ? '3인칭' : '1인칭'; dress(); await ST.r.compileAsync(W.scene, ST.cam); toHome(); W.snap = true; Object.assign(ST.shift, ST.focus);
self.__g = { ST, W, U, L, T, POOL, BY, advance, start: go, ask, answer, look, forward, enter, enterQ: enter, leave, toHome, save, set auto(v) { save.auto = v; }, get act() { return act; }, get run() { return run; }, get cur() { return cur; }, get target() { return target; }, set sel(v) { sel = v; } };
ST.r.setAnimationLoop(frame); $('#load')?.classList.add('off'); setTimeout(() => { $('#load')?.remove(); ready = true; }, 900);
