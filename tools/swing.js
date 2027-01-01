/* 1·2·3파를 셀 때 쓰는 고점·저점 목록. 세는 것은 사람이(분석이) 한다. 마감 전 봉의 고가·저가도 넣는다.
   NODE_USE_ENV_PROXY=1 node tools/swing.js [BTCUSDT] [12h,4h,1h] [배수=2] [2027-01-01T18:15Z]
   고점·저점 = 반대쪽으로 ATR(14) × 배수만큼 되돌렸을 때 확정. 마지막 줄은 아직 확정되지 않은 끝점. 배수 2는 우리가 정한 값이고 책에는 없다. */
const H = 36e5, M = { m: 6e4, h: H, d: 24 * H, w: 168 * H }, kst = t => new Date(t + 9 * H).toISOString().slice(5, 16).replace('T', ' ');
function swings(b, mul = 2) { const out = []; let dir = 0, hi = 0, lo = 0, atr = 0; const tr = b.map((x, i) => i ? Math.max(x.h - x.l, Math.abs(x.h - b[i - 1].c), Math.abs(x.l - b[i - 1].c)) : x.h - x.l);
  for (let i = 14; i < b.length; i++) { atr = tr.slice(i - 13, i + 1).reduce((a, c) => a + c) / 14; if (i === 14) hi = lo = i; if (b[i].h > b[hi].h) hi = i; if (b[i].l < b[lo].l) lo = i;
    if (dir >= 0 && hi < i && b[hi].h - b[i].l >= mul * atr) { out.push({ k: '고점', t: b[hi].t, p: b[hi].h }); dir = -1; lo = hi + 1; for (let j = hi + 1; j <= i; j++) if (b[j].l < b[lo].l) lo = j; hi = i; }
    else if (dir <= 0 && lo < i && b[i].h - b[lo].l >= mul * atr) { out.push({ k: '저점', t: b[lo].t, p: b[lo].l }); dir = 1; hi = lo + 1; for (let j = lo + 1; j <= i; j++) if (b[j].h > b[hi].h) hi = j; lo = i; } }
  const e = dir > 0 ? { k: '고점', t: b[hi].t, p: b[hi].h } : { k: '저점', t: b[lo].t, p: b[lo].l }; out.push({ ...e, open: true }); return out; }
module.exports = { swings };
if (require.main === module) (async () => { const a = process.argv, sym = a[2] || 'BTCUSDT', now = a[5] ? Date.parse(a[5]) : Date.now();
  await Promise.all((a[3] || '12h,4h,1h').split(',').map(async iv => { const r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&limit=300&endTime=${now - 1}`); if (!r.ok) throw Error('HTTP ' + r.status); const b = (await r.json()).map(x => ({ t: +x[0], h: +x[2], l: +x[3], c: +x[4] })), s = swings(b, +(a[4] || 2)).slice(-10);
    console.log(`${iv} (시각 = 봉 시작 KST)\n` + s.map((x, i) => `  ${kst(x.t)} ${x.k} ${x.p}${i ? ` (${x.p > s[i - 1].p ? '+' : ''}${Math.round(x.p - s[i - 1].p)}, ${Math.round((x.t - s[i - 1].t) / (M[iv.at(-1)] * parseInt(iv)))}봉)` : ''}${x.open ? ' ← 아직 확정 아님' : ''}`).join('\n')); })); })().catch(e => { console.error('고점·저점 계산 실패:', e.message); process.exit(1); });
