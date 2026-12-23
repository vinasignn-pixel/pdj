/* 과거 차트 연습장 공용 모듈: 시세 읽기, TF 합성, 신호 찾기, 채점.
   원칙 1) 신호는 '그 시각까지 마감된 봉'만 보고 낸다. 2) 진입은 신호 봉이 마감된 뒤 첫 5분봉 시가.
   3) 같은 5분봉에서 손절·목표가 모두 닿으면 손절로 친다. 4) 점수 R은 수수료·슬리피지(왕복 0.11%)를 뺀 값. */
const fs = require('fs');
const path = require('path');
const W = require('../../wet-engine.js');
globalThis.window = globalThis;
require('../../wet-stats.js');

const COST = 0.0011;
const M5 = 3e5;
const DATA = process.env.GYM_DATA || path.join(__dirname, '.cache', 'btc5m.bin');
/* 기간: 지금 셋업은 2023-11-15 ~ 2026-12-18 성적을 보고 골랐다. 그래서 그 앞은 셋업이 한 번도 보지 못한 '시험 기간',
   그 뒤는 앞으로 쌓이는 '실전 기간'이다. */
const T = s => Date.parse(s + 'T00:00:00Z');
const PERIOD = { exam: [T('2018-07-01'), T('2023-11-15')], practice: [T('2023-11-15'), T('2026-12-18')], live: [T('2026-12-18'), Infinity] };
const periodOf = t => Object.keys(PERIOD).find(p => t >= PERIOD[p][0] && t < PERIOD[p][1]) || null;
const LADDER = ['W', '3D', '2D', 'D', '720', '360', '240', '120', '60', '30', '10'];

function load(file = DATA) {
  const b = fs.readFileSync(file), F = new Float64Array(b.buffer, b.byteOffset, b.length / 8), n = F.length / 6;
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = { t: F[i * 6], o: F[i * 6 + 1], h: F[i * 6 + 2], l: F[i * 6 + 3], c: F[i * 6 + 4], v: F[i * 6 + 5] };
  return out;
}
/* 5분봉 → TF. 주봉은 월요일 시작(거래소와 같음). 아직 안 끝난 마지막 봉은 버린다 */
function frame(b5, tf) {
  const ms = W.MS[tf];
  let r;
  if (tf === '5') r = b5.slice();
  else if (tf === 'W') { const off = 4 * 864e5; r = W.resample(b5.map(x => ({ ...x, t: x.t - off })), ms).map(x => ({ ...x, t: x.t + off })); }
  else r = W.resample(b5, ms);
  const end = b5[b5.length - 1].t + M5;
  while (r.length && r[r.length - 1].t + ms > end) r.pop();
  return r;
}
function frames(b5, tfs) { const M = {}; for (const tf of tfs) M[tf] = W.analyzeTF(frame(b5, tf), tf); return M; }
/* 시각 T에 마감된 봉까지만 보이는 창 */
function windowAt(M, T, tfs = Object.keys(M)) {
  const o = {};
  for (const tf of tfs) { const A = M[tf]; if (!A) continue; const j = W.lcIdx(A, T, W.MS[tf]); if (j >= 80) o[tf] = W.view(A, j); }
  return o;
}
const idx5 = (b5, t) => { let lo = 0, hi = b5.length - 1, r = b5.length; while (lo <= hi) { const m = (lo + hi) >> 1; if (b5[m].t >= t) { r = m; hi = m - 1; } else lo = m + 1; } return r; };

/* 채점. s = {T, long, sl, tp, life(ms)}; opt.half: 1R에서 절반 익절 뒤 본절, opt.exitT: 그 시각 시가에 정리 */
function score(b5, s, opt = {}) {
  const i0 = idx5(b5, s.T); if (i0 >= b5.length) return null;
  const L = s.long, e = b5[i0].o, S = L ? 1 : -1;
  if (L ? e <= s.sl || e >= s.tp : e >= s.sl || e <= s.tp) return { out: 'skip' }; /* 시작가가 이미 손절·목표 너머 */
  const risk = Math.abs(e - s.sl), fee = COST * e / risk, one = e + S * risk;
  const endT = Math.min(s.T + s.life, opt.exitT || Infinity);
  let half = false, mfe = 0, mae = 0, i;
  const fin = (out, px, t) => { const r = S * (px - e) / risk; return { out, R: (half ? 0.5 + 0.5 * r : r) - fee, entry: e, risk, rr: Math.abs(s.tp - e) / risk, t0: b5[i0].t, t1: t, mfe, mae }; };
  for (i = i0; i < b5.length && b5[i].t < endT; i++) {
    const b = b5[i], stop = half ? e : s.sl;
    mae = Math.min(mae, S * ((L ? b.l : b.h) - e) / risk);
    if (L ? b.l <= stop : b.h >= stop) return fin(half ? 'be' : 'sl', L ? Math.min(stop, b.o) : Math.max(stop, b.o), b.t);
    mfe = Math.max(mfe, S * ((L ? b.h : b.l) - e) / risk);
    if (L ? b.h >= s.tp : b.l <= s.tp) return fin('tp', s.tp, b.t);
    if (opt.half && !half && (L ? b.h >= one : b.l <= one)) half = true;
  }
  if (i >= b5.length) return { out: 'open' };
  return fin(opt.exitT && endT === opt.exitT ? 'exit' : 'time', b5[i].o, b5[i].t);
}

const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
function summary(list) {
  const x = list.slice().sort((a, b) => a.t0 - b.t0), n = x.length; if (!n) return { n: 0 };
  let eq = 0, pk = 0, dd = 0; for (const o of x) { eq += o.R; pk = Math.max(pk, eq); dd = Math.min(dd, eq - pk); }
  const w = x.filter(o => o.R > 0), gl = -x.filter(o => o.R <= 0).reduce((s, o) => s + o.R, 0);
  const [lo, hi] = ci(x);
  return { n, win: w.length / n, avg: eq / n, sum: eq, dd, pf: gl ? w.reduce((s, o) => s + o.R, 0) / gl : null, lo, hi };
}
/* 같은 달 거래는 서로 닮아 있어서 달 단위로 묶어 재추출한다(신뢰 구간 90%) */
function ci(x, f = o => o.R, B = 1000) {
  const g = {}; for (const o of x) (g[new Date(o.t0).toISOString().slice(0, 7)] ??= []).push(f(o));
  const G = Object.values(g).map(a => [a.reduce((p, q) => p + q, 0), a.length]); let s = 12345;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const r = []; for (let b = 0; b < B; b++) { let a = 0, n = 0; for (let k = 0; k < G.length; k++) { const q = G[Math.floor(rnd() * G.length)]; a += q[0]; n += q[1]; } r.push(a / n); }
  r.sort((a, b) => a - b); return [r[Math.floor(B * 0.05)], r[Math.floor(B * 0.95)]];
}
module.exports = { W, COST, M5, DATA, PERIOD, periodOf, LADDER, load, frame, frames, windowAt, idx5, score, summary, ci, mean };
