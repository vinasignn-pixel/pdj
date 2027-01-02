/* 단기 차트에 상승 힘이 모이는 단계 시험: GYM_DATA=<btc5m.bin> node tools/gym/gather-bt.js [out.json]
   모이는 중 = 10분·30분 대파동 두 번째 바닥(천장) 형성 중에 중파동이 먼저 돌아섬(force.js formingAt), 또는 대파동 패턴 확정(이평 변곡 전). 확정 = 10분·30분 중·대파동, 1H 중파동 패턴 + 이평 변곡(force.js turn).
   완성 = 48봉 안에 대파동 %K가 %D를 넘을 때까지 바닥이 첫 바닥 -3 이상. 방향 = 3ATR(중)·4ATR(대) 먼저 닿은 쪽. 횟수는 3시간·0.5% 안 같은 단계 반복을 한 번으로 묶은 뒤 센 값. */
const fs = require('fs'), C = require('./core.js'), { W } = C, F = require('../force.js'), P = ['exam', 'practice'], M = C.frames(C.load(), ['10', '30', '60']), ev = [];
for (const tf of ['10', '30', '60']) { const A = M[tf];
  const race = (i, L, x) => { const e = A.c[i]; for (let j = i + 1; j < Math.min(A.n, i + 240); j++) { const b = A.b[j]; if (L ? b.l <= e - x : b.h >= e + x) return 0; if (L ? b.h >= e + x : b.l <= e - x) return 1; } return null; };
  const seen = new Set();
  for (let i = 260; i < A.n - 60; i++) { const T = A.b[i].t + W.MS[tf], h = C.periodOf(T); if (!P.includes(h)) continue;
    for (const L of [true, false]) {
      if (tf !== '60') { const f = F.formingAt(A, i, L); if (f) { const S = L ? 1 : -1, k = A.st.big.k, d = A.st.big.d; let low = S * f.now, done = null; for (let j = i; j < i + 48; j++) { low = Math.min(low, S * k[j]); if (S * (k[j] - d[j]) > 0) { done = +(low >= S * f.first - 3); break; } } ev.push({ kind: '모임', T, h, L, px: A.c[i], ok: race(i, L, 4 * A.atr[i]), done, hot: f.hot }); } }
      for (const w of tf === '60' ? ['mid'] : ['mid', 'big']) { const f = F.forceAt(A, w, i, L); if (!f || seen.has(f.id) || !(f.turn || w === 'big')) continue; seen.add(f.id); ev.push({ kind: f.turn ? '확정' : '모임', T, h, L, px: A.c[i], ok: race(i, L, (w === 'mid' ? 3 : 4) * A.atr[i]) }); } } } }
ev.sort((a, b) => a.T - b.T); const mean = a => { a = a.filter(x => x != null); return a.length ? +(a.reduce((p, q) => p + q, 0) / a.length).toFixed(3) : null; }, rows = [];
for (const kind of ['모임', '확정', '둘 다']) for (const h of P) for (const L of [true, false]) { const e = ev.filter(x => x.h === h && x.L === L && (kind === '둘 다' || x.kind === kind)), days = (C.PERIOD[h][1] - C.PERIOD[h][0]) / 864e5; let n = 0; const last = {}; for (const x of e) { const l = last[x.kind]; if (l && x.T - l.T <= 108e5 && Math.abs(x.px / l.px - 1) <= .005) continue; n++; last[x.kind] = x; }
  const r = { kind, h, dir: L ? '상승' : '하락', n: e.length, perDay: +(e.length / days).toFixed(1), merged: +(n / days).toFixed(1), dirHit: mean(e.map(x => x.ok)), done: mean(e.map(x => x.done ?? null)), doneHot: mean(e.filter(x => x.hot).map(x => x.done)), doneNot: mean(e.filter(x => x.hot === false).map(x => x.done)) }; rows.push(r); console.log(JSON.stringify(r)); }
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify({ rows }));
