/* 급락(급등) 뒤 되돌림 지정가 자리 찾기. 사용자가 2027-01-02에 좋았다고 한 숏(49,300 / 손절 49,800)과 같은 모양을 BTC·ETH·SOL에서 찾는다.
   쓰는 법:  NODE_USE_ENV_PROXY=1 node tools/pullback.js [ASOF=2027-01-01T15:01Z 로 지난 시각 재현]   JSON 출력
   정의(tools/gym/pullback-bt.py 와 같음, 롱은 거울): 1H 마감봉 몸통 ≥ 1.5ATR(앞 봉까지) + 거래량 ≥ 직전 20봉 중앙값 2배
     → 급락봉 고점~저점의 0.618 되돌림에 지정가. 손절 = 급락봉 고점 + 1ATR. 1차 1R(절반, 나머지 본절), 2차 2R. 12시간 안, 급락봉 저점을 먼저 깨면 취소.
     마감된 12H·8H 대파동이 둘 다 매매 방향일 때만 낸다(아니면 side:false, 셋업으로 내지 않음).
   n = 맞은 조건(conf.js 와 같음). 성적 data/bt/pullback.json. 10분 신호로 들어가는 자리가 아니라 지정가라 U4(1H 대파동 방향)는 적용하지 않는다. */
const W = require('../wet-engine.js'), C = require('./conf.js'), H = 36e5, M5 = 3e5;
const STAT = { 0: '0/2: 240건 평균 -0.07R, 1차 도달 뒤 이익 마감 포함 승률 50%', 1: '1/2: 240건 평균 +0.02R, 승률 54%', 2: '2/2: 191건 평균 +0.24R, 승률 60%' };
const avg = a => a.reduce((x, y) => x + y, 0) / a.length, med = a => { a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const kst = t => new Date(t + 9 * H).toISOString().slice(5, 16).replace('T', ' ');
const rnd = x => +x.toFixed(x > 1e4 ? 0 : x > 1e3 ? 1 : 2);
async function kl(sym, iv, ms, now, n, from) {
  const r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&limit=${n}&endTime=${now - 1}${from ? '&startTime=' + from : ''}`); if (!r.ok) throw new Error('HTTP ' + r.status);
  return (await r.json()).map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] })).filter(b => b.t + ms <= now);
}
async function scan(sym, now) {
  const h1 = await kl(sym, '1h', H, now, 120), out = [];
  const tr = h1.map((x, i) => i ? Math.max(x.h - x.l, Math.abs(x.h - h1[i - 1].c), Math.abs(x.l - h1[i - 1].c)) : x.h - x.l), atr = i => avg(tr.slice(i - 13, i + 1));
  let m5, tfs;
  for (let i = h1.length - 1; i >= 21 && now - (h1[i].t + H) <= 60 * H; i--) {
    const b = h1[i], body = (b.c - b.o) / atr(i - 1); if (Math.abs(body) < 1.5 || b.v < 2 * med(h1.slice(i - 20, i).map(x => x.v))) continue;
    const s = Math.sign(body), far = s > 0 ? b.h : b.l, org = s > 0 ? b.l : b.h, e = far - .618 * (far - org), sl = org - s * atr(i), T = b.t + H, r = Math.abs(e - sl);
    if (s * (b.c - e) <= 0) continue;
    m5 = m5 || await kl(sym, '5m', M5, now, 1000, now - 61 * H); const M = m5.filter(x => x.t >= T), W12 = M.filter(x => x.t < T + 12 * H);
    const q = W12.findIndex(x => s * ((s > 0 ? x.l : x.h) - e) <= 0), x = W12.findIndex(y => s * ((s > 0 ? y.h : y.l) - far) > 0);
    let state = '대기', at = null;
    if (x >= 0 && (q < 0 || x <= q)) state = '취소(급' + (s > 0 ? '등봉 고점' : '락봉 저점') + ' 먼저 깨짐)'; else if (q >= 0) { state = '체결 자리 도달'; at = W12[q].t; } else if (now >= T + 12 * H) state = '취소(12시간 지남)';
    if (at) { let half = false; for (let k = q; k < M.length; k++) { const y = M[k], lo = s > 0 ? y.l : y.h, hi = s > 0 ? y.h : y.l;
      if (s * (lo - (half ? e : sl)) <= 0) { state = half ? '1차 익절 뒤 본절' : '손절'; break; } if (k > q && s * (hi - (e + s * r)) >= 0) { half = true; state = '1차 익절가 도달'; } if (k > q && half && s * (hi - (e + 2 * s * r)) >= 0) { state = '2차 익절가 도달'; break; } } }
    const ref = at || now; tfs = tfs || Object.fromEntries(await Promise.all([['4h', 4], ['6h', 6], ['8h', 8], ['12h', 12]].map(async ([iv, n]) => [n, await kl(sym, iv, n * H, now, 220)])));
    const cl = n => tfs[n].filter(y => y.t + n * H <= ref), big = n => { const A = W.analyzeTF(cl(n), { 8: '480', 12: '720' }[n]), j = A.n - 1; return [A.st.big.k[j], A.st.big.d[j]].map(v => +v.toFixed(1)); };
    const k12 = big(12), k8 = big(8), side = [k12, k8].every(([k, d]) => s * (k - d) > 0), g = [4, 6, 8, 12].map(n => C.big(cl(n), n)).filter(Boolean).sort((a, z) => z.end - a.end)[0], n = (C.slope(cl(6)).s === s) + (g?.s === s);
    out.push({ id: `pull|${sym}|${s}|${T}`, sym, dir: s > 0 ? '롱' : '숏', barT: T, bar: kst(T) + ' 마감', body: +Math.abs(body).toFixed(1), entry: rnd(e), sl: rnd(sl), tp1: rnd(e + s * r), tp2: rnd(e + 2 * s * r), riskPct: +(r / e * 100).toFixed(2), until: kst(T + 12 * H), side, big12H: k12.join('/'), big8H: k8.join('/'), n, stat: STAT[n], state, touchT: at, touched: at && kst(at) });
  }
  return out;
}
module.exports = { scan, all: async now => (await Promise.all(['BTCUSDT', 'ETHUSDT', 'SOLUSDT'].map(s => scan(s, now)))).flat() };
if (require.main === module) (async () => { const now = process.env.ASOF ? Date.parse(process.env.ASOF) : Date.now(); console.log(kst(now), JSON.stringify(await module.exports.all(now), null, 1)); })().catch(e => { console.error('되돌림 자리 찾기 실패:', e.message); process.exit(1); });
