/* 백테스트용 원시 봉 받기: BTCUSDT 5분봉(약 10일, 10분봉 합성용)·1H·4H·1D 마감봉을 data/bt/bars.json 에 저장한다.
   클라우드 세션은 거래소 접속이 막혀 있어 GitHub Actions(bars.yml)에서 돌린다. */
const fs = require('fs');
const SYM = process.env.SYMBOL || 'BTCUSDT'; /* ETH·SOL 등은 workflow 입력 symbol 로 */
const OUT = (SYM === 'BTCUSDT' ? 'data/bt/bars' : `data/bt/bars-${SYM}`) + (process.env.PAGES5 && +process.env.PAGES5 > 3 ? '-long' : '') + '.json';
async function kl(iv, end, limit = 1000) {
  const u = `https://data-api.binance.vision/api/v3/klines?symbol=${SYM}&interval=${iv}&limit=${limit}` + (end ? `&endTime=${end}` : '');
  const r = await fetch(u); if (!r.ok) throw new Error(`HTTP ${r.status} ${u}`);
  return (await r.json()).map(a => [+a[0], +a[1], +a[2], +a[3], +a[4], Math.round(+a[5] * 1000) / 1000]);
}
async function many(iv, pages) {
  let out = [], end = 0;
  for (let p = 0; p < pages; p++) { const b = await kl(iv, end || undefined); if (!b.length) break; out = b.concat(out); end = b[0][0] - 1; }
  const seen = new Set(); return out.filter(x => !seen.has(x[0]) && seen.add(x[0])).sort((a, b) => a[0] - b[0]);
}
(async () => {
  const now = Date.now();
  const o = { createdAt: new Date(now).toISOString(), source: `Binance 현물 ${SYM}`, bars: {} };
  for (const [k, iv, pages, ms] of [['5', '5m', +(process.env.PAGES5 || 3), 3e5], ['60', '1h', 1, 36e5], ['240', '4h', 1, 144e5], ['D', '1d', 1, 864e5]]) {
    o.bars[k] = (await many(iv, pages)).filter(x => x[0] + ms <= now);
  }
  fs.mkdirSync('data/bt', { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(o));
  console.log(Object.entries(o.bars).map(([k, v]) => k + ':' + v.length).join(' '));
})().catch(e => { console.error(e); process.exit(1); });
