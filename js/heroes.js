// 내 캐릭터 여섯: 걷기는 공용 동작, 보드 타는 자세는 관절을 직접 잡는다
import { THREE } from './fx.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const HEROES = ['haru', 'narae', 'gaon', 'sol', 'worker', 'worker2'];
export function makeHeroes(actor) {
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), pq = new THREE.Quaternion(), a = V(0, 0, 0), b = V(0, 0, 0), d = V(0, 0, 0), rq = new THREE.Quaternion();
  return HEROES.map(n => {
    const A = actor(n), B = {}; A.o.traverse(o => { if (/^Bip01/.test(o.name)) B[o.name.replace(/^Bip01_?/, '') || 'root'] = o; }); A.o.updateMatrixWorld(true);
    const inv = A.o.matrixWorld.clone().invert(), at = o => o.getWorldPosition(V(0, 0, 0)).applyMatrix4(inv), foot = {}, len = [at(B.L_Thigh).distanceTo(at(B.L_Calf)), at(B.L_Calf).distanceTo(at(B.L_Foot))], fy = at(B.L_Foot).y; A.o.getWorldQuaternion(rq).invert(); for (const s of 'LR') foot[s] = B[s + '_Foot'].getWorldQuaternion(new THREE.Quaternion()).premultiply(rq);
    /* 뼈 o가 자식 c를 dir(몸 기준) 쪽으로 향하게 한다 */
    const aim = (o, c, dir, k) => { o.getWorldPosition(a); c.getWorldPosition(b); b.sub(a).normalize(); d.copy(dir).applyQuaternion(rq).normalize(); q.setFromUnitVectors(b, d); o.getWorldQuaternion(q2).premultiply(q); o.parent.getWorldQuaternion(pq).invert(); o.quaternion.slerp(q2.premultiply(pq), k); o.updateWorldMatrix(false, true); };
    let st = 'idle', k = 0, t = 0; const mt = A.look.body.u.uPal.value, base = mt[3].getHex(), base2 = mt[4].getHex(), T = V(0, 0, 0), hp = V(0, 0, 0), kn = V(0, 0, 0), u = V(0, 0, 0);
    return { o: A.o, h: 1.62, base, root: A.root, look: A.look, hand: () => B.L_Hand.getWorldPosition(V(0, 0, 0)), color(c) { mt[3].set(c); if (c === base) mt[4].setHex(base2); else mt[4].copy(mt[3]).multiplyScalar(.72); },
      play(n, f, s) { st = n; A.play(n, f, s); },
      /* 발은 보드 앞뒤에 두고 무릎을 굽힌다. 상체와 얼굴은 가는 쪽으로 돌린다 */
      update(dt, W) { A.mx.update(dt); t += dt; k += ((st === 'ride' ? 1 : 0) - k) * Math.min(1, dt * 5); const v = W ? Math.min(1, W.vel / 9) : 0; A.look.body.u.uLift.value += ((W && W.vel > .5 ? v : 0) - A.look.body.u.uLift.value) * Math.min(1, dt * 3); if (k < .02) return;
        const yaw = .72, sl = W ? THREE.MathUtils.clamp(W.lean || 0, -.3, .3) : 0, bob = Math.sin(t * 2.3) * .012 + Math.sin(t * 11) * .003 * v, drop = (.085 + .06 * v + Math.abs(sl) * .10 + bob) * k; B.root.position.y -= drop; B.root.position.z -= .02 * k; A.o.updateWorldMatrix(true, true); A.o.getWorldQuaternion(rq); inv.copy(A.o.matrixWorld).invert(); u.set(Math.sin(yaw), 0, Math.cos(yaw));
        B.Spine.rotateZ(-.20 * k * (.6 + v)); B.Spine1.rotateX(-.18 * k); B.Spine2.rotateX(-.22 * k); B.Neck.rotateX(-.12 * k); B.Head.rotateX(-.18 * k); B.Head.rotateZ(.14 * k * (.6 + v)); B.root.updateWorldMatrix(false, true);
        for (const [s, e] of [['L', 1], ['R', -1]]) { const th = B[s + '_Thigh'], ca = B[s + '_Calf'], ft = B[s + '_Foot']; th.getWorldPosition(hp).applyMatrix4(inv); T.copy(u).multiplyScalar(e * .245); T.y = fy; const D = T.clone().sub(hp), n = Math.min(D.length(), (len[0] + len[1]) * .995), dir = D.clone().normalize(), ca0 = (len[0] ** 2 + n * n - len[1] ** 2) / (2 * len[0] * n), si = Math.sqrt(Math.max(0, 1 - ca0 * ca0)), pole = V(e * .35 + sl, 0, 1); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); kn.copy(dir).multiplyScalar(ca0 * len[0]).addScaledVector(pole, si * len[0]); aim(th, ca, kn, k); aim(ca, ft, D.clone().sub(kn), k); q.setFromAxisAngle(V(0, 1, 0), e > 0 ? .55 : -.1).multiply(foot[s]).premultiply(rq); ft.parent.getWorldQuaternion(pq).invert(); ft.quaternion.slerp(q.premultiply(pq), k); ft.updateWorldMatrix(false, true); }
        const w = Math.sin(t * 1.7) * .07 + sl * .8, g = .25 + v * .35; aim(B.L_UpperArm, B.L_Forearm, V(.86, -.62 + g + w, .30), k); aim(B.L_Forearm, B.L_Hand, V(.80, -.35 + g * .7 + w, .55), k); aim(B.R_UpperArm, B.R_Forearm, V(-.80, -.62 + g - w, -.12), k); aim(B.R_Forearm, B.R_Hand, V(-.85, -.42 + g * .8 - w, .28), k); } };
  });
}
