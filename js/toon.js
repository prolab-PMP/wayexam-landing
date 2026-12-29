// 그림 같은 사람 재질: 색판 16칸, 두세 단계 명암, 테두리 빛, 바람에 흔들리는 머리카락, 바깥 선
import { THREE, file } from './fx.js';
export const PAL = { skin: 0, hair: 1, hair2: 2, top: 3, top2: 4, bot: 5, sock: 6, shoe: 7, sole: 8, bag: 9, bag2: 10, metal: 11, hat: 12, hat2: 13, blush: 14, dark: 15 };
export const env = { t: { value: 0 }, amb: { value: 1 }, wind: { value: 1 } };
const grad = (() => { const t = new THREE.DataTexture(new Uint8Array([0, 110, 235, 255]), 4, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const LIGHT = `\n{ vec3 vd = normalize(vViewPosition); float rim = pow(1. - max(dot(normal, vd), 0.), 3.2); vec3 up = inverseTransformDirection(normal, viewMatrix); float h = up.y * .5 + .5; vec3 a = mix(vec3(.46,.38,.46), vec3(.58,.60,.72), h); outgoingLight += diffuseColor.rgb * a * uAmb; outgoingLight += diffuseColor.rgb * vec3(1.,.95,.85) * smoothstep(.35, .6, rim) * .45 * uAmb; }\n`;
const sway = 'float sw = uv.y; if (sw > 0.) { vec3 q = vec3(sin(uT*2.1 + position.y*9. + position.x*5.), .25*sin(uT*2.9 + position.x*7.), cos(uT*1.7 + position.y*8.)); transformed += q * sw * .012 * uWind + vec3(0., .02, -.055) * sw * uLift; }';
export function toon(pal, hy = 1.59) {
  const m = new THREE.MeshToonMaterial({ gradientMap: grad }), u = m.u = { uPal: { value: pal.map(c => new THREE.Color(c)) }, uT: env.t, uAmb: env.amb, uWind: env.wind, uLift: { value: 0 }, uHy: { value: hy } };
  m.defines = { USE_UV: '' }; m.customProgramCacheKey = () => 'toon'; m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uWind, uLift; flat varying float vPal; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vPal = floor(uv.x * 31.875 + .5);\n' + sway);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPal[16]; uniform float uAmb, uHy; flat varying float vPal; varying vec3 vRest;').replace('#include <map_fragment>', 'int pi = int(vPal + .5); diffuseColor.rgb = uPal[pi];')
      .replace('#include <opaque_fragment>', LIGHT + 'if (pi == 1 || pi == 2) { float az = atan(vRest.x, vRest.z), zz = abs(fract(az*3.8) - .5); float b = abs(vRest.y - uHy + zz*.022 - .006); outgoingLight = mix(outgoingLight, uPal[2] * uAmb * 1.25, smoothstep(.0075, .0060, b) * .8); }\n#include <opaque_fragment>'); };
  return m;
}
let faceT; const faceTex = () => faceT ||= (() => { const t = new THREE.TextureLoader().load(file('p/face.png')); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t; })();
export function face(style = 0) {
  const u = { uCell: { value: new THREE.Vector2(0, style) }, uAmb: env.amb }, m = new THREE.MeshToonMaterial({ map: faceTex(), gradientMap: grad, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.u = u;
  m.customProgramCacheKey = () => 'toonface'; m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (clamp(uv, .01, .99) + uCell) * .25;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uAmb;').replace('#include <opaque_fragment>', LIGHT + '#include <opaque_fragment>'); };
  return m;
}
/* 바깥 선: 뒤집은 껍데기 */
const inkM = (() => { const m = new THREE.MeshBasicMaterial({ color: 0x2b1a22, side: THREE.BackSide }); m.defines = { USE_UV: '' }; m.customProgramCacheKey = () => 'ink'; m.onBeforeCompile = s => { Object.assign(s.uniforms, { uT: env.t, uWind: env.wind, uLift: { value: 0 } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uWind, uLift;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + sway).replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_SKINNING\nvec3 inkN = (skinMatrix * vec4(normal, 0.)).xyz;\n#else\nvec3 inkN = normal;\n#endif\nvec3 vn = normalize(normalMatrix * inkN); float dz = -mvPosition.z; mvPosition.xyz += vn * min(.0042, .0012 + dz * .0008); gl_Position = projectionMatrix * mvPosition;'); }; return m; })();
export function ink(mesh) { const o = new THREE.SkinnedMesh(mesh.geometry, inkM); o.bind(mesh.skeleton, mesh.bindMatrix); o.frustumCulled = false; o.castShadow = false; o.name = 'ink'; mesh.parent.add(o); return o; }
const headY = o => { let y = 0; o.updateMatrixWorld(true); o.traverse(b => { if (/_Head$|Head$/.test(b.name)) y = b.matrixWorld.elements[13]; }); return y + .175; };
/* 불러온 모델에 색판과 얼굴을 입힌다 */
export function paint(o, pal, style, line = true) { const sk = []; o.traverse(m => { if (m.isSkinnedMesh) sk.push(m); }); const r = {}; for (const m of sk) { if (m.material.name === 'face' || m.userData.f) { m.userData.f = 1; m.material = r.face = face(style); m.renderOrder = 1; m.castShadow = false; } else { m.material = r.body = toon(pal, 1.0 * (o.userData.hy ??= headY(o))); m.castShadow = m.receiveShadow = true; if (line) r.ink = ink(m); } m.frustumCulled = false; } return r; }

let inkOn = true; export const setInk = on => { inkOn = on; };
/* 사람 하나: 눈 깜박임, 표정, 외곽선 켜고 끄기 */
export function person(o, pal, line = true) { const r = paint(o, pal.c, pal.f, line), S = { ...r, mood: 0, bl: 1 + Math.random() * 4, t: 0, far: false, step(dt) { S.t += dt; S.bl -= dt; if (S.bl < -.13) S.bl = 1.6 + Math.random() * 4; if (r.face) r.face.u.uCell.value.x = S.mood === 2 ? 2 : S.mood === 3 && Math.sin(S.t * 13) > .1 ? 3 : S.bl < 0 ? 1 : 0; if (r.ink) r.ink.visible = inkOn && !S.far; } }; return S; }
