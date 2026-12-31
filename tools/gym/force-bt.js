/* 힘 확정 알림의 빈도와 성적: GYM_DATA=<btc5m.bin> node tools/gym/force-bt.js [out.json]
   방향 = 확정 봉 종가에서 위아래 같은 거리(중파동 3 ATR, 대파동 4 ATR) 중 힘 쪽에 먼저 닿은 비율. 비교값 = 같은 기간·TF·방향의 아무 봉.
   도달 = 바닥(봉우리)이 깨지기 전에 책의 이평(중파동 20, 대파동 60)에 닿은 비율. 이미 닿아 있던 것은 뺀다.
   R = 확정 봉 종가 진입, 바닥(봉우리) 손절, 목표는 손절폭과 같은 거리, 비용 0.11%. */
const fs = require('fs'), C = require('./core.js'), { W } = C, F = require('../force.js');
const TFS = ['30', ...F.TFS], M = C.frames(C.load(), TFS), X = { mid: 3, big: 4 }, CAP = 240, P = ['exam', 'practice'];
const race = (A, i, L, up, dn) => { const e = A.c[i]; for (let j = i + 1; j < Math.min(A.n, i + CAP); j++) { const b = A.b[j]; if (L ? b.l <= e - dn : b.h >= e + dn) return 0; if (L ? b.h >= e + up : b.l <= e - up) return 1; } return null; };
const reach = (A, i, L, p, stop) => { for (let j = i + 1; j < Math.min(A.n, i + CAP); j++) { const b = A.b[j], m = A.ma[p][j - 1]; if (L ? b.l < stop : b.h > stop) return 0; if (L ? b.h >= m : b.l <= m) return 1; } return null; };
const mean = a => { a = a.filter(x => x != null); return a.length ? +(a.reduce((p, q) => p + q, 0) / a.length).toFixed(3) : null; };
const pool = { exam: [], practice: [] }, out = [], hours = {};
for (const tf of TFS) { const A = M[tf], ms = W.MS[tf];
  for (const w of ['mid', 'big']) { const ev = [], base = {}, seen = new Set();
    for (let i = tf === 'W' ? 60 : 260; i < A.n - 1; i++) { const h = C.periodOf(A.b[i].t + ms); if (!P.includes(h)) continue;
      for (const L of [true, false]) { const d = X[w] * A.atr[i];
        (base[h + L] ??= []).push(race(A, i, L, d, d));
        const f = F.forceAt(A, w, i, L); if (!f || seen.has(f.id)) continue; seen.add(f.id); const risk = Math.abs(f.c - f.stop); if (risk <= 0) continue; if (F.WATCH(tf, w) && tf !== '30' && h === 'practice') { const T = A.b[i].t + ms; (hours[T] ??= new Set()).add(L); }
        const w1 = race(A, i, L, risk, risk); ev.push({ h, L, n: f.n, same: f.same, ok: race(A, i, L, d, d), rc: f.hit ? null : reach(A, i, L, f.ma, f.stop), R: w1 == null ? null : (w1 ? 1 : -1) - C.COST * f.c / risk }); } }
    for (const h of P) { const e = ev.filter(x => x.h === h), wk = (C.PERIOD[h][1] - C.PERIOD[h][0]) / 6048e5, b = { true: mean(base[h + true] || []), false: mean(base[h + false] || []) };
      if (tf !== '30' && F.WATCH(tf, w)) pool[h].push(...e.map(x => ({ ...x, b: b[x.L] })));
      out.push({ tf, w, h, n: e.length, perWeek: +(e.length / wk).toFixed(2), dir: mean(e.map(x => x.ok)), dirBase: mean(e.map(x => b[x.L])), reach: mean(e.map(x => x.rc)), R: mean(e.map(x => x.R)), long: mean(e.filter(x => x.L).map(x => x.R)), short: mean(e.filter(x => !x.L).map(x => x.R)) }); } } }
const days = (C.PERIOD.practice[1] - C.PERIOD.practice[0]) / 864e5, H = Object.keys(hours), q = {}; for (const t of H) q[Math.floor((+t + 324e5) / 864e5)] = (q[Math.floor((+t + 324e5) / 864e5)] || 0) + 1;
const freq = { perDay: +(H.length / days).toFixed(2), max: Math.max(...Object.values(q)), quietDays: +(1 - Object.keys(q).length / days).toFixed(2), night: +(H.filter(t => (new Date(+t + 324e5)).getUTCHours() < 7).length / H.length).toFixed(2), mixed: H.filter(t => hours[t].size > 1).length };
const all = Object.fromEntries(P.map(h => [h, { n: pool[h].length, dir: mean(pool[h].map(x => x.ok)), dirBase: mean(pool[h].map(x => x.b)), reach: mean(pool[h].map(x => x.rc)), R: mean(pool[h].map(x => x.R)) }]));
console.log(freq, all);
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify({ createdAt: new Date().toISOString(), freq, all, rows: out }, null, 1));
console.table(out);
