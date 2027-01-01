/* 하이라이터 예측선(사용자 요청 2026-12-19): 흰 화살표 예상 경로(path)대로 가격이 간다고 보고
   앞으로의 이평선과 5단 스토캐스틱 %K·%D 값을 계산해, 차트에 반투명 굵은 선(하이라이터)으로 그릴 hl 을 채운다.
   경로는 TF 연계분석으로 정하고(tools/ANALYSIS.md·BRIEFING.md), 이 도구는 그 경로가 이평·스토에 어떤 모양을 만드는지
   계산만 한다. 계산된 변곡(이평 기울기 전환·스토 골든/데드크로스)이 예상한 패턴과 다르면 경로를 고쳐 다시 돌린다.

   사용: node tools/hl.js <json 파일>   (data/analysis/<날짜>.json 이면 tfs[]·final, data/briefing.json 이면 chart)
   옵션: 항목에 hlOpt: { ma: ['5','10','20','60'], st: ['small','mid','big','w40','w80'], back: 8 } 를 넣으면 그 선만 그린다.
   결과: 항목.hl = { ma: [{p, pts:[[t,v]..]}], st: [{w, k:[[t,v]..], d:[[t,v]..]}], ev: [{t, on:'price'|'st', w?, p?, kind:'pat'|'cross'|'turn', short?, txt}], note? }
   차트에는 kind 'pat'(쌍바닥·쓰리바닥·쌍봉·쓰리봉·독수리·역독수리, 이평 쌍바닥·쌍봉)과 20·60이평 기울기 전환만 표시한다.
   note 는 사람이 쓴 설명이라 덮어쓰지 않는다. */
const fs = require('fs');

const WAVES = { small: [5, 3, 3], mid: [10, 5, 5], big: [20, 10, 10], w40: [40, 20, 20], w80: [80, 40, 40] };
const WN = { small: '소파동(5-3-3)', mid: '중파동(10-5-5)', big: '대파동(20-10-10)', w40: '40-20-20', w80: '80-40-40' };
const STEP = { M: 2592e6, '480': 288e5, '180': 108e5, '15': 9e5, '5': 3e5, W: 6048e5, '3D': 2592e5, '2D': 1728e5, D: 864e5, '720': 432e5, '360': 216e5, '240': 144e5, '120': 72e5, '60': 36e5, '30': 18e5, '10': 6e5 };
const kst = t => new Date(t + 9 * 36e5).toISOString().slice(5, 16).replace('T', ' ');
const r1 = x => (isFinite(x) ? Math.round(x * 10) / 10 : null);
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;

/* 경로 [{t,p}] 를 봉 간격으로 나눠 앞으로의 종가를 만든다(시간 기준 선형 보간) */
function futureCloses(path, t0, ms) {
  const P = path.map(q => ({ t: +q.t, p: +q.p })).filter(q => isFinite(q.t) && isFinite(q.p)).sort((a, b) => a.t - b.t);
  if (P.length < 2) return [];
  const end = P[P.length - 1].t, out = [];
  for (let t = t0 + ms; t <= end + ms / 2; t += ms) {
    let j = 1; while (j < P.length - 1 && P[j].t < t) j++;
    const a = P[j - 1], b = P[j], u = b.t === a.t ? 1 : Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
    out.push({ t, c: a.p + (b.p - a.p) * u });
  }
  return out;
}

function project(item) {
  const bars = item.bars, ms = STEP[item.tf] || (bars.length > 1 ? bars[1][0] - bars[0][0] : 0);
  const path = item.path || (item.autoPath && item.autoPath.pts);
  if (!bars || bars.length < 30 || !ms || !path || path.length < 2) return null;
  const n = bars.length, last = bars[n - 1];
  const fut = futureCloses(path, last[0], ms);
  if (!fut.length) return null;
  const opt = item.hlOpt || {};
  const back = opt.back ?? 8; /* 지금 선 위에 겹쳐 그릴 지난 봉 수(사용자 예시처럼 현재 선을 따라 이어서) */
  /* 앞으로의 봉: 시가=직전 종가, 고가·저가=종가 ± 최근 20봉 평균 몸통·꼬리 폭의 절반 */
  const rng = mean(bars.slice(-20).map(b => b[2] - b[3])) * 0.5;
  const B = bars.map(b => ({ t: b[0], h: b[2], l: b[3], c: b[4] }));
  let pc = last[4];
  for (const f of fut) { const hi = Math.max(pc, f.c), lo = Math.min(pc, f.c); B.push({ t: f.t, h: hi + rng * 0.4, l: lo - rng * 0.4, c: f.c }); pc = f.c; }
  const N = B.length, C = B.map(b => b.c);
  const from = Math.max(0, n - 1 - back);
  const hl = { ma: [], st: [], ev: [], note: item.hl && item.hl.note ? item.hl.note : undefined };

  /* 이평: 저장된 160봉(+ hist 앞쪽 종가)으로 단순이평을 이어서 계산. 기간이 모자라면 최근 기울기로 연장 */
  const hist = Array.isArray(item.hist) ? item.hist : [];
  const CC = hist.concat(C), off = hist.length;
  const maList = opt.ma || ['5', '10', '20', '60'];
  const MAV = {};
  for (const p of maList) {
    const per = +p, stored = item.ma && item.ma[p];
    if (!stored) continue;
    const val = new Array(N).fill(null);
    for (let i = 0; i < n; i++) val[i] = stored[i];
    for (let i = n; i < N; i++) {
      const k = i + off;
      if (k - per + 1 >= 0) val[i] = mean(CC.slice(k - per + 1, k + 1));
      else { const s = (stored[n - 1] - stored[n - 6]) / 5; val[i] = val[i - 1] + (isFinite(s) ? s : 0); }
    }
    const pts = []; for (let i = from; i < N; i++) if (val[i] != null) pts.push([B[i].t, r1(val[i])]);
    hl.ma.push({ p, pts });
    MAV[p] = val;
    /* 기울기 전환(변곡): 지금 기울기와 반대로 돌아서는 첫 봉 */
    const sl = i => val[i] - val[i - 1];
    const s0 = Math.sign(sl(n - 1));
    for (let i = n; i < N; i++) { const s = Math.sign(sl(i)); if (s && s0 && s !== s0) { hl.ev.push({ t: B[i].t, on: 'price', p, kind: 'turn', txt: `${p}이평 ${s > 0 ? '상승' : '하락'} 전환` }); break; } }
  }

  /* 스토캐스틱: 저장된 %K·%D 뒤로, 원시 %K(빠른 K)를 이어 계산해 Slow %K·%D 를 만든다 */
  const stList = opt.st || ['small', 'mid', 'big', 'w40', 'w80'];
  const FULL = {};
  for (const w of stList) {
    const [Np, m, d] = WAVES[w], q = item.st && item.st[w];
    if (!q) continue;
    const fk = new Array(N).fill(null);
    for (let i = Np - 1; i < N; i++) { let hh = -Infinity, ll = Infinity; for (let j = i - Np + 1; j <= i; j++) { if (B[j].h > hh) hh = B[j].h; if (B[j].l < ll) ll = B[j].l; } fk[i] = hh > ll ? (B[i].c - ll) / (hh - ll) * 100 : 50; }
    const K = q.k.slice(), D = q.d.slice();
    for (let i = n; i < N; i++) {
      const a = fk.slice(i - m + 1, i + 1); K[i] = a.every(x => x != null) ? mean(a) : K[i - 1];
      const b = K.slice(i - d + 1, i + 1); D[i] = b.every(x => x != null) ? mean(b) : D[i - 1];
    }
    const k = [], dd = []; for (let i = from; i < N; i++) { if (K[i] != null) k.push([B[i].t, r1(K[i])]); if (D[i] != null) dd.push([B[i].t, r1(D[i])]); }
    hl.st.push({ w, k, d: dd });
    FULL[w] = { K, D };
    /* 교차·돌아섬: 앞으로 %K가 %D를 위·아래로 뚫는 봉, %K 방향이 바뀌는 봉 */
    let turned = false;
    for (let i = n; i < N; i++) {
      const a = K[i - 1] - D[i - 1], b = K[i] - D[i];
      if (a <= 0 && b > 0) hl.ev.push({ t: B[i].t, on: 'st', w, kind: 'cross', txt: `${WN[w]} 골든크로스 K ${r1(K[i])}` });
      if (a >= 0 && b < 0) hl.ev.push({ t: B[i].t, on: 'st', w, kind: 'cross', txt: `${WN[w]} 데드크로스 K ${r1(K[i])}` });
      if (!turned && i > n) { const s1 = Math.sign(K[i - 1] - K[i - 2]), s2 = Math.sign(K[i] - K[i - 1]); if (s1 && s2 && s1 !== s2) { turned = true; hl.ev.push({ t: B[i - 1].t, on: 'st', w, kind: 'turn', txt: `${WN[w]} K ${s2 > 0 ? '바닥' : '봉우리'} ${r1(K[i - 1])}` }); } }
    }
  }
  /* 파동 패턴(사용자 요청 2026-12-19: 크로스가 아니라 쌍바닥·쓰리바닥·쌍봉·쓰리봉·독수리·역독수리로 예측·확인).
     책 기준: 바닥 = 데드크로스 뒤 다음 골든크로스까지 %K 최저, 봉우리 = 골든 뒤 데드까지 %K 최고. 패턴은 그 크로스에서 성립.
     쌍바닥·쓰리바닥 = 바닥이 차례로 높아짐(차이 3 이하는 '동일'), 쌍봉·쓰리봉 = 봉우리가 차례로 낮아짐.
     독수리 = 세 번째 바닥이 두 번째보다 낮지만 그때 하나 위 스토가 쌍바닥을 만드는 중(책 6장 249~253쪽), 역독수리는 거울.
     한 묶음 = 사이 봉우리(바닥)가 반대쪽 과열권(봉우리 80 이상 / 바닥 20 이하)에 가지 않은 연속 바닥(봉우리). 이 묶음 기준은 운영 기준(원문 미확인). */
  const ORDER = ['small', 'mid', 'big', 'w40', 'w80'];
  const swings = (K, D) => { const out = []; let mode = 0, ex = null; for (let i = 1; i < N; i++) { if (K[i] == null || D[i] == null || K[i - 1] == null || D[i - 1] == null) continue; const a = K[i - 1] - D[i - 1], b = K[i] - D[i];
      if (mode === 0) { mode = b < 0 ? -1 : 1; ex = { i, v: K[i] }; continue; }
      if (mode < 0) { if (K[i] < ex.v) ex = { i, v: K[i] }; if (a <= 0 && b > 0) { out.push({ type: 'b', i: ex.i, v: ex.v, ci: i }); mode = 1; ex = { i, v: K[i] }; } }
      else { if (K[i] > ex.v) ex = { i, v: K[i] }; if (a >= 0 && b < 0) { out.push({ type: 'p', i: ex.i, v: ex.v, ci: i }); mode = -1; ex = { i, v: K[i] }; } } }
    return out; };
  const SW = {}; for (const w of Object.keys(FULL)) SW[w] = swings(FULL[w].K, FULL[w].D);
  const lastPat = (w, type, ci) => { /* 하나 위 스토가 ci 근처에서 같은 쪽 패턴(쌍바닥/쌍봉)을 만드는 중인가 */
    const up = ORDER[ORDER.indexOf(w) + 1]; if (!up || !SW[up]) return null;
    /* 오른쪽 날개(세 번째 바닥·봉우리)가 생기는 그 무렵(앞뒤 6봉)에 하나 위 스토의 두 번째 바닥(봉우리)이 크로스로 성립해야 함 */
    const xs = SW[up].filter(x => x.type === type && x.ci <= ci + 6); if (xs.length < 2) return null;
    const a = xs[xs.length - 2], b = xs[xs.length - 1]; if (Math.abs(b.ci - ci) > 6) return null;
    return type === 'b' ? (b.v >= a.v - 3 ? up : null) : (b.v <= a.v + 3 ? up : null); };
  const fmt = v => Math.round(v);
  for (const w of Object.keys(SW)) {
    const sw = SW[w];
    for (let j = 0; j < sw.length; j++) {
      const x = sw[j]; if (x.ci < n - back) continue; /* 지금 형성 중이거나 앞으로 생기는 것만 */
      const up = x.type === 'b';
      const ok = (a, b) => (up ? b >= a - 3 : b <= a + 3) && Math.abs(b - a) <= 25; /* 저점 상승(바닥)·고점 하락(봉우리), 차이 3 이하는 동일. 25 넘게 벌어지면 같은 자리의 패턴이 아니라 새 파동으로 봄(운영 기준) */
      const linked = q => { const mid = sw[q], prev = sw[q - 1]; return prev && prev.type === x.type && !(up ? mid.v >= 80 : mid.v <= 20) ? prev : null; };
      const p1 = linked(j - 1); if (!p1) continue;
      const p2 = linked(j - 3);
      let name = null, vs = null;
      if (ok(p1.v, x.v)) {
        if (p2 && ok(p2.v, p1.v)) { name = up ? '쓰리바닥' : '쓰리봉'; vs = [p2.v, p1.v, x.v]; }
        else { name = up ? '쌍바닥' : '쌍봉'; vs = [p1.v, x.v]; }
      } else if (p2 && ok(p2.v, p1.v) && Math.abs(x.v - p1.v) <= 25) {
        const u = lastPat(w, x.type, x.ci); vs = [p2.v, p1.v, x.v];
        name = u ? (up ? '독수리' : '역독수리') + `(하나 위 ${WN[u]} ${up ? '쌍바닥' : '쌍봉'})` : (up ? '세 번째 바닥 낮음 — 하나 위 쌍바닥 없어 독수리 아님' : '세 번째 봉우리 높음 — 하나 위 쌍봉 없어 역독수리 아님');
      }
      if (!name) continue;
      const fut = x.ci >= n;
      hl.ev.push({ t: B[x.ci].t, on: 'st', w, kind: 'pat', short: name.split('(')[0].split(' —')[0], txt: `${WN[w]} ${name} ${fut ? '예상' : '형성'} — ${up ? '바닥' : '봉우리'} ${vs.map(fmt).join(' → ')} (${up ? '골든' : '데드'}크로스 ${kst(B[x.ci].t)})` });
    }
  }
  /* 이평 변곡패턴(책 3장): 캔들 쌍바닥 → 5이평, 5이평 쌍바닥 → 20이평, 10이평 쌍바닥 → 60이평 기울기 전환 */
  const NEXT = { '5': '20', '10': '60' };
  for (const p of Object.keys(MAV)) { const v = MAV[p]; const ext = []; for (let i = Math.max(2, n - 60); i < N - 1; i++) { if (v[i] == null || v[i - 1] == null || v[i + 1] == null) continue; if (v[i] < v[i - 1] && v[i] <= v[i + 1]) ext.push({ type: 'b', i, v: v[i] }); if (v[i] > v[i - 1] && v[i] >= v[i + 1]) ext.push({ type: 'p', i, v: v[i] }); }
    for (let j = 2; j < ext.length; j++) { const a = ext[j - 2], b = ext[j]; if (a.type !== b.type || b.i < n - back) continue; const up = b.type === 'b'; if (up ? b.v < a.v : b.v > a.v) continue;
      hl.ev.push({ t: B[b.i].t, on: 'price', p, kind: 'pat', short: `${p}이평 ${up ? '쌍바닥' : '쌍봉'}`, txt: `${p}이평 ${up ? '쌍바닥(저점 상승)' : '쌍봉(고점 하락)'} ${b.i >= n ? '예상' : '형성'} ${fmt(a.v)} → ${fmt(b.v)}${NEXT[p] ? ` → ${NEXT[p]}이평 기울기 ${up ? '상승' : '하락'} 전환 근거` : ''}` }); }
  }
  if (hl.note === undefined) delete hl.note;
  return hl;
}

const file = process.argv[2];
if (!file) { console.error('사용: node tools/hl.js <json>'); process.exit(1); }
const J = JSON.parse(fs.readFileSync(file, 'utf8'));
const report = (name, hl) => { console.log(`\n[${name}]`); if (!hl) { console.log('  경로 없음 — hl 생략'); return; } const P = hl.ev.filter(e => e.kind === 'pat'); console.log('  [파동 패턴]'); (P.length ? P : [{ t: 0, txt: '형성 중·예상 패턴 없음' }]).forEach(e => console.log(`   ${e.t ? kst(e.t) + ' KST  ' : ''}${e.txt}`)); console.log('  [참고: 크로스·돌아섬·이평 전환]'); hl.ev.filter(e => e.kind !== 'pat').sort((a, b) => a.t - b.t).forEach(e => console.log(`   ${kst(e.t)} KST  ${e.txt}`)); const end = hl.st.map(s => `${s.w} K ${s.k.at(-1)?.[1]} / D ${s.d.at(-1)?.[1]}`).join(' · '); console.log('  경로 끝: ' + end); };
if (Array.isArray(J.tfs)) {
  for (const t of J.tfs) { const h = project(t); if (h) t.hl = h; report(t.name || t.tf, h); }
  if (J.final && J.final.tf) {
    const ft = J.tfs.find(t => t.tf === J.final.tf);
    if (ft && J.final.path && J.final.path.length > 1) { const h = project({ ...ft, path: J.final.path, hl: J.final.hl, hlOpt: J.final.hlOpt || ft.hlOpt }); if (h) J.final.hl = h; report('최종 결론 ' + (ft.name || ft.tf), h); }
  }
}
if (J.chart) { const h = project(J.chart); if (h) J.chart.hl = h; report('브리핑 차트 ' + (J.chart.name || J.chart.tf), h); }
fs.writeFileSync(file, JSON.stringify(J));
