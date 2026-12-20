/* BTC 파동 스냅샷: 마감된 캔들로 시간봉별 이평 배열·스토캐스틱 3단(소·중·대)·바닥/천장 패턴·시장 국면·매물대 구간을 계산해
   data/btc-snapshot.json 에 저장한다. GitHub Actions(매일 14:30 KST)에서 돌고, 오후 3시 브리핑이 이 값을 읽는다.
   시세: Bybit 선물(BTCUSDT) 우선, 막히면 Binance 공개 시세로 대체한다. */
const fs = require('fs');
const path = require('path');
const W = require('../wet-engine.js');

const SYM = 'BTCUSDT';
const TFS = ['10', '30', '60', '120', '240', '360', '720', 'D', '2D', '3D', 'W'];
const NAME = { '10': '10분', '30': '30분', '3D': '3D', '60': '1H', '120': '2H', '240': '4H', '360': '6H', '720': '12H', D: '1D', '2D': '2D', W: '1W' };
const MS = { '5': 3e5, '10': 6e5, '30': 18e5, '3D': 2592e5, '60': 36e5, '120': 72e5, '240': 144e5, '360': 216e5, '720': 432e5, D: 864e5, '2D': 1728e5, W: 6048e5 };
const BINANCE_IV = { '5': '5m', '30': '30m', '60': '1h', '120': '2h', '240': '4h', '360': '6h', '720': '12h', D: '1d', W: '1w' };

async function getJSON(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'pdj-snapshot' } });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  return r.json();
}

async function bybit(iv, sym = SYM) {
  const j = await getJSON(`https://api.bybit.com/v5/market/kline?category=linear&symbol=${sym}&interval=${iv}&limit=1000`);
  if (j.retCode !== 0) throw new Error('bybit ' + j.retMsg);
  return j.result.list.slice().reverse().map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] }));
}

async function binance(iv, sym = SYM) {
  const j = await getJSON(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${BINANCE_IV[iv]}&limit=1000`);
  return j.map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] }));
}

/* 2D 봉: 일봉을 이틀씩 묶는다(사이트와 같은 기준: 1970-01-01부터 이틀 단위) */
function to2D(d) {
  return W.resample(d, MS['2D']);
}

const r0 = x => (isFinite(x) ? Math.round(x * 10) / 10 : null);
const zone = k => (!isFinite(k) ? null : k >= 80 ? '과매수' : k <= 20 ? '과매도' : k >= 50 ? '50 위' : '50 아래');

function summarize(tf, bars, live) {
  const closed = bars.filter(b => b.t + MS[tf] <= Date.now());
  const A = W.analyzeTF(closed, tf);
  if (!A) return { tf: NAME[tf], bars: closed.length, note: '데이터 부족' };
  const i = A.n - 1;
  const c = A.c[i];
  const ma = {};
  const slope = {};
  for (const p of [5, 10, 20, 60, 120, 240]) {
    ma[p] = r0(A.ma[p][i]);
    const prev = A.ma[p][i - 3];
    slope[p] = isFinite(A.ma[p][i]) && isFinite(prev) ? (A.ma[p][i] > prev ? '상승' : A.ma[p][i] < prev ? '하락' : '평평') : null;
  }
  const arr = W.arrangement(A, i);
  const st = {};
  for (const w of ['small', 'mid', 'big']) {
    const k = A.st[w].k[i], d = A.st[w].d[i], k1 = A.st[w].k[i - 1];
    const lo = W.waveState(A, w, i, true), hi = W.waveState(A, w, i, false);
    st[w] = {
      k: r0(k), d: r0(d), dir: k > k1 ? '상승' : '하락', zone: zone(k),
      bottom: { txt: lo.txt, clean: lo.clean, div: lo.div, triple: lo.triple, grade: lo.grade, open: lo.open, lowPx: r0(lo.lowPx) },
      top: { txt: hi.txt, clean: hi.clean, div: hi.div, triple: hi.triple, grade: hi.grade, open: hi.open, highPx: r0(hi.lowPx) },
    };
  }
  const look = (n) => {
    const s = closed.slice(-n);
    return { high: Math.max(...s.map(x => x.h)), low: Math.min(...s.map(x => x.l)) };
  };
  const pct = (a, b) => (isFinite(a) && isFinite(b) && b ? r0((a / b - 1) * 100) : null);
  const ph = W.phaseAt(A, i);
  const nz = W.nearZones(A, i, 3);
  const zf = z => ({ lo: r0(z.lo), hi: r0(z.hi), role: z.role, grade: z.grade, touch: z.touch, vol: z.vol, age: z.age });
  return {
    tf: NAME[tf],
    phase: ph ? { name: ph.ph, strategy: ph.st, box: { hi: r0(ph.box.hi), lo: r0(ph.box.lo) }, pos250: ph.pos, slope20: ph.slope, amd: ph.amd ? ph.amd.txt : null, chase: ph.chase } : null,
    zones: { resistance: nz.up.map(zf), support: nz.dn.map(zf) },
    confluence: ['top', 'bottom'].reduce((o, k) => { const c = W.confluenceAt(A, i, k === 'bottom'); o[k] = c ? { n: c.n, ma20: c.ma20, items: c.items.map(x => (x.ok ? '✓ ' : x.amb ? '△ ' : '· ') + x.txt) } : null; return o; }, {}),
    lastClose: { t: new Date(closed[i].t + MS[tf]).toISOString(), c },
    arrangement: { txt: arr.txt, up: arr.up, dn: arr.dn, rising: arr.rising },
    ma, slope,
    disparity: { c_ma5: pct(c, A.ma[5][i]), c_ma20: pct(c, A.ma[20][i]), c_ma60: pct(c, A.ma[60][i]), ma5_ma20: pct(A.ma[5][i], A.ma[20][i]) },
    stoch: st,
    atr: r0(A.atr[i]),
    volRatio: r0(A.rv[i]),
    range20: look(20), range60: look(60),
    recent: closed.slice(-12).map(x => [new Date(x.t).toISOString().slice(0, 16), x.o, x.h, x.l, x.c, Math.round(x.v)]),
    live: live ? { o: live.o, h: live.h, l: live.l, c: live.c } : null,
  };
}

(async () => {
  let src = 'Bybit 선물 BTCUSDT';
  let get = bybit;
  try { await bybit('D'); } catch (e) { console.log('Bybit 실패 → Binance 대체:', e.message); src = 'Binance 현물 BTCUSDT (Bybit 접속 불가로 대체)'; get = binance; }
  const raw = {};
  for (const tf of TFS) {
    if (tf === '2D' || tf === '3D') continue;
    if (tf === '10') { raw[tf] = W.resample(await get('5'), MS['10']); continue; } /* 10분봉: 5분봉 두 개씩 묶음(사이트와 같은 방식) */
    raw[tf] = await get(tf);
  }
  raw['2D'] = to2D(raw.D);
  raw['3D'] = W.resample(raw.D, MS['3D']);
  const out = { symbol: SYM, source: src, createdAt: new Date().toISOString(), price: raw['60'][raw['60'].length - 1].c, tfs: {} };
  for (const tf of TFS) {
    const b = raw[tf];
    const last = b[b.length - 1];
    out.tfs[NAME[tf]] = summarize(tf, b, last.t + MS[tf] > Date.now() ? last : null);
  }
  /* 타임프레임 연계(TF 사다리 1W→3D→2D→1D→12H→6H→4H→2H→1H→30분→10분, 사용자 지시 2026-12-20): 마감봉만으로 사이트 결론 탭과 같은 계산 */
  try {
    const M = {};
    for (const tf of ['W', '3D', '2D', 'D', '720', '360', '240', '120', '60', '30', '10']) { if (!raw[tf]) continue; const ms = MS[tf] || W.MS[tf]; M[tf] = W.analyzeTF(raw[tf].filter(b => b.t + ms <= Date.now()), tf); }
    const L = W.tfLink(M);
    out.link = { head: L.head, dir: L.dir, state: L.state, steps: L.steps, rel: L.rel, origin: L.origin || null, judge: L.judge || null, reach: L.reach || null, exhaust: L.exhaust || null,
      rows: L.rows.map(x => ({ tf: x.name, role: x.role, flow: x.flow, big: x.big.txt, bigK: x.big.k, mid: x.mid.txt, small: x.small.txt, pattern: x.pat ? x.pat.txt : null, phase: x.phase })) };
  } catch (e) { out.link = { error: e.message }; }
  /* 교차 확인: USDT.D(근사, BTC와 반대로 읽음)와 ETH·SOL 선행 힌트. 사이트 결론 탭과 같은 계산 */
  try {
    let dom = null;
    try { const g = await getJSON('https://api.coingecko.com/api/v3/global'); const p = g.data.market_cap_percentage; dom = { usdt: +p.usdt, btc: +p.btc, eth: +p.eth, sol: +(p.sol || 0) }; } catch (e) { dom = null; }
    const closed = (b, tf) => b.filter(x => x.t + MS[tf] <= Date.now());
    const MB = {}, X = { ETH: {}, SOL: {} }, U = {};
    const alt = {};
    for (const [nm, sym] of [['ETH', 'ETHUSDT'], ['SOL', 'SOLUSDT']]) {
      alt[nm] = { '240': await get('240', sym), '60': await get('60', sym), '10': W.resample(await get('5', sym), MS['10']) };
    }
    const w = dom && dom.btc ? [dom.btc, dom.eth, dom.sol || 1] : [75, 17, 8];
    for (const tf of ['240', '60', '10']) {
      MB[tf] = W.analyzeTF(closed(raw[tf], tf), tf);
      for (const nm of ['ETH', 'SOL']) X[nm][tf] = W.analyzeTF(closed(alt[nm][tf], tf), tf);
      const pb = W.domProxy([{ b: closed(raw[tf], tf), w: w[0] }, { b: closed(alt.ETH[tf], tf), w: w[1] }, { b: closed(alt.SOL[tf], tf), w: w[2] }], dom && dom.usdt);
      U[tf] = W.analyzeTF(pb, tf);
    }
    const C = W.crossCheck(MB, { usdtd: U, ETH: X.ETH, SOL: X.SOL });
    out.cross = { note: 'USDT.D는 BTC·ETH·SOL 시총 가중 지수의 역수로 만든 근사값(스테이블코인 발행·소각 미반영). USDT.D 천장=BTC 상승 쪽, 바닥=BTC 하락 쪽.',
      usdtdNow: dom ? r0(dom.usdt * 100) / 100 : null, weights: w, bias: C.bias,
      items: C.items.map(it => ({ name: it.name, bias: it.bias, net: it.net, hints: it.hints.map(h => ({ tf: NAME[h.tf] || h.tf, v: h.v, txt: h.txt })) })) };
  } catch (e) { out.cross = { error: e.message }; }
  try {
    const t = await getJSON(`https://api.bybit.com/v5/market/tickers?category=linear&symbol=${SYM}`);
    const x = t.result.list[0];
    out.ticker = { last: +x.lastPrice, ch24: r0(+x.price24hPcnt * 100), funding: +x.fundingRate, oiValue: +x.openInterestValue };
  } catch (e) { out.ticker = null; }
  const f = path.join(__dirname, '..', 'data', 'btc-snapshot.json');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(out, null, 1));
  console.log('saved', f, out.source, out.price);
})().catch(e => { console.error(e); process.exit(1); });
