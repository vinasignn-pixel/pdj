/* 성적표와 규칙 대결: node league.js <signals 폴더> <out.json>
   채택 기준(결과를 보기 전에 정함): ① 연습 기간 평균 R이 오르고 ② 셋업이 본 적 없는 시험 기간에서도 평균 R이 오르며
   ③ 시험 기간에서 (규칙 적용 − 미적용) 차이의 90% 구간이 0보다 크고 ④ 시험 기간 평균 R 자체가 플러스 — 넷 다 맞아야 채택 */
const fs = require('fs'), path = require('path');
const C = require('./core.js');
const [dir, outF] = process.argv.slice(2);
const all = fs.readdirSync(dir).filter(f => /^s\d+\.json$/.test(f)).flatMap(f => JSON.parse(fs.readFileSync(path.join(dir, f)))).sort((a, b) => a.T - b.T || a.id.localeCompare(b.id));
all.forEach(x => { x.p = C.periodOf(x.T); });
const on = all.filter(x => x.on);
const r3 = x => x == null || !isFinite(x) ? null : +x.toFixed(3);
const S = l => { const s = C.summary(l); return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, k === 'n' ? v : r3(v)])); };
const by = (l, f) => { const g = {}; for (const x of l) (g[f(x)] ??= []).push(x); return Object.fromEntries(Object.entries(g).sort().map(([k, v]) => [k, S(v)])); };
const per = l => Object.fromEntries(['practice', 'exam', 'live'].map(p => [p, S(l.filter(x => x.p === p))]));

/* 규칙 후보. keep = 거르기, map = 청산 방식 바꾸기 */
const streak = l => { /* 같은 방향 2연속 손실이 확정되면 그 방향은 3일 쉼 */
  const keep = new Set(), hist = { true: [], false: [] };
  for (const x of l) { const h = hist[x.long].filter(q => q.t1 <= x.T).sort((a, b) => a.t1 - b.t1).slice(-2); if (h.length === 2 && h.every(q => q.R < 0) && x.T - h[1].t1 < 3 * 864e5) continue; keep.add(x); hist[x.long].push(x); }
  return x => keep.has(x);
};
const RULES = [
  { id: 'counter', nm: '반대편 힘이 남아 있으면 쉼', src: '결론 전 확인 1 · 책 p.155', keep: x => !x.f.counter },
  { id: 'spent', nm: '한 단계 작은 파동에 반대 쌍봉·쌍바닥이 나왔으면 쉼', src: '결론 전 확인 2 · 책 p.195~196', keep: x => !x.f.spent },
  { id: 'rr15', nm: '손익비 1.5 이상만', src: '결론 전 확인 5 강화', keep: x => x.rr >= 1.5 },
  { id: 'streak', nm: '같은 방향 2연속 손실이면 3일 쉼', src: '결론 전 확인 5', pathKeep: streak },
  { id: 'upbig', nm: '한 차트 위 대파동과 같은 방향만', src: '연계분석 정리 6절', keep: x => x.f.upBig === true },
  { id: 'link', nm: '11단계 연계 결론과 같은 방향만', src: '연계분석 정리 7절', keep: x => x.f.link === 1 && x.f.linkState !== 'block' },
  { id: 'nolinkcon', nm: '11단계 연계 결론과 반대면 쉼', src: '연계분석 정리 6절', keep: x => x.f.link !== -1 },
  { id: 'nomix', nm: '이평 혼조 TF에서는 쉼', src: '연계분석 정리 3절', keep: x => !x.f.mixed },
  { id: 'half', nm: '1R에서 절반 익절 뒤 본절', src: '매매 기준 9장', map: x => ({ ...x, R: x.Rhalf }) },
  { id: 'exitspent', nm: '힘의 소멸(한 단계 작은 파동 반대 패턴)에서 익절', src: '책 p.195~196', map: x => ({ ...x, R: x.Rexit }) },
];
const duel = (pool, r) => {
  const res = {};
  for (const p of ['practice', 'exam']) {
    const base = pool.filter(x => x.p === p); let a, d;
    if (r.map) { a = base.map(r.map); d = C.ci(base.map((x, i) => ({ t0: x.t0, R: a[i].R - x.R }))); }
    else {
      const k = r.pathKeep ? r.pathKeep(base) : r.keep; a = base.filter(k);
      /* 규칙 적용 평균 − 전체 평균: 달 단위 재추출 */
      const g = {}; for (const x of base) { const m = new Date(x.t0).toISOString().slice(0, 7), q = g[m] ??= [0, 0, 0, 0]; q[0] += x.R; q[1]++; if (k(x)) { q[2] += x.R; q[3]++; } }
      const G = Object.values(g); let s = 99; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, v = [];
      for (let b = 0; b < 1000; b++) { const t = [0, 0, 0, 0]; for (let i = 0; i < G.length; i++) { const q = G[Math.floor(rnd() * G.length)]; for (let j = 0; j < 4; j++) t[j] += q[j]; } if (t[3]) v.push(t[2] / t[3] - t[0] / t[1]); }
      v.sort((x, y) => x - y); d = [v[Math.floor(v.length * 0.05)], v[Math.floor(v.length * 0.95)]];
    }
    const s0 = S(base), s1 = S(a); res[p] = { ...s1, gain: r3(s1.avg - s0.avg), dlo: r3(d[0]), dhi: r3(d[1]) };
  }
  const g = [res.practice.gain > 0, res.exam.gain > 0, res.exam.dlo > 0, res.exam.avg > 0];
  return { id: r.id, nm: r.nm, src: r.src, ...res, gates: g, adopt: g.every(Boolean) };
};
/* 한 번에 한 포지션만 잡는 실전형 주행 */
const lap = l => { const o = []; let busy = 0; for (const x of l) if (x.T >= busy) { o.push(x); busy = x.t1; } return o; };
/* 아무 때나 들어간 경우: 같은 손절·목표 폭과 방향을 ±7~60일 옮긴 시각에 넣는다 */
const b5 = C.load(); let sd = 4242; const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648;
const rand = []; for (const x of on) { const T = x.T + (rnd() < 0.5 ? -1 : 1) * (7 + 53 * rnd()) * 864e5, i = C.idx5(b5, T); if (i >= b5.length) continue; const e = b5[i].o; const q = C.score(b5, { T, long: x.long, sl: x.sl / x.entry * e, tp: x.tp / x.entry * e, life: x.life }); if (q && q.R != null) rand.push({ ...q, tf: x.tf, p: C.periodOf(x.T) }); }
const wide = all.filter(x => !C.W.SHORT[x.tf]);
const isL = x => !C.W.SHORT[x.tf], isS = x => !!C.W.SHORT[x.tf];
const out = {
  createdAt: new Date().toISOString(), cost: C.COST, dataTo: new Date(b5[b5.length - 1].t + C.M5).toISOString(), periods: { practice: '2023-11-15 ~ 2026-12-17', exam: '2018-07-01 ~ 2023-11-14', live: '2026-12-18 ~' },
  now: { ...per(on), random: per(rand), h1: per(on.filter(isL)), scalp: per(on.filter(isS)), h1Random: per(rand.filter(isL)), scalpRandom: per(rand.filter(isS)), lap: Object.fromEntries(['practice', 'exam', 'live'].map(p => [p, S(lap(on.filter(x => x.p === p)))])), year: by(on, x => new Date(x.T).getUTCFullYear()), dir: Object.fromEntries(['practice', 'exam'].map(p => [p, by(on.filter(x => x.p === p), x => x.long ? '롱' : '숏')])) },
  setups: Object.fromEntries([...new Set(on.map(x => x.id))].sort().map(id => [id, per(on.filter(x => x.id === id))])),
  rules: RULES.map(r => duel(on, r)), rulesH1: RULES.map(r => duel(on.filter(isL), r)), rulesWide: RULES.filter(r => r.id !== 'streak').map(r => duel(wide, r)), wide: per(wide),
};
fs.writeFileSync(outF, JSON.stringify(out, null, 1));
const f = s => s.n ? `n${s.n} 승${(s.win * 100).toFixed(0)}% 평균${s.avg} [${s.lo},${s.hi}] 합${s.sum} DD${s.dd}` : '-';
console.log('지금', Object.entries(per(on)).map(([k, v]) => k + ' ' + f(v)).join('\n     ')); console.log('무작위', f(out.now.random.practice), '|', f(out.now.random.exam)); console.log('주행', f(out.now.lap.practice), '|', f(out.now.lap.exam), '|', f(out.now.lap.live));
console.log(Object.entries(out.now.year).map(([k, v]) => k + ' ' + f(v)).join('\n')); console.log(JSON.stringify(out.now.dir));
for (const [id, v] of Object.entries(out.setups)) console.log(id.padEnd(16), f(v.practice), '|', f(v.exam));
for (const k of ['rules', 'rulesH1', 'rulesWide']) { console.log('==', k); for (const r of out[k]) console.log(r.id.padEnd(10), 'P', r.practice.n, r.practice.avg, r.practice.gain, '| E', r.exam.n, r.exam.avg, r.exam.gain, [r.exam.dlo, r.exam.dhi], r.gates.map(Number).join(''), r.adopt ? '채택' : ''); }
console.log('wide', JSON.stringify(out.wide));
