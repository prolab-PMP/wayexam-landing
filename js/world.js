// 걷는 사람과 카메라. 마을은 town.js, 살아 움직이는 것들은 life.js
import { THREE, SUN, sky, boxes, slab, Sparks, dust, file, loads, sound, calm } from './fx.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as Skel from 'three/addons/utils/SkeletonUtils.js';
import { buildTown, height, EDGE } from './town.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), { clamp } = THREE.MathUtils;
export const START = V(9.5, 0, 24);

export async function buildWorld(env, U) {
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = .95; scene.add(sky(U.air.value));
  const key = new THREE.DirectionalLight(0xfff0d8, 4.3), off = SUN.clone().multiplyScalar(60); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { near: 1, far: 190 }); key.shadow.bias = -.0004; key.shadow.normalBias = .05; scene.add(key, key.target);
  const frame = n => { if (key.n === n) return; key.n = n; Object.assign(key.shadow.camera, { left: -n, right: n, top: n, bottom: -n }); key.shadow.camera.updateProjectionMatrix(); };
  const T = buildTown(scene, U), { solids, ground } = T;

  /* 모델 */
  const gl = new GLTFLoader(loads), G = {}; await Promise.all(['worker', 'worker2', 'worker3', 'p_w', 'p_m', 'p_g', 'p_b', 'ext', 'cement', 'barrel', 'weldcart', 'flood', 'bench', 'lamp', 'shrub'].map(async n => { G[n] = await gl.loadAsync(file(n + '.glb')); }));
  const place = (n, x, z, ry, s = 1, dy = 0, hit = 0) => { const o = G[n].scene.clone(); o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); o.position.set(x, ground(x, z) + dy, z); o.rotation.y = ry; o.scale.setScalar(s); scene.add(o); if (hit) solids.push(['round', x, z, hit]); return o; };
  const many = (n, l, shadow = true) => { const src = G[n].scene; src.updateMatrixWorld(true); src.traverse(m => { if (!m.isMesh) return; const o = new THREE.InstancedMesh(m.geometry, m.material, l.length), q = new THREE.Matrix4(), e = new THREE.Object3D(); l.forEach(([x, y, z, s, ry], i) => { e.position.set(x, y, z); e.rotation.y = ry; e.scale.setScalar(s); e.updateMatrix(); o.setMatrixAt(i, q.multiplyMatrices(e.matrix, m.matrixWorld)); }); o.castShadow = shadow; o.receiveShadow = true; o.computeBoundingSphere(); scene.add(o); }); };
  { const lp = [], sb = [...T.hedge.map(h => [h[0], 0, h[2], .9, h[6]]), ...T.pots.map((p, i) => [p[0], p[1], p[2], .7, i])], bn = []; for (const s of [-1, 1]) for (let q = 22.7; q < 118; q += 23) for (const e of [-1, 1]) { lp.push([s * 4.75, .12, e * q, 1, s > 0 ? Math.PI / 2 : -Math.PI / 2], [e * q, .12, s * 4.75, 1, s > 0 ? 0 : Math.PI]); }
    many('lamp', lp); for (const l of lp) solids.push(['round', l[0], l[2], .15]);
    for (const k of [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32]) { const n = T.nodes[T.N['p' + k]], m = T.nodes[T.N['p' + (k + 1)] ?? T.N.p1], dx = m.x - n.x, dz = m.z - n.z, d = Math.hypot(dx, dz), s = k % 2 ? 1 : -1, x = n.x - dz / d * 2.6 * s, z = n.z + dx / d * 2.6 * s; if (T.places.some(p => p.sign && Math.hypot(p.x - x, p.z - z) < 1.6)) continue; bn.push([x, height(x, z), z, 1, Math.atan2(n.x - x, n.z - z)]); solids.push(['round', x, z, .75]); }
    for (const [x, z, r] of [[34, 41, .8], [48, 41, -.8], [-31, 36, 1.57], [-31, 80, 1.57], [-31, -80, 1.57], [16, 11.6, 0]]) { bn.push([x, height(x, z), z, 1, r]); solids.push(['round', x, z, .75]); } many('bench', bn); U.benches = bn;
    for (let i = 0; i < 60; i++) { const a = i * 2.4, d = 20 + i * 1.6, x = 14 + (Math.sin(a * 3) * .5 + .5) * 100, z = 14 + (Math.cos(a * 1.7) * .5 + .5) * 100; if (T.pathD(x, z) > 2 && Math.hypot(x - 76, z - 78) > 14 && Math.hypot(x - 41, z - 48) > 9.5) sb.push([x, height(x, z), z, .8 + (i % 5) * .12, a]); } many('shrub', sb); }
  for (const [x, z, k] of [[14.5, -38, 5], [-74, -62, 6], [-116, -90, 6]]) for (let i = 0; i < k; i++) place('cement', x + (i % 2) * .55, z, i * 1.6, 1, (i >> 1) * .14);
  for (const [x, z] of [[13.5, -53], [14.3, -52.6], [70, -14], [-116, -48], [62, -100]]) place('barrel', x, z, x, .95, 0, .35);
  for (const [x, z, r] of [[24.5, -18, .6], [106, -92, -.6], [-73, -30, -1.2]]) place('flood', x, z, r, 1, 0, .5); place('weldcart', 101, -92, .8, 1, 0, .5);

  /* 사람 */
  const sk = G.worker.scene, prep = s => s.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } }); for (const n of ['worker', 'worker2', 'worker3', 'p_w', 'p_m', 'p_g', 'p_b']) prep(G[n].scene);
  const clip = {}; G.worker.animations.forEach(a => clip[a.name] = a);
  const hip = s => { let y = 0; s.traverse(o => { if (/^Bip0[12]$/.test(o.name)) y = o.position.y; }); return y; }, hw = hip(sk), kid = {}; for (const n of ['p_g', 'p_b']) { const k = hip(G[n].scene) / hw; kid[n] = {}; for (const c in clip) { const a = clip[c].clone(); a.tracks.forEach(t => { t.name = t.name.replace('Bip01', 'Bip02'); if (/Bip02\.position/.test(t.name)) t.values = t.values.map(v => v * k); }); kid[n][c] = a; } }
  const actor = skin => { const n = typeof skin === 'string' ? skin : skin ? 'worker' + (skin + 1) : 'worker', o = Skel.clone(G[n].scene), root = new THREE.Group(), tilt = new THREE.Group(); tilt.add(o); root.add(tilt); scene.add(root); const mx = new THREE.AnimationMixer(o), act = {}, src = kid[n] || clip; for (const k in src) act[k] = mx.clipAction(src[k]); let cur;
    return { root, tilt, o, mx, play(n, fade = .22, sp = 1) { const a = act[n]; a.timeScale = sp; if (cur === a) return; a.reset(); if (!/walk|run/.test(n)) a.setLoop(THREE.LoopPingPong, Infinity); a.play(); if (cur) a.crossFadeFrom(cur, fade); cur = a; } }; };
  const LOOK = [0, 1, 2, 'p_w', 'p_m'], cast = LOOK.map(i => { const a = actor(i); a.play('idle'); return a; }), me = { root: new THREE.Group(), tilt: new THREE.Group(), i: 0, play: (...a) => cast[me.i].play(...a), mx: { update: d => cast[me.i].mx.update(d) } };
  const paint = { vest: { value: new THREE.Color(0, 0, 0) }, suit: { value: new THREE.Color(0, 0, 0) }, hat: { value: new THREE.Color(1, 1, 1) } }; me.paint = paint; me.root.add(me.tilt); scene.add(me.root);
  cast.forEach((a, i) => { scene.remove(a.root); me.tilt.add(a.o); a.o.visible = !i; if (i > 2) return; a.o.traverse(m => { if (!m.isMesh) return; const nm = m.material.name; m.material = m.material.clone(); m.material.name = nm; const hat = /helmet/.test(nm); if (/head/.test(nm)) return; m.material.customProgramCacheKey = () => hat ? 'hat' : 'cloth'; m.material.onBeforeCompile = s => { Object.assign(s.uniforms, paint); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 vest, suit, hat;').replace('#include <map_fragment>', '#include <map_fragment>\n' + (hat ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33)))*hat*1.15, step(.01, 3. - dot(hat, vec3(1.))));' : `{ vec3 q = diffuseColor.rgb; float mx = max(q.r, max(q.g, q.b)), mn = min(q.r, min(q.g, q.b)), sa = (mx-mn)/max(mx,.001);
        float y = smoothstep(.72,.88,sa) * step(q.b*3., q.r) * smoothstep(.2,.4,mx), b = smoothstep(.45,.65,sa) * step(q.r*1.5, q.b);
        if (dot(vest, vec3(1.)) > .001) diffuseColor.rgb = mix(diffuseColor.rgb, vest*mx*1.25, y); if (dot(suit, vec3(1.)) > .001) diffuseColor.rgb = mix(diffuseColor.rgb, suit*mx*2.2, b); }`)); }; }); });
  me.pick = i => { me.i = i; cast.forEach((a, k) => { a.o.visible = k === i; }); };
  const rockG = new THREE.IcosahedronGeometry(1, 1); { const p = rockG.attributes.position; for (let i = 0; i < p.count; i++) { const k = .75 + (Math.sin(p.getX(i) * 7 + 1) * Math.cos(p.getY(i) * 6 + p.getZ(i) * 5) * .5 + .5) * .5; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } rockG.computeVertexNormals(); }
  const sparks = new Sparks(320), motes = dust(240); scene.add(sparks.o, motes);

  const W = { scene, glow: new THREE.Scene(), key, T, G, me, sparks, solids, ground, places: T.places, kit: { M: T.M, G, actor, rockG, slab, solids }, fp: false, stage: null, extra: null,
    pos: V(START.x, 0, START.z), vy: 0, yaw: 0, pitch: .16, dist: 4.4, face: Math.PI, mv: { x: 0, y: 0 }, goal: null, stuck: 0, free: false, mode: 'over', cam: V(0, 60, 90), look: V(0, 0, 0), shake: 0, foot: 0, orbit: .6, walked: 0, snap: true, pace: 1.5,
    collide(p, r = .3) { for (const s of solids) { if (s[0] === 'round') { const x = p.x - s[1], z = p.z - s[2], n = Math.hypot(x, z), R = r + s[3]; if (n < R && n > 1e-4) { p.x = s[1] + x / n * R; p.z = s[2] + z / n * R; } continue; }
        if (p.y + 1.7 < s[4] || p.y + .45 > s[5]) continue; const x = clamp(p.x, s[0], s[1]), z = clamp(p.z, s[2], s[3]), dx = p.x - x, dz = p.z - z, n = Math.hypot(dx, dz); if (n >= r) continue; if (n > 1e-4) { p.x = x + dx / n * r; p.z = z + dz / n * r; } else { const e = [p.x - s[0], s[1] - p.x, p.z - s[2], s[3] - p.z], k = e.indexOf(Math.min(...e)); if (k === 0) p.x = s[0] - r; else if (k === 1) p.x = s[1] + r; else if (k === 2) p.z = s[2] - r; else p.z = s[3] + r; } } p.x = clamp(p.x, -EDGE, EDGE); p.z = clamp(p.z, -EDGE, EDGE); },
    warp(x, z) { W.pos.set(x, ground(x, z), z); W.goal = null; me.root.position.copy(W.pos); },
    aim(ray) { const p = V(0, 0, 0); for (let t = 1; t < 90; t += t < 30 ? .25 : 1) { ray.at(t, p); const g = ground(p.x, p.z, p.y + .1); if (p.y <= g + .02) return p.clone().setY(g); } return null; },
    step(dt, cam, t, fov, raw = dt) {
      const p = W.pos; let vx = 0, vz = 0; W.vel = 0;
      if (W.free) { const m = Math.hypot(W.mv.x, W.mv.y);
        if (m > .08) { W.goal = null; const s = Math.sin(W.yaw), c = Math.cos(W.yaw), k = 2.7 * Math.min(1, m) / m; vx = (W.mv.x * c + W.mv.y * s) * k; vz = (-W.mv.x * s + W.mv.y * c) * k; }
        else if (W.goal && !W.hold) { const dx = W.goal.x - p.x, dz = W.goal.z - p.z, d = Math.hypot(dx, dz); if (d < .3 || W.stuck > 1.2) { W.goal = null; W.stuck = 0; } else { const k = Math.min(W.goal.v || 2.1, d * 2 + .6) / d; vx = dx * k; vz = dz * k; } }
        if (!W.svx) W.svx = W.svz = 0; const e = Math.min(1, dt * 7); W.svx += (vx - W.svx) * e; W.svz += (vz - W.svz) * e; vx = W.svx; vz = W.svz; const v = Math.hypot(vx, vz), ox = p.x, oz = p.z;
        if (v > .12 && dt) { p.x += vx * dt; p.z += vz * dt; W.collide(p); const want = Math.atan2(vx, vz), d = Math.atan2(Math.sin(want - W.face), Math.cos(want - W.face)); W.face += d * Math.min(1, dt * 7); const real = Math.hypot(p.x - ox, p.z - oz) / dt; W.vel = real; W.walked += real * dt; W.stuck = W.goal && real < v * .25 ? W.stuck + dt : 0; me.play('walk', .3, v / 1.4); W.foot += real * dt; if (W.foot > .75) { W.foot = 0; sound.step(); }
          if (!W.dragging && !(W.fp && !W.goal)) { const back = Math.atan2(-vx, -vz), e = Math.atan2(Math.sin(back - W.yaw), Math.cos(back - W.yaw)); if (Math.abs(e) < 2.6 || W.goal) W.yaw += e * dt * (W.goal ? 1.1 : .8); } } else me.play('idle', .35);
        const g = ground(p.x, p.z, p.y); p.y += (g - p.y) * Math.min(1, dt * 12); me.root.position.copy(p); me.root.rotation.y = W.face; }
      me.mx.update(dt); T.jibs[0].rotation.y = .6 + Math.sin(t * .04) * .5; T.jibs[1].rotation.y = 2.6 + Math.sin(t * .05 + 2) * .3; motes.material.uniforms.t.value = U.t.value = t; W.camQ = cam.quaternion; W.fovNow = fov.h; W.extra?.(dt, t, raw); sparks.step(dt);
      /* 카메라 */
      const c = V(0, 0, 0), l = V(0, 0, 0), a = me.root.position; let k = 6;
      if (W.mode === 'over') { W.orbit += dt * .02; const D = W.far || 1; c.set(Math.sin(W.orbit) * 88 * D, 46 * D, Math.cos(W.orbit) * 88 * D); l.set(0, 2, 0); fov.h = 27; fov.v = 25; k = 1.7; frame(100); }
      else if (W.mode === 'stage') { const v = W.stage.view(t); c.copy(v.c); l.copy(v.l); fov.h = fov.v = v.f; k = 2.6; frame(Math.max(16, v.s || 14)); }
      else if (W.mode === 'win') { const q = W.yaw + .9 + Math.sin(t * .25) * .5; c.set(a.x + Math.sin(q) * 3.8, a.y + 1.5, a.z + Math.cos(q) * 3.8); l.set(a.x, a.y + 1.1, a.z); fov.h = 20; fov.v = 20; k = 2.4; frame(26); }
      else if (W.fp) { const b = W.vel > .3 ? Math.sin(W.foot * 8.4) * .02 : 0, y = -(W.pitch - .16); c.set(a.x, a.y + 1.62 + b, a.z); l.set(c.x - Math.sin(W.yaw) * Math.cos(y), c.y + Math.sin(y), c.z - Math.cos(W.yaw) * Math.cos(y)); fov.h = 31; fov.v = 34; k = 90; frame(30); }
      else { const d = W.dist, pt = W.pitch; l.set(a.x, a.y + 1.4, a.z); let e = d; const dir = V(Math.sin(W.yaw) * Math.cos(pt), Math.sin(pt), Math.cos(W.yaw) * Math.cos(pt)); for (let s = .6; s < d; s += .25) { c.copy(l).addScaledVector(dir, s); if (solids.some(b => b[0] !== 'round' && c.x > b[0] - .12 && c.x < b[1] + .12 && c.z > b[2] - .12 && c.z < b[3] + .12 && c.y > b[4] && c.y < b[5])) { e = Math.max(.9, s - .3); break; } } c.copy(l).addScaledVector(dir, e); c.y = Math.max(c.y, ground(c.x, c.z) + .35); fov.h = 27; fov.v = 27; k = 7; frame(30); }
      me.root.visible = !(W.fp && W.mode === 'play') && W.mode !== 'stage'; const e = W.snap ? 1 : 1 - Math.exp(-raw * k); W.snap = false; W.cam.lerp(c, e); W.look.lerp(l, W.fp && W.mode === 'play' ? 1 : e); cam.position.copy(W.cam); if (W.shake > .001 && !calm) cam.position.y += (Math.random() - .5) * W.shake; W.shake *= Math.exp(-raw * 4.5); cam.lookAt(W.look);
      const kt = W.mode === 'over' ? V(0, 0, 0) : W.mode === 'stage' ? W.stage.at : V(a.x - Math.sin(W.yaw) * 9, a.y, a.z - Math.cos(W.yaw) * 9), q = key.n / 1024; kt.x = Math.round(kt.x / q) * q; kt.z = Math.round(kt.z / q) * q; key.target.position.copy(kt); key.position.copy(kt).addScaledVector(off, W.mode === 'over' ? 2 : 1);
    } };
  return W;
}
