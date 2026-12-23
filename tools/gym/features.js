const C = require('./core.js');
const { W } = C;
const WNEXT = { big: 'mid', mid: 'small' };
/* 규칙 후보가 쓰는 특징값. 모두 신호 시각에 마감된 봉만 본다 */
function features(M, s, need) {
  const tf = s.tf, V = C.windowAt(M, s.T, need), L = s.long, f = {};
  const rank = C.LADDER.indexOf(tf === '5' ? '10' : tf === '15' ? '30' : tf);
  /* 반대편 힘: 더 큰 TF 대·중파동에 확정된 반대 패턴이 있고 아직 최소 도달 이평(대 60·중 20)에 안 닿음 */
  f.counter = C.LADDER.slice(0, tf === '5' || tf === '15' ? rank + 1 : rank).some(u => {
    const U = V[u]; if (!U) return false; const i = U.n - 1;
    return ['big', 'mid'].some(w => {
      const x = W.waveState(U, w, i, !L); if (x.n < 2 || x.open || !(x.clean || x.triple || x.div)) return false;
      const p = w === 'big' ? 60 : 20, e = x.base[x.n - 1].e; if (!isFinite(U.ma[p][i])) return false;
      for (let j = e; j <= i; j++) { const m = U.ma[p][j]; if (!L ? U.b[j].h >= m : U.b[j].l <= m) return false; }
      return true;
    });
  });
  /* 힘의 소멸: 같은 TF 한 단계 작은 파동에 이미 반대 쌍봉·쌍바닥이 확정됨 */
  const src = s.w || (/R1/.test(s.kind) ? 'big' : /R2|C1|C4/.test(s.kind) ? 'mid' : 'small'), nx = WNEXT[src];
  f.spent = false;
  if (nx) { const x = W.waveState(V[tf], nx, V[tf].n - 1, !L); f.spent = x.n >= 2 && !x.open && !!(x.clean || x.triple); }
  const up = V[W.UP[tf]];
  if (up) { const i = up.n - 1, k = up.st.big.k[i], d = up.st.big.d[i]; f.upBig = isFinite(k) && isFinite(d) ? (k > d) === L : null; }
  const ar = W.arrangement(V[tf], V[tf].n - 1); f.mixed = ar.up < 3 && ar.dn < 3; f.withTrend = (L ? ar.up : ar.dn) >= 3;
  try { const k = W.tfLink(Object.fromEntries(C.LADDER.filter(t => V[t]).map(t => [t, V[t]]))); f.link = k.dir === 0 ? 0 : (k.dir > 0) === L ? 1 : -1; f.linkState = k.state; f.linkTf = k.base || null; } catch (e) { f.link = null; }
  return f;
}
module.exports = { features };
