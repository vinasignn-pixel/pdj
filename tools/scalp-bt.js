/* 단기 매수 기회(엔진 scalpLong) 백테스트: 2026-04-01 이후 BTCUSDT 10분봉(5분봉 합성)과 1H로
   신호마다 손절·목표 중 먼저 닿은 쪽(60봉 기한, 수수료·슬리피지 왕복 0.11%)을 잰다. 결과: data/bt/scalp.json */
const fs = require('fs');
const W = require('../wet-engine.js');
const FROM = Date.parse('2026-04-01T00:00:00Z'), SPLIT = Date.parse('2026-10-06T00:00:00Z'), WARM = 300, FEE = 0.0011;
async function klines(iv, ms, from) {
  const out = new Map(); let start = from - WARM * ms * 1.2;
  for (let k = 0; k < 400; k++) {
    const u = `https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=${iv}&limit=1000&startTime=${Math.floor(start)}`;
    let j = null; for (let t = 0; t < 5 && !j; t++) { try { const r = await fetch(u); if (r.ok) j = await r.json(); else await new Promise(z => setTimeout(z, 1500)); } catch (e) { await new Promise(z => setTimeout(z, 1500)); } }
    if (!j || !j.length) break;
    for (const a of j) out.set(+a[0], { t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] });
    start = +j[j.length - 1][0] + ms; if (j.length < 1000 || start > Date.now()) break;
  }
  return [...out.values()].sort((a, b) => a.t - b.t).filter(b => b.t + ms <= Date.now());
}
(async () => {
  const A = W.analyzeTF(W.resample(await klines('5m', 3e5, FROM), 6e5), '10'), H = W.analyzeTF(await klines('1h', 36e5, FROM), '60'), H4 = W.analyzeTF(await klines('4h', 144e5, FROM - 200 * 144e5), '240');
  const res = []; let busy = 0;
  for (let i = 300; i < A.n; i++) {
    if (i <= busy || A.b[i].t < FROM) continue; const j = W.lcIdx(H, A.b[i].t + 6e5, 36e5); if (j < 300) continue;
    const s = W.scalpLong({ '10': W.view(A, i), '60': W.view(H, j) }); if (!s || s.state !== 'go') continue;
    const risk = s.entry - s.sl; let out = 'open', R = 0, k;
    for (k = i + 1; k < Math.min(A.n, i + 61); k++) { const b = A.b[k]; if (b.l <= s.sl) { out = 'SL'; R = -1; break } if (b.h >= s.tp) { out = 'TP'; R = s.rr; break } }
    if (out === 'open') { if (k >= A.n) continue; R = (A.c[k - 1] - s.entry) / risk; out = 'time' }
    R -= FEE * s.entry / risk; busy = k;
    const j4 = W.lcIdx(H4, A.b[i].t + 6e5, 144e5); const d4 = j4 > 0 ? (H4.st.big.k[j4] > H4.st.big.d[j4] ? 1 : -1) : 0, a4 = j4 > 260 ? W.arrangement(H4, j4) : null, h1s = H.st.small.k[j] > H.st.small.d[j] ? 1 : -1, a10 = W.arrangement(A, i);
    res.push({ d4, a4u: a4 ? a4.up : null, a4d: a4 ? a4.dn : null, h1s, a10u: a10.up, a10d: a10.dn, t: A.b[i].t, mode: s.mode, w: s.w, rp: +s.riskPct.toFixed(2), rr: +s.rr.toFixed(2), ma: s.tpMa, out, R: +R.toFixed(3) });
  }
  const sum = a => { const n = a.length, w = a.filter(x => x.R > 0).length, R = a.reduce((x, y) => x + y.R, 0); return { n, hit: n ? +(w / n).toFixed(3) : 0, avgR: n ? +(R / n).toFixed(3) : 0 } };
  const by = {}; for (const m of ['all', 'trend', 'rebound']) { const a = res.filter(x => m === 'all' || x.mode === m); by[m] = { all: sum(a), train: sum(a.filter(x => x.t < SPLIT)), test: sum(a.filter(x => x.t >= SPLIT)) } }
  const g = (nm, f) => { by[nm] = { all: sum(res.filter(f)) } };
  g('4H대파동 상승', x => x.d4 > 0); g('4H대파동 하락', x => x.d4 < 0); g('4H 정배열(60까지↑)', x => x.a4u >= 3); g('4H 역배열(60까지↑)', x => x.a4d >= 3); g('1H소파동 상승', x => x.h1s > 0); g('trend & 4H대 상승', x => x.mode === 'trend' && x.d4 > 0); g('rebound & 4H대 상승', x => x.mode === 'rebound' && x.d4 > 0); g('10분 정배열 3↑', x => x.a10u >= 3);
  fs.mkdirSync('data/bt', { recursive: true });
  fs.writeFileSync('data/bt/scalp.json', JSON.stringify({ createdAt: new Date().toISOString(), source: 'Binance 현물 BTCUSDT', from: '2026-04-01', split: '2026-10-06', fee: FEE, by, trades: res }));
  console.log(JSON.stringify(by));
})().catch(e => { console.error(e); process.exit(1) });
