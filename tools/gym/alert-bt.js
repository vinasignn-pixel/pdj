/* 10분 진입 알림 신호 시험: node alert-bt.js <60|240> <out.json>
   실제 운영과 같은 순서로 흉내 낸다. 6시간봉 마감(00·06·12·18 UTC)마다 엔진 매물대에서 가까운 지지·저항을 구간으로 잡고(다음 마감까지 유효),
   구간에 닿은 뒤 10분 중·대파동의 두 번째 바닥(봉우리)이 앞보다 높거나 비슷하게(차이 3 이하) %D를 넘어 마감하면 신호.
   진입 = 신호 봉 마감 뒤 첫 5분봉 시가, 손절 = 구간 반대쪽 끝 - 구간 TF ATR의 0.5배, 익절 = 가장 가까운 반대편 구간, 1차 손익비 1 이상·손절 폭 0.2% 이상.
   아래 거르기 5가지는 결과를 보기 전에 정했다. */
const C = require('./core.js'), { W } = C, fs = require('fs');
const [tf, outF] = process.argv.slice(2), H = 36e5, H6 = 6 * H, S5 = 3e5;
const b5 = C.load(), M = C.frames(b5, ['10', '60', '240']), Z = M[tf], T10 = M['10'];
/* 바닥 하나 = %K가 %D 아래로 갔다가 다시 위로 마감한 것(tools/score.js patterns 와 같은 정의). form = 두 번째 바닥에서 %K가 처음 돌아선 봉 */
function patterns(A, L) {
  const sig = [], form = [], S = L ? 1 : -1;
  for (const w of ['mid', 'big']) {
    const { k, d } = A.st[w]; let prev = null, cur = null, f = null;
    for (let i = 1; i < A.n; i++) {
      if (!isFinite(d[i - 1])) continue;
      if (S * (k[i] - d[i]) <= 0) {
        cur = cur === null ? k[i] : (L ? Math.min(cur, k[i]) : Math.max(cur, k[i]));
        if (prev !== null && S * (cur - prev) < -3 && f) { f.ok = false; f = null; }
        if (prev !== null && !f && S * (cur - prev) >= -3 && S * (k[i] - k[i - 1]) > 0 && S * (k[i - 1] - d[i - 1]) <= 0) { f = { t: A.b[i].t + 6e5, w, ok: null, i }; form.push(f); }
      } else if (cur !== null) {
        const ok = prev !== null && S * (cur - prev) >= -3;
        if (ok) sig.push({ t: A.b[i].t + 6e5, w }); if (f) { f.ok = ok; f.t1 = A.b[i].t + 6e5; } f = null; prev = cur; cur = null;
      }
    }
  }
  const s = (a, b) => a.t - b.t; return { sig: sig.sort(s), form: form.sort(s) };
}
const P = { true: patterns(T10, true), false: patterns(T10, false) };
const lb = (a, t) => { let l = 0, h = a.length; while (l < h) { const m = (l + h) >> 1; if (a[m].t > t) h = m; else l = m + 1; } return l; };
const dir = (f, w, T, L) => { const A = M[f], j = W.lcIdx(A, T, W.MS[f]), s = A.st[w]; return (s.k[j] > s.d[j]) === L; };
const out = { sig: [], touch: [], form: [], nTouch: {}, zones: {} }, end = b5[b5.length - 1].t;
for (let T = C.PERIOD.exam[0]; T < end - H6; T += H6) {
  const j = W.lcIdx(Z, T, W.MS[tf]); if (j < 260) continue;
  const p = C.periodOf(T), at = Z.atr[j], nz = W.nearZones(Z, j, 2), i0 = C.idx5(b5, T), i1 = C.idx5(b5, T + H6);
  for (const L of [true, false]) {
    const list = L ? nz.dn : nz.up, opp = L ? nz.up : nz.dn, S = L ? 1 : -1; if (!opp.length) continue;
    const tp = L ? opp[0].lo : opp[0].hi;
    for (const z of list) {
      out.zones[p] = (out.zones[p] || 0) + 1;
      const e = L ? z.hi : z.lo, sl = L ? z.lo - 0.5 * at : z.hi + 0.5 * at;
      let i = i0; for (; i < i1; i++) if (S * ((L ? b5[i].l : b5[i].h) - e) <= 0) break; if (i >= i1) continue;
      out.nTouch[p] = (out.nTouch[p] || 0) + 1;
      const tt = b5[i].t + S5, base = { long: L, sl, tp, life: 48 * H };
      const t0 = C.score(b5, { ...base, T: tt }); if (t0 && t0.R != null && t0.rr >= 1 && t0.risk / t0.entry >= 0.002) out.touch.push({ ...t0, T: tt, p, long: L });
      let gone = Infinity; for (let q = i; q < i1; q++) if (S * ((L ? b5[q].l : b5[q].h) - sl) <= 0) { gone = b5[q].t; break; }
      const lim = Math.min(T + H6, gone);
      for (const w of ['mid', 'big']) { /* 형성 중 알림: 확정까지 간 비율 */
        const F = P[L].form; for (let q = lb(F, tt); q < F.length && F[q].t < lim; q++) if (F[q].w === w && F[q].ok !== null) { out.form.push({ p, w, long: L, ok: F[q].ok, wait: F[q].ok ? (F[q].t1 - F[q].t) / 6e5 : null }); break; }
      }
      const got = {}, X = P[L].sig;
      for (let q = lb(X, tt); q < X.length && X[q].t < lim; q++) {
        if (got[X[q].w]) continue; const r = C.score(b5, { ...base, T: X[q].t }); if (!r || r.R == null || r.rr < 1 || r.risk / r.entry < 0.002) continue;
        got[X[q].w] = 1; const t = X[q].t; out.sig.push({ ...r, T: t, p, w: X[q].w, long: L, h1: dir('60', 'big', t, L), h4: dir('240', 'big', t, L), z: z.lo + '|' + z.hi + '|' + T, tt, e, sl, tp, late: [10, 30, 60].map(m => { const q = C.score(b5, { ...base, T: t + m * 6e4 }); return q && q.R != null && q.rr >= 1 && q.risk / q.entry >= 0.002 ? q.R : null; }) });
      }
    }
  }
}
const first = l => { const s = {}; return l.slice().sort((a, b) => a.T - b.T).filter(x => !s[x.z] && (s[x.z] = 1)); };
/* 같은 시각에 겹친 포지션(이웃 구간)은 하나만 */
const lap = l => { let busy = 0; return l.slice().sort((a, b) => a.T - b.T).filter(x => x.T >= busy && (busy = x.t1)); };
const V = { '기본(중·대파동)': x => true, '중파동만': x => x.w === 'mid', '대파동만': x => x.w === 'big', '1H 대파동 같은 방향': x => x.h1, '1H·4H 대파동 같은 방향': x => x.h1 && x.h4 };
let sd = 777; const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648;
const rand = l => l.map(x => { const T = x.T + (rnd() < .5 ? -1 : 1) * (7 + 53 * rnd()) * 864e5, i = C.idx5(b5, T); if (i >= b5.length) return; const e = b5[i].o, r = C.score(b5, { T, long: x.long, sl: e * (1 + ((x.long ? -1 : 1) * x.risk) / x.entry), tp: e * (1 + ((x.long ? 1 : -1) * x.rr * x.risk) / x.entry), life: 48 * H }); return r && r.R != null && { ...r, p: x.p, T }; }).filter(Boolean);
const D = { exam: 1962, practice: 1129, live: 10.5 }, R = {};
const S = l => { const s = C.summary(l); return s.n ? { n: s.n, win: +(s.win * 100).toFixed(1), avg: +s.avg.toFixed(3), lo: +s.lo.toFixed(3), hi: +s.hi.toFixed(3), sum: +s.sum.toFixed(1) } : { n: 0 }; };
for (const p of ['exam', 'practice', 'live']) {
  R[p] = { zones: out.zones[p], touched: out.nTouch[p], touch: S(lap(out.touch.filter(x => x.p === p))) };
  for (const v in V) { const l = lap(first(out.sig.filter(x => x.p === p && V[v](x)))); R[p][v] = { ...S(l), perDay: +(l.length / D[p]).toFixed(2), rr: +C.mean(l.map(x => x.rr)).toFixed(2), riskPct: +(100 * C.mean(l.map(x => x.risk / x.entry))).toFixed(2), rand: S(rand(l)).avg, long: S(l.filter(x => x.long)).avg, short: S(l.filter(x => !x.long)).avg }; }
  for (const w of ['mid', 'big']) { const f = out.form.filter(x => x.p === p && x.w === w), k = f.filter(x => x.ok); R[p]['형성→확정 ' + w] = { n: f.length, pct: +(100 * k.length / f.length).toFixed(1), waitBars: k.length ? k.map(x => x.wait).sort((a, b) => a - b)[k.length >> 1] : null }; }
}
/* 알림이 늦을 때: 아직 들어갈 수 있는 비율(1차 손익비 1 이상)과 평균 R */
const late = {}; { const l = lap(first(out.sig)); [10, 30, 60].forEach((m, k) => { const v = l.map(x => x.late[k]).filter(x => x !== null); late[m + '분 뒤'] = { still: +(100 * v.length / l.length).toFixed(1), avg: +C.mean(v).toFixed(3) }; }); }
/* 1시간마다 보다가 구간에서 X% 안이거나 닿은 뒤 손익비 1 이상이면 10분마다 볼 때: 신호를 10분 간격으로 잡는 비율 */
const cover = {}; { const l = first(out.sig), px = t => b5[C.idx5(b5, t) - 1].c;
  for (const X of [0.3, 0.5, 1, 1.5, 2]) { const hit = l.filter(x => { const h = Math.floor((x.T - 1) / H) * H; const q = px(h); return Math.abs(q - x.e) / x.e * 100 <= X || (x.tt <= h && (x.tp - q) / (q - x.sl) >= 1); }).length; cover[X + '%'] = +(100 * hit / l.length).toFixed(1); } }
R.late = late; R.cover = cover;
fs.writeFileSync(outF, JSON.stringify({ tf, at: new Date().toISOString(), cost: C.COST, R }, null, 1));
for (const p in R) { console.log('##', tf, p); for (const k in R[p]) console.log(' ', k, JSON.stringify(R[p][k])); }
