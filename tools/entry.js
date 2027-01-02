/* 진입 가격과 손절가(사용자 결정 2027-01-03, ANALYSIS.md 3-2 '30분 이평 타점').
   쓰는 법:  NODE_USE_ENV_PROXY=1 node tools/entry.js 숏 [2027-01-02T16:00Z] [목표가]
   ① 타점 = 30분봉 10·20·40·60·120이평 중 지금 가격의 매매 쪽에 있는 것(숏은 위, 롱은 아래). 도달범위(원문 PDF p.155 등): 소파동 10·20, 중파동 20·60, 대파동 60·120. 40이평은 1H 20이평과 같은 자리(원문 p.237 이평 환산)라 함께 본다.
   ② 도달 확률 = 최근 약 7개월 1시간봉에서 같은 거리(%)에 3·6·24시간 안에 닿은 비율(방향 예측이 아님)
   ③ 피보나치 = 1H 최근 파동(48봉 안 끝점과 그 앞 24봉의 시작점)의 0.382·0.5·0.618. 이평과 0.3 ATR(30분) 안이면 '겹침'. 확인용이며 진입 신호가 아님
   ④ 손절 = 진입가 너머 가장 가까운 1H 고점(저점, 좌우 2봉 확정, 72시간 안)에서 1H ATR(14)의 절반을 더 띄운 가격
   ⑤ 익절 = 목표가(패턴 도달 이평이나 매물대)까지 거리의 70%에서 1차 절반, 목표가에서 나머지(사용자 결정 2027-01-03)
   과거 성적은 data/bt/ma-entry.json. 이 방법은 체결을 늘릴 뿐 이기는 신호가 아니다. */
const W = require('../wet-engine.js'), H = 36e5, GAP = .5, TP1 = .7;
const REACH = { 10: '소파동', 20: '소·중파동', 40: '중파동(1H 20이평 자리)', 60: '중·대파동', 120: '대파동' };
async function kl(iv, end, n) { const out = []; let e = end; while (out.length < n) { const r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=${iv}&limit=${Math.min(1000, n - out.length)}&endTime=${e - 1}`); if (!r.ok) throw new Error('HTTP ' + r.status); const b = (await r.json()).map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] })); if (!b.length) break; out.unshift(...b); e = b[0].t; } return out; }
/* h1 = 마감된 1시간봉. 진입가 너머 가장 가까운 1H 고점(저점) */
function swing(h1, L, entry) {
  const n = h1.length, S = L ? 1 : -1, v = b => L ? b.l : b.h; let best = null;
  for (let i = Math.max(2, n - 72); i < n - 2; i++) { const x = v(h1[i]); if (S * (entry - x) <= 0) continue; if ([-2, -1, 1, 2].every(q => S * (v(h1[i + q]) - x) >= 0) && (best === null || S * (x - best) > 0)) best = x; }
  return best;
}
const atr = h1 => W.analyzeTF(h1, '60').atr[h1.length - 1];
function reach(h1, up, pct) { const o = {}; for (const z of [3, 6, 24]) { let n = 0, c = 0; for (let i = 0; i + z <= h1.length; i++) { const p = h1[i].o; let hit = false; for (let k = i; k < i + z && !hit; k++) hit = up ? h1[k].h >= p * (1 + pct / 100) : h1[k].l <= p * (1 - pct / 100); n++; c += hit; } o['h' + z] = Math.round(100 * c / n); } return o; }
function fib(h1, L) { const n = h1.length, S = L ? 1 : -1; let e = n - 1; for (let i = n - 48; i < n; i++) if (S * ((L ? h1[i].h - h1[e].h : h1[i].l - h1[e].l)) >= 0) e = i; const w = h1.slice(e - 24, e + 1), f = L ? h1[e].h : h1[e].l, o = L ? Math.min(...w.map(b => b.l)) : Math.max(...w.map(b => b.h)); return { from: o, to: f, lv: [.382, .5, .618].map(r => ({ r, px: Math.round(f + (o - f) * r) })) }; }
async function levels(now, L, tp) {
  const [m, h] = await Promise.all([kl('30m', now, 400), kl('1h', now, 5000)]), m30 = m.filter(b => b.t + H / 2 <= now), h1 = h.filter(b => b.t + H <= now), px = (await kl('1m', now, 1))[0].c, A = W.analyzeTF(m30, '30'), i = A.n - 1, S = L ? 1 : -1, a1 = atr(h1), a3 = A.atr[i], fb = fib(h1, L), out = [];
  for (const p of [10, 20, 40, 60, 120]) { const e = A.ma[p][i]; if (S * (px - e) <= 0) continue; const pct = Math.abs(px - e) / px * 100, sw = swing(h1, L, e), sl = sw === null ? null : Math.round(sw - S * GAP * a1), r = { p, px: Math.round(e), pct: +pct.toFixed(2), by: REACH[p], reach: reach(h1, !L, pct), swing: sw, sl, size: sw === null ? null : +(Math.abs(e - sw) / Math.abs(e - sl)).toFixed(2) };
    if (fb) { const q = fb.lv.filter(x => Math.abs(x.px - e) <= .3 * a3); r.fib = q.length ? q.map(x => x.r).join('·') + ' 겹침' : '겹침 없음'; } if (tp && sl && S * (tp - e) > 0) { r.tp1 = Math.round(e + TP1 * (tp - e)); r.tp2 = tp; r.rr = +(Math.abs(r.tp1 - e) / Math.abs(e - sl)).toFixed(2); } out.push(r); }
  const st = (w) => A.st[w].k[i].toFixed(1) + '/' + A.st[w].d[i].toFixed(1);
  return { price: px, atr1H: Math.round(a1), list: out.sort((x, y) => x.pct - y.pct), fib: fb, st30: `소 ${st('small')} 중 ${st('mid')} 대 ${st('big')}`, h1 };
}
module.exports = { levels, swing, atr, GAP, TP1 };
if (require.main === module) (async () => {
  const a = process.argv.slice(2), L = a[0] === '롱'; if (!/^(롱|숏)$/.test(a[0])) throw new Error('롱 또는 숏을 적으십시오');
  const now = a[1] && /T/.test(a[1]) ? Date.parse(a[1]) : Date.now(), tp = +a.find((x, i) => i && /^\d+(\.\d+)?$/.test(x)) || null, r = await levels(now, L, tp);
  console.log(`${a[0]} 타점 · 지금 ${r.price} · 1H 평균폭 ${r.atr1H} · 30분 스토 ${r.st30}`);
  console.log(r.fib ? `피보나치 ${r.fib.from} → ${r.fib.to}: ` + r.fib.lv.map(x => x.r + ' ' + x.px).join(' · ') : '피보나치: 최근 큰 파동이 매매 반대 방향이라 쓰지 않음');
  if (!r.list.length) console.log('매매 쪽에 30분 이평이 없음(가격이 모두 지남). 수평 지지저항으로 잡고 이유를 적으십시오');
  for (const x of r.list) console.log(`30분 ${x.p}이평 ${x.px} (거리 ${x.pct}%, ${x.by} 도달범위) 도달 3시간 ${x.reach.h3}% · 6시간 ${x.reach.h6}% · 24시간 ${x.reach.h24}%${x.fib ? ' · 피보 ' + x.fib : ''}\n   직전 1H ${L ? '저점' : '고점'} ${x.swing ?? '없음'} → 손절 ${x.sl ?? '직접 정함'}${x.size ? ` · 수량 ${x.size}배(손실 금액을 같게)` : ''}${x.rr !== undefined ? ` · 1차 익절 ${x.tp1} · 2차 ${x.tp2} · 1차 손익비 ${x.rr}${x.rr < 1 ? ' → 1 미만이라 이 가격으로 내지 않음' : ''}` : ''}`);
})().catch(e => { console.error('실패:', e.message); process.exit(1); });
