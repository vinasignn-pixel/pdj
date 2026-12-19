/* BTC 차트분석 초안: 1D → 4H → 1H → 10분 마감봉으로 대·중·소파동의 쌍바닥·쓰리바닥·쌍봉·쓰리봉 형성 가능성과
   최소 도달범위(익절가)를 계산해 data/analysis/draft.json 에 저장한다. 매일 19:40 KST GitHub Actions에서 돌고,
   오후 8시 예약 작업이 이 초안으로 관점·최종 결론·복기를 써서 data/analysis/<날짜>.json 으로 올린다. */
const fs = require('fs');
const path = require('path');
const W = require('../wet-engine.js');

const SYM = 'BTCUSDT';
const TFS = [['D', '1D', 864e5], ['240', '4H', 144e5], ['60', '1H', 36e5], ['10', '10분', 6e5]];
const BIN = { D: '1d', '240': '4h', '60': '1h', '5': '5m' };
const KEEP = 160; /* 화면에 그릴 봉 수 */
const MAS = [5, 10, 20, 40, 60, 80, 120, 240];

async function getJSON(url) { const r = await fetch(url, { headers: { 'user-agent': 'pdj-analysis' } }); if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`); return r.json(); }
async function bybit(iv) { const j = await getJSON(`https://api.bybit.com/v5/market/kline?category=linear&symbol=${SYM}&interval=${iv}&limit=1000`); if (j.retCode !== 0) throw new Error(j.retMsg); return j.result.list.slice().reverse().map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] })); }
async function binance(iv) { const j = await getJSON(`https://data-api.binance.vision/api/v3/klines?symbol=${SYM}&interval=${BIN[iv]}&limit=1000`); return j.map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] })); }
const r1 = x => (isFinite(x) ? Math.round(x * 10) / 10 : null);

(async () => {
  let get = bybit, src = 'Bybit 선물 BTCUSDT';
  try { await bybit('D'); } catch (e) { get = binance; src = 'Binance 현물 BTCUSDT (Bybit 접속 불가로 대체)'; }
  const now = Date.now();
  const AS = {};
  const out = { symbol: SYM, source: src, createdAt: new Date(now).toISOString(), tfs: [] };
  for (const [tf, name, ms] of TFS) {
    let b = tf === '10' ? W.resample(await get('5'), ms) : await get(tf);
    b = b.filter(x => x.t + ms <= now); /* 마감봉만 */
    const A = W.analyzeTF(b, tf);
    if (!A) { out.tfs.push({ tf, name, note: '데이터 부족' }); continue; }
    AS[tf] = A;
    const i = A.n - 1, s = Math.max(0, A.n - KEEP);
    const ol = W.outlookTF(A, tf) || [];
    /* 반 단계 아래 짝 확인용: 4H 봉으로 12H를 만들어 1D 중파동(≈12H 대파동) 판정에 대조한다(화면에는 안 그림) */
    if (tf === '240') {
      const H = W.analyzeTF(W.resample(b, 432e5).filter(x => x.t + 432e5 <= now), '720');
      if (H) { const j = H.n - 1; const kd12 = {}; for (const w of ['small', 'mid', 'big']) kd12[w] = { k: r1(H.st[w].k[j]), d: r1(H.st[w].d[j]) };
        out.half12h = { note: '1D 중파동 ≈ 12H 대파동, 1D 소파동 ≈ 12H 중파동', kd: kd12, outlook: (W.outlookTF(H, '720') || []).map(x => ({ wave: x.wn, dir: x.L ? '롱' : '숏', pattern: x.name, stage: x.stage, chance: x.lv, cond: x.cond, bottoms: x.bottoms })) }; }
    }
    const kd = {}; for (const w of ['small', 'mid', 'big', 'w40', 'w80']) kd[w] = { k: r1(A.st[w].k[i]), d: r1(A.st[w].d[i]) };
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
      tf, name, price: r1(A.c[i]), arrangement: W.arrangement(A, i).txt, kd,
      outlook: ol.map(x => ({ wave: x.wn, dir: x.L ? '롱' : '숏', pattern: x.name, stage: x.stage, chance: x.lv, cond: x.cond, confirmRate: x.cp != null ? Math.round(x.cp * 100) : null, minReach: x.reach ? { ma: x.reach.ma, price: r1(x.reach.price) } : null, patternPx: r1(x.px), bottoms: x.bottoms })),
      autoPath,
      bars: A.b.slice(s).map(x => [x.t, r1(x.o), r1(x.h), r1(x.l), r1(x.c)]), ma, st,
      hist: A.c.slice(Math.max(0, s - 240), s).map(r1), /* 하이라이터 예측(tools/hl.js)에서 긴 이평을 이어 계산할 앞쪽 종가 */
    });
  }
  out.price = out.tfs.find(x => x.tf === '10')?.price ?? out.tfs[0].price;
  const f = path.join(__dirname, '..', 'data', 'analysis', 'draft.json');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  /* 단기 매수 기회(10분 기준, 방향은 1H 대파동) */
  try { const sc = W.scalpLong({ '10': AS['10'], '60': AS['60'] }); if (sc) { const r0 = x => (isFinite(x) ? Math.round(x) : null); out.scalp = { state: sc.state, mode: sc.mode, head: sc.head, why: sc.why, entry: r0(sc.entry), sl: r0(sc.sl), tp: r0(sc.tp), tpMa: sc.tpMa || null, rr: sc.rr ? +sc.rr.toFixed(2) : null, riskPct: sc.riskPct ? +sc.riskPct.toFixed(2) : null }; } } catch (e) { out.scalp = { state: 'wait', head: '계산 실패: ' + e.message }; }
  fs.writeFileSync(f, JSON.stringify(out));
  console.log('saved', f, out.price, out.tfs.map(x => `${x.name}:${(x.outlook || []).length}`).join(' '));
})().catch(e => { console.error(e); process.exit(1); });
