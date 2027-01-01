/* 확신도 조건 n/2. 마감된 봉만 쓴다.  NODE_USE_ENV_PROXY=1 node tools/conf.js [BTCUSDT] [2027-01-01T12:00Z]
   ① 6H 60·120이평이 3봉 전보다 둘 다 위(롱)/둘 다 아래(숏)  ② 그 TF 최근 8봉 안 마지막 장대봉(몸통 ≥ 앞 봉까지의 ATR14 × 1.5, 거래량 ≥ 직전 20봉 중앙값 × 2)의 방향
   10분 신호로 들어가는 셋업은 4H~12H 장대봉 가운데 가장 최근 것을 쓴다. 성적은 rules.json U6, data/bt/conf.json */
const H = 36e5, med = a => { a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
function slope(b) { const c = b.map(x => x.c), d = p => avg(c.slice(-p)) - avg(c.slice(-p - 3, -3)), x = d(60), y = d(120); return { d60: x, d120: y, s: x > 0 && y > 0 ? 1 : x < 0 && y < 0 ? -1 : 0 }; }
function big(b, tf) { const tr = b.map((x, i) => i ? Math.max(x.h - x.l, Math.abs(x.h - b[i - 1].c), Math.abs(x.l - b[i - 1].c)) : x.h - x.l); for (let i = b.length - 1; i >= b.length - 8; i--) { const at = avg(tr.slice(i - 14, i)), body = b[i].c - b[i].o; if (Math.abs(body) >= 1.5 * at && b[i].v >= 2 * med(b.slice(i - 20, i).map(x => x.v))) return { s: Math.sign(body), end: b[i].t + tf * H }; } return null; }
module.exports = { slope, big };
if (require.main === module) (async () => {
  const sym = process.argv[2] || 'BTCUSDT', now = process.argv[3] ? Date.parse(process.argv[3]) : Date.now();
  const get = async (iv, tf) => { const r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&limit=200&endTime=${now - 1}`); if (!r.ok) throw Error('HTTP ' + r.status); return (await r.json()).map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] })).filter(x => x.t + tf * H <= now); };
  const L = [['4h', 4], ['6h', 6], ['8h', 8], ['12h', 12], ['1d', 24]], B = await Promise.all(L.map(([iv, tf]) => get(iv, tf))), S = slope(B[1]), kst = t => new Date(t + 9 * H).toISOString().slice(5, 16).replace('T', ' ');
  console.log(`${sym} ${kst(now)} KST · 6H 이평 3봉 변화: 60 ${S.d60.toFixed(1)}, 120 ${S.d120.toFixed(1)} = ${S.s > 0 ? '둘 다 위' : S.s < 0 ? '둘 다 아래' : '엇갈림'}`);
  const G = L.map(([, tf], i) => big(B[i], tf)), row = (n, g) => console.log(`${n}: 롱 ${(S.s > 0) + (g?.s > 0)}/2 · 숏 ${(S.s < 0) + (g?.s < 0)}/2 (장대봉 ${g ? (g.s > 0 ? '상승 ' : '하락 ') + kst(g.end) + ' 마감' : '없음'})`);
  L.forEach(([iv], i) => row(iv.toUpperCase() + ' 신호', G[i])); row('10분 진입', G.slice(0, 4).filter(Boolean).sort((a, b) => b.end - a.end)[0]);
})().catch(e => { console.error('확신도 조건 계산 실패:', e.message); process.exit(1); });
