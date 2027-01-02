/* 힘 확정 감지: 봉 마감에서 중·대파동 바닥(천장) 패턴이 확정된 순간을 찾는다. tools/watch.js 와 tools/gym/force-bt.js 가 함께 쓴다.
   확정 = 마감봉에서 %K가 %D를 넘고(천장은 아래로), 이번 바닥이 바로 앞 바닥보다 높거나 비슷할 때(차이 3 이하는 '비슷').
   셋째 바닥이면 쓰리바닥·쓰리봉. 사이에 반대쪽 과열권(80/20)을 다녀오면 새로 센다(wet-engine waveState). */
const W = require('../wet-engine.js');
/* 알리는 범위: 1H는 대파동만, 2H 이상은 중·대파동. 1H 중파동과 30분 이하는 너무 잦아 뺀다(빈도와 성적은 data/bt/force.json) */
const TFS = ['60', '120', '240', '360', '720', 'D', '2D', '3D', 'W'], WATCH = (tf, w) => tf !== '60' || w === 'big';
const WAVE = { mid: { nm: '중파동', ma: 20, far: 60 }, big: { nm: '대파동', ma: 60, far: 120 } };
const r1 = x => +x.toFixed(1);
/* A = 마감된 봉만 있는 분석틀, i = 볼 봉. 없으면 null */
function forceAt(A, w, i, L) {
  const { k, d } = A.st[w]; if (!isFinite(d[i - 1])) return null;
  if (!(L ? k[i] > d[i] && k[i - 1] <= d[i - 1] : k[i] < d[i] && k[i - 1] >= d[i - 1])) return null;
  const x = W.waveState(W.view(A, i), w, i, L); if (x.n < 2) return null;
  const b = x.base.slice(-3), g = (L ? 1 : -1) * (b.at(-1).ext - b.at(-2).ext); if (g < -3) return null;
  const same = g <= 3, n = Math.min(x.n, 3), m = WAVE[w], S = L ? 1 : -1, c = A.c[i], px = b.slice(-2).map(s => s.px);
  /* 이평 변곡은 선이 아니라 구간으로 본다: 5이평이 20이평 0.25ATR 안, 20이평 기울기 0.1ATR 안까지 허용(tools/gym/turnband-alert.js) */
  const gap = S * (A.ma[5][i] - A.ma[20][i]) / A.atr[i], sl3 = S * (A.ma[20][i] - A.ma[20][i - 3]) / A.atr[i], cross = gap > -0.25, slope = sl3 > -0.1, strict = gap > 0 && sl3 > 0;
  return { tf: A.tf, w, L, i, flow: flow(A, i), turn: cross && slope, strict, gap: +gap.toFixed(2), cross, slope, id: [A.tf, w, L ? 'L' : 'S', A.b[x.base.at(-1).s].t].join('|'), /* 같은 바닥에서 %K가 들락거려도 한 번만 센다 */ n, same, clean: !!x.clean, seq: b.map(s => r1(s.ext)), k: r1(k[i]), d: r1(d[i]), c, stop: L ? Math.min(...px) : Math.max(...px),
    ma: m.ma, maPx: A.ma[m.ma][i], hit: S * (A.ma[m.ma][i] - c) <= 0, far: m.far, farPx: A.ma[m.far][i], farHit: S * (A.ma[m.far][i] - c) <= 0,
    nm: `${W.NAME[A.tf]} ${m.nm} ${n === 3 ? (L ? '쓰리바닥' : '쓰리봉') : (L ? '쌍바닥' : '쌍봉')}` };
}
/* 최근 look봉 안의 확정들. 살아 있음 = 바닥(봉우리) 가격이 안 깨졌고, 갈 이평(확정 때 이미 지났으면 그다음 이평)에 아직 안 닿았고, 같은 파동의 반대 패턴이 뒤에 안 나옴 */
function scan(A, look = 120, px = A.c[A.n - 1], pick = WATCH) {
  const ev = [], seen = new Set(), ms = W.MS[A.tf];
  for (const w of ['mid', 'big']) if (pick(A.tf, w)) for (let i = Math.max(60, A.n - look); i < A.n; i++) for (const L of [true, false]) {
    const f = forceAt(A, w, i, L); if (!f || seen.has(f.id)) continue; seen.add(f.id);
    const after = A.b.slice(i + 1); f.t = A.b[i].t + ms; f.broken = after.some(b => L ? b.l < f.stop : b.h > f.stop);
    const p = f.hit ? f.far : f.ma; f.goal = p; f.reached = (f.hit && f.farHit) || after.some((b, q) => L ? b.h >= A.ma[p][i + q] : b.l <= A.ma[p][i + q]); let q = px; for (let j = A.n - p + 1; j < A.n; j++) q += A.c[j]; f.goalNow = q / p; /* 진행 중인 봉까지 넣은 지금 이평 */ if (L ? px >= f.goalNow : px <= f.goalNow) f.reached = true; ev.push(f);
  }
  for (const f of ev) f.alive = !f.broken && !f.reached && !ev.some(g => g.w === f.w && g.t > f.t);
  return ev.sort((a, b) => a.t - b.t);
}
/* now 까지 마감된 봉. 2D·3D 는 1D 를 합친다(홈페이지와 같은 자리에서 끊김) */
async function klines(tf, now) {
  const src = tf === '2D' || tf === '3D' ? 'D' : tf, half = tf === '10', iv = { '10': '5m', '30': '30m', '60': '1h', '120': '2h', '240': '4h', '360': '6h', '720': '12h', D: '1d', W: '1w' }[src];
  const r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=${iv}&limit=1000&endTime=${now - 1}`); if (!r.ok) throw new Error('HTTP ' + r.status);
  const b = (await r.json()).map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] })).filter(x => x.t + (half ? 3e5 : W.MS[src]) <= now);
  if (src === tf && !half) return b; const o = W.resample(b, W.MS[tf]); if (b[0].t !== o[0].t) o.shift(); return o.filter(x => x.t + W.MS[tf] <= now);
}
/* 이평 흐름: 60·120이평 기울기(3봉 전과 비교)가 둘 다 위면 상승, 둘 다 아래면 하락, 아니면 엇갈림. 6H 중파동 쌍바닥·쌍봉은 이 흐름과 같은 쪽일 때만 과거 평균이 플러스였다(data/bt/flow.json) */
function flow(A, i = A.n - 1) { const u = p => Math.sign(A.ma[p][i] - A.ma[p][i - 3]), a = u(60), b = u(120); return a > 0 && b > 0 ? '상승' : a < 0 && b < 0 ? '하락' : '엇갈림'; }
const flow6 = async now => flow(W.analyzeTF(await klines('360', now), '360'));
/* 지금 알릴 확정(since 이후)과 살아 있는 힘 목록 */
async function forces(now, since, px) {
  const all = (await Promise.all(TFS.map(async tf => scan(W.analyzeTF(await klines(tf, now), tf), 120, px)))).flat();
  return { fresh: all.filter(f => f.t > since).map(say), alive: all.filter(f => f.alive).sort((a, b) => W.MS[b.tf] - W.MS[a.tf] || a.t - b.t).map(say) };
}
const say = f => ({ dir: f.L ? '상승' : '하락', nm: f.nm, flow: f.flow, seq: f.seq.join('→'), same: f.same, clean: f.clean, turn: f.turn, strict: f.strict, gap: f.gap, k: f.k, d: f.d, close: f.c, stop: f.stop, [`ma${f.ma}`]: Math.round(f.maPx), maHit: f.hit, [`ma${f.far}`]: isFinite(f.farPx) ? Math.round(f.farPx) : null, farHit: f.farHit, goal: f.goal, goalPx: isFinite(f.goalNow) ? Math.round(f.goalNow) : null, t: f.t, id: f.id });
/* 포지션을 들고 있을 때 보는 작은 TF의 반대편 힘: 10분·30분 중·대파동과 1H 중파동. 그 차트의 이평 변곡(turn)이 없는 확정은 알리지 않는다:
   방향 적중은 그대로 절반이지만 60분 안에 반대로 뒤집히는 비율이 31%·24% → 4%·3%로 준다(data/bt/inflect.json). L = 보려는 힘의 방향(롱 보유면 false) */
const SMALL = ['10', '30', '60'];
async function small(now, L, px) {
  const all = (await Promise.all(SMALL.map(async tf => scan(W.analyzeTF(await klines(tf, now), tf), 120, px, (t, w) => t !== '60' || w === 'mid')))).flat();
  return all.filter(f => f.L === L).sort((a, b) => a.t - b.t).map(f => ({ ...say(f), alive: f.alive, broken: f.broken }));
}
/* 확정 전에 따라가기(tools/gym/predict-bt.py 와 같은 정의, data/bt/predict.json): 대파동이 첫 바닥 뒤 다시 내려오는 중(%K<=%D, 첫 바닥 -3 이상)인데 같은 차트 중파동이 먼저 쌍바닥으로 돌아선 첫 봉. 천장은 거울 */
function formingAt(A, i, L) {
  const S = L ? 1 : -1, K = w => j => S * A.st[w].k[j], D = w => j => S * A.st[w].d[j], dn = (w, j) => K(w)(j) <= D(w)(j), B = K('big');
  const start = (w, j) => { while (j > 60 && dn(w, j - 1)) j--; return j; }, prev = (w, x) => { let e = x - 1; while (e > 60 && !dn(w, e)) e--; return [start(w, e), e]; };
  const low = (f, a, b) => { let m = Infinity; for (let j = a; j <= b; j++) m = Math.min(m, f(j)); return m; }, px = j => S * (L ? A.b[j].l : A.b[j].h);
  if (i < 260 || !dn('big', i)) return null; const x = start('big', i), [a, b] = prev('big', x), k0 = low(B, a, b);
  const trig = j => { if (dn('mid', j) || !dn('mid', j - 1)) return false; const y = start('mid', j - 1), [c, d] = prev('mid', y); return low(K('mid'), y, j) >= low(K('mid'), c, d) - 3 && low(B, x, j) >= k0 - 3; };
  if (!trig(i)) return null; for (let j = x; j < i; j++) if (trig(j)) return null;
  const r = v => r1(S * v), T = A.b[i].t + W.MS[A.tf];
  return { dir: L ? '상승' : '하락', nm: `${W.NAME[A.tf]} 대파동 ${L ? '쌍바닥' : '쌍봉'} 형성 중`, tf: A.tf, first: r(k0), now: r(low(B, x, i)), hot: S > 0 ? k0 < 20 : -k0 > 80, k: r1(A.st.big.k[i]), d: r1(A.st.big.d[i]), mk: r1(A.st.mid.k[i]), md: r1(A.st.mid.d[i]), close: A.c[i], stop: S * Math.min(low(px, a, b), low(px, x, i)), flow: flow(A, i), t: T, id: ['form', A.tf, L ? 'L' : 'S', A.b[x].t].join('|') };
}
const FORM = ['60', '120', '240', '360', '720', 'D'];
async function forming(now, since, tfs = FORM) { const o = []; await Promise.all(tfs.map(async tf => { const A = W.analyzeTF(await klines(tf, now), tf); for (let i = A.n - 1; i > 260 && A.b[i].t + W.MS[tf] > since; i--) for (const L of [true, false]) { const f = formingAt(A, i, L); if (f) o.push(f); } })); return o.sort((a, b) => W.MS[b.tf] - W.MS[a.tf]); }
/* 10분 힘이 어디까지 번졌나: 10분 대파동의 짝은 1H 소파동, 1H 대파동의 짝은 4H 소파동(책 PDF p.118). 마감된 봉의 %K>%D 를 상승으로 본다 */
async function ladder(now) { const o = {}; for (const [tf, ws] of [['10', ['mid', 'big']], ['60', ['small', 'mid', 'big']], ['240', ['small', 'mid', 'big']]]) { const A = W.analyzeTF(await klines(tf, now), tf), i = A.n - 1; for (const w of ws) { const k = A.st[w].k[i], d = A.st[w].d[i]; o[W.NAME[tf] + { small: '소', mid: '중', big: '대' }[w]] = `${k > d ? '상승' : '하락'} ${r1(k)}/${r1(d)}`; } } return o; }
/* 5-20 이평 변곡(책 PDF p.66·88, tools/gym/turnband-bt.py 와 같은 정의): 하락하던 20이평 아래 5이평 첫 바닥 → 20이평을 넘은 봉우리 → 두 번째 바닥이 20이평 ±0.5ATR → 0.25ATR 다시 오름. 하락 변곡은 거울 */
function turns(A, L) {
  const S = L ? 1 : -1, v = j => S * A.ma[5][j], m = j => S * A.ma[20][j], z = j => (v(j) - m(j)) / A.atr[j], out = []; let hi = v(30), lo = hi, ih = 30, il = 30, d = 0, T = null, P = null;
  for (let i = 31; i < A.n; i++) { const x = v(i), r = .25 * A.atr[i];
    if (d >= 0) { if (x > hi) { hi = x; ih = i; } else if (x <= hi - r) { P = ih; d = -1; lo = x; il = i; continue; } }
    if (d <= 0) { if (x < lo) { lo = x; il = i; } else if (x >= lo + r) {
      if (T != null && P != null && T < P && z(T) < 0 && m(T) - m(T - 3) < 0 && v(il) >= v(T) - .25 * A.atr[il] && z(P) > 0 && Math.abs(z(il)) <= .5 && isFinite(A.ma[60][i]))
        out.push({ dir: L ? '상승' : '하락', nm: `${W.NAME[A.tf]} 5-20이평 변곡`, tf: A.tf, i, off: +z(il).toFixed(2), ma5: Math.round(A.ma[5][i]), ma20: Math.round(A.ma[20][i]), low5: Math.round(A.ma[5][il]), peak5: Math.round(A.ma[5][P]), close: A.c[i], stop15: Math.round(A.c[i] - S * 1.5 * A.atr[i]), t: A.b[i].t + W.MS[A.tf], id: ['turn', A.tf, L ? 'L' : 'S', A.b[il].t].join('|') });
      T = il; d = 1; hi = x; ih = i; } } }
  return out; }
async function turn20(now, since) { const o = []; await Promise.all(['120', '240', '360'].map(async tf => { const A = W.analyzeTF(await klines(tf, now), tf); for (const L of [true, false]) o.push(...turns(A, L).filter(x => x.t > since)); })); return o.sort((a, b) => a.t - b.t); }
/* 선진입(사용자 지시 2027-01-02 21:05 '확정 전 작은 파동의 흐름과 확정될 확률을 보고 우선 진입'): 큰 차트 대파동의 첫 바닥이 과열권(20/80)이고 두 번째 바닥이 아직 확정 전(%K<=%D, 첫 바닥 -3 이상)인데
   짝이 되는 작은 차트 대파동이 먼저 쌍바닥을 확정한 첫 순간. 성적 data/bt/early.json(tools/gym/early-cut.py). slope = 그 차트 60·120이평 기울기가 같음/반대/엇갈림 */
const PAIR = { '60': '10', '120': '30', '240': '60', '360': '120' };
function earlyOf(A, B, L, since) {
  const S = L ? 1 : -1, i = A.n - 1, K = j => S * A.st.big.k[j], dn = j => K(j) <= S * A.st.big.d[j], ms = W.MS[A.tf], px = b => L ? b.l : b.h; if (!dn(i)) return null;
  let x = i; while (x > 60 && dn(x - 1)) x--; let e = x - 1; while (e > 60 && !dn(e)) e--; let a = e; while (a > 60 && dn(a - 1)) a--;
  const low = (f, p, q) => { let m = Infinity; for (let j = p; j <= q; j++) m = Math.min(m, f(j)); return m; }, k0 = low(K, a, e), k1 = low(K, x, i); if (k1 < k0 - 3 || !(L ? k0 < 20 : -k0 > 80)) return null;
  for (let j = 60; j < B.n; j++) { const T = B.b[j].t + W.MS[B.tf]; if (T < A.b[x].t + ms) continue; const f = forceAt(B, 'big', j, L); if (!f) continue;
    if (T <= since) return null; /* 이 구간의 첫 신호는 이미 지나감 */
    const fl = flow(A, i), stop = S * Math.min(low(q => S * px(A.b[q]), a, i), ...B.b.slice(-12).map(b => S * px(b))), g = p => Math.round(A.ma[p][i]);
    return { dir: L ? '상승' : '하락', nm: `${W.NAME[A.tf]} 대파동 ${L ? '쌍바닥' : '쌍봉'} 선진입 자리`, tf: A.tf, small: f.nm, sseq: f.seq.join('→'), first: r1(S * k0), now: r1(S * k1), k: r1(A.st.big.k[i]), d: r1(A.st.big.d[i]), slope: fl === '엇갈림' ? '엇갈림' : (fl === '상승') === L ? '같음' : '반대', close: f.c, stop, ma20: g(20), ma60: g(60), ma120: g(120), t: T, id: ['early', A.tf, L ? 'L' : 'S', A.b[x].t].join('|') }; }
  return null;
}
/* 큰 차트 반대 거르기(사용자 지시 2027-01-03 '같은 실수 반복 금지', 시험 data/bt/early-filter.json): 1H 대파동이 매매 반대쪽이고, 4H 중파동 또는 1H 60·120이평 기울기도 반대이면 진입 자리가 아니라 '준비'.
   풀리는 조건은 1H 대파동이 %D 를 넘어 마감하는 것. 반대 이유 문자열, 통과면 null. T 까지 마감된 봉만 본다 */
function gateAt(A1, A4, T, L, only1H = false) {
  const S = L ? 1 : -1, ix = A => { let i = A.n - 1; while (i >= 0 && A.b[i].t + W.MS[A.tf] > T) i--; return i; }, i = ix(A1), j = ix(A4), v = (A, w, q) => [A.st[w].k[q], A.st[w].d[q]], no = ([k, d]) => S * (k - d) <= 0, f = ([k, d]) => r1(k) + '/' + r1(d);
  const b = v(A1, 'big', i), m = v(A4, 'mid', j), fl = flow(A1, i), sl = fl === (L ? '하락' : '상승'); if (!no(b) || !(only1H || no(m) || sl)) return null;
  return [`1H 대파동 ${f(b)}`, no(m) && `4H 중파동 ${f(m)}`, sl && `1H 60·120이평 ${fl}`].filter(Boolean).join(', ');
}
async function early(now, since) { const o = []; await Promise.all(Object.entries(PAIR).map(async ([tf, sm]) => { const [A, B] = await Promise.all([klines(tf, now), klines(sm, now)]), a = W.analyzeTF(A, tf), b = W.analyzeTF(B, sm); for (const L of [true, false]) { const f = earlyOf(a, b, L, since); if (f) o.push(f); } })); return o.sort((a, b) => a.t - b.t); }
module.exports = { gateAt, earlyOf, early, turns, turn20, formingAt, forming, ladder, flow, flow6, small, TFS, WAVE, WATCH, forceAt, scan, klines, forces };
