/* 형성 예측 백테스트: 패턴(쌍바닥·쓰리바닥·독수리 / 쌍봉·쓰리봉·역독수리)이 확정되기 전에 K가 돌아서는 첫 봉에서
   ① 그 패턴이 실제로 확정될 확률 ② 그 자리에서 미리 진입했을 때 목표 도달률·평균 손익(R)을 시간봉·파동·종류별로 잰다.
   시세: Binance 공개 시세 BTCUSDT(GitHub Actions에서 실행). 결과: data/bt/form.json → wet-stats.js 의 WET.setForm */
const fs = require('fs');
const path = require('path');
const W = require('../wet-engine.js');

const DAY = 864e5;
const FRACS = [1, 0.8, 0.65, 0.5];
const FROM_LONG = Date.parse('2023-11-15T00:00:00Z'); // 1시간 이상
const FROM_30 = Date.parse('2025-01-20T00:00:00Z');
const FROM_SHORT = Date.parse('2026-04-01T00:00:00Z'); // 5·10·15분
const SPLIT_LONG = Date.parse('2025-12-18T00:00:00Z');
const SPLIT_SHORT = Date.parse('2026-10-06T00:00:00Z');
const WARM = 300; // 지표 준비용 앞쪽 봉 수

async function klines(iv, ms, from) {
  const out = new Map();
  let start = from - WARM * ms * 1.2;
  for (let k = 0; k < 400; k++) {
    const u = `https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=${iv}&limit=1000&startTime=${Math.floor(start)}`;
    let j = null;
    for (let t = 0; t < 5 && !j; t++) {
      try { const r = await fetch(u); if (r.ok) j = await r.json(); else await new Promise(z => setTimeout(z, 1500)); } catch (e) { await new Promise(z => setTimeout(z, 1500)); }
    }
    if (!j || !j.length) break;
    for (const a of j) out.set(+a[0], { t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] });
    start = +j[j.length - 1][0] + ms;
    if (j.length < 1000 || start > Date.now()) break;
  }
  return [...out.values()].sort((a, b) => a.t - b.t).filter(b => b.t + ms <= Date.now());
}


(async () => {
  const t0 = Date.now();
  const raw = {};
  raw['60'] = await klines('1h', 36e5, FROM_LONG);
  raw['D'] = await klines('1d', DAY, FROM_LONG - 400 * DAY);
  raw['5'] = await klines('5m', 3e5, FROM_SHORT);
  raw['15'] = await klines('15m', 9e5, FROM_SHORT);
  raw['30'] = await klines('30m', 18e5, FROM_30);
  console.log('받은 봉', Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v.length])));
  const M = {};
  M['60'] = W.analyzeTF(raw['60'], '60');
  for (const tf of ['120', '240', '720']) M[tf] = W.analyzeTF(W.resample(raw['60'], W.MS[tf]), tf);
  M.D = W.analyzeTF(raw.D, 'D');
  M['5'] = W.analyzeTF(raw['5'], '5');
  M['10'] = W.analyzeTF(W.resample(raw['5'], 6e5), '10');
  M['15'] = W.analyzeTF(raw['15'], '15');
  M['30'] = W.analyzeTF(raw['30'], '30');
  const G = {};
  for (const tf of W.SET_TFS) {
    const A = M[tf]; if (!A) continue;
    const from = W.SHORT[tf] ? (tf === '30' ? FROM_30 : FROM_SHORT) : FROM_LONG;
    const split = W.SHORT[tf] ? SPLIT_SHORT : SPLIT_LONG;
    let c = 0;
    for (let i = 262; i < A.n - 1; i++) {
      if (A.b[i].t < from) continue;
      for (const s of W.formAt(M, tf, i)) {
        const cf = W.formConfirm(A, s); if (!cf) continue;
        const o = W.outcome(A, s); if (o.out === 'open') continue;
        c++;
        const g = (G[s.id] = G[s.id] || { a: [], t: [] });
        (s.T < split ? g.a : g.t).push({ ok: cf.ok, tp: o.out === 'tp', R: o.R, rr: s.rr });
      }
    }
    console.log(tf, c, '건');
  }
  const agg = x => { const n = x.length; if (!n) return [0, 0, 0, 0]; return [n, +(x.filter(e => e.ok).length / n).toFixed(3), +(x.filter(e => e.tp).length / n).toFixed(3), +(x.reduce((s, e) => s + e.R, 0) / n).toFixed(3)]; };
  const out = {};
  for (const [id, g] of Object.entries(G)) {
    const [n, cp, h, R] = agg(g.a.concat(g.t)), [nt, cpt, , Rt] = agg(g.t), [na, cpa, , Ra] = agg(g.a);
    const rr = g.a.concat(g.t).reduce((s, e) => s + e.rr, 0) / n;
    out[id] = { st: [n, cp, h, R, nt, cpt, Rt], train: [na, cpa, Ra], rr: +rr.toFixed(2) };
  }
  const dir = path.join(__dirname, '..', 'data', 'bt');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'form.json'), JSON.stringify({ createdAt: new Date().toISOString(), source: 'Binance 현물 BTCUSDT', cols: ['표본', '확정 확률', '목표 도달', '평균R', '검증 표본', '검증 확정 확률', '검증 평균R'], setups: out }));
  console.log('저장', Object.keys(out).length, (Date.now() - t0) / 1e3 + 's');
})().catch(e => { console.error(e); process.exit(1); });
