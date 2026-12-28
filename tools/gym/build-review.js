/* 복기 노트 자료 만들기: node build-review.js <swings.json> <theory.json> <theory-events.json> <출력 폴더>
   btc-swings.json(구간별 설명과 차트 값), wet-claims.json(책 공식 성적)을 쓴다. 홈페이지 구간 설명도 이 파일을 읽을 수 있다. */
const fs = require('fs'), path = require('path'); const C = require('./core.js'); const { W } = C;
const [sF, tF, eF, dir] = process.argv.slice(2), S = JSON.parse(fs.readFileSync(sF)), Th = JSON.parse(fs.readFileSync(tF)), b5 = C.load(), M = C.frames(b5, C.LADDER);
const k = t => { const d = new Date(t + 324e5); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${d.getUTCHours()}시`; }, n0 = x => Math.round(x).toLocaleString('en-US');
const RANGE = { 중파동: [20, 60], 대파동: [60, 120] };
const swings = S.swings.map((r, id) => {
  const O = r.origin, up = r.up, T = [], bot = up ? '바닥' : '봉우리'; let v;
  T.push(['큰 흐름', `출발 때 1D는 ${r.arr || '판정할 봉이 부족'}입니다. ${n0(r.from)}에서 ${n0(r.to)}까지 ${Math.abs(r.pct)}% ${up ? '올랐습니다' : '내렸습니다'}${r.open ? '(아직 끝이 정해지지 않은 구간)' : ''}.`]);
  if (O) {
    const left = (1 - O.used) / O.used;
    T.push(['힘의 근원', `${O.tfn} ${O.wn} ${O.nm}입니다. %K ${bot} 값은 ${O.vals.join(' → ')}이고, ${k(O.t)} ${n0(O.px)}에서 확정됐습니다. 그때 전체 폭의 ${Math.round(O.used * 100)}%가 이미 지나갔습니다.`]);
    const [a, b] = RANGE[O.wn], g = p => r.reach.find(x => x[0] === p), say = p => { const x = g(p); return !x ? `${p}이평은 값이 없습니다` : x[1] === 'pass' ? `${p}이평은 확정 때 이미 지나 있었습니다` : x[1] ? `${p}이평에는 ${k(x[1])}에 닿았습니다` : `${p}이평에는 닿지 못했습니다`; };
    T.push(['도달 범위', `${O.wn} 패턴의 책 기준은 ${a}~${b}이평입니다. ${say(a)}. ${say(b)}.`]);
    T.push(['힘의 소멸', r.end ? `끝에서 ${r.end.tfn} ${r.end.wn} ${r.end.nm}이 확정됐습니다(${r.end.vals.join(' → ')}). 확정가 ${n0(r.end.px)}까지 기다렸다면 전체 폭의 ${Math.round(r.end.gave * 100)}%를 되돌려 준 뒤였습니다.` : `기준 차트에서 한 단계 작은 파동의 반대 패턴이 제때 나오지 않았습니다. 이 신호만 기다렸다면 끝을 놓쳤습니다.`]);
    const ga = g(a), gb = g(b), hitA = ga && ga[1], passed = ga && ga[1] === 'pass' && gb && gb[1] === 'pass';
    v = !hitA ? ['틀림', `도달 최소인 ${a}이평 전에 끝났습니다. 한 단계 큰 파동이 ${up ? '과매도권' : '과매수권'}에 머물렀는지와 이격을 먼저 확인할 자리입니다.`] : O.used > 0.35 ? ['늦음', `방향은 설명되지만 확정이 늦었습니다. 확정가에서 끝까지 가도 최대 ${left.toFixed(1)}R이라 되돌림 진입이 필요했습니다.`] : ['맞음', `${passed ? '근원과 방향은 맞았습니다. 다만 목표로 삼을 이평을 확정 때 이미 지나 있어 도달 예측은 쓸 수 없었습니다.' : '근원이 일찍 확정됐고 책의 최소 도달도 채웠습니다.'} 확정가에서 끝까지 최대 ${left.toFixed(1)}R이었습니다.`];
  } else {
    T.push(['힘의 근원', r.first ? `절반이 지나기 전에 확정된 대·중파동 패턴이 없습니다. 가장 빠른 신호는 ${r.first.tfn} ${r.first.wn} ${r.first.nm}이고, 폭의 ${Math.round(r.first.used * 100)}%가 지난 뒤였습니다.` : '4H 이상 어느 시간봉에서도 대·중파동 쌍바닥이나 쌍봉이 확정되지 않았습니다.']);
    v = ['설명 안 됨', (r.first ? '패턴이 확정됐을 때는 이미 절반이 지난 뒤였습니다.' : `두 번째 ${up ? '바닥이' : '봉우리가'} 확정되지 않은 채 한 번에 움직였습니다.`) + ' 확정 신호를 기다리는 방식으로는 잡기 어려운 구간입니다.'];
  }
  const tf = O ? O.tf : '240', A = M[tf], ms = W.MS[tf], i0 = Math.max(0, W.lcIdx(A, r.t0 + ms, ms) - 45), i1 = Math.min(A.n - 1, W.lcIdx(A, r.t1 + ms, ms) + 14), q = [];
  for (let i = i0; i <= i1; i++) q.push([A.b[i].t, ...[A.b[i].o, A.b[i].h, A.b[i].l, A.b[i].c, ...[5, 10, 20, 60, 120, 240].map(p => A.ma[p][i])].map(x => isFinite(x) ? Math.round(x) : null), ...['small', 'mid', 'big'].flatMap(w => [A.st[w].k[i], A.st[w].d[i]]).map(x => isFinite(x) ? +x.toFixed(1) : null)]);
  return { id, t0: r.t0, t1: r.t1, up, from: Math.round(r.from), to: Math.round(r.to), pct: r.pct, open: r.open, tf, tfn: W.NAME[tf], mark: O ? O.t - ms : null, text: T, verdict: v, bars: q };
});
/* 큰 구간만 보면 맞은 사례만 남는다. 2025년부터 1D·12H 중·대파동 신호를 결과와 상관없이 모두 적는다(B3 중파동 → 20이평, B5 대파동 → 60이평) */
const signals = JSON.parse(fs.readFileSync(eF)).filter(e => ['B3', 'B5'].includes(e.c) && ['D', '720'].includes(e.tf) && e.T >= Date.parse('2025-01-01T00:00:00Z')).sort((a, b) => a.T - b.T)
  .map(e => ({ t: e.T, tf: W.NAME[e.tf], w: e.c === 'B3' ? '중파동' : '대파동', up: e.L, nm: (e.f.triple ? '쓰리' : '쌍') + (e.L ? '바닥' : '봉'), goal: e.c === 'B3' ? 20 : 60, ok: !!e.ok, end: e.end, px: Math.round(M[e.tf].c[e.i]), stuck: !!e.f.bigStuck, gap: !!e.f.gap }));
/* 공식 판정: 전체 90% 구간이 0보다 크고 두 기간 모두 플러스면 '확인' */
const verdict = c => c.all.lo > 0 && c.book.diff > 0 && c.after.diff > 0 ? '확인' : c.all.hi < 0 ? '반대' : c.book.diff > 0 && c.after.diff > 0 ? '약함' : '차이 없음';
const claims = { createdAt: Th.createdAt, dataTo: Th.dataTo, note: 'hit=실제 적중률, base=배열·위치·거리가 비슷하지만 패턴은 없는 때의 적중률, diff=차이, lo~hi=90% 구간. book=2018-07~2022-12, after=2023-01~. up/bigStuck 등 feat는 결과를 본 뒤 나눈 탐색 값.', pairs: Th.pairs, claims: Th.claims.map(c => ({ ...c, verdict: verdict(c) })) };
fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'btc-swings.json'), JSON.stringify({ createdAt: S.createdAt, pct: S.pct, swings, signals, sig: S.sig })); fs.writeFileSync(path.join(dir, 'wet-claims.json'), JSON.stringify(claims));
const ct = {}; swings.forEach(s => { ct[s.verdict[0]] = (ct[s.verdict[0]] || 0) + 1; }); console.log(ct, claims.claims.map(c => c.id + ':' + c.verdict).join(' ')); console.log(JSON.stringify(swings.at(-1).text), swings.at(-1).verdict); console.log(JSON.stringify(swings[33].text));
