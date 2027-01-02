/* 10분 진입 알림: 지금 유효한 셋업(최신 6시간봉 분석·브리핑·수시 분석)의 구간 도달과 10분 패턴을 확인한다.
   쓰는 법:  NODE_USE_ENV_PROXY=1 node tools/watch.js [상태파일]
             상태파일에 이미 알린 것을 적어 같은 알림을 두 번 내지 않는다. 파일이 없으면 최근 70분 것만 새 알림으로 본다.
             ASOF=2026-12-28T01:10:00Z 로 지난 시각을 재현할 수 있다.
   출력(JSON): alerts(새 알림), watch(셋업별 상태), next(다음 확인까지 분: 구간 0.5% 안이거나, 닿은 뒤 지금 가격의 손익비가 1 이상이거나, 닿고 신호를 기다리는 중에 1% 안이면 10, 아니면 60)
   force(새로 확정된 힘): 1H 대파동과 2H 이상 중·대파동의 쌍바닥·쓰리바닥·쌍봉·쓰리봉이 봉 마감으로 확정된 것(tools/force.js, 성적 data/bt/force.json).
   pull: 급락(급등) 뒤 되돌림 지정가 자리(tools/pullback.js, BTC·ETH·SOL)의 새 소식. 급락봉 마감(대기)·자리 도달·손절·익절·취소가 바뀔 때마다 한 번. 못 받으면 pullError.
   early: 선진입 자리(큰 차트 대파동 두 번째 바닥·봉우리가 확정되기 전에 짝 차트 대파동이 먼저 확정, 성적 data/bt/early.json). 셋업에 early:true 가 있으면 1H 확정을 기다리지 않는 선진입 신호를 따로 알린다.
   alive: 아직 깨지지 않은 힘(큰 TF부터). 못 받아 오면 forceError 만 남기고 셋업 감시는 그대로 한다.
   신호 정의는 채점 도구(tools/score.js)의 '기계 판정'을 그대로 쓴다. 성적은 data/bt/alert.json.
   이 신호는 과거 두 기간 모두 평균 손실이라 '진입 추천'이 아니라 '확인하러 갈 때'를 알리는 용도다. */
const fs = require('fs');
const W = require('../wet-engine.js');
const S = require('./score.js');
const F = require('./force.js');
const PB = require('./pullback.js');
const READY = '준비(큰 차트 반대, 진입 자리 아님)', NEAR = 0.5, M1 = 6e4, M10 = 6e5, H = 36e5;

/* 두 번째 대파동 바닥(봉우리)에서 %K가 돌아섰지만 아직 %D를 못 넘은 상태(형성 중). 진행 중 바닥에서 처음 돌아선 봉의 마감 시각 */
function forming(A, L) {
  const { k, d } = A.st.big, s = L ? 1 : -1; let prev = null, cur = null, f = null;
  for (let i = 1; i < A.n; i++) {
    if (!isFinite(d[i - 1])) continue;
    if (s * (k[i] - d[i]) <= 0) {
      cur = cur === null ? k[i] : (L ? Math.min(cur, k[i]) : Math.max(cur, k[i]));
      if (prev !== null && s * (cur - prev) < -3) f = null;
      else if (prev !== null && !f && s * (k[i] - k[i - 1]) > 0 && s * (k[i - 1] - d[i - 1]) <= 0) f = A.b[i].t + M10;
    } else if (cur !== null) { prev = cur; cur = null; f = null; }
  }
  return f && { t: f, a: +prev.toFixed(1), b: +cur.toFixed(1) };
}
const big = (M, tf) => { const A = W.analyzeTF(W.resample(M, W.MS[tf]).filter(b => b.t + W.MS[tf] <= M[M.length - 1].t + M1), tf); if (!A) return null; const i = A.n - 1; return { k: +A.st.big.k[i].toFixed(1), d: +A.st.big.d[i].toFixed(1) }; };

/* 셋업 하나의 지금 상태와 일어난 일. M = 1분 마감봉, now 까지만 */
function check(M, A, P, s, now, G = () => null) {
  const L = s.L, g = L ? 1 : -1, px = M[M.length - 1].c, ev = [];
  const o = { key: s.key, early: s.early, dir: L ? '롱' : '숏', name: s.name, zone: s.zone, entry: s.entry, sl: s.sl, tp1: s.tp1, tp2: s.tp2, gapPct: +(g * (px - s.entry) / px * 100).toFixed(2), rrNow: +((s.tp1 - px) / (px - s.sl)).toFixed(2) };
  const t = S.touch(M, s);
  if (t.cancel) return { ...o, state: t.cancel === '구간 미도달' || t.cancel === '순서 조건 미충족' ? '대기' : '취소', why: t.cancel, ev };
  const tt = M[t.k].t; ev.push({ type: '구간 도달', t: tt + M1, px: t.px }); o.state = '구간 안 신호 대기';
  if (s.ma) { const why = G(tt + M1, L, s.need1H); o.ma = s.ma; if (why) ev.push({ type: READY, t: tt + M1, px: t.px, why }); } /* 30분 이평 타점: 닿으면 바로 자리. 큰 차트가 반대면 '준비' */
  const dead = M.slice(t.k).find(b => g * ((L ? b.l : b.h) - s.sl) <= 0), lim = dead ? dead.t : Infinity;
  const f = forming(A, L); if (f && f.t > tt && f.t <= lim && f.t <= now) {
    const fp = M[S.at(M, f.t) - 1].c, rr = (s.tp1 - fp) / (fp - s.sl);
    const why = G(f.t, L, s.need1H); if (rr >= 1) ev.push({ type: why ? READY : '10분 대파동 형성 중', why, t: f.t, px: fp, pat: `${f.a}→${f.b}`, rr: +rr.toFixed(2) }); /* 이미 구간에서 멀어져 손익비가 1 미만이면 알리지 않는다 */
  }
  let held = false; if (s.early) for (let i = 1; i < A.n; i++) { /* 선진입 셋업: 구간에 닿은 뒤 10분 중파동이 매매 방향으로 돌아선(%K가 %D를 넘은) 첫 마감. 1H 확정은 기다리지 않는다 */
    const T = A.b[i].t + M10, { k, d } = A.st.mid; if (T <= tt || T > now || T > lim || T >= s.until) continue; if (!(g * (k[i] - d[i]) > 0)) { held = false; continue; }
    const fresh = g * (k[i - 1] - d[i - 1]) <= 0; /* 새로 돌아선 봉, 또는 돌아선 채 '준비'로 막혀 있다가 풀린 봉만 신호 */
    const e = A.c[i], rr = (s.tp1 - e) / (e - s.sl), why = G(T, L, s.need1H), x = { t: T, px: e, pat: `${k[i].toFixed(1)}/${d[i].toFixed(1)}`, rr: +rr.toFixed(2) }; if (rr < 1) continue;
    /* 큰 차트가 반대면 '준비' 한 번만 알리고, 1H 대파동이 %D 를 넘어 마감해 풀리는 순간까지 계속 본다 */
    if (why) { held = true; if (fresh && !ev.some(q => q.type === READY)) ev.push({ type: READY, ...x, why }); continue; }
    if (!fresh && !held) continue;
    ev.push({ type: '선진입 신호(10분 중파동 먼저 돌아섬)', ...x }); break; }
  for (const p of P[L]) {
    if (p.t <= tt || p.t >= s.until || p.t > now || p.t > lim) continue;
    const rr = g * (s.tp1 - p.px) / (g * (p.px - s.sl)), why = G(p.t, L, s.need1H);
    if (why) { if (rr >= 1 && !ev.some(q => q.type === READY)) ev.push({ type: READY, t: p.t, px: p.px, pat: `${p.w} ${p.a}→${p.b}`, rr: +rr.toFixed(2), why }); continue; }
    ev.push({ type: rr >= 1 ? '10분 신호 확정' : '10분 신호(손익비 1 미만)', t: p.t, px: p.px, pat: `${p.w} ${p.a}→${p.b}`, rr: +rr.toFixed(2) });
    if (rr >= 1) o.state = '신호 확정'; /* 1H·4H 조건이 안 맞았을 수 있으니 다음 신호도 계속 본다 */
  }
  const sg = ev.find(e => e.type === '10분 신호 확정'), hit = sg && M.find(b => b.t >= sg.t && b.t < lim && g * ((L ? b.h : b.l) - s.tp1) >= 0);
  if (hit) return { ...o, state: '1차 익절가 도달', ev: ev.filter(e => e.t <= hit.t) };
  if (dead) { o.state = '손절가 도달'; ev.push({ type: '손절가 도달', t: dead.t + M1, px: s.sl }); }
  return { ...o, ev };
}
function evaluate(M, list, now) {
  const A = W.analyzeTF(W.resample(M, M10).filter(b => b.t + M10 <= M[M.length - 1].t + M1), '10'), P = { true: S.patterns(A, true), false: S.patterns(A, false) };
  const fr = tf => W.analyzeTF(W.resample(M, W.MS[tf]).filter(b => b.t + W.MS[tf] <= M[M.length - 1].t + M1), tf), A1 = fr('60'), A4 = fr('240'), G = (T, L, n) => A1 && A4 ? F.gateAt(A1, A4, T, L, n) : null; /* n = 셋업의 need1H: 1H 대파동이 반대면 다른 조건과 상관없이 준비 */
  const V = process.env.ASOF ? null : S.mainView(); /* 메인 관점과 반대인 셋업은 폐기 가격 뒤의 계획만 본다 */
  const act = list.filter(s => S.fits(V, s.L, s.after) && s.T <= now && now < s.until).sort((a, b) => b.T - a.T), seen = new Set();
  /* 같은 자리(방향·진입·손절)를 다음 분석이 이어 쓰면, 앞 분석에서 이미 닿아 기다리던 상태를 그대로 잇는다 */
  const from = s => { const q = list.filter(x => x.T < s.T && x.until >= s.T && !x.early === !s.early && x.L === s.L && x.entry === s.entry && x.sl === s.sl).sort((a, b) => a.T - b.T)[0];
    if (!q) return s; const m = M.filter(b => b.t < s.T), r = m.length && check(m, A, { true: [], false: [] }, { ...q, tp1: s.tp1 }, s.T);
    return r && r.state === '구간 안 신호 대기' ? { ...s, T: q.T, after: q.after } : s; };
  const pub = list.filter(x => x.T <= now && x.zone); /* 한 목록(live-setups.js, 2027-01-03): 나중 분석·브리핑·수시 셋업에 밀려난 '대기' 자리는 알리지 않는다. 이미 닿은 자리는 끝까지 본다 */
  return act.filter(s => { const k = [s.L, s.entry, s.sl].join(); return !seen.has(k) && seen.add(k); }).map(s => check(M, A, P, from(s), now, G)).filter((r, i) => { const s = act.find(x => x.key === r.key); return r.state !== '대기' || !s || !s.zone || !require('../live-setups.js').replaced(s, pub); });
}
module.exports = { evaluate, NEAR };

if (require.main === module) (async () => {
  const file = process.argv[2], now = process.env.ASOF ? Date.parse(process.env.ASOF) : Date.now();
  const st = file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { sent: [] };
  /* 15일치면 4H 20-10-10의 %D(38봉)까지 계산된다 */
  const M = (await S.bars(now - 15 * 24 * H)).filter(b => b.t + M1 <= now);
  if (!M.length || now - M[M.length - 1].t > 5 * M1) throw new Error('시세가 5분 넘게 늦음');
  const w = evaluate(M, S.collect(), now), alerts = [];
  for (const x of w) for (const e of x.ev) {
    if (e.type === '10분 신호(손익비 1 미만)') continue; /* 매매하지 않는 신호(규칙 S1)는 알리지 않는다 */
    const id = [x.dir, x.entry, x.sl, e.type, e.t].join('|'); if (st.sent.includes(id) || now - e.t > 70 * M1) continue;
    alerts.push({ ...x, ev: undefined, event: e.type, at: S.kst(e.t), lateMin: Math.round((now - e.t) / M1), px: Math.round(e.px), pat: e.pat, rr: e.rr, why: e.why }); st.sent.push(id);
  }
  const mv = S.mainView(); let mainView = null;
  if (mv) { const t0 = Date.parse(mv.since), up = mv.dir === '숏', h = M.find(b => b.t >= t0 && (up ? b.h > mv.invalid : b.l < mv.invalid)), id = ['main', mv.dir, mv.invalid, mv.since].join('|'); mainView = { dir: mv.dir, invalid: mv.invalid, broken: h ? S.kst(h.t) : null }; /* broken 은 깨진 시각, 새로 깨졌으면 fresh */ if (h && !st.sent.includes(id)) { st.sent.push(id); mainView.fresh = true; } }
  let force = [], alive = [], hold, flow6, form = [], early = [], turn20 = [], build, ladder, gate, forceError;
  try {
    const r = await F.forces(now, now - 130 * M1, M[M.length - 1].c), out = ({ t, id, ...x }) => ({ ...x, at: S.kst(t) });
    for (const f of r.fresh) { const id = 'force|' + f.id; if (st.sent.includes(id)) continue; st.sent.push(id); force.push({ ...out(f), lateMin: Math.round((now - f.t) / M1) }); }
    { const [g1, g4] = await Promise.all(['60', '240'].map(async tf => W.analyzeTF(await F.klines(tf, now), tf))); gate = { 롱: F.gateAt(g1, g4, now, true), 숏: F.gateAt(g1, g4, now, false) }; } /* null = 통과, 글 = '준비'로만 */
    alive = r.alive.map(out); flow6 = await F.flow6(now); ladder = await F.ladder(now);
    for (const f of await F.turn20(now, now - 130 * M1)) if (!st.sent.includes(f.id)) { st.sent.push(f.id); turn20.push({ ...out(f), lateMin: Math.round((now - f.t) / M1) }); }
    for (const f of await F.forming(now, now - 130 * M1)) if (!st.sent.includes(f.id)) { st.sent.push(f.id); form.push({ ...out(f), lateMin: Math.round((now - f.t) / M1) }); }
    for (const f of await F.early(now, now - 130 * M1)) if (!st.sent.includes(f.id)) { st.sent.push(f.id); early.push({ ...out(f), lateMin: Math.round((now - f.t) / M1) }); }
    /* HOLD='롱' 또는 '숏': 들고 있는 방향과 반대인 작은 TF 힘 확정 중 그 차트의 이평 변곡까지 나온 것만 hold 에 넣는다 */
    if (process.env.HOLD) { const q = await F.small(now, process.env.HOLD === '숏', M[M.length - 1].c); hold = { fresh: [], alive: q.filter(f => f.alive).map(out) };
      for (const f of q) { const id = 'hold|' + f.id; if (now - f.t > 130 * M1 || !f.turn || st.sent.includes(id)) continue; st.sent.push(id);
        /* 같은 가격(0.5% 안)에서 3시간 안에 반대 신호가 또 나오면 chop: 방향 없는 횡보라 알리지 않는다(2027-01-02 사용자 지적) */
        const l = st.lastHold, chop = !!l && l.dir !== f.dir && f.t - l.t <= 108e5 && Math.abs(f.close / l.px - 1) <= 0.005; if (!chop) st.lastHold = { dir: f.dir, px: f.close, t: f.t };
        hold.fresh.push({ ...out(f), chop, lateMin: Math.round((now - f.t) / M1) }); } }
    /* WANT='롱' 또는 '숏': 포지션이 없어도 그 방향 힘이 단기 차트(10분·30분 중·대파동, 1H 중파동)에 모이면 알린다(2027-01-02 사용자 요청). 모임 = 대파동 두 번째 바닥 형성 중 중파동 먼저 꺾임 또는 대파동 패턴 확정(이평 변곡 전), 확정 = 패턴 + 이평 변곡. 3시간·0.5% 안의 같은 단계 반복은 한 번만 */
    if (process.env.WANT) { const L = process.env.WANT === '롱', px = M[M.length - 1].c, a = (await F.forming(now, now - 130 * M1, ['10', '30'])).filter(f => (f.dir === '상승') === L).map(f => ({ ...f, kind: '모임' })), b = (await F.small(now, L, px)).filter(f => (f.turn || / 대파동/.test(f.nm)) && now - f.t <= 130 * M1).map(f => ({ ...f, kind: f.turn ? '확정' : '모임' })); build = []; st.build ??= {};
      for (const f of [...a, ...b].sort((x, y) => x.t - y.t)) { const id = 'build|' + f.kind + f.id; if (st.sent.includes(id)) continue; st.sent.push(id); if (f.broken || (L ? px <= f.stop : px >= f.stop)) continue; /* 알리기 전에 이미 바닥이 깨진 것 */ const l = st.build[f.kind]; if (l && f.t - l.t <= 108e5 && Math.abs(f.close / l.px - 1) <= 0.005) continue; st.build[f.kind] = { t: f.t, px: f.close }; build.push({ ...out(f), lateMin: Math.round((now - f.t) / M1) }); } }
  } catch (e) { forceError = String(e.message || e); }
  let pull = [], pullNear = false, pullError;
  try { for (const x of (await PB.all(now)).filter(x => x.side)) {
    if (x.state === '대기' || (x.touchT && /도달/.test(x.state) && x.state !== '2차 익절가 도달')) pullNear = true;
    const id = x.id + '|' + x.state; if (st.sent.includes(id)) continue;
    const told = st.sent.some(y => y.startsWith(x.id + '|')); /* 처음 보는데 이미 끝난 자리는 알리지 않는다 */
    if (!told && x.state !== '대기' && !(x.state === '체결 자리 도달' && now - x.touchT <= 70 * M1)) continue;
    st.sent.push(id); pull.push(x);
  } } catch (e) { pullError = String(e.message || e); }
  const live = w.filter(x => ['대기', '구간 안 신호 대기', '신호 확정'].includes(x.state)), near = live.some(x => Math.abs(x.gapPct) <= NEAR || (x.state !== '대기' && x.rrNow >= 1) || (x.state === '구간 안 신호 대기' && x.gapPct <= 1));
  st.sent = st.sent.slice(-300); if (file) fs.writeFileSync(file, JSON.stringify(st));
  console.log(JSON.stringify({ now: S.kst(now), price: M[M.length - 1].c, mainView, big1H: big(M, '60'), big4H: big(M, '240'), alerts, force, alive, hold, flow6, form, early, turn20, build, ladder, gate, forceError, watch: w.map(({ ev, ...x }) => x), pull, pullError, next: near || pullNear ? 10 : 60 }, null, 1));
})();
