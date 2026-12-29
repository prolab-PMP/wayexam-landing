// 렌더러, 후처리, 안개, 하늘, 입자, 소리: 지도와 게임이 함께 쓰는 부분
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const SUN = new THREE.Vector3(.5, .1, -.86).normalize();   // 보이는 해의 방향
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const f = n => n.toFixed(4);

/* ---------- 공기 색: 해 쪽은 노을빛으로 물든다 ---------- */
const FOG_COLOR = `
vec3 airColor(vec3 dir, vec3 base){
  float s = max(dot(dir, vec3(${f(SUN.x)},${f(SUN.y)},${f(SUN.z)})), 0.);
  return base * (1. + .25*s) + vec3(.95,.46,.18) * (.28*pow(s,5.) + .55*pow(s,40.));
}`;

/* 볼류메트릭 안개: 깊이를 읽어 광선을 따라 안개를 쌓는다. 걷힌 자리는 mask가 뚫어 준다. */
export const SPAN = 420;                             // mask가 덮는 넓이(m)
class FogPass extends Pass {
  constructor(cam, U, steps, scale) {
    super(); this.cam = cam; this.U = U; this.k = scale; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,1.,1.); }';
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { STEPS: steps },
      uniforms: { ...U, inv: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() } }, vertexShader: vs,
      fragmentShader: `uniform sampler2D depth, noise, mask; uniform mat4 inv; uniform vec3 eye, me, air; uniform float t, thick, sea, lid; varying vec2 vUv; ${FOG_COLOR}
vec2 hop(float i){ return fract(sin(vec2(i*12.989, i*78.233)) * 43758.5453); }
float bulk(vec2 p, float y){ float i = floor(y), f = y - i; f = f*f*(3.-2.*f); return mix(texture2D(noise, p + hop(i)).r, texture2D(noise, p + hop(i+1.)).r, f); }
float r1(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
void main(){
  float z = texture2D(depth, vUv).r; vec4 q = inv * vec4(vUv*2.-1., z*2.-1., 1.); vec3 p = q.xyz/q.w, v = p - eye; float len = length(v); vec3 d = v/len;
  float end = z > .99999 ? 900. : min(len, 900.), a = 0.; const float TOP = 26., LOW = -70.;
  if (eye.y > TOP) { if (d.y > -.001) end = 0.; else a = (TOP-eye.y)/d.y; } if (d.y < -.001) end = min(end, (LOW-eye.y)/d.y); else if (d.y > .001) end = min(end, max(0.,(TOP-eye.y)/d.y));
  float T = 1.; vec3 C = vec3(0.);
  if (end > a) {
    float j = r1(gl_FragCoord.xy), L = end - a, pr = a; vec3 base = airColor(d, air);
    for (int i=0;i<STEPS;i++) {
      float f = (float(i)+j)/float(STEPS); f = mix(f, f*f, step(eye.y, TOP)); float s = a + L*f; vec3 w = eye + d*s; float ds = s - pr; pr = s;
      float n = bulk(w.xz*.0105 + vec2(t*.0045, t*.002), w.y*.085 + 9.)*.70 + texture2D(noise, w.xz*.037 - w.y*vec2(.03,.02) - vec2(t*.009,-t*.006)).g*.34;
      float open = texture2D(mask, w.xz/${SPAN}. + .5).r; open = max(open, 1. - smoothstep(7., 20., length(w - me)));
      float veil = smoothstep(.38,.74, n + .30 - max(w.y-1.,0.)*lid) * (1.-open) * thick;
      float cloud = smoothstep(.34,.66, n + (sea - w.y)*.05) * .06;
      float den = veil + cloud + .00045; float e = exp(-den*ds);
      float lit = clamp(.30 + (n-.42)*2.1 + (w.y-sea)*.016, .10, 1.2);
      vec3 c = base*lit*1.05 + vec3(1.,.62,.36)*.20*max(lit-.55,0.)*(1.+2.*pow(max(dot(d,vec3(${f(SUN.x)},${f(SUN.y)},${f(SUN.z)})),0.),6.));
      C += T*(1.-e)*c; T *= e;
    }
  }
  gl_FragColor = vec4(clamp(C,0.,60.), clamp(T,0.,1.)); }` });
    this.c = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: this.rt.texture } }, vertexShader: vs,
      fragmentShader: 'uniform sampler2D a,b; varying vec2 vUv; void main(){ vec4 f = texture2D(b,vUv); vec3 c = texture2D(a,vUv).rgb; if (!(dot(c,vec3(1.)) >= 0. && dot(c,vec3(1.)) < 3000.)) c = vec3(0.); if (!(dot(f,vec4(1.)) >= 0. && dot(f,vec4(1.)) < 3000.)) f = vec4(0.,0.,0.,1.); gl_FragColor = vec4(min(c,60.)*f.a + min(f.rgb,60.), 1.); }' });
    this.q = new FullScreenQuad(this.m); this.needsSwap = true;
  }
  setSize(w, h) { this.rt.setSize(Math.ceil(w * this.k), Math.ceil(h * this.k)); }
  render(r, write, read) {
    const u = this.m.uniforms; u.depth.value = read.depthTexture; u.inv.value.copy(this.cam.projectionMatrixInverse).premultiply(this.cam.matrixWorld); u.eye.value.copy(this.cam.position);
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
    red: { value: 0 }, chill: { value: 0 }, black: { value: 0 }, white: { value: 0 }, mid: { value: new THREE.Vector2(.5, .5) }
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
uniform sampler2D tDiffuse; uniform float time, rays, ca, radial, sat, vig, expo, red, chill, black, white; uniform vec3 sun; uniform vec2 mid; varying vec2 vUv;
float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time) * 43758.5453); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
void main(){
  vec2 d = vUv - mid; vec3 c; float n = rnd(vUv);
  if (radial > .001) {
    c = vec3(0.);
    for (int i=0;i<12;i++) { float k = 1. - radial * (float(i)+n)/12.; c += texture2D(tDiffuse, mid + d*k).rgb; }
    c /= 12.;
  } else c = texture2D(tDiffuse, vUv).rgb;
  float a = ca + .0012;
  c.r = mix(c.r, texture2D(tDiffuse, vUv + d*a*2.).r, .8); c.b = mix(c.b, texture2D(tDiffuse, vUv - d*a*2.).b, .8);
  if (sun.z > 0.) {
    vec3 g = vec3(0.); vec2 st = (sun.xy - vUv) * .85 / 18.; vec2 p = vUv + st*n; float w = 1.;
    for (int i=0;i<18;i++) { vec3 s = texture2D(tDiffuse, clamp(p,0.,1.)).rgb; g += max(s - 1.1, 0.) * w; w *= .94; p += st; }
    c += min(g, 14.) * .022 * rays * sun.z * vec3(1.,.8,.58);
  }
  c = aces(c * expo);
  float l = dot(c, vec3(.2126,.7152,.0722));
  c = mix(vec3(l), c, sat);
  c += vec3(-.012,.0,.02) * (1.-l) + vec3(.022,.008,-.02) * l;
  c = mix(c, vec3(l*1.05, l*.10, l*.09), red);
  { float g = dot(c, vec3(.3,.59,.11)); c = mix(c, mix(vec3(g*.72,g*1.02,g*1.2), c, .42) + vec3(0.,.012,.03), chill); }
  c *= 1. - vig * 0.5 * smoothstep(.35, 1.05, length((vUv-.5)*vec2(1.05,1.)) * 1.35);
  c = pow(max(c,0.), vec3(1./2.2));
  c += (rnd(vUv + .37) - .5) * .022;
  c = mix(c, vec3(1.,.98,.92), white); c *= 1. - black;
  gl_FragColor = vec4(c, 1.);
}` };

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
    this.auto = true; this.max = coarse ? 1 : 2; this.level = coarse ? 1 : 2;
    this.t = 0; this.frames = 0; this.span = 0;
    this.build(); addEventListener('resize', () => this.size());
  }
  build() {
    const lv = this.level;
    this.comp?.dispose(); this.passes?.forEach(p => p.dispose?.());
    this.comp = new EffectComposer(this.r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: lv ? 4 : 0, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }));
    this.rp = new RenderPass(this.scene || this.empty, this.cam); this.passes = [this.rp];
    this.passes.push(this.fogP = new FogPass(this.cam, this.fogU, [12, 16, 26][lv], lv > 1 ? .75 : .5));
    this.fogP.glow = this.glow;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .5, .65, 1.0);
    const keep = this.grade?.uniforms;
    this.grade = new ShaderPass(Grade);
    if (keep) for (const k in keep) if (k !== 'tDiffuse') this.grade.uniforms[k].value = keep[k].value;
    this.u = this.grade.uniforms;
    this.passes.push(this.bloom, this.grade); this.passes.forEach(p => this.comp.addPass(p));
    this.size();
  }
  use(scene, glow) { this.glow = glow || this.glow; this.fogP.glow = this.glow; this.scene = scene; this.rp.scene = scene; }
  quality(lv) { if (lv === this.level) return; this.level = lv; this.build(); }
  size() {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, [1, 1.5, 1.75][this.level]);
    this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.comp.setPixelRatio(pr); this.comp.setSize(w, h);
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
    if (fps < 27 && this.level > 0) this.quality(this.level - 1);
  }
}

/* ---------- 불러오기 ---------- */
export const loads = new THREE.LoadingManager();
const texL = new THREE.TextureLoader(loads);
export const file = n => new URL('../a/' + n, import.meta.url).href;
export function tex(name, srgb, rep = 1) {
  const t = texL.load(file(name)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function pbr(n, opt = {}, rep = 1) {
  const arm = tex(n + '_r.jpg', false, rep);
  return new THREE.MeshStandardMaterial({ map: tex(n + '_d.jpg', true, rep), normalMap: tex(n + '_n.jpg', false, rep), roughnessMap: arm, metalnessMap: arm, metalness: 1, roughness: 1, ...opt });
}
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
export const SUN_U = .6123;                          // 하늘 사진에서 해가 있는 가로 위치
export function sky(fogColor, power = 1) {
  const az = Math.atan2(SUN.z, SUN.x) / (2 * Math.PI) + .5;
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, 
    uniforms: { map: { value: tex('sky.jpg', true) }, base: { value: fogColor }, power: { value: power } },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform sampler2D map; uniform vec3 base; uniform float power; varying vec3 d; ${FOG_COLOR}
void main(){ vec3 n = normalize(d); float u = atan(n.z, n.x) / 6.2831853 + .5; u = fract(u - ${f(az)} + ${f(SUN_U)});
  float v = acos(clamp(n.y,-1.,1.)) / 3.14159265 * (2048./1200.);
  vec3 c = textureGrad(map, vec2(u, 1. - min(v,.995)), vec2(0.), vec2(0.)).rgb; c = c*c*1.3 + c*.35;
  float s = max(dot(n, vec3(${f(SUN.x)},${f(SUN.y)},${f(SUN.z)})), 0.);
  c += vec3(1.,.62,.3) * (pow(s,900.)*22. + pow(s,60.)*.7);
  c = mix(airColor(n, base), c, smoothstep(-.01, .2, n.y));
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
