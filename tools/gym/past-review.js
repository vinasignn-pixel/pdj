/* 과거 차트 복기(사용자 요청 2026-12-31): 12-18~31 복기에서 나온 세 원인이 2018-07부터의 차트에서도 반복되는지, 바꾸면 나아지는지.
   node past-review.js link <몫> <전체> <out.json>   6시간봉 마감마다 11단계 연계 결론과 TF별 방향을 저장(몫으로 나눠 동시에 실행)
   node past-review.js test <link파일,...> <out.json>  방향 적중 · 변동 폭 · 진입 방식(눌림/바로/돌파) × 손절 폭 × 손익비
   node past-review.js fade <link파일,...>          결과를 본 뒤 만든 탐색: 아홉 방향이 쏠렸을 때 반대로 들어가기, 비용이 손실에서 차지하는 몫
   node past-review.js edge <60|240>                 신호 가격이 구간 끝을 넘었을 때의 성적
   정의와 채택 기준(league.js 와 같은 네 가지)은 결과를 보기 전에 정했다. 방향이 없는(관망) 시각은 매매하지 않는다. */
const fs = require('fs'), C = require('./core.js'), { W } = C, H = 36e5, H6 = 6 * H;
const [mode, a1, a2, a3] = process.argv.slice(2), b5 = C.load(), r3 = x => x == null || !isFinite(x) ? null : +x.toFixed(3);
const SIDES = [['W', 'big'], ['3D', 'mid'], ['2D', 'mid'], ['D', 'big'], ['D', 'mid'], ['720', 'big'], ['360', 'big'], ['240', 'big'], ['60', 'big']];
const S = l => { const s = C.summary(l); return s.n ? { n: s.n, win: r3(s.win), avg: r3(s.avg), lo: r3(s.lo), hi: r3(s.hi) } : { n: 0 }; };
const lap = l => { let busy = 0; return l.filter(x => x.T >= busy && (busy = x.t1)); };
if (mode === 'link') {
  const M = C.frames(b5, C.LADDER), out = [], end = b5[b5.length - 1].t; let k = 0;
  for (let T = C.PERIOD.exam[0]; T < end; T += H6) { if (k++ % +a2 !== +a1) continue;
    const V = C.windowAt(M, T), q = W.tfLink(V), s = {}; for (const [tf, w] of SIDES) if (V[tf]) { const i = V[tf].n - 1; s[tf + w] = Math.sign(V[tf].st[w].k[i] - V[tf].st[w].d[i]); }
    out.push({ T, dir: q.dir, st: q.state, s }); }
  fs.writeFileSync(a3, JSON.stringify(out)); console.log(out.length);
}
if (mode === 'test') {
  const L = a1.split(',').flatMap(f => JSON.parse(fs.readFileSync(f))).sort((x, y) => x.T - y.T), out = { dir: {}, range: {}, entry: {} };
  for (const x of L) { x.i = C.idx5(b5, x.T); x.p = C.periodOf(x.T); x.px = b5[x.i].o; let h = 0, l = 1e9; for (let j = x.i; j < Math.min(b5.length, x.i + 288); j++) { h = Math.max(h, b5[j].h); l = Math.min(l, b5[j].l); } x.rng = (h - l) / x.px; }
  L.forEach((x, n) => { const v = L.slice(Math.max(0, n - 44), Math.max(0, n - 3)).map(y => y.rng).sort((p, q) => p - q); x.V = v.length > 20 ? v[v.length >> 1] : null; }); /* 이미 끝난 24시간 폭 41개(10일)만 */
  const P = ['exam', 'practice'];
  /* 1. 방향 */
  for (const p of P) { const D = L.filter(x => x.p === p), o = out.dir[p] = {}, F = { '연계 결론': x => x.dir, '연계 결론(진입 가능 상태)': x => x.st === 'go' ? x.dir : 0, '아홉 방향 중 7개 이상 일치': x => { const s = Object.values(x.s).reduce((q, y) => q + y, 0); return Math.abs(s) >= 5 ? Math.sign(s) : 0; } }; for (const [tf, w] of SIDES) F[tf + ' ' + w] = x => x.s[tf + w] || 0;
    for (const f in F) { o[f] = {}; for (const h of [6, 24, 48]) { const z = D.map(x => ({ t0: x.T, d: F[f](x), m: b5[Math.min(b5.length - 1, C.idx5(b5, x.T + h * H))].o / x.px - 1 })).filter(x => x.d); const up = z.filter(x => x.m > 0).length / z.length, long = z.filter(x => x.d > 0).length / z.length;
      const e = C.ci(z.map(x => ({ t0: x.t0, R: x.d * x.m > 0 ? 1 : 0 })), x => x.R, 400); o[f][h] = { n: z.length, hit: r3(z.filter(x => x.d * x.m > 0).length / z.length), base: r3(up * long + (1 - up) * (1 - long)), lo: r3(e[0]), hi: r3(e[1]) }; } } }
  /* 2. 변동 폭 */
  const med = a => a.sort((x, y) => x - y)[a.length >> 1];
  for (const x of L) { const y = new Date(x.T).getUTCFullYear(); (out.range[y] ??= []).push(x); }
  for (const y in out.range) { const z = out.range[y].filter(x => x.V); out.range[y] = { med: r3(med(z.map(x => x.rng * 100))), errPast: r3(med(z.map(x => Math.abs(x.V / x.rng - 1)))), errHalf: r3(med(z.map(x => Math.abs(x.V / 2 / x.rng - 1)))) }; }
  /* 3. 진입 방식. 거리 단위 = V. 눌림·돌파 폭 0.25V, 주문 6시간 유효, 진입 뒤 96시간. 눌림 주문은 1차 익절가에 먼저 닿으면 취소 */
  const G = 0.25, LIFE = 96 * H;
  const go = (x, d, st, k, rr) => { const w = st === '눌림' ? -G : st === '돌파' ? G : 0, e0 = x.px * (1 + d * w * x.V), risk = k * x.V; let i = x.i, i1 = Math.min(b5.length - 1, x.i + 72);
    if (w) { const tp0 = e0 * (1 + d * rr * risk); for (; i < i1; i++) { const b = b5[i]; if (w < 0 ? d * ((d > 0 ? b.l : b.h) - e0) <= 0 : d * ((d > 0 ? b.h : b.l) - e0) >= 0) break; if (w < 0 && d * ((d > 0 ? b.h : b.l) - tp0) >= 0) return { miss: 'tp' }; } if (i >= i1) return { miss: '미도달' }; i++; }
    const T = b5[i].t, e = b5[i].o, r = C.score(b5, { T, long: d > 0, sl: e * (1 - d * risk), tp: e * (1 + d * rr * risk), life: LIFE }); return r && r.R != null ? { ...r, T: x.T } : { miss: 'x' }; };
  for (const st of ['눌림', '바로', '돌파']) for (const k of [0.35, 0.5, 0.75, 1]) for (const rr of [1.2, 2.5]) { const o = out.entry[`${st} 손절${k}V 손익비${rr}`] = {};
    for (const p of P) { const D = L.filter(x => x.p === p && x.V && x.dir), a = lap(D.map(x => go(x, x.dir, st, k, rr)).filter(x => x.R != null)), z = lap(D.map(x => go(x, -x.dir, st, k, rr)).filter(x => x.R != null)); o[p] = { ...S(a), opp: S(z).avg }; }
    o.pass = P.every(p => o[p].avg > 0) && o.exam.lo > 0; }
  /* 3-1. 눌림 주문이 체결된 자리와 놓친 자리를 바로 들어갔다면 */
  out.select = {}; for (const p of P) { const g = { 체결: [], '1차 익절가 선도달': [], 미도달: [] }; let f = []; for (const x of L) { if (x.p !== p || !x.V || !x.dir) continue; const q = go(x, x.dir, '눌림', 0.35, 1.2), m = go(x, x.dir, '바로', 0.35, 1.2); if (m.R == null) continue; g[q.R != null ? '체결' : q.miss === 'tp' ? '1차 익절가 선도달' : '미도달']?.push(m); if (q.R != null) f.push(q); } out.select[p] = { ...Object.fromEntries(Object.entries(g).map(([k, v]) => [k, S(v)])), 눌림체결결과: S(f) }; }
  fs.writeFileSync(a2, JSON.stringify({ createdAt: new Date().toISOString(), cost: C.COST, ...out }, null, 1));
  for (const p of P) for (const f in out.dir[p]) console.log(p, f.padEnd(18), Object.entries(out.dir[p][f]).map(([h, v]) => `${h}h n${v.n} ${v.hit}(기준 ${v.base}) [${v.lo},${v.hi}]`).join(' | '));
  console.log(JSON.stringify(out.range)); for (const k in out.entry) console.log(k.padEnd(24), P.map(p => { const v = out.entry[k][p]; return `${p} n${v.n} 승${v.win} ${v.avg} [${v.lo},${v.hi}] 반대 ${v.opp}`; }).join(' | '), out.entry[k].pass ? '통과' : ''); console.log(JSON.stringify(out.select, null, 0));
}
if (mode === 'edge') { /* alert-bt.js 와 같은 구간·손절·익절. 첫 신호 가격의 위치로 나눈다 */
  const S0 = require('../score.js'), M = C.frames(b5, ['10', a1]), Z = M[a1], PT = { true: S0.patterns(M['10'], true), false: S0.patterns(M['10'], false) }, all = [];
  const lb = (a, t) => { let l = 0, h = a.length; while (l < h) { const m = (l + h) >> 1; if (a[m].t > t) h = m; else l = m + 1; } return l; };
  for (let T = C.PERIOD.exam[0]; T < C.PERIOD.practice[1]; T += H6) { const j = W.lcIdx(Z, T, W.MS[a1]); if (j < 260) continue; const nz = W.nearZones(Z, j, 2), at = Z.atr[j], i0 = C.idx5(b5, T), i1 = C.idx5(b5, T + H6);
    for (const L of [true, false]) { const opp = L ? nz.up : nz.dn, s = L ? 1 : -1; if (!opp.length) continue; const tp = L ? opp[0].lo : opp[0].hi;
      for (const z of L ? nz.dn : nz.up) { const near = L ? z.hi : z.lo, far = L ? z.lo : z.hi, sl = far - s * 0.5 * at; let i = i0; for (; i < i1; i++) if (s * ((L ? b5[i].l : b5[i].h) - near) <= 0) break; if (i >= i1) continue;
        const X = PT[L]; let run = false, q = i; for (let u = lb(X, b5[i].t + 3e5); u < X.length && X[u].t < T + H6; u++) { for (; q < i1 && b5[q].t < X[u].t; q++) { const lo = L ? b5[q].l : b5[q].h; if (s * (lo - sl) <= 0) { q = -1; break; } if (s * (lo - far) < 0) run = true; } if (q < 0) break;
          const r = C.score(b5, { T: X[u].t, long: L, sl, tp, life: 48 * H }); if (!r || r.R == null || r.rr < 1 || r.risk / r.entry < 0.002) continue; const e = r.entry; all.push({ ...r, T: X[u].t, p: C.periodOf(T), pos: s * (e - far) < 0 ? '먼 끝 너머' : s * (e - near) > 0 ? '되돌아 나옴' : '구간 안', run }); break; } } } }
  for (const p of ['exam', 'practice']) { const l = lap(all.filter(x => x.p === p).sort((x, y) => x.T - y.T)); console.log(a1, p, '전체', JSON.stringify(S(l))); for (const k of ['구간 안', '먼 끝 너머', '되돌아 나옴']) console.log('  ', k, JSON.stringify(S(l.filter(x => x.pos === k)))); console.log('   신호 전에 먼 끝을 뚫은 적 있음', JSON.stringify(S(l.filter(x => x.run))), '없음', JSON.stringify(S(l.filter(x => !x.run)))); }
}
if (mode === 'fade') { /* 쏠림 = 9개 방향 합의 절댓값 5 이상(7개 이상 일치). 방향을 반대로 정한 것은 결과를 본 뒤라 시험이 아니라 탐색 */
  const L = a1.split(',').flatMap(f => JSON.parse(fs.readFileSync(f))).sort((x, y) => x.T - y.T);
  for (const x of L) { x.i = C.idx5(b5, x.T); x.p = C.periodOf(x.T); x.px = b5[x.i].o; let h = 0, l = 1e9; for (let j = x.i; j < Math.min(b5.length, x.i + 288); j++) { h = Math.max(h, b5[j].h); l = Math.min(l, b5[j].l); } x.rng = (h - l) / x.px; const s = Object.values(x.s).reduce((q, y) => q + y, 0); x.f = Math.abs(s) >= 5 ? -Math.sign(s) : 0; }
  L.forEach((x, n) => { const v = L.slice(Math.max(0, n - 44), Math.max(0, n - 3)).map(y => y.rng).sort((p, q) => p - q); x.V = v.length > 20 ? v[v.length >> 1] : null; });
  const run = (x, d, k, rr) => { const e = b5[x.i].o, r = C.score(b5, { T: x.T, long: d > 0, sl: e * (1 - d * k * x.V), tp: e * (1 + d * rr * k * x.V), life: 96 * H }); return r && r.R != null ? { ...r, T: x.T, fee: C.COST * e / r.risk, d } : null; };
  for (const p of ['exam', 'practice', 'live']) { const D = L.filter(x => x.p === p && x.V); console.log('##', p);
    const big = D.filter(x => x.f), hit = d => { const z = big.filter(x => (!d || x.f === d) && x.i + 288 < b5.length), r = z.map(x => ({ t0: x.T, R: x.f * (b5[x.i + 288].o - x.px) > 0 ? 1 : 0 })); return z.length ? [z.length, r3(C.mean(r.map(x => x.R))), C.ci(r).map(r3)] : 0; }; console.log(' 쏠림 반대 24h 적중', JSON.stringify(hit()), '반대 롱', JSON.stringify(hit(1)), '반대 숏', JSON.stringify(hit(-1)));
    for (const k of [0.35, 0.5, 0.75, 1]) for (const rr of [1.2, 2.5]) { const z = lap(D.filter(x => x.f).map(x => run(x, x.f, k, rr)).filter(Boolean)), q = lap(D.filter(x => x.dir).map(x => run(x, x.dir, k, rr)).filter(Boolean)); if (!z.length) continue; console.log(`  손절${k}V 손익비${rr} 반대로`, JSON.stringify(S(z)), '롱', S(z.filter(x => x.d > 0)).avg, '숏', S(z.filter(x => x.d < 0)).avg, '| 연계 결론 비용 전', q.length ? r3(C.mean(q.map(x => x.R + x.fee))) : '-', '비용', q.length ? r3(C.mean(q.map(x => x.fee))) : '-'); }
    const y = {}; for (const x of D.filter(x => x.f && x.i + 288 < b5.length)) (y[new Date(x.T).getUTCFullYear()] ??= []).push(x.f * (b5[x.i + 288].o - x.px) > 0 ? 1 : 0); console.log(' 연도별', Object.entries(y).map(([a, v]) => a + ' ' + r3(C.mean(v)) + '/' + v.length).join(' · ')); }
}
