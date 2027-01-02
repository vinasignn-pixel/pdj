/* 셋업 전수 채점(사용자 요청 2026-12-28 "복기를 제대로 하고 학습을 꼼꼼히"): 지금까지 낸 모든 셋업을 실제 1분봉으로 채점한다.
   쓰는 법:  node tools/score.js            전체 채점 → data/analysis/score.json + 요약 출력
             node tools/score.js --last     직전 6시간봉 분석과 직전 브리핑의 셋업만 자세히 출력(파일은 전체로 저장)
   입력: data/analysis/<날짜>-<HH>.json 의 setups, data/history/*.json·data/briefing.json 의 plans,
         data/analysis/extra-setups.json(수시 분석, 덮어쓴 옛 버전, 게시 시각 보정), data/analysis/ledger.json(조건대로 체결로 판정한 기록)
   세 가지 방식으로 채점한다.
     touch  : 구간 경계(진입가)에 닿으면 바로 진입했을 때. 순서 조건("이탈 뒤"·"돌파 뒤")만 지킨다.
     signal : 구간에 닿은 뒤 10분 중·대파동이 앞 바닥(봉우리)보다 높거나 비슷한(차이 3 이하) 두 번째 바닥에서 %D를 넘어 마감하고,
              그 가격의 1차 손익비가 1 이상일 때. 1H·4H 조건은 보지 않는 기계 판정이라 실제 판정의 대조용이다.
     ledger : 셋업에 적힌 조건을 모두 확인해 분석이 '체결'로 기록한 것. 진입 시각·가격은 기록, 결과는 여기서 다시 계산한다.
             node tools/score.js --try 숏 49350 49980 48700 48050 2026-12-28T01:05Z   가격·시각을 바꿔 한 건만 계산(후보 규칙 비교용)
   채점 규칙: 1차 익절에서 절반, 나머지는 손절을 진입가로 옮겨 2차 익절까지. 같은 1분봉에서 손절·익절이 겹치면 손절. 왕복 비용 0.11% 차감.
   셋업은 다음 분석이 나올 때까지(최대 24시간) 유효하고, 체결된 뒤에는 처음 적은 손절·익절을 끝까지 쓴다. */
const fs = require('fs'), path = require('path');
const W = require('../wet-engine.js');
const ROOT = path.join(__dirname, '..'), AN = path.join(ROOT, 'data/analysis'), COST = 0.0011, H = 36e5;
const rd = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const nums = s => (String(s || '').match(/\d\d,\d{3}|\d{5}(?!\d)/g) || []).map(x => +x.replace(',', ''));
const kst = t => new Date(t + 9 * H).toISOString().slice(5, 16).replace('T', ' ');

/* ---------- 셋업 모으기 ---------- */
function afterOf(s) { /* 순서 조건: 셋업에 after:{px, side:'아래'|'위', close:'60'|null} 가 있으면 그대로, 없으면 이름에서 읽는다 */
  if (s.after !== undefined) return s.after;
  const n = s.name || '';
  const m = n.match(/(\d\d,\d{3})(?:이|가|을)? (이탈|돌파|회복|깨진)/);
  if (m) return { px: nums(m[1])[0], side: /이탈|깨진/.test(m[2]) ? '아래' : '위', close: m[2] === '회복' ? '60' : null };
  return null;
}
function collect() {
  const EX = fs.existsSync(path.join(AN, 'extra-setups.json')) ? rd(path.join(AN, 'extra-setups.json')) : { time: {}, after: {}, batches: [] };
  const B = [];
  for (const f of fs.readdirSync(AN).filter(f => /^20\d\d-.*\.json$/.test(f))) {
    const j = rd(path.join(AN, f)), id = f.replace('.json', '');
    B.push({ src: '6H', id, T: Date.parse(EX.time[id] || j.createdAt), list: j.setups || [] });
  }
  const hist = path.join(ROOT, 'data/history');
  for (const f of [...fs.readdirSync(hist).map(x => path.join(hist, x)), path.join(ROOT, 'data/briefing.json')]) {
    const j = rd(f), T0 = Date.parse(j.updatedAt), id = '브리핑 ' + new Date(T0 + 9 * H).toISOString().slice(0, 10);
    if (B.some(b => b.id === id)) continue;
    B.push({ src: '브리핑', id, T: Date.parse(EX.time[id] || j.updatedAt), list: (j.plans || []).map(p => {
      const L = p.lv && !Array.isArray(p.lv) ? p.lv : null, long = /^롱/.test(p.dir);
      let e = nums(p.entry); if (!L && /이탈 뒤|돌파 뒤/.test(p.entry)) e = e.slice(1);
      const z = (L ? L.entry : e).slice(0, 2);
      return { name: p.name, dir: long ? '롱' : '숏', zone: z.join('~'), entry: long ? Math.max(...z) : Math.min(...z),
        sl: L ? L.sl : nums(p.sl)[0], tp1: L ? L.tp1 : nums(p.tp1)[0], tp2: L ? L.tp2 : nums(p.tp2)[0], after: p.after, early: p.early, ma: p.ma };
    }) });
  }
  for (const b of EX.batches) B.push({ src: b.src, id: b.id, T: Date.parse(b.at), until: b.until && Date.parse(b.until), list: b.setups });
  B.sort((a, b) => a.T - b.T);
  const out = [];
  B.forEach((b, i) => {
    const nx = B.slice(i + 1).find(x => x.src === b.src);
    const until = Math.min(b.until || Infinity, nx ? nx.T : Infinity, b.T + 24 * H);
    b.list.forEach((s, k) => {
      if (s.sl == null || s.entry == null || s.tp1 == null || /진행 중\)/.test(s.name)) return;
      const key = b.id + '#' + (k + 1), z = nums(s.zone);
      if (EX.after[key] !== undefined) s = { ...s, after: EX.after[key] };
      out.push({ key, src: b.src, T: b.T, until, L: s.dir.startsWith('롱'), name: s.name, zone: z.length ? [Math.min(...z), Math.max(...z)] : null,
        entry: s.entry, sl: s.sl, tp1: s.tp1, tp2: s.tp2 ?? s.tp1, after: afterOf(s), cancelAt: s.cancelAt, early: s.early, need1H: s.need1H, ma: s.ma });
    });
  });
  return out;
}

/* ---------- 시세 ---------- */
async function bars(from) {
  const out = []; let s = from;
  while (s < Date.now()) {
    const r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1m&limit=1000&startTime=${s}`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const b = await r.json(); if (!b.length) break;
    for (const a of b) out.push({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] });
    s = out[out.length - 1].t + 6e4;
  }
  return out;
}

/* ---------- 채점 ---------- */
/* 진입 뒤 결과. i = 진입한 1분봉 번호. 진입한 봉에서는 손절만 확인한다(순서를 알 수 없음) */
function run(M, i, e, s) {
  const S = s.L ? 1 : -1, risk = S * (e - s.sl), fee = COST * e / risk, hi = b => s.L ? b.h : b.l, lo = b => s.L ? b.l : b.h;
  let half = false, best = 0, worst = 0, r1 = false, tBest = null;
  const fin = (out, R, t) => ({ out, R: +(R - fee).toFixed(2), entry: e, t0: M[i].t, t1: t, mfe: +best.toFixed(2), mae: +worst.toFixed(2), riskPct: +(risk / e * 100).toFixed(2), rr1: +(S * (s.tp1 - e) / risk).toFixed(2), r1 });
  for (let k = i; k < M.length; k++) {
    const b = M[k], stop = half ? e : s.sl;
    if (S * (lo(b) - stop) <= 0) return half ? fin('1차 익절 뒤 본절', 0.5 * S * (s.tp1 - e) / risk, b.t) : (worst = -1, fin('손절', -1, b.t));
    worst = Math.min(worst, S * (lo(b) - e) / risk);
    if (k === i) continue;
    best = Math.max(best, S * (hi(b) - e) / risk); if (best >= 1) r1 = true;
    if (!half && S * (hi(b) - s.tp1) >= 0) { half = true; if (S * (hi(b) - s.tp2) < 0) continue; }
    if (half && S * (hi(b) - s.tp2) >= 0) return fin('2차 익절', 0.5 * S * (s.tp1 - e) / risk + 0.5 * S * (s.tp2 - e) / risk, b.t);
  }
  const m = S * (M[M.length - 1].c - e) / risk;
  return fin(half ? '1차 익절 뒤 진행 중' : '진행 중', half ? 0.5 * S * (s.tp1 - e) / risk + 0.5 * m : m, null);
}
/* 손절 원인 분류. 위에서부터 먼저 맞는 것 하나. 손절 뒤 시세로 정하므로 24시간이 안 지났으면 '판정 대기' */
function cause(M, s, r) {
  if (r.out !== '손절') return null;
  if (r.mfe >= 1) return '익절 거리'; /* +1R 이상 갔다가 되돌아와 손절 */
  const S = s.L ? 1 : -1, risk = Math.abs(r.entry - s.sl), i = at(M, r.t1); let over = 0;
  for (let k = i; k < Math.min(M.length, i + 2880); k++) {
    const b = M[k]; over = Math.max(over, -S * ((s.L ? b.l : b.h) - s.sl) / risk);
    if (S * ((s.L ? b.h : b.l) - s.tp1) >= 0) return k - i > 1440 ? '시간' : over < 0.5 ? '손절 폭' : '구간'; /* 1차 익절가에 24~48시간 뒤 도달 / 0.5R 안쪽만 넘고 도달 / 더 깊이 갔다가 도달 */
  }
  return M.length - i < 1440 ? '판정 대기' : '방향'; /* 하루가 지나도 1차 익절가에 못 감 */
}
const at = (M, t) => Math.max(0, Math.ceil((t - M[0].t) / 6e4));
/* 구간에 처음 닿은 봉. 그 전에 1차 익절가에 먼저 닿으면 취소, 순서 조건이 있으면 그 뒤부터 */
function touch(M, s) {
  let ok = !s.after; const S = s.L ? 1 : -1, end = at(M, s.until);
  /* 셋업을 낼 때 가격이 이미 1차 익절가를 지나 있으면(깊은 눌림 대기) 선도달로 취소하지 않는다. 구간과 익절가 사이로 들어온 뒤부터 본다 */
  let armed = false;
  for (let k = at(M, s.T); k < Math.min(end, M.length); k++) {
    const b = M[k];
    if (!ok) {
      const up = s.after.side === '위';
      if (s.after.close) { const ms = W.MS[s.after.close]; if ((b.t + 6e4) % ms === 0 && (up ? b.c > s.after.px : b.c < s.after.px)) ok = true; }
      else if (up ? b.h > s.after.px : b.l < s.after.px) ok = true;
      continue;
    }
    if (S * ((s.L ? b.l : b.h) - s.entry) <= 0) return { k, px: S * (b.o - s.entry) < 0 ? b.o : s.entry };
    /* cancelAt 이 적힌 셋업은 1차 익절가 대신 그 가격을 넘을 때 취소한다 */
    if (s.cancelAt) { if (S * ((s.L ? b.h : b.l) - s.cancelAt) > 0) return { cancel: '취소 가격 선도달', k }; continue; }
    if (S * ((s.L ? b.h : b.l) - s.tp1) < 0) armed = true;
    else if (armed) return { cancel: '1차 익절가 선도달', k };
  }
  return { cancel: ok ? '구간 미도달' : '순서 조건 미충족' };
}
/* 10분 중·대파동의 두 번째 바닥(봉우리) 확정 목록: 바닥 하나 = %K가 %D 아래로 갔다가 다시 위로 마감한 것 */
function patterns(A, L) {
  const out = [], S = L ? 1 : -1;
  for (const w of ['mid', 'big']) {
    const { k, d } = A.st[w]; let prev = null, cur = null;
    for (let i = 1; i < A.n; i++) {
      if (!isFinite(d[i - 1])) continue;
      if (S * (k[i] - d[i]) <= 0) cur = cur === null ? k[i] : (L ? Math.min(cur, k[i]) : Math.max(cur, k[i]));
      else if (cur !== null) { if (prev !== null && S * (cur - prev) >= -3) out.push({ t: A.b[i].t + 6e5, px: A.b[i].c, w: w === 'mid' ? '중파동' : '대파동', a: +prev.toFixed(1), b: +cur.toFixed(1) }); prev = cur; cur = null; }
    }
  }
  return out.sort((a, b) => a.t - b.t);
}
function scoreAll(M, list, ledger) {
  const A = W.analyzeTF(W.resample(M, 6e5).filter(b => b.t + 6e5 <= M[M.length - 1].t + 6e4), '10'), P = { true: patterns(A, true), false: patterns(A, false) };
  const seen = {}; /* 같은 자리를 다음 분석이 그대로 이어 쓴 것은 한 번만 센다 */
  for (const s of list) {
    const S = s.L ? 1 : -1, id = [s.L, s.entry, s.sl].join();
    const t = touch(M, s);
    if (t.cancel) s.touch = { out: '미체결', why: t.cancel };
    else if (S * (t.px - s.sl) <= 0) s.touch = { out: '미체결', why: '이미 손절 너머' };
    else if (seen[id]) s.touch = { out: '중복', why: seen[id] + '와 같은 자리' };
    else { s.touch = run(M, t.k, t.px, s); seen[id] = s.key; }
    s.signal = { out: '미체결', why: '구간 미도달' };
    if (!t.cancel) {
      s.signal.why = '신호 없음';
      for (const p of P[s.L]) {
        if (p.t <= M[t.k].t || p.t >= s.until) continue;
        const k = at(M, p.t), gone = M.slice(t.k, k).some(b => S * ((s.L ? b.l : b.h) - s.sl) <= 0);
        if (gone) { s.signal.why = '신호 전에 손절가 도달'; break; }
        if (k >= M.length) break;
        const e = M[k].o, rr = S * (s.tp1 - e) / (S * (e - s.sl));
        if (rr < 1) { s.signal.why = `${p.w} 신호가 ${Math.round(e)}에서 확정, 1차 손익비 ${rr.toFixed(2)}`; continue; }
        const dup = 's' + [s.L, s.entry, s.sl].join(); if (seen[dup]) { s.signal = { out: '중복', why: seen[dup] }; break; }
        s.signal = { ...run(M, k, e, s), pat: `${p.w} ${p.a}→${p.b}` }; seen[dup] = s.key; break;
      }
    }
  }
  for (const g of ledger) {
    const s = list.find(x => x.key === g.key); if (!s) { console.error('ledger: 셋업 없음', g.key); continue; }
    s.ledger = { ...run(M, at(M, Date.parse(g.at)), g.price, { ...s, ...(g.sl && { sl: g.sl }), ...(g.tp1 && { tp1: g.tp1 }) }), note: g.note };
  }
  for (const s of list) for (const k of ['ledger', 'signal', 'touch']) if (s[k] && s[k].out === '손절') s[k].cause = cause(M, s, s[k]);
  return list;
}
function sum(list, k) {
  const x = list.map(s => s[k]).filter(r => r && r.R !== undefined), n = f => x.filter(f).length;
  /* 승패는 1차 익절에 닿았는지로 가른다. 누적 R은 진행 중인 물량을 마지막 가격으로 평가해 더한 값 */
  return { fills: x.length, tp1: n(r => /익절/.test(r.out)), sl: n(r => r.out === '손절'), open: n(r => r.out === '진행 중'), sumR: +x.reduce((a, r) => a + r.R, 0).toFixed(2) };
}
/* 메인 관점 하나(사용자 결정 2027-01-03, data/analysis/main-view.json). 반대 방향 셋업은 폐기 가격을 넘은 뒤의 계획(after)일 때만 허용 */
const mainView = () => { const p = path.join(AN, 'main-view.json'); return fs.existsSync(p) ? rd(p) : null; };
const fits = (v, L, after) => !v || (v.dir === '롱') === L || !!(after && (v.dir === '숏' ? after.side === '위' && after.px >= v.invalid : after.side === '아래' && after.px <= v.invalid));
module.exports = { mainView, fits, afterOf, collect, bars, run, cause, touch, patterns, scoreAll, sum, at, kst, COST };

const avg = a => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : null;
if (require.main === module) (async () => {
  const f = r => !r ? '-' : r.R === undefined ? `${r.out}(${r.why})` : `${r.out} ${r.R}R @${Math.round(r.entry)} ${kst(r.t0)}→${r.t1 ? kst(r.t1) : '지금'} 최고 ${r.mfe}R 최저 ${r.mae}R${r.cause ? ` 원인 ${r.cause}` : ''}${r.pat ? ' ' + r.pat : ''}`;
  const ti = process.argv.indexOf('--try');
  if (ti > 0) {
    const [d, e, sl, tp1, tp2, t] = process.argv.slice(ti + 1), T = Date.parse(t), M = await bars(T), s = { L: d === '롱', sl: +sl, tp1: +tp1, tp2: +tp2 };
    if (!M.length || !(s.L ? +e > s.sl : +e < s.sl)) throw new Error('입력을 확인하십시오: 롱|숏 진입 손절 1차 2차 시각(UTC)');
    const r = run(M, 0, +e, s); r.cause = cause(M, s, r); return console.log(f(r));
  }
  const list = collect(), M = await bars(list[0].T - 6 * 864e5), LG = rd(path.join(AN, 'ledger.json')), RU = rd(path.join(AN, 'rules.json'));
  scoreAll(M, list, LG.fills);
  const S = {}; for (const k of ['ledger', 'signal', 'touch']) { S[k] = sum(list, k); const c = S[k].causes = {}; for (const s of list) if (s[k] && s[k].cause) c[s[k].cause] = (c[s[k].cause] || 0) + 1; }
  /* 기계 판정은 체결인데 기록에 체결·보류 사유가 모두 없는 셋업: 반드시 하나로 정해야 한다 */
  const todo = list.filter(s => s.T >= Date.parse(LG.checkFrom) && s.signal.R !== undefined && !s.ledger && !(LG.skips || []).some(x => x.key === s.key)).map(s => s.key);
  const rules = RU.candidates.map(c => { const n = c.cases.length, w = avg(c.cases.map(x => x.with)), o = avg(c.cases.map(x => x.without)); return { id: c.id, n, with: w, without: o, ready: n >= RU.need && w > o && w > 0 && !!c.book }; });
  const x = S.ledger, y = S.touch, line = `누적 성적(12-18부터, 비용 포함): 조건대로 체결 ${x.fills}건 중 1차 익절 ${x.tp1}·손절 ${x.sl}·미정 ${x.open}, ${x.sumR > 0 ? '+' : ''}${x.sumR}R. 구간에 닿자마자 들어갔다면 ${y.fills}건 중 1차 익절 ${y.tp1}·손절 ${y.sl}·미정 ${y.open}, ${y.sumR > 0 ? '+' : ''}${y.sumR}R.`;
  const O = { updatedAt: new Date().toISOString(), lastBar: new Date(M[M.length - 1].t).toISOString(), line, summary: S, todo, rules };
  fs.writeFileSync(path.join(AN, 'score.json'), JSON.stringify(O, null, 1).slice(0, -2) + ',\n "setups": [\n' + list.map(s => JSON.stringify(s)).join(',\n') + '\n]}\n');
  let show = list;
  if (process.argv.includes('--last')) { const L = {}; for (const s of list) L[s.src] = s.T; show = list.filter(s => s.T === L[s.src] || (s.ledger && (!s.ledger.t1 || s.ledger.t1 > Date.now() - 24 * H))); }
  for (const s of show) console.log(`${s.key} ${s.L ? '롱' : '숏'} ${s.entry} 손절 ${s.sl} 익절 ${s.tp1}/${s.tp2} | ${s.name}\n   기록: ${f(s.ledger)}\n   기계: ${f(s.signal)}\n   구간 도달: ${f(s.touch)}`);
  console.log('\n[성적 줄] ' + line);
  if (RU.freeze) { const z = RU.freeze, n = LG.fills.filter(g => Date.parse(g.at) >= Date.parse(z.since)).length, end = n >= z.needFills || Date.now() >= Date.parse(z.until); console.log(`[규칙 고정] ${kst(Date.parse(z.since))}부터 체결 ${n}/${z.needFills}건, 늦어도 ${kst(Date.parse(z.until))}까지` + (end ? ' → 기간이 끝났습니다. 후보를 모아 사용자에게 물으십시오' : '. 규칙은 바꾸지 말고 후보로만 적으십시오')); }
  console.log('[손절 원인] 구간 도달 기준', JSON.stringify(S.touch.causes), '· 기록 기준', JSON.stringify(S.ledger.causes));
  console.log('[확인 필요]', todo.length ? todo.join(', ') + ' → ledger.json 의 fills(체결) 또는 skips(안 맞은 조건)에 적으십시오' : '없음');
  console.log('[후보 규칙]', rules.filter(r => r.n).map(r => `${r.id} ${r.n}/${RU.need}건 적용 ${r.with}R vs 미적용 ${r.without}R${r.ready ? ' ← 채택 검토' : ''}`).join(' · ') || '쌓인 사례 없음');
})().catch(e => { console.error('채점 실패:', e.message); process.exit(1); });
