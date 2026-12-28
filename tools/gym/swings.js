/* 큰 구간 복기: node swings.js <out.json> [시작일] [되돌림 %]
   지나간 큰 상승·하락 구간마다 힘의 근원, 도달 이평, 힘의 소멸을 책 순서로 찾고, 그때 알 수 있었던 시각과 가격을 함께 적는다.
   구간의 시작과 끝은 지나고 나서야 정해진다. 그래서 '확정 시각'과 '그때 이미 지나간 폭'을 반드시 같이 보여 준다. */
const fs = require('fs'); const C = require('./core.js'); const { W } = C;
const [outF, start = '2025-01-01', pct = '12'] = process.argv.slice(2);
const b5 = C.load(), M = C.frames(b5, C.LADDER), H = M['60'], TH = +pct / 100, F0 = Date.parse(start + 'T00:00:00Z');
const WN = { big: '대파동', mid: '중파동', small: '소파동' }, NX = { big: 'mid', mid: 'small' }, SC = ['W', '3D', '2D', 'D', '720', '360', '240'];
/* 1시간봉 고가·저가 지그재그 */
const piv = []; { let hi = 0, lo = 0, dir = 0; for (let i = 1; i < H.n; i++) { const b = H.b[i]; if (dir >= 0 && b.h > H.b[hi].h) hi = i; if (dir <= 0 && b.l < H.b[lo].l) lo = i;
  if (dir >= 0 && b.l < H.b[hi].h * (1 - TH)) { piv.push({ i: hi, top: true, p: H.b[hi].h }); dir = -1; lo = i; } else if (dir <= 0 && b.h > H.b[lo].l * (1 + TH)) { piv.push({ i: lo, top: false, p: H.b[lo].l }); dir = 1; hi = i; } }
  piv.push(dir > 0 ? { i: hi, top: true, p: H.b[hi].h, open: true } : { i: lo, top: false, p: H.b[lo].l, open: true }); }
const cross = (st, i, L) => L ? st.k[i] > st.d[i] && st.k[i - 1] <= st.d[i - 1] : st.k[i] < st.d[i] && st.k[i - 1] >= st.d[i - 1];
const name = (x, L) => (x.triple ? (L ? '쓰리바닥' : '쓰리봉') : (L ? '쌍바닥' : '쌍봉'));
/* t0~t1 사이에 확정된 패턴 가운데 p(구간의 극값)를 바닥·봉우리로 품은 것 */
function patterns(t0, t1, p, L, tfs, ws = ['big', 'mid']) {
  const o = []; for (const tf of tfs) { const A = M[tf], ms = W.MS[tf]; for (const w of ws) for (let i = Math.max(40, W.lcIdx(A, t0, ms)); i < A.n && A.b[i].t + ms <= t1; i++) {
    if (!cross(A.st[w], i, L)) continue; const x = W.waveState(W.view(A, i), w, i, L); if (x.n < 2) continue; const b = x.base.slice(-3); if (!b.some(s => Math.abs(s.px / p - 1) < 1e-6)) continue;
    o.push({ tf, w, i, t: A.b[i].t + ms, px: A.c[i], nm: name(x, L), clean: !!x.clean, div: !!x.div, vals: b.map(s => +s.ext.toFixed(1)), at: b.map(s => A.b[s.iExt].t), pxs: b.map(s => s.px) }); break; } }
  return o;
}
const RK = Object.fromEntries(SC.map((t, i) => [t, SC.length - i])), out = [];
for (let q = 0; q + 1 < piv.length; q++) {
  const a = piv[q], z = piv[q + 1], t0 = H.b[a.i].t, t1 = H.b[z.i].t + 36e5; if (t1 < F0) continue; const L = !a.top, S = L ? 1 : -1, size = Math.abs(z.p - a.p);
  const P = patterns(t0, t1, a.p, L, SC); P.forEach(x => { x.used = +(S * (x.px - a.p) / size).toFixed(2); });
  /* 힘의 근원: 절반이 지나기 전에 확정된 것 중 가장 큰 TF, 같은 TF면 큰 파동 */
  const O = P.filter(x => x.used < 0.5).sort((x, y) => RK[y.tf] - RK[x.tf] || (y.w === 'big') - (x.w === 'big'))[0] || null, first = P.slice().sort((x, y) => x.t - y.t)[0] || null;
  const r = { t0, t1, up: L, from: a.p, to: z.p, pct: +((z.p / a.p - 1) * 100).toFixed(1), open: !!z.open, origin: O && { ...O, tfn: W.NAME[O.tf], wn: WN[O.w] }, first: first && { ...first, tfn: W.NAME[first.tf], wn: WN[first.w] }, all: P.map(x => `${W.NAME[x.tf]} ${WN[x.w]} ${x.nm}`) };
  const D = M.D, dj = W.lcIdx(D, t0, 864e5), ar = dj > 240 ? W.arrangement(D, dj) : null; r.arr = ar && ar.txt;
  if (O) {
    const A = M[O.tf], ms = W.MS[O.tf], i1 = W.lcIdx(A, t1 + ms, ms); r.reach = [];
    for (const p of [10, 20, 60, 120, 240]) { const m0 = A.ma[p][O.i]; if (!isFinite(m0) || S * (m0 - O.px) <= 0) { if (isFinite(m0)) r.reach.push([p, 'pass']); continue; } let hit = 0; for (let j = O.i + 1; j <= i1; j++) if (L ? A.b[j].h >= A.ma[p][j] : A.b[j].l <= A.ma[p][j]) { hit = A.b[j].t; break; } r.reach.push([p, hit || null]); }
    const e = patterns(t1 - 36e5, t1 + 40 * ms, z.p, !L, [O.tf], [NX[O.w]])[0]; if (e) r.end = { nm: e.nm, wn: WN[e.w], tfn: W.NAME[e.tf], t: e.t, px: e.px, vals: e.vals, gave: +(S * (z.p - e.px) / size).toFixed(2) };
  }
  out.push(r);
}
/* 같은 근원 신호가 큰 구간으로 이어지지 않은 비율 */
const sig = {}; for (const tf of ['D', '720', '360', '240']) for (const w of ['big', 'mid']) { const A = M[tf], ms = W.MS[tf]; let n = 0, ok = 0; for (let i = 262; i < A.n; i++) { const t = A.b[i].t + ms; if (t < C.PERIOD.exam[0] || t > piv.at(-1).t) continue; for (const L of [true, false]) { if (!cross(A.st[w], i, L)) continue; const x = W.waveState(W.view(A, i), w, i, L); if (x.n < 2) continue; n++; const px = x.base.slice(-3).map(s => s.px); if (piv.some(v => !v.top === L && H.b[v.i].t < t && px.some(p => Math.abs(p / v.p - 1) < 1e-6))) ok++; } } sig[W.NAME[tf] + ' ' + WN[w]] = [n, +(ok / n).toFixed(3)]; }
const hist = piv.filter(v => H.b[v.i].t >= C.PERIOD.exam[0]).length;
fs.writeFileSync(outF, JSON.stringify({ createdAt: new Date().toISOString(), pct: +pct, swings: out, sig, pivots: hist }, null, 1));
const k = t => new Date(t + 324e5).toISOString().slice(0, 16).replace('T', ' ');
for (const r of out) console.log(k(r.t0), '→', k(r.t1), r.pct + '%', r.from.toFixed(0), r.to.toFixed(0), '| 근원', r.origin ? `${r.origin.tfn} ${r.origin.wn} ${r.origin.nm} ${r.origin.vals.join('>')} 확정 ${k(r.origin.t)} 지나간 ${r.origin.used}` : '없음', '| 첫', r.first ? `${r.first.tfn} ${r.first.wn} ${r.first.used}` : '-', '| 도달', (r.reach || []).map(x => x[0] + (x[1] === 'pass' ? '~' : x[1] ? 'O' : 'X')).join(' '), '| 소멸', r.end ? `${r.end.wn} ${r.end.nm} 되돌림 ${r.end.gave}` : '-');
console.log(out.length, '전체 전환점', hist, JSON.stringify(sig));
