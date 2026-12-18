/* 목표 거리 재조정 백테스트: 지금 엔진의 R1·R2·C1~C4 셋업을 그대로 찾고, 목표가를 원래 목표까지 거리의
   100%·80%·65%·50%로 당겼을 때 목표 도달률과 수수료 뺀 평균 손익(R)을 셋업별로 다시 잰다.
   분할 익절안(절반은 당긴 목표에서 익절, 나머지는 원래 목표·익절 뒤 손절을 본절로)도 함께 잰다.
   시세: Binance 공개 시세 BTCUSDT(GitHub Actions에서 실행). 결과: data/bt/retune.json */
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

/* 목표 도달·손절·기한 판정. f=당긴 비율, split=true면 절반 익절 + 본절 */
function judge(A, s, f, split) {
  const L = s.long, fee = W.FEE ?? 0.0008;
  const fe = (0.0008 * s.entry) / s.risk;
  const tpN = s.entry + (s.tp - s.entry) * f; // 당긴 목표
  const rN = Math.abs(tpN - s.entry) / s.risk, rF = Math.abs(s.tp - s.entry) / s.risk;
  let hit1 = false;
  let j;
  for (j = s.i + 1; j < Math.min(A.n, s.i + s.H); j++) {
    const b = A.b[j];
    const stop = split && hit1 ? s.entry : s.sl;
    if (L ? b.l <= stop : b.h >= stop) return split && hit1 ? { hit: true, R: 0.5 * rN - fe } : { hit: false, R: -1 - fe };
    if (!split) { if (L ? b.h >= tpN : b.l <= tpN) return { hit: true, R: rN - fe }; continue; }
    if (!hit1 && (L ? b.h >= tpN : b.l <= tpN)) hit1 = true;
    if (hit1 && (L ? b.h >= s.tp : b.l <= s.tp)) return { hit: true, R: 0.5 * rN + 0.5 * rF - fe };
  }
  if (j >= A.n) return null; // 아직 진행 중
  const x = (L ? A.c[j - 1] - s.entry : s.entry - A.c[j - 1]) / s.risk;
  return split && hit1 ? { hit: true, R: 0.5 * rN + 0.5 * x - fe } : { hit: false, R: x - fe };
}

(async () => {
  const t0 = Date.now();
  const raw = {};
  raw['60'] = await klines('1h', 36e5, FROM_LONG);
  raw['D'] = await klines('1d', DAY, FROM_LONG - 400 * DAY);
  raw['5'] = await klines('5m', 3e5, FROM_SHORT);
  raw['15'] = await klines('15m', 9e5, FROM_SHORT);
  raw['30'] = await klines('30m', 18e5, FROM_30);
  console.log('받은 봉', Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v.length])), (Date.now() - t0) / 1e3 + 's');
  const M = {};
  M['60'] = W.analyzeTF(raw['60'], '60');
  for (const tf of ['120', '240', '720']) M[tf] = W.analyzeTF(W.resample(raw['60'], W.MS[tf]), tf);
  M.D = W.analyzeTF(raw.D, 'D');
  M['5'] = W.analyzeTF(raw['5'], '5');
  M['10'] = W.analyzeTF(W.resample(raw['5'], 6e5), '10');
  M['15'] = W.analyzeTF(raw['15'], '15');
  M['30'] = W.analyzeTF(raw['30'], '30');

  const G = {}; // id -> variant -> {a:[], t:[]}
  let cnt = 0;
  for (const tf of W.SET_TFS) {
    const A = M[tf]; if (!A) continue;
    const from = W.SHORT[tf] ? (tf === '30' ? FROM_30 : FROM_SHORT) : FROM_LONG;
    const split = W.SHORT[tf] ? SPLIT_SHORT : SPLIT_LONG;
    for (let i = 260; i < A.n - 1; i++) {
      if (A.b[i].t < from) continue;
      for (const s of W.detectAt(M, tf, i)) {
        cnt++;
        for (const f of FRACS) for (const sp of [false, true]) {
          if (sp && f === 1) continue;
          const o = judge(A, s, f, sp); if (!o) continue;
          const key = (sp ? 'S' : 'F') + f;
          const g = ((G[s.id] = G[s.id] || {})[key] = G[s.id][key] || { a: [], t: [], rr: [] });
          (s.T < split ? g.a : g.t).push(o);
          g.rr.push(Math.abs(s.tp - s.entry) / s.risk * f);
        }
      }
    }
    console.log(tf, '완료', cnt, (Date.now() - t0) / 1e3 + 's');
  }
  const agg = x => { const n = x.length; if (!n) return [0, 0, 0]; return [n, +(x.filter(o => o.hit).length / n).toFixed(3), +(x.reduce((s, o) => s + o.R, 0) / n).toFixed(3)]; };
  const out = {};
  for (const [id, V] of Object.entries(G)) {
    out[id] = {};
    for (const [k, g] of Object.entries(V)) {
      const [n, h, R] = agg(g.a.concat(g.t)), [nt, ht, Rt] = agg(g.t), [na, ha, Ra] = agg(g.a);
      const rr = g.rr.reduce((s, x) => s + x, 0) / g.rr.length;
      out[id][k] = { all: [n, h, R, nt, ht, Rt], train: [na, ha, Ra], rr: +rr.toFixed(2) };
    }
  }
  const dir = path.join(__dirname, '..', 'data', 'bt');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'retune.json'), JSON.stringify({ createdAt: new Date().toISOString(), source: 'Binance 현물 BTCUSDT', fracs: FRACS, setups: out }, null, 0));
  console.log('저장', Object.keys(out).length, '셋업', (Date.now() - t0) / 1e3 + 's');
})().catch(e => { console.error(e); process.exit(1); });
