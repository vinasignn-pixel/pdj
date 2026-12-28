/* 한 TF의 모든 신호를 찾아 채점한다: node signals.js <tf> <out.json>
   지금 홈페이지에 올라가는 셋업(on=true)과 나머지 셋업 후보를 모두 적는다. */
const C = require('./core.js');
const { W } = C; W.setWatch(null); // 화면용 관찰 후보 제한을 풀고 전체 셋업을 채점
const { features } = require('./features.js');
const [tf, outF] = process.argv.slice(2);
const WNEXT = { big: 'mid', mid: 'small' };
const b5 = C.load();
const need = [...new Set([...C.LADDER, tf, W.UP[tf]])];
const M = C.frames(b5, need);
const A = M[tf], ms = W.MS[tf];
const from = C.PERIOD.exam[0];

/* 힘의 소멸 익절: 진입 뒤 한 단계 작은 파동에 반대 쌍봉(쌍바닥)이 확정되는 첫 봉 마감 */
function exitTime(s) {
  const src = s.w || (/R1/.test(s.kind) ? 'big' : /R2|C1|C4/.test(s.kind) ? 'mid' : 'small'), nx = WNEXT[src]; if (!nx) return null;
  const st = A.st[nx];
  for (let j = s.i + 1; j < Math.min(A.n, s.i + s.H); j++) {
    const x = s.long ? st.k[j] < st.d[j] && st.k[j - 1] >= st.d[j - 1] : st.k[j] > st.d[j] && st.k[j - 1] <= st.d[j - 1]; if (!x) continue;
    const q = W.waveState(W.view(A, j), nx, j, !s.long);
    if (q.n >= 2 && q.base[q.n - 1].s > s.i) return A.b[j].t + ms;
  }
  return null;
}
const out = [];
const short = W.SHORT[tf];
for (let i = 262; i < A.n - 1; i++) {
  if (A.b[i].t + ms < from) continue;
  const list = [];
  for (const s of W.detectAt(M, tf, i)) list.push([s, W.passes(s.id)]);
  if (tf !== '5') for (const s of W.formAt(M, tf, i)) list.push([s, W.formGrade(s.id).ok]);
  for (const [s, on] of list) {
    if (short && !on) continue; /* 단기봉은 지금 쓰는 셋업만 */
    const q = { T: s.T, long: s.long, sl: s.sl, tp: s.tp, life: s.H * ms };
    const r = C.score(b5, q); if (!r || r.out === 'skip' || r.out === 'open') continue;
    const h = C.score(b5, q, { half: true }), x = C.score(b5, q, { exitT: exitTime(s) });
    out.push({ id: s.id, kind: s.kind, tf, long: s.long, T: s.T, sl: s.sl, tp: s.tp, life: q.life, on, ...r, Rhalf: h.R, Rexit: x.R, xt1: x.t1, f: features(M, s, need) });
  }
}
require('fs').writeFileSync(outF, JSON.stringify(out));
console.log(tf, out.length, 'on', out.filter(x => x.on).length);
