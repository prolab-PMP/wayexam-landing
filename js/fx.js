// 렌더러, 후처리, 안개, 하늘, 입자, 소리: 지도와 게임이 함께 쓰는 부분
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const SUN = new THREE.Vector3(.46, .72, -.52).normalize();   // 보이는 해의 방향
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const f = n => n.toFixed(4);

/* ---------- 공기 색: 해 쪽은 노을빛으로 물든다 ---------- */
const FOG_COLOR = `uniform vec3 sunD;
vec3 airColor(vec3 dir, vec3 base){
  float s = max(dot(dir, sunD), 0.);
  return base * (1. + .22*s) + vec3(.9,.72,.5) * (.10*pow(s,6.));
}`;

/* 볼류메트릭 안개: 깊이를 읽어 광선을 따라 안개를 쌓는다. 걷힌 자리는 mask가 뚫어 준다. */
export const SPAN = 420;                             // mask가 덮는 넓이(m)
class FogPass extends Pass {
  constructor(cam, U, steps, scale) {
    super(); this.cam = cam; this.U = U; this.k = scale; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,1.,1.); }';
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, 
      uniforms: { ...U, sunD: { value: SUN }, inv: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() } }, vertexShader: vs,
      fragmentShader: `uniform sampler2D depth; uniform mat4 inv; uniform vec3 eye, air; uniform float thick; varying vec2 vUv; ${FOG_COLOR}
void main(){                                         // 먼 곳이 하늘색으로 옅어지는 공기 원근. 낮은 곳일수록 짙다
  float z = texture2D(depth, vUv).r; vec4 q = inv * vec4(vUv*2.-1., z*2.-1., 1.); vec3 v = q.xyz/q.w - eye; float len = length(v); vec3 d = v/len; float T = 1.; vec3 C = vec3(0.);
  if (z < .99999) { float h = .022, y = max(eye.y, 0.), k = d.y*h; float a = exp(-y*h) * (abs(k*len) < .001 ? len : (1.-exp(-k*len))/k); T = exp(-max(a - 14., 0.) * thick); C = airColor(d, air) * (1.-T); }
  gl_FragColor = vec4(clamp(C,0.,60.), clamp(T,0.,1.)); }` });
    this.c = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: this.rt.texture }, depth: U.depth2 = { value: null }, inv: this.m.uniforms.inv, eye: this.m.uniforms.eye, air: U.air, wet: U.wet, white: U.white, viv: U.vivid, nz: U.noise, sunD: { value: SUN }, t: U.t }, vertexShader: vs,
      fragmentShader: FOG_COLOR + `
uniform sampler2D a,b,depth,nz; uniform mat4 inv; uniform vec3 eye, air; uniform float wet, white, t, viv; varying vec2 vUv;
void main(){ vec4 f = texture2D(b,vUv); vec3 c = texture2D(a,vUv).rgb; if (!(dot(c,vec3(1.)) >= 0. && dot(c,vec3(1.)) < 3000.)) c = vec3(0.);
  float pk = 1.; { float z = texture2D(depth, vUv).r; if (z < .99999) { vec4 q = inv * vec4(vUv*2.-1., z*2.-1., 1.); vec3 p = q.xyz/q.w; float d = length(p - eye); pk = smoothstep(6., 26., d) * .9; if (viv > .02) { float n = texture2D(nz, (p.xz + p.y*.6)*.0042 + t*vec2(.0016,.0009)).r; c *= mix(vec3(1.), vec3(.60,.70,.86), smoothstep(.50,.64, n) * viv * smoothstep(6., 34., d) * (1. - smoothstep(420., 900., d)) * step(p.y, 60.)); } } }
  if (wet + white > .02) {                           // 깊이에서 면의 방향을 되살려, 위를 보는 면에 눈을 쌓고 평평한 바닥을 적신다
    float z = texture2D(depth, vUv).r; if (z < .99999) { vec4 q = inv * vec4(vUv*2.-1., z*2.-1., 1.); vec3 p = q.xyz/q.w, n = normalize(cross(dFdx(p), dFdy(p))), e = normalize(eye - p); if (dot(n,e) < 0.) n = -n; float far = length(eye-p);
      float inside = step(-67.,p.x)*step(p.x,-25.)*step(-117.,p.z)*step(p.z,-25.)*step(p.y,7.4), open = (1.-inside) * step(-1.45, p.y); float g = texture2D(nz, p.xz*.09).r, l = dot(c, vec3(.3,.5,.2));
      float sn = smoothstep(.30, .74, n.y + (g-.5)*.35 + white*.18) * open * white * smoothstep(.0,.35, white*1.2 - g*.4); c = mix(c, vec3(.86,.92,1.) * clamp(l*1.6 + .42, .40, 1.5), sn*.94);
      float flatK = smoothstep(.93,.985,n.y) * open * (1.-smoothstep(.5,1.,p.y)) * (1.-smoothstep(70.,140.,far)), pud = smoothstep(.46,.60, texture2D(nz, p.xz*.031).g), w = wet*flatK; vec2 rp = (texture2D(nz, p.xz*.9 + t*.35).rg - .5) * .10; vec3 r = reflect(-e, normalize(vec3(rp.x*(1.-pud*.5), 1., rp.y*(1.-pud*.5)))); float fr = .05 + .95*pow(1.-max(dot(e, vec3(0.,1.,0.)),0.), 4.);
      c = mix(c, c*.60, w*(.6+.4*pud)); c += airColor(r, air) * fr * w * mix(.30, .95, pud); } }`+' if (!(dot(f,vec4(1.)) >= 0. && dot(f,vec4(1.)) < 3000.)) f = vec4(0.,0.,0.,1.); gl_FragColor = vec4(min(c,60.)*f.a + min(f.rgb,60.), pk); }' });
    this.q = new FullScreenQuad(this.m); this.needsSwap = true;
  }
  setSize(w, h) { this.rt.setSize(Math.ceil(w * this.k), Math.ceil(h * this.k)); }
  render(r, write, read) {
    const u = this.m.uniforms; u.depth.value = this.U.depth2.value = read.depthTexture; u.inv.value.copy(this.cam.projectionMatrixInverse).premultiply(this.cam.matrixWorld); u.eye.value.copy(this.cam.position);
    this.q.material = this.m; r.setRenderTarget(this.rt); this.q.render(r);
    this.c.uniforms.a.value = read.texture; this.q.material = this.c; r.setRenderTarget(write); this.q.render(r);
    if (this.glow) { this.U.depth.value = read.depthTexture; const a = r.autoClear; r.autoClear = false; r.render(this.glow, this.cam); r.autoClear = a; }   // 표지 빛은 안개를 뚫고 보인다
  }
  dispose() { this.rt.dispose(); this.m.dispose(); this.c.dispose(); }
}

/* ---------- 최종 화면 셰이더: 빛내림, 색수차, 방사 블러, 톤매핑, 색보정, 비네트, 필름 입자 ---------- */
const Grade = {
  uniforms: {
    tDiffuse: { value: null }, time: { value: 0 }, sun: { value: new THREE.Vector3() }, rays: { value: 1 },
    ca: { value: 0 }, radial: { value: 0 }, sat: { value: 1.06 }, vig: { value: 1 }, expo: { value: 1 },
    red: { value: 0 }, chill: { value: 0 }, black: { value: 0 }, white: { value: 0 }, px: { value: new THREE.Vector2(1, 1) }, sharp: { value: .55 }, mid: { value: new THREE.Vector2(.5, .5) }, viv: { value: 1 }
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
uniform sampler2D tDiffuse; uniform vec2 px; uniform float sharp, viv, time, rays, ca, radial, sat, vig, expo, red, chill, black, white; uniform vec3 sun; uniform vec2 mid; varying vec2 vUv;
float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time) * 43758.5453); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
void main(){
  vec2 d = vUv - mid; vec3 c; float n = rnd(vUv);
  if (radial > .001) {
    c = vec3(0.);
    for (int i=0;i<12;i++) { float k = 1. - radial * (float(i)+n)/12.; c += texture2D(tDiffuse, mid + d*k).rgb; }
    c /= 12.;
  } else c = texture2D(tDiffuse, vUv).rgb;
  float a = ca;
  c.r = mix(c.r, texture2D(tDiffuse, vUv + d*a*2.).r, .8); c.b = mix(c.b, texture2D(tDiffuse, vUv - d*a*2.).b, .8);
  { vec3 e = (texture2D(tDiffuse, vUv + vec2(px.x,0.)).rgb + texture2D(tDiffuse, vUv - vec2(px.x,0.)).rgb + texture2D(tDiffuse, vUv + vec2(0.,px.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.,px.y)).rgb) * .25; c = clamp(c + (c - e)*sharp, c*.6, c*1.35 + .02); }
  if (sun.z > 0.) {
    vec3 g = vec3(0.); vec2 st = (sun.xy - vUv) * .85 / 18.; vec2 p = vUv + st*n; float w = 1.;
    for (int i=0;i<18;i++) { vec3 s = texture2D(tDiffuse, clamp(p,0.,1.)).rgb; g += max(s - 1.1, 0.) * w; w *= .94; p += st; }
    c += min(g, 14.) * .022 * rays * sun.z * vec3(1.,.8,.58);
  }
  if (sun.z > .05) { float vs = smoothstep(1.2, 3., dot(texture2D(tDiffuse, clamp(sun.xy,0.,1.)).rgb, vec3(.33))) * step(abs(sun.x-.5),.5)*step(abs(sun.y-.5),.5); if (vs > 0.) { vec2 ax = vec2(.5) - sun.xy, as = vec2(1., 1.) ; for (int i=0;i<5;i++) { float k = .35 + float(i)*.33, r = .018 + .022*fract(float(i)*.618+.3); vec2 e = (vUv - (sun.xy + ax*k*1.4)); e.x *= dFdy(vUv.y)/max(dFdx(vUv.x),1e-6); float g = smoothstep(r, r*.8, length(e))*(.35 + .65*smoothstep(r*.55, r, length(e))); c += g*vs*.10*(i==0||i==3 ? vec3(.4,1.,.8) : i==1 ? vec3(1.,.55,.8) : vec3(1.,.85,.5)); } } }
  c = aces(c * expo);
  float l = dot(c, vec3(.2126,.7152,.0722));
  c = mix(vec3(l), c, sat);
  c += vec3(-.004,.002,.010) * (1.-l) + vec3(.014,.007,-.012) * l;
  c = mix(c, c*mix(vec3(.66,.88,1.42), vec3(1.05,1.01,.90), smoothstep(.06,.62,l)), viv*.55);
  c = mix(c, vec3(l*1.05, l*.10, l*.09), red);
  { float g = dot(c, vec3(.3,.59,.11)); c = mix(c, mix(vec3(g*.72,g*1.02,g*1.2), c, .42) + vec3(0.,.012,.03), chill); }
  c *= 1. - vig * 0.26 * smoothstep(.35, 1.05, length((vUv-.5)*vec2(1.05,1.)) * 1.35);
  c = pow(max(c,0.), vec3(1./2.2));
  c += (rnd(vUv + .37) - .5) * .010;
  c = mix(c, vec3(1.,.98,.92), white); c *= 1. - black;
  gl_FragColor = vec4(c, 1.);
}` };

/* ---------- 붓질: 네 방향 조각 가운데 가장 고른 쪽의 색으로 칠한다(구와하라 필터) ---------- */
const Paint = { defines: { R: 3 }, uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1, 1) }, amt: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; uniform float amt; varying vec2 vUv;
void main(){ vec4 s0 = texture2D(tDiffuse, vUv); vec3 c0 = min(s0.rgb, 8.); float k0 = amt * clamp(s0.a, 0., 1.); if (k0 < .02) { gl_FragColor = vec4(c0,1.); return; }
  vec2 q = vUv/px/46.; float an = sin(q.x*1.7 + 2.*sin(q.y*1.1))*1.1 + cos(q.y*1.9 + sin(q.x*.9)*1.6)*.9; mat2 m = mat2(cos(an),-sin(an),sin(an),cos(an)); vec3 best = c0; float bv = 1e9; float n = float((R+1)*(R+1));
  for (int k=0;k<4;k++) { vec2 s = vec2(k==0||k==2 ? 1. : -1., k<2 ? 1. : -1.); vec3 a = vec3(0.), b = vec3(0.); for (int i=0;i<=R;i++) for (int j=0;j<=R;j++) { vec3 t = min(texture2D(tDiffuse, vUv + m*(vec2(float(i)*1.35,float(j)*.85)*s)*px).rgb, 8.); t = t/(1.+t); a += t; b += t*t; } a /= n; b = abs(b/n - a*a); float v = b.r+b.g+b.b; if (v < bv) { bv = v; best = a/(1.-min(a,.92)); } }
  gl_FragColor = vec4(mix(c0, best, k0), 1.); }` };

/* ---------- 화면 ---------- */
export class Stage {
  constructor(canvas, fog) {
    this.fogU = fog;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.toneMapping = THREE.NoToneMapping;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.cam = new THREE.PerspectiveCamera(60, 1, .15, 1500);
    this.empty = new THREE.Scene();
    this.focus = { x: 0, y: 0, w: 1, h: 1 };         // 카드에 가리지 않는 화면 영역(비율)
    this.fov = { h: 25, v: 20 };                     // 그 영역에 담을 가로·세로 반각(도)
    this.shift = { ...this.focus };
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.rs = 1; this.auto = true; this.max = coarse ? 1 : 2; this.level = coarse ? 1 : 2;
    this.t = 0; this.frames = 0; this.span = 0;
    this.build(); addEventListener('resize', () => this.size());
  }
  build() {
    const lv = this.level;
    this.comp?.dispose(); this.passes?.forEach(p => p.dispose?.());
    this.comp = new EffectComposer(this.r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: lv ? 4 : 0, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }));
    this.rp = new RenderPass(this.scene || this.empty, this.cam); this.passes = [this.rp];
    this.passes.push(this.fogP = new FogPass(this.cam, this.fogU, [12, 16, 26][lv], 1));
    this.fogP.glow = this.glow;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .5, .65, 1.0);
    const keep = this.grade?.uniforms;
    this.grade = new ShaderPass(Grade);
    if (keep) for (const k in keep) if (k !== 'tDiffuse') this.grade.uniforms[k].value = keep[k].value;
    this.u = this.grade.uniforms;
    this.paint = new ShaderPass(Paint); this.paint.material.defines.R = lv > 1 ? 3 : 2; this.paint.enabled = lv > 0; this.passes.push(this.paint, this.bloom, this.grade); this.passes.forEach(p => this.comp.addPass(p));
    this.size();
  }
  use(scene, glow) { this.glow = glow || this.glow; this.fogP.glow = this.glow; this.scene = scene; this.rp.scene = scene; }
  quality(lv) { if (lv === this.level) return; this.level = lv; if (!this.auto) this.rs = 1; this.build(); }
  size() {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, [1.25, 2.1, 2.4][this.level]) * this.rs; this.u?.px.value.set(1 / (w * pr), 1 / (h * pr));
    this.paint?.uniforms.px.value.set(1 / (w * pr) * Math.max(1, pr * .8), 1 / (h * pr) * Math.max(1, pr * .8)); this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.comp.setPixelRatio(pr); this.comp.setSize(w, h);
    this.view();
  }
  view() {
    const W = innerWidth, H = innerHeight, s = this.shift, rad = Math.PI / 180;
    const k = Math.max(Math.tan(this.fov.h * rad) / (s.w * W / 2), Math.tan(this.fov.v * rad) / (s.h * H / 2));
    this.cam.fov = 2 * Math.atan(k * H / 2) / rad; this.cam.aspect = W / H;
    this.cam.setViewOffset(W, H, W / 2 - (s.x + s.w / 2) * W, H / 2 - (s.y + s.h / 2) * H, W, H);
    this.u.mid.value.set(s.x + s.w / 2, 1 - s.y - s.h / 2);
  }
  draw(dt, sunPower = 1) {
    this.t += dt; const e = 1 - Math.exp(-dt * 5);
    for (const k in this.shift) this.shift[k] += (this.focus[k] - this.shift[k]) * e;
    this.view(); this.cam.updateMatrixWorld();
    const p = SUN.clone().multiplyScalar(900).add(this.cam.position).project(this.cam), out = Math.max(Math.abs(p.x), Math.abs(p.y));
    this.u.sun.value.set(p.x * .5 + .5, p.y * .5 + .5, p.z < 1 ? sunPower * THREE.MathUtils.clamp(1.7 - out, 0, 1) : 0);
    this.u.time.value = this.t % 10;
    this.comp.render(dt);
  }
  tune(dt) {                                         // 프레임이 떨어지면 화질을 한 단계씩 낮춘다
    if (!this.auto || document.hidden) return;
    this.frames++; this.span += dt;
    if (this.span < 2.5) return;
    const fps = this.frames / this.span; this.frames = this.span = 0;
    if (fps < 40 && this.rs > .7) { this.rs = Math.max(.7, this.rs - (fps < 28 ? .3 : .15)); this.size(); } else if (fps < 27 && this.level > 0) this.quality(this.level - 1);
  }
}

/* 움직이지 않는 물체를 재질과 구역(64m)별로 합쳐 그리는 횟수를 줄인다 */
export function fuse(scene) {
  const small = [], by = new Map(), kill = [], tv = new THREE.Vector3(); scene.updateMatrixWorld(true);
  const ok = o => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.userData.dyn && o.frustumCulled && !o.renderOrder && o.geometry.attributes.position.count < 6000 && o.geometry.attributes.normal && o.geometry.attributes.uv && !o.geometry.attributes.gw && !o.geometry.attributes.color && !o.geometry.isInstancedBufferGeometry;
  const take = o => { const G = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, W = o.matrixWorld, nm = new THREE.Matrix3().getNormalMatrix(W), fl = W.determinant() < 0, A = G.attributes, L = Array.isArray(o.material) ? G.groups.map(g => [o.material[g.materialIndex], g.start, g.count]) : [[o.material, 0, A.position.count]]; for (const [m, s, n] of L) { if (!n) continue; tv.setFromMatrixPosition(W); const k = [m.uuid, Math.floor(tv.x / 64), Math.floor(tv.z / 64), o.castShadow, o.receiveShadow].join(); if (!by.has(k)) by.set(k, { m, p: [], n: [], u: [], c: o.castShadow, r: o.receiveShadow }); const b = by.get(k); for (let i = 0; i < n; i++) { const j = s + (fl ? i - i % 3 + [0, 2, 1][i % 3] : i); tv.fromBufferAttribute(A.position, j).applyMatrix4(W); b.p.push(tv.x, tv.y, tv.z); tv.fromBufferAttribute(A.normal, j).applyMatrix3(nm).normalize(); b.n.push(tv.x, tv.y, tv.z); b.u.push(A.uv.getX(j), A.uv.getY(j)); } } };
  for (const c of [...scene.children]) { if (c.userData.dyn) continue; if (c.isGroup) { if (!c.userData.still) continue; const l = []; let all = true; c.traverse(o => { if (o.isMesh) ok(o) && !o.material.transparent ? l.push(o) : all = false; }); l.forEach(take); if (all) kill.push(c); else l.forEach(o => kill.push(o)); } else if (ok(c) && ![].concat(c.material).some(m => m.transparent)) { take(c); kill.push(c); } }
  kill.forEach(o => o.removeFromParent()); for (const b of by.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); const o = new THREE.Mesh(g, b.m); o.castShadow = b.c; o.receiveShadow = b.r; g.computeBoundingBox(); g.computeBoundingSphere(); const q = g.boundingBox; if (q.max.y - Math.max(q.min.y, -3) < 9 && Math.max(q.max.x - q.min.x, q.max.z - q.min.z) < 110) small.push(o); scene.add(o); }
  return small;
}

/* ---------- 불러오기 ---------- */
export const loads = new THREE.LoadingManager();
const texL = new THREE.TextureLoader(loads);
export const file = n => new URL('../a/' + n, import.meta.url).href;
const texC = {};
export function tex(name, srgb, rep = 1) {
  const key = name + '|' + srgb + '|' + rep; if (texC[key]) return texC[key];
  const t = texC[key] = texL.load(file(name)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
/* 손으로 칠한 땅: 흙과 마당 돌 */
const hand = {}; export const ground = k => hand[k] ||= (() => { let s = k === 'dirt' ? 71 : 29; const q = () => (s = s * 16807 % 2147483647) / 2147483647, t = canvasTex(1024, 1024, (c, w, h) => { const wrap = (x, y, r, g) => { for (const a of [-w, 0, w]) for (const b of [-h, 0, h]) if (x + a > -r && x + a < w + r && y + b > -r && y + b < h + r) g(x + a, y + b); };
  if (k === 'dirt') { c.fillStyle = '#d0aa7c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) { const x = q() * w, y = q() * h, r = 50 + q() * 150, l = q() < .5; wrap(x, y, r, (X, Y) => { const g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, l ? 'rgba(236,204,156,.42)' : 'rgba(168,124,88,.30)'); g.addColorStop(1, 'rgba(205,168,122,0)'); c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2); }); } for (let i = 0; i < 420; i++) { const x = q() * w, y = q() * h, r = 2 + q() * 5, a = q() * 3; c.fillStyle = 'rgba(120,86,62,.45)'; c.beginPath(); c.ellipse(x + 1, y + 2, r * 1.4, r, a, 0, 7); c.fill(); c.fillStyle = ['#e6cda4', '#c79c6e', '#efdcb8'][i % 3]; c.beginPath(); c.ellipse(x, y, r * 1.35, r * .9, a, 0, 7); c.fill(); } }
  else { c.fillStyle = '#a99a86'; c.fillRect(0, 0, w, h); const N = 8, S = w / N; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (const [a, b, u, v] of (i + j) % 2 ? [[0, 0, 1, .5], [0, .5, 1, .5]] : [[0, 0, .5, 1], [.5, 0, .5, 1]]) { const l = 72 + q() * 13; c.fillStyle = `hsl(${26 + q() * 14} ${24 + q() * 12}% ${l}%)`; c.beginPath(); c.roundRect((i + a) * S + 3, (j + b) * S + 3, u * S - 6, v * S - 6, 8); c.fill(); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect((i + a) * S + 8, (j + b) * S + 6, u * S - 16, 6); } } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
export function pbr(n, opt = {}, rep = 1) {
  if (n === 'dirt' || n === 'plaza') return new THREE.MeshStandardMaterial({ map: ground(n), roughness: 1, ...opt });
  const arm = tex(n + '_r.jpg', false, rep);
  return new THREE.MeshStandardMaterial({ map: tex(n + '_d.jpg', true, rep), normalMap: tex(n + '_n.jpg', false, rep), roughnessMap: arm, metalnessMap: arm, metalness: 1, roughness: 1, ...opt });
}
/* 글자가 있는 그림: 두 배로 그려 가까이서도 또렷하다 */
export const textTex = (w, h, draw, k = 2) => { const t = canvasTex(w * k, h * k, c => { c.scale(k, k); draw(c, w, h); }); t.anisotropy = 16; return t; };
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------- 이어 붙여도 끊기지 않는 구름 무늬 ---------- */
export const noise = (() => {
  const N = 256, d = new Uint8Array(N * N * 4), g = {};
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const val = (P, x, y) => { g[P] ||= Float32Array.from({ length: P * P }, rnd); const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), q = (i, j) => g[P][(j % P) * P + i % P];
    return (q(X, Y) * (1 - u) + q(X + 1, Y) * u) * (1 - v) + (q(X, Y + 1) * (1 - u) + q(X + 1, Y + 1) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let a = 0, amp = .5; for (const P of [4, 8, 16, 32, 64]) { a += amp * val(P, x / N * P, y / N * P); amp *= .5; }
    let b = 0; amp = .5; for (const P of [8, 16, 32, 64]) { b += amp * val(P + 0, (x / N * P + 3.3) % P, (y / N * P + 5.7) % P); amp *= .5; }
    const i = (y * N + x) * 4; d[i] = a * 255; d[i + 1] = b * 265; d[i + 2] = 0; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();

/* ---------- 하늘 ---------- */
export const SUN_U = .594;                          // 하늘 사진에서 해가 있는 가로 위치
export function sky(fogColor, power = 1, cum = null) {
  const az = Math.atan2(SUN.z, SUN.x) / (2 * Math.PI) + .5;
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, 
    uniforms: { cum: { value: cum }, t: { value: 0 }, sunD: { value: SUN }, mixk: { value: 0 }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, map: { value: tex('sky.jpg', true) }, base: { value: fogColor }, power: { value: power } },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform sampler2D map, cum; uniform vec3 base; uniform float power, mixk, t; uniform vec3 top, hor; varying vec3 d; ${FOG_COLOR}
void main(){ vec3 n = normalize(d); float u = atan(n.z, n.x) / 6.2831853 + .5; u = fract(u - ${f(az)} + ${f(SUN_U)});
  float v = acos(clamp(n.y,-1.,1.)) / 3.14159265 * (2048./1200.);
  vec3 c = textureGrad(map, vec2(u, 1. - min(v,.995)), vec2(0.), vec2(0.)).rgb; c = c*c*.85 + c*.62 + vec3(.02,.035,.05);
  vec3 bl = mix(vec3(.36,.66,1.05), vec3(.045,.17,.58), pow(smoothstep(-.02, .58, n.y), .60)); { float el = asin(clamp(n.y,-1.,1.)) / .92, h = el + .0586; vec4 q = textureGrad(cum, vec2(fract(atan(n.z, n.x) / 6.2831853 + .5 + t*.00045), clamp(h / 1.0586, 0., 1.)), vec2(0.), vec2(0.)); bl = mix(bl, q.rgb*vec3(1.42,1.42,1.45), q.a * step(h, 1.05) * smoothstep(-.03,.0,el)); }
  float s = max(dot(n, sunD), 0.), low = 1. - smoothstep(.25,.6,sunD.y); vec3 warm = mix(vec3(1.,.93,.8), vec3(1.,.80,.52), low);
  float ph = dot(c, vec3(.33)); c = mix(bl, c, smoothstep(.0,.25,mixk)); c += (1.-mixk) * warm * (pow(s,1600.)*14. + pow(s,60.)*.25);
  if (mixk > .01) { float cl = ph; vec3 g = mix(hor, top, pow(smoothstep(-.02, .75, n.y), .7)); g *= .86 + .30*smoothstep(.25,1.1,cl); g += low * warm * (pow(s,900.)*9. + pow(s,90.)*.9 + pow(s,9.)*.28); c = mix(c, g, mixk); }
  c = mix(airColor(n, base), c, max(smoothstep(-.005, .16, n.y), (1.-mixk)*smoothstep(-.012,.004,n.y)));
  gl_FragColor = vec4(c * power, 1.); }`
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}

/* ---------- 파이프·트러스: 원통 하나를 인스턴스로 반복 ---------- */
const tube = new THREE.CylinderGeometry(1, 1, 1, 7, 1); const Y = new THREE.Vector3(0, 1, 0);
export class Pipes {
  constructor(mat) { this.mat = mat; this.l = []; }
  add(ax, ay, az, bx, by, bz, r = .03) {
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), v = b.clone().sub(a), n = v.length();
    this.l.push(new THREE.Matrix4().compose(a.add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(Y, v.normalize()), new THREE.Vector3(r, n, r))); return this;
  }
  mesh(shadow = true) {
    const m = new THREE.InstancedMesh(tube, this.mat, this.l.length); this.l.forEach((x, i) => m.setMatrixAt(i, x));
    m.castShadow = m.receiveShadow = shadow; m.computeBoundingSphere(); return m;
  }
}
export const cells = (l, S) => { const m = new Map(); for (const b of l) { const k = Math.floor(b[0] / S) + ',' + Math.floor(b[2] / S); m.has(k) ? m.get(k).push(b) : m.set(k, [b]); } return [...m.values()]; };
export const spread = (geo, mat, list, shadow, S = 90) => { const g = new THREE.Group(); for (const l of cells(list, S)) g.add(boxes(geo, mat, l, shadow)); return g; };
export function boxes(geo, mat, list, shadow = true) { // list: [x,y,z,sx,sy,sz,ry]
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((b, i) => { o.position.set(b[0], b[1], b[2]); o.scale.set(b[3], b[4], b[5]); o.rotation.set(0, b[6] || 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = m.receiveShadow = shadow; m.computeBoundingSphere(); return m;
}
export function slab(w, h, d, mat, uv = 3) {         // 크기에 맞춰 무늬가 반복되는 상자
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); Math.abs(n.getY(i)) > .5 ? t.setXY(i, x / uv, z / uv) : Math.abs(n.getX(i)) > .5 ? t.setXY(i, z / uv, y / uv) : t.setXY(i, x / uv, y / uv); }
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

/* ---------- 불티 ---------- */
export class Sparks {
  constructor(n = 260) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(-9999); this.c = new Float32Array(n * 3); this.v = Array.from({ length: n }, () => new THREE.Vector3()); this.life = new Float32Array(n); this.g = new Float32Array(n);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(this.c, 3));
    const dot = canvasTex(32, 32, c => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
    this.o = new THREE.Points(geo, new THREE.PointsMaterial({ size: .075, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.o.frustumCulled = false;
  }
  emit(at, n, { speed = 3, up = 1, col = [6, 2.6, .8], life = .9, grav = 9, spread = .1 } = {}) {
    for (let k = 0; k < n; k++) { const i = this.i = (this.i + 1) % this.n, r = Math.random;
      this.p.set([at.x + (r() - .5) * spread, at.y + (r() - .5) * spread, at.z + (r() - .5) * spread], i * 3); this.v[i].set(r() - .5, (r() - .3) * up, r() - .5).normalize().multiplyScalar(speed * (.3 + r())); this.life[i] = life * (.4 + r()); this.g[i] = grav; this.c.set(col, i * 3); }
  }
  step(dt) {
    for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) continue; this.life[i] -= dt; const v = this.v[i], j = i * 3;
      if (this.life[i] <= 0) { this.p[j + 1] = -9999; continue; } v.y -= this.g[i] * dt; this.p[j] += v.x * dt; this.p[j + 1] += v.y * dt; this.p[j + 2] += v.z * dt; const k = 1 - 1.6 * dt; this.c[j] *= k; this.c[j + 1] *= k; this.c[j + 2] *= k; }
    this.o.geometry.attributes.position.needsUpdate = this.o.geometry.attributes.color.needsUpdate = true;
  }
}

/* ---------- 공기 중 먼지: 카메라 둘레를 따라다닌다 ---------- */
export function dust(n = 320) {
  const p = new Float32Array(n * 3).map(() => Math.random()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, rush: { value: 0 } },
    vertexShader: `uniform float t, rush; varying float a; void main(){ vec3 s = vec3(16.,10.,18.); vec3 q = position*s + vec3(sin(t*.3+position.y*20.)*.5, t*(.12+position.x*.1) + rush, t*.25);
      vec3 w = cameraPosition + mod(q - cameraPosition + s*.5, s) - s*.5; vec4 v = viewMatrix * vec4(w,1.); a = smoothstep(.4,2.,-v.z) * (1.-smoothstep(5.,9.,-v.z)) * (.4+.6*sin(t*1.3+position.z*40.)); gl_PointSize = clamp(26./-v.z, 1., 9.); gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(1.3,.95,.62) * smoothstep(.5,.0,d) * max(a,0.) * .5, 1.); }' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; return o;
}

/* ---------- 소리: 파일 없이 합성 ---------- */
export const sound = {
  on: true,
  start() { if (this.x) { this.x.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const x = this.x = new A(), b = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .97 + (Math.random() * 2 - 1) * .03; d[i] = l * 6; }
    this.b = b; this.out = x.createGain(); this.out.gain.value = this.on ? .8 : 0; this.out.connect(x.destination);
    const w = x.createBufferSource(); w.buffer = b; w.loop = true; this.wf = x.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.frequency.value = 320; this.wg = x.createGain(); this.wg.gain.value = .1; w.connect(this.wf).connect(this.wg).connect(this.out); w.start(); },
  mute(v) { this.on = !v; if (this.x) this.out.gain.setTargetAtTime(v ? 0 : .8, this.x.currentTime, .05); },
  wind(k) { if (!this.x) return; const t = this.x.currentTime; this.wg.gain.setTargetAtTime(.1 + k * .8, t, .25); this.wf.frequency.setTargetAtTime(320 + k * 900, t, .3); },
  hit(freq, dur, vol, type = 'lowpass') { if (!this.x) return; const x = this.x, t = x.currentTime, s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.b; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * .25), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + dur); },
  tone(fr, dur, vol = .15, type = 'sine', at = 0, to) { if (!this.x) return; const x = this.x, t = x.currentTime + at, o = x.createOscillator(), g = x.createGain(); o.type = type; o.frequency.setValueAtTime(fr, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(this.out); o.start(t); o.stop(t + dur); },
  step() { this.hit(700, .09, .5); this.tone(150, .08, .1, 'triangle'); },
  good() { [523, 659, 784].forEach((f, i) => this.tone(f, .5, .12, 'triangle', i * .08)); },
  crack() { this.hit(3800, .16, 1.4, 'highpass'); this.hit(900, .5, 1.6); this.tone(90, .4, .35, 'sawtooth', 0, 45); },
  taut() { this.tone(210, .35, .3, 'triangle', 0, 120); this.hit(1600, .2, .8); },
  snap() { this.tone(900, .12, .4, 'square', 0, 200); this.hit(5000, .12, 1.6, 'highpass'); },
  slow() { this.tone(520, 1.3, .3, 'sine', 0, 58); this.hit(2400, 1.2, .8); }, rewind() { this.tone(70, .6, .3, 'sawtooth', 0, 900); this.hit(900, .5, .9, 'highpass'); }, tick() { this.tone(1500, .035, .07, 'square'); },
  roar() { this.tone(75, 1.8, .7, 'sawtooth', 0, 38); this.tone(52, 2, .6, 'square', 0, 30); this.hit(420, 1.9, 3.5); },
  thud() { this.tone(70, 1.1, .9, 'sine', 0, 28); this.hit(260, .7, 3); },
  win() { [392, 523, 659, 784, 1047].forEach((f, i) => { this.tone(f, 1.6, .1, 'triangle', i * .12); this.tone(f / 2, 1.6, .06, 'sine', i * .12); }); }
};
export { THREE };
