// 과락대왕전: 대왕이 물건을 던지면 시간압축 장치가 켜지고, 날아오는 동안 문제를 푼다.
// 맞히면 물건이 되감겨 대왕을 때리고, 틀리거나 늦으면 나에게 유효타로 들어온다.
import { calm } from './fx.js';
const BOSS_HP = 6, MY_HP = 5, SEC = 30, HOLD = .02;
export function makeFight(c) {
  const { W, C, ST, P, V, $, sound, save, SUB, tween, wait, uni } = c, B = C.boss; let hp, my, id = 0, q, cur, clock = 0, asking = false, bag = [], wave = [], nextRes = null;
  const F = { on: false,
    async start() {
      const me = ++id, run = c.run, live = () => me === id; F.on = true; W.free = false; W.mode = 'boss'; W.fp = c.fpOn(); W.stage.close(); C.ride(false); hp = BOSS_HP; my = MY_HP + (run.demo ? 0 : Math.min(2, save.life)); W.warp(0, 17); W.yaw = 0; W.face = Math.PI; W.me.root.rotation.y = Math.PI; W.me.root.position.copy(W.pos); W.snap = true; W.me.play('nervous', .1); W.clear(); W.hole(0, 4, 44); W.refresh(); W.aimX = 0; W.aimY = 1.5; hud(); c.show(null);
      bag = SUB.slice(0, 5).flatMap((S, s) => S.qs.map((x, i) => [s, i])).map(k => [k, (save.seen[k.join('-')] === 0 ? 0 : 1) + Math.random()]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
      /* 등장: 땅이 갈라지고 솟아오른다 */
      const y = W.ground(0, -10, 2); B.root.position.set(0, y - 17, -10); B.root.rotation.y = 0; C.showBoss(true); C.ores.forEach(o => { o.g.visible = false; }); B.hurt = B.wind = 0; B.root.scale.setScalar(1); const k = W.crack; k.visible = true; k.position.set(0, y + .05, -10); sound.wind(.5); sound.roar(); W.debris.forEach((d, i) => { d.visible = true; const a = i * 2.4; d.position.set(Math.sin(a) * (2 + i % 4), y, -10 + Math.cos(a) * (2 + i % 4)); d.v.set(Math.sin(a) * 3, 7 + i % 6, Math.cos(a) * 3); }); B.a.play('angry', .1);
      await tween(3, t => { k.scale.setScalar(.4 + t * 2.4); B.root.position.y = y - 17 * (1 - t); W.shake = calm ? 0 : .3 * (1 - t) + .05; W.aimY = 1.5 + 6 * t; }); if (!live()) return; W.debris.forEach(d => d.visible = false); c.toast('과락대왕', 2600); B.a.play('laugh', .3); await wait(1.4); if (!live()) return;
      await c.say(c.STORY.boss, '덤벼라'); if (!live()) return; W.me.play('idle', .3);
      while (live() && hp > 0 && my > 0) { await round(live); if (!live()) return; }
      time(false); if (hp <= 0) { await fall(live); if (live()) { F.on = false; hudOff(); c.cleared(); } } else { await lose(live); }
    },
    stop() { if (!F.on && !B.root.visible) return; id++; F.on = false; asking = false; time(false); C.showBoss(false); C.shots.forEach(s => s.visible = false); C.bubble.visible = false; hudOff(); W.aimY = undefined; },
    answer(k) { if (asking) judge(k); },
    next() { const r = nextRes; nextRes = null; if (r) { c.show(null); r(); } },
    step(dt, raw) {
      if (!F.on) return; for (const s of wave) if (s.fly) { s.u = Math.min(s.cap, s.u + dt / 1.9); s.position.lerpVectors(s.from, s.to, s.u); s.position.y += Math.sin(Math.PI * s.u) * 2.6; }
      if (asking) { const o = Math.ceil(clock); clock -= raw; if (Math.ceil(clock) !== o) sound.tick(); $('#clock i').style.width = Math.max(0, clock / SEC * 100) + '%'; $('#clock span').textContent = Math.max(0, Math.ceil(clock)); if (clock <= 0) judge(-1); }
    } };
  function hud() { $('#bossh').hidden = false; $('#bhp').innerHTML = Array.from({ length: BOSS_HP }, (_, i) => `<i class="${i < hp ? '' : 'cut'}"></i>`).join(''); $('#mhp').innerHTML = Array.from({ length: Math.max(my, MY_HP) }, (_, i) => `<i class="${i < my ? '' : 'cut'}"></i>`).join(''); c.pads(); }
  const hudOff = () => { $('#bossh').hidden = true; $('#clock').hidden = true; };
  function time(on) { if (on) { sound.slow(); C.bubble.visible = true; tween(.7, t => { C.bubble.scale.setScalar(.5 + t * 34); C.bubble.material.uniforms.a.value = 1.6 * (1 - t); }, t => 1 - (1 - t) ** 3, true).then(() => { C.bubble.visible = false; }); uni('chill', 1, .5, true); ST.u.ca.value = .02; uni('ca', .003, .7, true); c.base(HOLD); } else { c.base(1); uni('chill', 0, .35, true); uni('ca', 0, .3, true); } }
  /* 한 차례: 물건 셋을 들어 올려 던진다 */
  async function round(live) {
    const h = B.root.position, n = Math.min(3, Math.max(1, hp)); wave = C.shots.slice(0, n); B.a.play('cheer', .3, 1.5); sound.hit(200, 1.2, 2);
    wave.forEach((s, i) => { s.visible = true; s.fly = false; s.ring.visible = false; s.g0 = V((i - (n - 1) / 2) * 5, h.y - 1.5, h.z + 3); s.from.set((i - (n - 1) / 2) * 3.4, h.y + 16.5 + (i === 1 ? 1.4 : 0), h.z + 1.5); s.to.set((i - (n - 1) / 2) * .8, P.y + 1.2, P.z - .8); s.position.copy(s.g0); });
    await tween(1.5, t => { wave.forEach(s => s.position.lerpVectors(s.g0, s.from, t)); B.wind = -.16 * t; W.shake = .05; W.aimY = 7.5 + 1.8 * t; }); if (!live()) return; sound.roar(); B.a.play('angry', .12, 1.6);
    await tween(.28, t => { B.wind = -.16 + .46 * t; }); if (!live()) return; wave.forEach((s, i) => { s.fly = true; s.u = -i * .075; s.cap = .9; s.ring.visible = true; }); tween(.8, t => { B.wind = .3 * (1 - t); }); sound.wind(.9);
    await wait(.86); if (!live()) return; time(true); sound.wind(.1); await wait(.9, true); if (!live()) return;
    for (const s of [...wave]) {
      if (my <= 0 || hp <= 0) break; cur = s; wave.forEach(x => x.ring.scale.setScalar(x === s ? 2.3 : .01)); W.aimX = s.position.x * .4; q = null; if (!bag.length) break; const [a, b] = bag.shift(); q = SUB[a].qs[b]; q.key = a + '-' + b; c.card(q, judge); $('#later').hidden = true; $('#clock').hidden = false; clock = SEC; asking = true; c.show('qc');
      const ok = await new Promise(r => { F.res = r; }); if (!live()) return; $('#clock').hidden = true; c.show(null);
      if (ok) { sound.rewind(); const u0 = s.u; s.fly = false; const from = s.position.clone(), to = V(0, h.y + 11, h.z + 2); await tween(.62, t => { s.position.lerpVectors(from, to, t); s.position.y += Math.sin(Math.PI * t) * 1.5; ST.u.ca.value = .02 * t; }, t => t * t, true); if (!live()) return; s.visible = false; hp--; B.hurt = 1; B.a.play('nervous', .1, 2); W.sparks.emit(to, 150, { speed: 9, up: 1.4, life: 1.6, spread: 1.6 }); sound.thud(); sound.crack(); W.shake = .35; ST.u.ca.value = .02; uni('ca', .003, .5, true); hud(); }
      else { c.base(1); s.fly = false; const from = s.position.clone(), to = V(P.x, P.y + 1.1, P.z - .4); await tween(.34, t => { s.position.lerpVectors(from, to, t); }, t => t * t, true); if (!live()) return; s.visible = false; my--; W.sparks.emit(to, 120, { speed: 6, up: 1.8, life: 1.2, spread: 1, col: [2.4, 1.6, 1] }); sound.thud(); sound.crack(); W.shake = .7; ST.u.red.value = .75; uni('red', 0, .8, true); ST.u.ca.value = .04; uni('ca', .003, .7, true); W.me.play('nervous', .05, 2); tween(.7, t => { W.me.tilt.rotation.x = -.7 * Math.sin(Math.PI * t); }, t => t, true); C.boss.a.play('laugh', .2); hud(); await wait(.35, true); if (!live()) return; if (my > 0) c.base(HOLD); }
      await wait(.45, true); if (!live()) return; c.mark(q, F.k, ok, ok ? '정답! 되감아 맞혔습니다' : F.k < 0 ? `시간이 다 됐습니다. 정답은 ${q.a + 1}번` : `유효타를 맞았습니다. 정답은 ${q.a + 1}번`); c.show('qc'); await new Promise(r => { nextRes = r; }); if (!live()) return;
    }
    wave.forEach(s => { s.visible = false; s.fly = false; }); wave = []; W.aimX = 0; time(false); if (hp > 0 && my > 0) { W.me.play('idle', .3); B.a.play('laugh', .3); await tween(1.1, t => { W.aimY = 9.3 - 1.8 * t; }); }
  }
  function judge(k) { if (!asking) return; asking = false; F.k = k; const ok = k === q.a; if (!c.run.demo) { save.seen[q.key] = ok ? 1 : 0; c.keep(); } $('#o' + k)?.classList.add('pick'); sound.hit(1200, .06, .5); setTimeout(() => F.res(ok), 260); }
  async function fall(live) { W.aimY = 6; B.a.play('nervous', .1, .7); sound.roar(); const y = B.root.position.y; for (let i = 0; i < 5; i++) { W.sparks.emit(V((Math.random() - .5) * 4, y + 3 + Math.random() * 8, -9), 60, { speed: 7, up: 1.6, life: 1.6, spread: 2 }); sound.crack(); W.shake = .3; await wait(.3); if (!live()) return; }
    W.debris.forEach((d, i) => { d.visible = true; const a = i * 2.4; d.position.set(Math.sin(a) * 2, y + 1 + (i % 10), -10 + Math.cos(a) * 2); d.v.set(Math.sin(a) * 6, 4 + i % 5, Math.cos(a) * 6); }); ST.u.white.value = .85; uni('white', 0, 1.4); sound.thud(); await tween(1.7, t => { B.root.position.y = y - 17 * t; B.wind = .9 * t; W.shake = .3 * (1 - t); }, t => t * t); if (!live()) return; C.showBoss(false); W.crack.visible = false; W.debris.forEach(d => d.visible = false); W.aimY = undefined; }
  async function lose(live) { W.me.play('nervous', .1, .6); B.a.play('laugh', .2); uni('red', .55, 1); tween(1, t => { W.me.tilt.rotation.x = -1.4 * t; W.me.tilt.position.y = .15 * t; }); await wait(2.4); if (!live()) return; F.on = false; hudOff();
    c.result({ die: true, title: '대왕에게 졌습니다', text: '유효타를 모두 맞았습니다. 틀린 문항이 다음 대왕전에 먼저 나옵니다. 과목 합격 기록은 남아 있습니다.', a: ['다시 겨루기', () => { c.normal(); c.down(); F.start(); }], b: ['지도로 나가기', () => { const r = c.run; if (r.demo) c.setRun(null); c.normal(); C.showBoss(false); $('#mapb').click(); }] }); }
  return F;
}
