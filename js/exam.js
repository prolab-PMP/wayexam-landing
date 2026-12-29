// 문항 풀: 과목별로 [대사, 장면, 통계]를 한데 묶는다
import { SUBJECTS } from './data.js';
import { KEYS, EXTRA } from './extra.js';
import { STUDY } from './study.js';
import { SCENES } from './scenes.js';
import { MEP_QS } from './mep.js';
import { SPECIAL, generic } from './more.js';
import { FREQ, ROUNDS } from './db.js';
const SP = { 하인리히이론: '하인리히 이론', 버드이론: '버드 이론', 안전보건교육시간: '안전보건교육 시간', 시각표시장치: '시각 표시장치', 시스템신뢰도: '시스템 신뢰도', 인간기계비교: '인간과 기계 비교', 인간기계시스템: '인간-기계 시스템', 시설물안전점검: '시설물 안전점검', 기인물가해물: '기인물과 가해물', 사고예방5단계: '사고예방 5단계', 안전심리5요소: '안전심리 5요소', 재해예방4원칙: '재해예방 4원칙', 차량계건설기계: '차량계 건설기계', 차량계하역운반기계: '차량계 하역운반기계', 산업안전보건위원회: '산업안전보건 위원회' };
const fr = (s, k) => FREQ[s]?.[k] || [0, 0];
export const POOL = [...SUBJECTS.map((S, s) => [
  ...S.qs.map((q, i) => ({ ...q, id: s + '-' + i, s, k: KEYS[s][i], f: fr(s, KEYS[s][i]), say: SCENES[s][i][0], study: STUDY[s][i], scene: SCENES[s][i][1] })),
  ...EXTRA[s].map((q, i) => ({ ...q, id: s + '-x' + i, s, f: fr(s, q.k), say: '', study: q.s, scene: SPECIAL[q.k] || generic(q), plain: true, board: !SPECIAL[q.k] }))
]), MEP_QS.map((q, i) => ({ ...q, id: '5-' + i, s: 5, k: q.t, f: [0, 0], say: q.say, study: STUDY[5][i], scene: q.scene }))];
export const NAMES = [...SUBJECTS.map(s => s.name), '건축설비 맛보기'];
export const label = k => SP[k] || k;
export const often = q => q.f[1] ? `${ROUNDS}회 중 ${q.f[1]}회 출제` : '';
/* 출제 회차가 많을수록 자주. 못 맞힌 것 → 안 본 것 → 맞힌 것 순으로 먼저 */
export const weight = (q, seen) => (.6 + q.f[1] ** 1.1) * (seen[q.id] === 0 ? 3 : seen[q.id] === undefined ? 1.6 : .5);
export const draw = (list, seen, rnd = Math.random) => { let sum = 0; const w = list.map(q => { const v = weight(q, seen); sum += v; return v; }); let r = rnd() * sum; for (let i = 0; i < list.length; i++) if ((r -= w[i]) <= 0) return list[i]; return list[list.length - 1]; };
export const shuffle = (q, rnd = Math.random) => { const o = q.o.map((t, i) => [t, i]); for (let i = 3; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return { o: o.map(x => x[0]), a: o.findIndex(x => x[1] === q.a) }; };
