/* 힘 확정 + 이평 변곡 시험: GYM_DATA=<btc5m.bin> node tools/gym/inflect-bt.js [out.json]
   이평 변곡(책 PDF p.66·88·146): 작은 이평이 큰 이평을 넘고 큰 이평의 기울기가 돌아서는 것. 기울기 = 지금 값과 3봉 전 값 비교(wet-engine 과 같음).
   조건은 결과를 보기 전에 정했다. 방향 = force-bt.js 와 같은 정의(같은 거리 중 힘 쪽에 먼저 닿은 비율), 비교값 = 같은 조건의 '패턴 없는' 아무 봉.
   뒤집힘 = 같은 묶음(작은 차트 전체 / 큰 차트 전체)에서 60분 안에 반대 방향 알림이 또 나온 비율. */
const fs = require('fs'), C = require('./core.js'), { W } = C, F = require('../force.js');
const P = ['exam', 'practice'], X = { mid: 3, big: 4 }, CAP = 240, SM = ['10', '30', '60'], BG = ['60', '120', '240', '360', '720', 'D', '2D', '3D', 'W'];
const isSmall = (tf, w) => tf === '10' || tf === '30' || (tf === '60' && w === 'mid');
const M = C.frames(C.load(), [...new Set([...SM, ...BG])]);
const race = (A, i, L, x) => { const e = A.c[i]; for (let j = i + 1; j < Math.min(A.n, i + CAP); j++) { const b = A.b[j]; if (L ? b.l <= e - x : b.h >= e + x) return 0; if (L ? b.h >= e + x : b.l <= e - x) return 1; } return null; };
const mean = a => { a = a.filter(x => x != null); return a.length ? a.reduce((p, q) => p + q, 0) / a.length : null; }, r3 = x => x == null ? null : +x.toFixed(3);
const V = A => (p, i) => A.ma[p][i], up = (A, p, i, S) => S * (A.ma[p][i] - A.ma[p][i - 3]) > 0, over = (A, a, b, i, S) => S * (A.ma[a][i] - A.ma[b][i]) > 0;
const COND = {
  '5-20 변곡': (A, i, S) => over(A, 5, 20, i, S) && up(A, 20, i, S),
  '20-60 변곡': (A, i, S) => over(A, 20, 60, i, S) && up(A, 60, i, S),
  '5·10·20·60 기울기 일치': (A, i, S) => [5, 10, 20, 60].every(p => up(A, p, i, S)),
};
/* 1H 중·대파동이 모두 같은 방향(마감 기준) */
const H = M['60'], h1 = (T, S) => { const j = W.lcIdx(H, T, W.MS['60']); return j > 200 && ['mid', 'big'].every(w => S * (H.st[w].k[j] - H.st[w].d[j]) > 0); };
const names = ['지금(패턴만)', ...Object.keys(COND), '1H 중·대 일치', '5-20 변곡 + 1H 일치', '기다림: 패턴 뒤 5-20 변곡', '기다림: 패턴 뒤 20-60 변곡'];
const ev = {}, base = {}; for (const n of names) ev[n] = [];
for (const tf of Object.keys(M)) { const A = M[tf], ms = W.MS[tf];
  for (const w of ['mid', 'big']) { const grp = isSmall(tf, w) ? '작은' : '큰', seen = new Set(); let pend = [];
    for (let i = tf === 'W' ? 63 : 260; i < A.n - 1; i++) { const T = A.b[i].t + ms, h = C.periodOf(T); if (!P.includes(h)) continue;
      const x = X[w] * A.atr[i]; if (!(x > 0)) continue;
      for (const L of [true, false]) { const S = L ? 1 : -1, f = F.forceAt(A, w, i, L), c = Object.fromEntries(Object.entries(COND).map(([n, g]) => [n, g(A, i, S)]));
        const need = i % 3 === 0 || f, ok = need || pend.length ? race(A, i, L, x) : null;
        if (i % 3 === 0) { const one = h1(T, S), B = n => ((base[[grp, tf, w, h, n].join('|')] ??= []).push(ok)); B('지금(패턴만)'); for (const n in c) if (c[n]) B(n); if (one) B('1H 중·대 일치'); if (one && c['5-20 변곡']) B('5-20 변곡 + 1H 일치'); }
        const put = (n, o) => ev[n].push({ n, grp, tf, w, h, L, T, px: A.c[i], ok: race(A, i, L, x) });
        /* 기다림: 패턴 확정 뒤 24봉 안에, 바닥이 안 깨진 채 변곡이 처음 나온 봉 */
        pend = pend.filter(p => p.L !== L || (i - p.i <= 24 && !(L ? A.b[i].l < p.stop : A.b[i].h > p.stop)));
        if (f && !seen.has(f.id)) { seen.add(f.id); const one = h1(T, S); put('지금(패턴만)'); for (const n in c) if (c[n]) put(n); if (one) put('1H 중·대 일치'); if (one && c['5-20 변곡']) put('5-20 변곡 + 1H 일치');
          pend.push({ L, i, stop: f.stop, a: 0, b: 0 }); }
        for (const p of pend) if (p.L === L) { if (!p.a && c['5-20 변곡']) { p.a = 1; put('기다림: 패턴 뒤 5-20 변곡'); } if (!p.b && c['20-60 변곡']) { p.b = 1; put('기다림: 패턴 뒤 20-60 변곡'); } }
      } } } }
const bn = n => n.startsWith('기다림: 패턴 뒤 5') ? '5-20 변곡' : n.startsWith('기다림') ? '20-60 변곡' : n, BM = {}; for (const k in base) BM[k] = mean(base[k]);
const rows = [];
for (const g of ['작은', '큰']) for (const n of names) { const o = { 묶음: g, 조건: n };
  for (const h of P) { const e = ev[n].filter(x => x.grp === g && x.h === h).sort((a, b) => a.T - b.T), days = (C.PERIOD[h][1] - C.PERIOD[h][0]) / 864e5; let flip = 0, near = 0;
    for (let i = 0; i < e.length; i++) for (let j = i + 1; j < e.length && e[j].T - e[i].T <= 36e5; j++) if (e[j].L !== e[i].L) { flip++; break; }
    /* 같은 가격 뒤집힘: 3시간 안, 가격 차이 0.5% 안에서 반대 알림 */
    for (let i = 0; i < e.length; i++) for (let j = i + 1; j < e.length && e[j].T - e[i].T <= 108e5; j++) if (e[j].L !== e[i].L && Math.abs(e[j].px / e[i].px - 1) <= 0.005) { near++; break; }
    const d = e.filter(x => x.ok != null).map(x => ({ t0: x.T, R: x.ok - BM[[g, x.tf, x.w, h, bn(n)].join('|')] })), ci = d.length > 20 ? C.ci(d) : [null, null];
    o[h] = { n: e.length, perDay: +(e.length / days).toFixed(2), flip: r3(flip / e.length), samePx: r3(near / e.length), dir: r3(mean(e.map(x => x.ok))), diff: r3(mean(d.map(x => x.R))), ci: ci.map(r3) }; }
  rows.push(o); }
for (const r of rows) console.log(r.묶음, r.조건.padEnd(20), ...P.map(h => `| ${r[h].n}건 하루 ${r[h].perDay} 뒤집힘 ${r[h].flip} 같은가격 ${r[h].samePx} 방향 ${r[h].dir} 차이 ${r[h].diff} [${r[h].ci}]`));
const byTf = {}; for (const n of names) for (const e of ev[n]) { const k = [n, e.tf, e.w, e.h].join('|'); (byTf[k] ??= []).push(e.ok); }
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify({ createdAt: new Date().toISOString(), rows, byTf: Object.fromEntries(Object.entries(byTf).map(([k, a]) => [k, [a.length, r3(mean(a))]])) }));
