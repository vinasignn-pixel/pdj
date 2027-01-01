/* 보유 중 작은 차트 알림의 이평 변곡 조건에 오차 폭을 주는 시험: GYM_DATA=<btc5m.bin> node tools/gym/turnband-alert.js [out.json]
   조건: 5이평 > 20이평 - a·ATR, 20이평 3봉 기울기 > -b·ATR. 지금은 a=0, b=0. 폭은 2018-07~2023-11(exam)에서 고르고 2023-11~(practice)에서 확인.
   뒤이은 변곡 = 24봉 안에 바닥이 깨지기 전에 a=0·b=0 조건이 나온 비율(알림 봉에서 이미 나온 것 포함). 놓침 = 뒤이은 변곡이 나온 패턴 중 조건이 걸러 버린 비율. */
const fs = require('fs'), C = require('./core.js'), { W } = C, F = require('../force.js'), P = ['exam', 'practice'], X = { mid: 3, big: 4 };
const M = C.frames(C.load(), ['10', '30', '60']), G = [[0, 0], [.1, 0], [.25, 0], [.5, 0], [1, 0], [0, .1], [0, .25], [.1, .1], [.25, .1], [.25, .25], [.5, .1], [.5, .25], [1, .5], [9, 9]], ev = [];
const r3 = x => +x.toFixed(3), mean = a => a.reduce((p, q) => p + q, 0) / a.length;
for (const tf of Object.keys(M)) { const A = M[tf];
  for (const w of tf === '60' ? ['mid'] : ['mid', 'big']) { const seen = new Set();
    for (let i = 260; i < A.n - 1; i++) for (const L of [true, false]) { const T = A.b[i].t + W.MS[tf], h = C.periodOf(T); if (!P.includes(h)) continue; const f = F.forceAt(A, w, i, L); if (!f || seen.has(f.id)) continue; seen.add(f.id);
      const S = L ? 1 : -1, gap = j => S * (A.ma[5][j] - A.ma[20][j]) / A.atr[j], sl = j => S * (A.ma[20][j] - A.ma[20][j - 3]) / A.atr[j], e = A.c[i], x = X[w] * A.atr[i]; let ok = null, later = false;
      for (let j = i + 1; j < Math.min(A.n, i + 240); j++) { const b = A.b[j]; if (L ? b.l <= e - x : b.h >= e + x) { ok = 0; break; } if (L ? b.h >= e + x : b.l <= e - x) { ok = 1; break; } }
      for (let j = i; j < Math.min(A.n, i + 25); j++) { if (j > i && (L ? A.b[j].l < f.stop : A.b[j].h > f.stop)) break; if (gap(j) > 0 && sl(j) > 0) { later = true; break; } }
      ev.push({ T, h, L, px: e, ok, later, g: gap(i), s: sl(i) }); } } }
ev.sort((a, b) => a.T - b.T); const rows = [];
for (const [a, b] of G) { const o = { a, b }; for (const h of P) { const all = ev.filter(x => x.h === h), e = all.filter(x => x.g > -a && x.s > -b), days = (C.PERIOD[h][1] - C.PERIOD[h][0]) / 864e5; let near = 0, sent = 0, last = null;
    for (let i = 0; i < e.length; i++) for (let j = i + 1; j < e.length && e[j].T - e[i].T <= 108e5; j++) if (e[j].L !== e[i].L && Math.abs(e[j].px / e[i].px - 1) <= .005) { near++; break; }
    const k = e.filter(x => x.ok != null), se = Math.sqrt(.25 / k.length); o[h] = { n: e.length, perDay: +(e.length / days).toFixed(1), samePx: r3(near / e.length), dir: r3(mean(k.map(x => x.ok))), se: r3(se), later: r3(mean(e.map(x => +x.later))), missed: r3(1 - e.filter(x => x.later).length / all.filter(x => x.later).length) }; }
  rows.push(o); console.log(`5-20 -${a}ATR 기울기 -${b}ATR`, ...P.map(h => JSON.stringify(o[h]))); }
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify({ rows }));
