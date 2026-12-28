/* 책 원문 공식 시험: node theory.js <out.json>
   책이 말한 조건이 확정된 봉 마감(스토 %K가 %D를 넘는 봉)마다 책의 예측이 맞았는지 센다.
   비교 기준은 '이평 배열과 캔들 위치는 같은데 그 패턴은 없는 때'라서, 차이가 곧 패턴이 더해 준 정보다.
   방향 예측: 같은 거리(ATR 배수) 위·아래 중 예측한 쪽에 먼저 닿으면 적중.
   도달 예측: 패턴의 바닥(봉우리)이 깨지기 전에 책이 말한 이평에 닿으면 적중. */
const fs = require('fs'); const C = require('./core.js'); const { W } = C;
const TFS = ['60', '120', '240', '360', '720', 'D', '2D'], X = { small: 2, mid: 3, big: 4, ma5: 4 }, CAP = 240;
const SPLIT = Date.parse('2023-01-01T00:00:00Z'), FROM = C.PERIOD.exam[0]; /* 책의 사례는 2022년에서 끝난다 */
const UPP = { '60': '240', '120': '720', '240': 'D', '360': 'D', '720': '2D', D: 'W', '2D': 'W' }; /* 한 차트 위(4~6배에 가장 가까운 TF) */
const b5 = C.load(), M = C.frames(b5, C.LADDER);
let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

/* 배열과 위치. L=true면 정배열 기준, false면 거울 */
function state(A, i) {
  const m = [5, 10, 20, 60, 120, 240].map(p => A.ma[p][i]); if (m.some(x => !isFinite(x))) return null;
  const c = A.c[i], o = { up: 0, dn: 0 }; for (let j = 0; j < 5; j++) { if (m[j] > m[j + 1]) o.up++; else break; } for (let j = 0; j < 5; j++) { if (m[j] < m[j + 1]) o.dn++; else break; }
  o.a20 = c > m[2]; o.a60 = c > m[3]; o.m = m; o.long3 = m[2] > m[3] && m[3] > m[4] && m[4] > m[5]; o.short3 = m[2] < m[3] && m[3] < m[4] && m[4] < m[5];
  return o;
}
const inState = {
  full20: (s, L) => L ? s.up === 5 && s.a20 : s.dn === 5 && !s.a20, /* 전체 정배열 + 캔들이 20이평 위 */
  mid2060: (s, L) => L ? s.long3 && !s.a20 && s.a60 : s.short3 && s.a20 && !s.a60, /* 20>60>120>240, 캔들은 20~60 사이 */
  counter: (s, L) => L ? s.dn >= 3 : s.up >= 3, /* 역배열 속 바닥(정배열 속 천장) */
  t60: (s, L) => L ? s.dn === 3 && s.m[3] > s.m[4] && s.m[4] > s.m[5] : s.up === 3 && s.m[3] < s.m[4] && s.m[4] < s.m[5],
  t120: (s, L) => L ? s.dn === 4 && s.m[4] > s.m[5] : s.up === 4 && s.m[4] < s.m[5],
  t240: (s, L) => L ? s.dn === 5 : s.up === 5,
};
/* i봉 마감에서 확정된 패턴 */
function pattern(A, w, i, L) {
  const st = A.st[w]; if (!(L ? st.k[i] > st.d[i] && st.k[i - 1] <= st.d[i - 1] : st.k[i] < st.d[i] && st.k[i - 1] >= st.d[i - 1])) return null;
  const x = W.waveState(W.view(A, i), w, i, L); if (x.n < 2) return null; const v = s => L ? s.ext : 100 - s.ext, a = x.base[x.n - 2], b = x.base[x.n - 1];
  const d = v(b) - v(a); return { x, w, dir: d > 3 ? 'higher' : d < -3 ? 'lower' : 'same', clean: !!x.clean, triple: x.n >= 3, div: d > 3 && isFinite(a.rf) && isFinite(b.rf) && (L ? b.rf < a.rf : b.rf > a.rf), px: L ? Math.min(...x.base.slice(-2).map(s => s.px)) : Math.max(...x.base.slice(-2).map(s => s.px)), wide: a.e - a.s + 1 >= b.e - b.s + 1, vol: a.vol >= 1.5 };
}
/* 5이평 쌍바닥(쌍봉): 최근 40봉의 5이평 저점 두 개가 높아지고 방금 돌아섬 */
function ma5(A, i, L) {
  const m = A.ma[5], t = []; if (!(L ? m[i] > m[i - 1] && m[i - 1] <= m[i - 2] : m[i] < m[i - 1] && m[i - 1] >= m[i - 2])) return null;
  for (let j = i; j > i - 40 && t.length < 2; j--) if (L ? m[j - 1] <= m[j - 2] && m[j] > m[j - 1] : m[j - 1] >= m[j - 2] && m[j] < m[j - 1]) { if (!t.length || t[t.length - 1] - (j - 1) >= 5) t.push(j - 1); }
  return t.length === 2 && (L ? m[t[0]] > m[t[1]] : m[t[0]] < m[t[1]]) ? { w: 'ma5' } : null;
}
function race(A, i, L, k) { const e = A.c[i], d = k * A.atr[i], S = L ? 1 : -1; for (let j = i + 1; j < Math.min(A.n, i + CAP); j++) { const b = A.b[j], win = L ? b.h >= e + d : b.l <= e - d, lose = L ? b.l <= e - d : b.h >= e + d; if (lose) return { ok: 0, j }; if (win) return { ok: 1, j }; } return null; }
function reach(A, i, L, p, stop) { for (let j = i + 1; j < Math.min(A.n, i + CAP); j++) { const b = A.b[j], m = A.ma[p][j - 1]; if (L ? b.l < stop : b.h > stop) return { ok: 0, j }; if (L ? b.h >= m : b.l <= m) return { ok: 1, j }; } return null; }
const far = (A, i, L, p) => (L ? 1 : -1) * (A.ma[p][i] - A.c[i]) / A.atr[i];

const CLAIMS = [
  { id: 'A1', pg: 'p.133·143', nm: '정배열, 캔들이 20이평 위: 소파동 저점 하락 쌍바닥이면 더 오른다', w: 'small', st: 'full20', f: x => x.dir === 'lower' },
  { id: 'A2', pg: 'p.135·145', nm: '정배열, 캔들이 20~60이평 사이: 소파동 저점 하락 쌍바닥으로는 못 오른다', w: 'small', st: 'mid2060', f: x => x.dir === 'lower', neg: true },
  { id: 'A3', pg: 'p.137·146', nm: '같은 위치: 소파동 저점 상승 쌍바닥이면 다시 오른다', w: 'small', st: 'mid2060', f: x => x.dir === 'higher' },
  { id: 'A4', pg: 'p.139·150', nm: '같은 위치: 중파동 저점 하락 쌍바닥만으로도 다시 오른다', w: 'mid', st: 'mid2060', f: x => x.dir === 'lower' },
  { id: 'B1', pg: 'p.151', nm: '역배열 속 소파동 바닥 패턴은 10이평에 닿는다', w: 'small', st: 'counter', f: () => true, ma: 10 },
  { id: 'B2', pg: 'p.151', nm: '역배열 속 소파동 바닥 패턴은 20이평까지 닿을 수 있다', w: 'small', st: 'counter', f: () => true, ma: 20 },
  { id: 'B3', pg: 'p.155', nm: '역배열 속 중파동 바닥 패턴은 20이평에 닿는다', w: 'mid', st: 'counter', f: () => true, ma: 20 },
  { id: 'B4', pg: 'p.155', nm: '역배열 속 중파동 바닥 패턴은 60이평까지 닿을 수 있다', w: 'mid', st: 'counter', f: () => true, ma: 60 },
  { id: 'B5', pg: 'p.160', nm: '역배열 속 대파동 바닥 패턴은 60이평에 닿는다', w: 'big', st: 'counter', f: () => true, ma: 60 },
  { id: 'B6', pg: 'p.160', nm: '역배열 속 대파동 바닥 패턴은 120이평까지 닿을 수 있다', w: 'big', st: 'counter', f: () => true, ma: 120 },
  { id: 'C1a', pg: 'p.168·180', nm: '60이평까지만 역배열: 중파동 깔끔한 쌍바닥이면 추세 전환', w: 'mid', st: 't60', f: x => x.clean },
  { id: 'C1b', pg: 'p.168·180', nm: '60이평까지만 역배열: 소파동 쓰리바닥이면 추세 전환', w: 'small', st: 't60', f: x => x.triple },
  { id: 'C2a', pg: 'p.171·183', nm: '120이평까지 역배열: 대파동 깔끔한 쌍바닥이면 추세 전환', w: 'big', st: 't120', f: x => x.clean },
  { id: 'C2b', pg: 'p.171·183', nm: '120이평까지 역배열: 중파동 쓰리바닥이면 추세 전환', w: 'mid', st: 't120', f: x => x.triple },
  { id: 'C3a', pg: 'p.173·186', nm: '240이평까지 역배열: 5이평 쌍바닥이면 추세 전환', w: 'ma5', st: 't240', f: () => true },
  { id: 'C3b', pg: 'p.173·186', nm: '240이평까지 역배열: 대파동 쓰리바닥이면 추세 전환', w: 'big', st: 't240', f: x => x.triple },
  { id: 'C4', pg: 'p.176·188', nm: '대파동 저점 상승 쌍바닥 + 10이평 저점 하락(다이버전스)이면 추세 전환', w: 'big', st: 'counter', f: x => x.clean && x.div },
];
/* 같은 상태인데 패턴이 확정되지 않은 봉(비교 기준) */
const pool = {};
for (const tf of TFS) { const A = M[tf]; for (let i = 260; i < A.n - 2; i++) { const t = A.b[i].t; if (t < FROM) continue; const s = state(A, i); if (!s) continue; const h = t < SPLIT ? 0 : 1; for (const k in inState) for (const L of [true, false]) if (inState[k](s, L)) (pool[[tf, k, L, h]] ??= []).push(i); } }
const pick = (a, n) => { if (a.length <= n) return a; const o = []; for (let q = 0; q < n; q++) o.push(a[Math.floor(rnd() * a.length)]); return o; };
const baseCache = {};
function baseDir(tf, k, L, h, x) { return baseCache[[tf, k, L, h, x]] ??= (() => { const r = pick(pool[[tf, k, L, h]] || [], 3000).map(i => race(M[tf], i, L, x)).filter(Boolean); return r.length ? r.reduce((a, q) => a + q.ok, 0) / r.length : null; })(); }
const ev = [];
for (const c of CLAIMS) for (const tf of TFS) {
  const A = M[tf], ms = W.MS[tf], U = M[UPP[tf]];
  for (let i = 260; i < A.n - 2; i++) {
    if (A.b[i].t < FROM) continue; const s = state(A, i); if (!s) continue;
    for (const L of [true, false]) {
      if (!inState[c.st](s, L)) continue; const p = c.w === 'ma5' ? ma5(A, i, L) : pattern(A, c.w, i, L); if (!p || !c.f(p)) continue;
      const h = A.b[i].t < SPLIT ? 0 : 1; let r, base;
      if (c.ma) {
        const d = far(A, i, L, c.ma); if (d < 0.2) continue; /* 이미 닿아 있음 */
        const sd = (L ? 1 : -1) * (A.c[i] - p.px) / A.atr[i]; if (sd < 0.2) continue; r = reach(A, i, L, c.ma, p.px); if (!r) continue;
        /* 이평까지의 거리(ATR)와 무효선 거리가 비슷한 다른 봉 3개 */
        const P = pool[[tf, c.st, L, h]], q = []; for (let z = 0; z < 600 && q.length < 3; z++) { const j = P[Math.floor(rnd() * P.length)]; if (Math.abs(j - i) < 10) continue; const dj = far(M[tf], j, L, c.ma); if (Math.abs(dj - d) > 0.15 * d + 0.1) continue; const rj = reach(A, j, L, c.ma, A.c[j] - (L ? 1 : -1) * sd * A.atr[j]); if (rj) q.push(rj.ok); }
        if (!q.length) continue; base = q.reduce((a, b) => a + b, 0) / q.length;
      } else { r = race(A, i, L, X[c.w]); base = baseDir(tf, c.st, L, h, X[c.w]); if (!r || base == null) continue; }
      const T = A.b[i].t + ms, u = U ? W.lcIdx(U, T, W.MS[UPP[tf]]) : -1, S = L ? 1 : -1, big = A.st.big;
      const f = { up: u >= 40 && isFinite(U.st.big.d[u]) ? (U.st.big.k[u] > U.st.big.d[u]) === L : null, bigTurn: (big.k[i] > big.d[i]) === L, bigStuck: L ? big.k[i] <= 20 : big.k[i] >= 80, triple: !!p.triple, clean: !!p.clean, wide: p.wide ?? null, vol: p.vol ?? null, gap: Math.abs(A.c[i] - A.ma[20][i]) / A.atr[i] > 2, ma20: (A.ma[20][i] > A.ma[20][i - 3]) === L,
        nest: c.w === 'ma5' || c.w === 'small' ? null : (c.w === 'big' ? ['mid', 'small'] : ['small']).every(w => W.waveState(W.view(A, i), w, i, L).n >= 2),
        pair: u >= 20 ? (U.st.small.k[u] > U.st.small.d[u]) === L : null };
      ev.push({ c: c.id, tf, L, h, T, i, ok: c.neg ? 1 - r.ok : r.ok, base: c.neg ? 1 - base : base, end: A.b[r.j].t + ms, f });
    }
  }
}

/* 이평·힘의 소멸 공식: 짝이 되는 비교 기준이 따로 있어 아래에서 잰다 */
function addEvents(id, tf, i, L, r, base) { if (!r || base == null) return; const A = M[tf]; ev.push({ c: id, tf, L, h: A.b[i].t < SPLIT ? 0 : 1, T: A.b[i].t + W.MS[tf], i, ok: r.ok, base, end: A.b[r.j].t + W.MS[tf], f: {} }); }
const EXTRA = [
  { id: 'D1', pg: 'p.195~196', nm: '대파동 쌍바닥에서 나온 상승은 중파동 쌍봉에서 끝난다(내려간다)', w: 'mid' },
  { id: 'E1', pg: 'p.120', nm: '인접 이평 골든크로스 뒤에는 눌림(1 ATR 이상, 20봉 안)이 나온다', w: 'ma' },
  { id: 'E2', pg: 'p.121~122', nm: '5·20·60·120·240이평 중 3개 이상 상승이면 위로 간다', w: 'ma' },
];
const dip = (A, i, L) => { const e = A.c[i], d = A.atr[i]; let j; for (j = i + 1; j <= i + 20; j++) { if (j >= A.n) return null; if (L ? A.b[j].l <= e - d : A.b[j].h >= e + d) return { ok: 1, j }; } return { ok: 0, j: j - 1 }; };
for (const tf of TFS) {
  const A = M[tf], P = [[], []], q = [[], []], d1 = { true: null, false: null }, act = [[], []], tops = [];
  for (let i = 260; i < A.n - 22; i++) {
    if (A.b[i].t < FROM) continue; const s = state(A, i); if (!s) continue; const h = A.b[i].t < SPLIT ? 0 : 1;
    for (const L of [true, false]) {
      const b = pattern(A, 'big', i, L); if (b) d1[L] = i;
      if (d1[L] != null && i > d1[L]) { const big = A.st.big; if ((big.k[i] > big.d[i]) !== L && A.st.mid.k[i] !== undefined && i - d1[L] > 60) d1[L] = null; else { const t = pattern(A, 'mid', i, !L); if (t && t.clean) { tops.push([i, L, h]); d1[L] = null; } else act[h].push([i, L]); } }
      for (const [a, z] of [[5, 20], [20, 60], [60, 120], [120, 240]]) { const x = A.ma[a], y = A.ma[z]; if (L ? x[i] > y[i] && x[i - 1] <= y[i - 1] : x[i] < y[i] && x[i - 1] >= y[i - 1]) q[h].push([i, L]); }
      if ([5, 20, 60, 120, 240].filter(p => (A.ma[p][i] > A.ma[p][i - 1]) === L).length >= 3 && i % 5 === 0) P[h].push([i, L]);
    }
  }
  const rate = (a, f) => { const r = pick(a, 3000).map(f).filter(Boolean); return r.length ? C.mean(r.map(x => x.ok)) : null; };
  for (const h of [0, 1]) {
    const bD = rate(act[h], ([i, L]) => race(A, i, !L, 3)); for (const [i, L, hh] of tops) if (hh === h) addEvents('D1', tf, i, !L, race(A, i, !L, 3), bD);
    const all = []; for (let i = 260; i < A.n - 22; i++) if (A.b[i].t >= FROM && (A.b[i].t < SPLIT ? 0 : 1) === h) all.push(i);
    for (const L of [true, false]) { const bE = rate(all.map(i => [i, L]), ([i]) => dip(A, i, L)), bU = rate(all.map(i => [i, L]), ([i]) => race(A, i, L, 3)); for (const [i, l] of q[h]) if (l === L) addEvents('E1', tf, i, L, dip(A, i, L), bE); for (const [i, l] of P[h]) if (l === L) addEvents('E2', tf, i, L, race(A, i, L, 3), bU); }
  }
}
CLAIMS.push(...EXTRA);
/* 파동 짝(p.118): 같은 시각 %K의 상관계수 */
const corr = (ta, wa, tb, wb) => { const A = M[ta], B = M[tb], x = [], y = []; for (let i = 100; i < A.n; i++) { if (A.b[i].t < FROM) continue; const j = W.lcIdx(B, A.b[i].t + W.MS[ta], W.MS[tb]), a = A.st[wa].k[i], b = B.st[wb].k[j]; if (isFinite(a) && isFinite(b)) { x.push(a); y.push(b); } } const mx = C.mean(x), my = C.mean(y); let p = 0, q = 0, r = 0; x.forEach((v, i) => { p += (v - mx) * (y[i] - my); q += (v - mx) ** 2; r += (y[i] - my) ** 2; }); return +(p / Math.sqrt(q * r)).toFixed(2); };
const pairs = [['D', '360'], ['360', '120'], ['240', '60'], ['60', '10'], ['720', '120'], ['W', '2D']].map(([a, b]) => ({ up: W.NAME[a], dn: W.NAME[b], big: corr(a, 'small', b, 'big'), mid: corr(a, 'small', b, 'mid'), small: corr(a, 'small', b, 'small') }));
/* 달 단위로 묶어 재추출한 90% 구간 */
function ci(x, g) { const m = {}; for (const e of x) { const k = new Date(e.T).toISOString().slice(0, 7), q = m[k] ??= [0, 0]; q[0] += g(e); q[1]++; } const G = Object.values(m), v = []; for (let b = 0; b < 800; b++) { let a = 0, n = 0; for (let k = 0; k < G.length; k++) { const q = G[Math.floor(rnd() * G.length)]; a += q[0]; n += q[1]; } v.push(a / n); } v.sort((p, q) => p - q); return [v[40], v[759]]; }
const r3 = x => +x.toFixed(3), sum = x => { if (x.length < 15) return { n: x.length }; const [lo, hi] = ci(x, e => e.ok - e.base); return { n: x.length, hit: r3(C.mean(x.map(e => e.ok))), base: r3(C.mean(x.map(e => e.base))), diff: r3(C.mean(x.map(e => e.ok - e.base))), lo: r3(lo), hi: r3(hi) }; };
const FE = ['nest', 'pair', 'up', 'bigTurn', 'bigStuck', 'triple', 'clean', 'wide', 'vol', 'gap', 'ma20'];
const out = { createdAt: new Date().toISOString(), dataTo: new Date(b5.at(-1).t + 3e5).toISOString(), split: '2023-01-01', pairs, claims: CLAIMS.map(c => { const x = ev.filter(e => e.c === c.id); return { id: c.id, pg: c.pg, nm: c.nm, w: c.w, all: sum(x), book: sum(x.filter(e => !e.h)), after: sum(x.filter(e => e.h)), long: sum(x.filter(e => e.L)), short: sum(x.filter(e => !e.L)), tf: Object.fromEntries(TFS.map(t => [t, sum(x.filter(e => e.tf === t))])), feat: Object.fromEntries(FE.map(k => [k, [true, false].map(v => { const y = x.filter(e => e.f[k] === v); return { all: sum(y), h0: sum(y.filter(e => !e.h)).diff ?? null, h1: sum(y.filter(e => e.h)).diff ?? null }; })])) }; }) };
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1)); fs.writeFileSync(process.argv[2].replace('.json', '-events.json'), JSON.stringify(ev));
const pc = x => x == null ? '-' : (x * 100).toFixed(0);
for (const c of out.claims) console.log(c.id.padEnd(4), `n${c.all.n} 적중${pc(c.all.hit)} 기준${pc(c.all.base)} 차${pc(c.all.diff)} [${pc(c.all.lo)},${pc(c.all.hi)}] | 전 ${pc(c.book.diff)} (n${c.book.n}) 후 ${pc(c.after.diff)} [${pc(c.after.lo)},${pc(c.after.hi)}] (n${c.after.n}) | 롱 ${pc(c.long.diff)} 숏 ${pc(c.short.diff)} | ` + FE.map(k => `${k}:${c.feat[k].map(v => pc(v.all.diff) + '(' + pc(v.h0) + ',' + pc(v.h1) + ')').join('/')}`).join(' '));
console.log(JSON.stringify(pairs));
