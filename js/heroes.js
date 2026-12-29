// 내 캐릭터 여섯
import { THREE } from './fx.js';
export const HEROES = ['haru', 'narae', 'gaon', 'sol', 'worker', 'worker2'];
export function makeHeroes(actor) {
  return HEROES.map(n => {
    const A = actor(n), B = {}, u = A.look.body.u, mt = u.uPal.value, base = mt[3].getHex(), base2 = mt[4].getHex(); A.o.traverse(o => { if (/^Bip01/.test(o.name)) B[o.name.replace(/^Bip01_?/, '')] = o; });
    return { o: A.o, h: 1.62, base, root: A.root, look: A.look, hand: () => B.L_Hand.getWorldPosition(new THREE.Vector3()), color(c) { mt[3].set(c); if (c === base) mt[4].setHex(base2); else mt[4].copy(mt[3]).multiplyScalar(.72); }, play: A.play, wave: A.wave,
      /* 걷는 빠르기에 따라 머리카락이 뒤로 날린다 */
      update(dt, W) { A.mx.update(dt); u.uLift.value += ((W && W.vel > .5 ? Math.min(1, W.vel / 7) : 0) - u.uLift.value) * Math.min(1, dt * 3); } };
  });
}
