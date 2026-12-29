// 현장 1호 부지(세계 좌표). 지형 고르기와 모형 배치가 함께 쓴다
export const S1 = { x: 80, z: 22.5, y: .3, hw: 14.6, hd: 11.1, zc: -.5 };
export const lotD = (x, z) => Math.hypot(Math.max(Math.abs(x - S1.x) - S1.hw, 0), Math.max(Math.abs(z - S1.z - S1.zc) - S1.hd, 0));
