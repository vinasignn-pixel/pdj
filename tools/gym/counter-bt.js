/* 2026-12-31 "상승 힘에 맞선 숏" 실수 시험(롱은 거울): node counter-bt.js [out.json]
   30일 23:50 숏과 같은 틀: 10분 중·대파동 두 번째 봉우리 확정 + 1H 중파동 '또는' 대파동이 %D 아래 + 4H 대파동 %D 아래
   + 최근 3시간 안에 1H·2H·4H·6H의 20·60·120이평 중 2개 이상에 닿음. 손절 = 24시간 고점 너머(0.6~2.5%), 익절 1.25R/1.6R(그 숏의 비율), 48시간.
   거르기(F)와 조기 정리(X)는 결과를 보기 전에 정했다. 채택 기준은 league.js 와 같은 네 가지. */
const fs = require('fs'), C = require('./core.js'), S = require('../score.js'); const { W } = C;
const b5 = C.load(), M = C.frames(b5, ['10', '60', '120', '240', '360', '2D']), H = 36e5, LIFE = 48 * H;
const ix = (tf, T) => W.lcIdx(M[tf], T, W.MS[tf]);
const side = (tf, w, T, s) => { const i = ix(tf, T), x = M[tf].st[w]; return isFinite(x.d[i]) ? Math.sign(x.k[i] - x.d[i]) * s : 0; }; /* +1 = 매매 방향, -1 = 반대 */
function run(e, i0, L, sl, exitT) { /* 1차 1.25R 절반, 나머지 본절 → 1.6R */
  const s = L ? 1 : -1, r = s * (e - sl), fee = C.COST * e / r; let half = false, i;
  for (i = i0; i < b5.length && b5[i].t < Math.min(b5[i0].t + LIFE, exitT); i++) {
    const b = b5[i], lo = s * ((L ? b.l : b.h) - e) / r, hi = s * ((L ? b.h : b.l) - e) / r;
    if (lo <= (half ? 0 : -1)) return { R: (half ? 0.625 : -1) - fee, t1: b.t };
    if (!half && hi >= 1.25) { half = true; if (hi < 1.6) continue; }
    if (half && hi >= 1.6) return { R: 0.625 + 0.8 - fee, t1: b.t };
  }
  if (i >= b5.length) return null;
  const m = s * (b5[i].o - e) / r; return { R: (half ? 0.625 + 0.5 * m : m) - fee, t1: b5[i].t };
}
const MINR = +(process.env.MINR || 0.006), GAP = +(process.env.GAP || 0); /* 민감도 확인용: 손절 폭 하한, F1에서 %K와 %D의 최소 차이 */
const all = [], last = {};
for (const L of [true, false]) for (const p of S.patterns(M['10'], L)) {
  const T = p.t, s = L ? 1 : -1; if (T < C.PERIOD.exam[0] || T < (last[L] || 0)) continue;
  const mid1 = side('60', 'mid', T, s), big1 = side('60', 'big', T, s); if (!(mid1 > 0 || big1 > 0) || side('240', 'big', T, s) <= 0) continue;
  const i0 = C.idx5(b5, T); if (i0 < 300 || i0 >= b5.length) continue; const e = b5[i0].o;
  let x3 = L ? Infinity : -Infinity, x24 = x3; const ext = L ? Math.min : Math.max; /* 숏이면 고점, 롱이면 저점 */
  for (let j = i0 - 288; j < i0; j++) { const x = L ? b5[j].l : b5[j].h; x24 = ext(x24, x); if (j >= i0 - 36) x3 = ext(x3, x); }
  let hit = 0; for (const tf of ['60', '120', '240', '360']) for (const q of [20, 60, 120]) { const m = M[tf].ma[q][ix(tf, T)]; if (L ? m >= x3 && m <= e * 1.002 : m <= x3 && m >= e * 0.998) hit++; }
  if (hit < 2) continue;
  const far = x24 * (L ? 0.999 : 1.001), rp = Math.min(0.025, Math.max(MINR, Math.abs(far - e) / e)), sl = e * (1 - s * rp);
  const r = run(e, i0, L, sl, Infinity); if (!r) continue; last[L] = T + 6 * H;
  /* 조기 정리: 진입 뒤 1H 마감마다 확인 */
  let x1 = Infinity, x2 = Infinity; const A = M['60'];
  for (let j = ix('60', T) + 1; j < A.n && A.b[j].t + H < r.t1; j++) { const bg = (A.st.big.k[j] - A.st.big.d[j]) * s < 0, md = (A.st.mid.k[j] - A.st.mid.d[j]) * s < 0, t = A.b[j].t + H;
    if (x1 === Infinity && bg && md) x1 = t; if (x2 === Infinity && bg && (A.c[j] - A.ma[60][j]) * s < 0) x2 = t; }
  const v4 = W.view(M['240'], ix('240', T)), q4 = W.waveState(v4, 'mid', v4.n - 1, !L), i2 = ix('2D', T), m2 = M['2D'].ma[20][i2];
  all.push({ T, t0: T, L, p: C.periodOf(T), R: r.R, X1: x1 < Infinity ? run(e, i0, L, sl, x1).R : r.R, X20: x2 < Infinity ? run(e, i0, L, sl, x2).R : r.R, x1: x1 < Infinity, x2: x2 < Infinity,
    f1: big1 < 0 && Math.abs(M['60'].st.big.k[ix('60', T)] - M['60'].st.big.d[ix('60', T)]) >= GAP, f2: q4.n >= 2 && !q4.open && q4.cross, f3: side('2D', 'mid', T, s) < 0 && (m2 - e) * -s > 0 });
}
const r3 = x => x == null ? null : +x.toFixed(3);
const RULES = { F1: ['1H 대파동이 반대면 쉼', x => !x.f1], F2: ['4H 중파동 반대 패턴 성립이면 쉼', x => !x.f2], F3: ['2D 중파동이 반대이고 20이평 미도달이면 쉼', x => !x.f3], F23: ['F2 또는 F3이면 쉼', x => !x.f2 && !x.f3], F123: ['셋 중 하나라도면 쉼', x => !x.f1 && !x.f2 && !x.f3], X1: ['1H 중·대파동이 모두 반대로 마감하면 정리', null], X20: ['C20: 1H 60이평 너머 + 1H 대파동 반대 마감이면 정리', null] };
function boot(base, k) { const g = {}; for (const x of base) { const q = g[new Date(x.T).toISOString().slice(0, 7)] ??= [0, 0, 0, 0]; q[0] += x.R; q[1]++; if (k(x)) { q[2] += x.R; q[3]++; } } const G = Object.values(g), v = []; let s = 99; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let b = 0; b < 2000; b++) { const t = [0, 0, 0, 0]; for (let i = 0; i < G.length; i++) { const q = G[Math.floor(rnd() * G.length)]; for (let j = 0; j < 4; j++) t[j] += q[j]; } if (t[3]) v.push(t[2] / t[3] - t[0] / t[1]); } v.sort((a, b) => a - b); return [r3(v[Math.floor(v.length * .05)]), r3(v[Math.floor(v.length * .95)])]; }
const av = a => a.length ? r3(C.mean(a.map(x => x.R))) : null, out = {};
for (const dir of ['전체', '숏', '롱']) { const D = all.filter(x => dir === '전체' || x.L === (dir === '롱')); out[dir] = {};
  for (const p of ['exam', 'practice', 'live']) { const b = D.filter(x => x.p === p), o = out[dir][p] = { base: { n: b.length, avg: av(b) } };
    for (const [id, [nm, k]] of Object.entries(RULES)) { if (b.length < 3) continue;
      if (k) { const a = b.filter(k), z = b.filter(x => !k(x)); o[id] = { nm, n: a.length, avg: av(a), cutN: z.length, cutAvg: av(z), gain: a.length ? r3(av(a) - av(b)) : null, ci: boot(b, k) }; }
      else { const a = b.map(x => ({ ...x, R: x[id] })), d = b.map((x, i) => ({ t0: x.T, R: a[i].R - x.R })), h = b.filter(x => id === 'X1' ? x.x1 : x.x2); o[id] = { nm, n: a.length, avg: av(a), cutN: h.length, gain: r3(av(a) - av(b)), ci: C.ci(d).map(r3) }; } } } }
for (const id in RULES) { const e = out['전체'].exam[id], q = out['전체'].practice[id]; out[id] = { gates: [q.gain > 0, e.gain > 0, e.ci[0] > 0, e.avg > 0] }; out[id].adopt = out[id].gates.every(Boolean); }
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify({ createdAt: new Date().toISOString(), cost: C.COST, ...out }, null, 1));
for (const dir of ['전체', '숏', '롱']) for (const p of ['exam', 'practice', 'live']) { const o = out[dir][p]; console.log(dir, p, JSON.stringify(o.base)); for (const id in RULES) if (o[id]) console.log('   ', id.padEnd(5), `남김 ${o[id].n} ${o[id].avg} | 해당 ${o[id].cutN} ${o[id].cutAvg ?? ''} | 차 ${o[id].gain} [${o[id].ci}]`); }
for (const id in RULES) console.log(id, out[id].gates.map(Number).join(''), out[id].adopt);
console.log(JSON.stringify(all.filter(x => x.p === 'live').map(x => [S.kst(x.T), x.L ? '롱' : '숏', r3(x.R), r3(x.X1), r3(x.X20), +x.f1, +x.f2, +x.f3])));
