/* BTC 차트분석 초안: TF 사다리 1M → 1W → 3D → 2D → 1D → 12H → 8H → 6H → 4H → 3H → 2H → 1H → 30분 → 15분 → 10분 → 5분(사용자 지시 2026-12-20, 2027-01-01 에 1M·8H·3H·15분·5분 추가) 마감봉으로
   대·중·소파동의 쌍바닥·쓰리바닥·쌍봉·쓰리봉 형성 가능성과 최소 도달범위(익절가), 파동 짝(ladder), 기준 차트 후보(baseCandidates)를
   계산해 data/analysis/draft.json 에 저장한다. 6시간봉 마감마다 GitHub Actions에서 돌고, 예약 작업 "BTC 6시간봉 차트분석"이
   이 초안으로 복기·관점·최종 결론·셋업을 써서 data/analysis/<날짜>-<HH>.json 으로 올린다(tools/ANALYSIS.md). */
const fs = require('fs');
const path = require('path');
const W = require('../wet-engine.js');
const AT = require('./asof.js');

const SYM = 'BTCUSDT';
/* [tf, 이름, 봉 길이 ms, 원천 봉(없으면 tf 그대로)] — 2D·10분은 1D·5분 봉을 묶어 만들고, 3D는 Bybit에 없어 1D로 묶는다 */
const TFS = [['M', '1M', 31 * 864e5], ['W', '1W', 6048e5], ['3D', '3D', 2592e5], ['2D', '2D', 1728e5, 'D'], ['D', '1D', 864e5], ['720', '12H', 432e5], ['480', '8H', 288e5], ['360', '6H', 216e5],
  ['240', '4H', 144e5], ['180', '3H', 108e5], ['120', '2H', 72e5], ['60', '1H', 36e5], ['30', '30분', 18e5], ['15', '15분', 9e5], ['10', '10분', 6e5, '5'], ['5', '5분', 3e5]];
const BIN = { M: '1M', '480': '8h', '15': '15m', W: '1w', '3D': '3d', D: '1d', '720': '12h', '360': '6h', '240': '4h', '120': '2h', '60': '1h', '30': '30m', '5': '5m', '1': '1m' };
/* 파동 짝(책 4장 TF끼리의 연계, dictionary/TF_연계분석_원문정리.md 2절): 한 차트 아래(4~6배) = 이 TF 소파동 ≈ 그 TF 대파동,
   반 차트 아래(2~3배) = 이 TF 소파동 ≈ 그 TF 중파동. 1D 소 = 6H 대, 6H 소 = 2H 대는 책의 가상자산 맥(2H-6H-1D-2D-1W) 그대로. */
const LADDER = {
  M: { down: 'W', half: null, note: '배경 전용. 봉이 100여 개뿐이라 긴 이평(120·240)은 없고 패턴 성적도 잴 수 없음' },
  W: { down: '2D', half: '3D', note: '책의 가상자산 맥 1W-2D' },
  '3D': { down: '720', half: 'D' },
  '2D': { down: '720', half: 'D', note: '책의 가상자산 맥 2D-1D' },
  D: { down: '360', half: '720', alt: '240', note: '책: 1D 소파동 = 6H 대파동(실행 세트로는 4H 대파동)' },
  '720': { down: '120', half: '240' },
  '480': { down: '120', half: '240', note: '책의 1분-5분-30분-120분-480분 맥' },
  '360': { down: '120', half: '240', note: '책: 6H 소파동 = 2H 대파동' },
  '240': { down: '60', half: '120' },
  '180': { down: '30', half: '60', note: '책의 맥에는 없는 TF. 2D 방향과 같은 쪽 신호를 보는 자리(후보 C27). 짝은 배수로 정함(30분 6배·1H 3배)' },
  '120': { down: '30', half: '60' },
  '60': { down: '15', half: '30', alt: '10', note: '책의 3분-15분-60분-240분 맥' },
  '30': { down: '5', half: '15', alt: '10', note: '책: 5분 대파동 = 30분 소파동' },
  '15': { down: null, half: '5', note: '한 차트 아래(3분)는 사다리 밖' },
  '10': { down: null, half: '5', note: '진입·손절 타이밍' },
  '5': { down: null, half: null, note: '30분 소파동 확인용. 단독 신호로 쓰지 않음(과거 방향 적중이 아무 때나보다 낮음)' },
};
const KEEP = 160; /* 화면에 그릴 봉 수 */
const MAS = [5, 10, 20, 40, 60, 80, 120, 240];

async function getJSON(url) { const r = await fetch(url, { headers: { 'user-agent': 'pdj-analysis' } }); if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`); return r.json(); }
const BYB = { W: 'W', D: 'D', '720': '720', '360': '360', '240': '240', '120': '120', '60': '60', '30': '30', '15': '15', '5': '5', '1': '1', M: 'M' };
/* 기준 시각(asOf) — 모든 시세를 이 시각까지만 받는다(tools/asof.js) */
const ASOF = AT.asOfTime();
async function bybit(iv) { if (!BYB[iv]) throw new Error('bybit 없음 ' + iv); const j = await getJSON(`https://api.bybit.com/v5/market/kline?category=linear&symbol=${SYM}&interval=${BYB[iv]}&limit=1000&end=${ASOF - 1}`); if (j.retCode !== 0) throw new Error(j.retMsg); return j.result.list.slice().reverse().map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] })); }
async function binance(iv) { const j = await getJSON(`https://data-api.binance.vision/api/v3/klines?symbol=${SYM}&interval=${BIN[iv]}&limit=1000&endTime=${ASOF - 1}`); return j.map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] })); }
const r1 = x => (isFinite(x) ? Math.round(x * 10) / 10 : null);

(async () => {
  let get = bybit, src = 'Bybit 선물 BTCUSDT';
  try { await bybit('D'); } catch (e) { get = binance; src = 'Binance 현물 BTCUSDT (Bybit 접속 불가로 대체)'; }
  /* 3D: Binance는 그대로, Bybit는 1D를 묶음 */
  const fetchTF = async (tf, ms, from) => {
    /* 3H는 거래소에 없어 1H 3,000봉을 묶고, 8H는 Bybit에만 없어 4H를 묶는다 */
    if (tf === '180') { let all = [], end = now; for (let q = 0; q < 3; q++) { const p = await hours(end); if (!p.length) break; all = p.concat(all); end = p[0].t; } const o = W.resample(all, ms); if (o.length && o[0].t !== all[0].t) o.shift(); return o; }
    if (tf === '480' && get === bybit) return W.resample(await get('240'), ms);
    if (from) return W.resample(await get(from), ms);
    if (tf === '3D' && get === bybit) return W.resample(await get('D'), ms);
    return get(tf);
  };
  const now = ASOF;
  const hours = async end => { if (get === bybit) { const j = await getJSON(`https://api.bybit.com/v5/market/kline?category=linear&symbol=${SYM}&interval=60&limit=1000&end=${end - 1}`); if (j.retCode !== 0) throw new Error(j.retMsg); return j.result.list.slice().reverse().map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] })); } const j = await getJSON(`https://data-api.binance.vision/api/v3/klines?symbol=${SYM}&interval=1h&limit=1000&endTime=${end - 1}`); return j.map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] })); };
  const AS = {};
  /* 진행 중 봉 합성용: 1시간 마감봉 + 1분 마감봉 (기준 시각까지) */
  let h1 = [], m1 = [];
  try { h1 = await get('60'); m1 = await get('1'); } catch (e) { console.error('1시간·1분봉 실패: ' + e.message); }
  const ref = m1.filter(x => x.t + AT.M1 <= now).pop();
  const out = { symbol: SYM, source: src, createdAt: new Date().toISOString(), asOf: new Date(now).toISOString(), asOfKST: new Date(now + 9 * 36e5).toISOString().slice(0, 16).replace('T', ' ') + ' KST',
    refPrice: ref && ref.t + AT.M1 === now ? ref.c : null,
    asOfNote: '모든 TF의 마지막 봉은 기준 시각까지의 진행 중 봉(partial)입니다. 그 봉의 이평·스토캐스틱은 기준 시각 값이며 봉 마감 전이라 바뀔 수 있습니다. kdClosed = 직전 마감봉 값.', tfs: [] };
  for (const [tf, name, ms, from] of TFS) {
    let b; try { b = await fetchTF(tf, ms, from); } catch (e) { out.tfs.push({ tf, name, note: '시세 실패: ' + e.message }); continue; }
    /* 1M은 달마다 길이가 달라 마지막 봉만 진행 중 봉으로 맞춘다 */
    const cut = tf === 'M' ? (c => ({ ...c, bars: b.slice(0, -1).concat(c.bars), lastClosedT: b.length > 1 ? b[b.length - 2].t : null }))(AT.cutAt(b.slice(-1), ms, now, h1, m1)) : AT.cutAt(b, ms, now, h1, m1); /* 마감봉 + 기준 시각까지의 진행 중 봉 */
    b = cut.bars;
    const A = W.analyzeTF(b, tf);
    if (!A) { out.tfs.push({ tf, name, note: '데이터 부족' }); continue; }
    AS[tf] = A;
    const i = A.n - 1, s = Math.max(0, A.n - KEEP);
    const ol = W.outlookTF(A, tf) || [];
    const kd = {}; for (const w of ['small', 'mid', 'big', 'w40', 'w80']) kd[w] = { k: r1(A.st[w].k[i]), d: r1(A.st[w].d[i]) };
    const ic = cut.partial ? i - 1 : i, kdClosed = {}; for (const w of ['small', 'mid', 'big', 'w40', 'w80']) kdClosed[w] = { k: r1(A.st[w].k[ic]), d: r1(A.st[w].d[ic]) };
    const ma = {}; for (const p of MAS) ma[p] = A.ma[p].slice(s).map(r1);
    const st = {}; for (const w of ['small', 'mid', 'big', 'w40', 'w80']) st[w] = { k: A.st[w].k.slice(s).map(r1), d: A.st[w].d.slice(s).map(r1) };
    /* 자동 경로(초안): 가능성이 가장 높은 패턴 하나로 지금 → (다음 파동에서 가능이면 재시험) → 최소 도달범위 */
    const rank = x => (x.stage === '형성 중' ? 3 : x.stage === '진행 중' ? 2 : 1) * 10 + (x.lv === '높음' ? 3 : x.lv === '보통' ? 2 : 1) + (x.w === 'big' ? 0.3 : x.w === 'mid' ? 0.2 : 0.1);
    const best = ol.filter(x => x.reach).sort((a, c) => rank(c) - rank(a))[0] || null;
    let autoPath = null;
    if (best) {
      const t0 = A.b[i].t, n = 8; const pts = [{ t: t0, p: r1(A.c[i]) }];
      if (best.stage === '다음 파동에서 가능' && isFinite(best.px)) pts.push({ t: t0 + n * ms, p: r1(best.px) });
      pts.push({ t: t0 + (pts.length + 1) * n * ms, p: r1(best.reach.price) });
      autoPath = { dir: best.L ? '롱' : '숏', label: `${name} ${best.wn} ${best.name} → ${best.reach.ma}이평`, pts };
    }
    out.tfs.push({
      tf, name, ms, pair: LADDER[tf] || null, price: r1(A.c[i]), partial: cut.partial, lastClosed: cut.lastClosedT, cutNote: cut.note || null, arrangement: W.arrangement(A, i).txt, kd, kdClosed,
      outlook: ol.map(x => ({ wave: x.wn, dir: x.L ? '롱' : '숏', pattern: x.name, stage: x.stage, chance: x.lv, cond: x.cond, confirmRate: x.cp != null ? Math.round(x.cp * 100) : null, minReach: x.reach ? { ma: x.reach.ma, price: r1(x.reach.price) } : null, patternPx: r1(x.px), bottoms: x.bottoms })),
      autoPath,
      bars: A.b.slice(s).map(x => [x.t, r1(x.o), r1(x.h), r1(x.l), r1(x.c)]), ma, st,
      hist: A.c.slice(Math.max(0, s - 240), s).map(r1), /* 하이라이터 예측(tools/hl.js)에서 긴 이평을 이어 계산할 앞쪽 종가 */
    });
  }
  out.price = out.refPrice ?? out.tfs.find(x => x.tf === '10')?.price ?? out.tfs[0].price;
  /* 점검: 진행 중 봉을 만든 TF는 모두 기준 가격으로 끝나야 한다 */
  out.priceCheck = out.tfs.filter(t => t.bars).map(t => ({ tf: t.name, last: t.price, partial: t.partial, same: out.refPrice != null && Math.abs(t.price - out.refPrice) < 0.2 }));
  out.ladder = { order: TFS.map(x => x[1]), note: '큰 TF 소파동 ≈ 한 차트 아래(4~6배) TF 대파동, 반 차트 아래(2~3배) TF 중파동. 힘의 소멸 = 근원 패턴보다 한 단계 작은 스토의 반대 패턴.',
    pairs: TFS.map(([tf, name]) => { const L = LADDER[tf] || {}; const nm = t => (TFS.find(x => x[0] === t) || [])[1] || null; return { tf, name, smallEqBig: nm(L.down), smallEqMid: nm(L.half), alt: nm(L.alt), note: L.note || '' }; }) };
  /* 기준 차트 후보: 혼조 TF는 건너뛰고(책 6장 1절), 대·중파동 패턴이 형성 중·진행 중이고 가능성이 높은 TF를 위로. 큰 TF 힘이 우선이라 TF 크기에 가산점.
     후보일 뿐이며, 작성자가 원시 %K·%D 봉우리 값과 짝 TF로 직접 확인한 뒤 기준 차트를 정한다. */
  const cand = [];
  out.tfs.forEach((t, idx) => {
    if (!t.outlook || /혼조/.test(t.arrangement || '')) return;
    for (const o of t.outlook) {
      if (t.tf === 'M' || t.tf === '5' || o.wave === '소파동') continue; /* 소파동 패턴은 신뢰도 낮음(책 4장) — 한 차트 아래 대파동으로 확인 */
      const sc = (o.stage === '형성 중' ? 3 : o.stage === '진행 중' ? 2 : 1) * 2 + (o.chance === '높음' ? 3 : o.chance === '보통' ? 2 : 1) + (o.wave === '대파동' ? 2 : 1) + (TFS.length - idx) * 0.15;
      cand.push({ tf: t.tf, name: t.name, arrangement: t.arrangement, wave: o.wave, dir: o.dir, pattern: o.pattern, stage: o.stage, chance: o.chance, minReach: o.minReach, score: Math.round(sc * 10) / 10 });
    }
  });
  out.baseCandidates = cand.sort((a, c) => c.score - a.score).slice(0, 6);
  out.mixedTFs = out.tfs.filter(t => /혼조/.test(t.arrangement || '')).map(t => t.name);
  const f = path.join(__dirname, '..', 'data', 'analysis', 'draft.json');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  /* 단기 매수 기회(10분 기준, 방향은 1H 대파동) */
  try { const sc = W.scalpLong({ '10': AS['10'], '60': AS['60'] }); if (sc) { const r0 = x => (isFinite(x) ? Math.round(x) : null); out.scalp = { state: sc.state, mode: sc.mode, head: sc.head, why: sc.why, entry: r0(sc.entry), sl: r0(sc.sl), tp: r0(sc.tp), tpMa: sc.tpMa || null, rr: sc.rr ? +sc.rr.toFixed(2) : null, riskPct: sc.riskPct ? +sc.riskPct.toFixed(2) : null }; } } catch (e) { out.scalp = { state: 'wait', head: '계산 실패: ' + e.message }; }
  fs.writeFileSync(f, JSON.stringify(out));
  console.log('saved', f, out.asOfKST, out.price, out.priceCheck.map(x => `${x.tf}:${x.last}${x.partial ? '' : '(마감봉)'}`).join(' '), '|', out.tfs.map(x => `${x.name}:${(x.outlook || []).length}`).join(' '));
})().catch(e => { console.error(e); process.exit(1); });
