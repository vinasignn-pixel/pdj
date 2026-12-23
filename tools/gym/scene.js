/* 과거 장면 연습: 시험 기간의 임의 시각에서 멈춘 차트를 날짜·가격을 가린 채 보여 주고, 계획을 받은 뒤에만 다음 봉으로 채점한다.
   node scene.js make <폴더> <개수> <씨앗>   장면 만들기 (비밀 열쇠는 폴더/key.json)
   node scene.js show <폴더> <번호...>        그 시각까지의 11단계 요약
   node scene.js grade <폴더> <계획.json>     채점. 계획 = [{id,dir:"롱|숏|관망",entry:숫자|"시장가",sl,tp,why}] */
const fs = require('fs'), path = require('path');
const C = require('./core.js'); const { W } = C;
const [cmd, dir, ...rest] = process.argv.slice(2);
const DAY = 864e5, SHIFT = 42 * DAY; /* 1W·3D·2D 봉 경계가 모두 맞는 최소 간격 */
const FILL = 3 * DAY, LIFE = 14 * DAY, KEEP = 380;
const pub = n => path.join(dir, `scene-${String(n).padStart(2, '0')}.json`);
const obj = a => ({ t: a[0], o: a[1], h: a[2], l: a[3], c: a[4], v: a[5] });
function resampleAll(b5, tf) { const ms = W.MS[tf]; if (tf !== 'W') return W.resample(b5, ms); const o = 4 * DAY; return W.resample(b5.map(x => ({ ...x, t: x.t - o })), ms).map(x => ({ ...x, t: x.t + o })); }

function make(count, seed) {
  const b5 = C.load(); let s = seed; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  fs.mkdirSync(dir, { recursive: true }); const key = [], [a, z] = C.PERIOD.exam, used = [];
  while (key.length < count) {
    const T = Math.floor((a + rnd() * (z - a - 20 * DAY)) / 216e5) * 216e5; if (used.some(u => Math.abs(u - T) < 20 * DAY)) continue;
    const i = C.idx5(b5, T); if (b5[i].t !== T || b5[i + 4032].t !== T + LIFE) continue; /* 시세가 빠진 구간은 뺀다 */
    used.push(T); const f = 50000 / b5[i - 1].c * (0.6 + 0.9 * rnd()), sh = Math.round((1.9e12 - T) / SHIFT) * SHIFT + Math.floor(rnd() * 12) * SHIFT;
    const past = b5.slice(0, i), q = x => [x.t + sh, ...[x.o, x.h, x.l, x.c].map(p => Math.round(p * f)), Math.round(x.v * 10) / 10];
    const n = key.length + 1, tf = {}; for (const t of C.LADDER) tf[t] = resampleAll(past, t).slice(-KEEP).map(q);
    fs.writeFileSync(pub(n), JSON.stringify({ id: n, T: T + sh, tf, next: W.resample(b5.slice(i, i + 4032), 6e5).map(q) }));
    key.push({ id: n, T, iso: new Date(T).toISOString(), f, sh });
  }
  fs.writeFileSync(path.join(dir, 'key.json'), JSON.stringify(key, null, 1)); console.log('장면', count);
}
function show(n) {
  const s = JSON.parse(fs.readFileSync(pub(n))), M = {}; for (const t of C.LADDER) { const A = W.analyzeTF(s.tf[t].map(obj), t); if (A) M[t] = A; }
  const px = M['10'].c[M['10'].n - 1], P = p => ((p / px - 1) * 100).toFixed(1);
  console.log(`\n### 장면 ${n} 가격 ${px} | ${W.tfLink(M).head}`);
  for (const t of C.LADDER) {
    const A = M[t]; if (!A) { console.log(W.NAME[t], '봉 부족'); continue; } const i = A.n - 1, st = w => `${A.st[w].k[i].toFixed(0)}/${A.st[w].d[i].toFixed(0)}`;
    const seq = w => [true, false].map(L => (L ? '저' : '고') + W.waveState(A, w, i, L).base.map(x => x.ext.toFixed(0) + (x.open ? '*' : '')).join('>')).join(' ');
    console.log(W.NAME[t].padEnd(3), `이평% ${[5, 10, 20, 60, 120, 240].map(p => isFinite(A.ma[p][i]) ? P(A.ma[p][i]) : '-').join(' ')} | 대${st('big')} ${seq('big')} | 중${st('mid')} ${seq('mid')} | 소${st('small')}`);
  }
  for (const [t, k] of [['D', 10], ['240', 12]]) console.log(W.NAME[t], '고저종:', s.tf[t].slice(-k).map(b => `${b[2]}/${b[3]}/${b[4]}`).join(' '));
}
function gradeOne(s, p) {
  if (p.dir === '관망') return { out: '관망', R: 0 };
  const L = p.dir === '롱', S = L ? 1 : -1, b = s.next; let i = 0, e;
  if (p.entry === '시장가') e = b[0][1];
  else { e = p.entry; const st = b[0][1]; if (L ? st <= e : st >= e) e = st; else { for (i = 0; i < b.length && b[i][0] < s.T + FILL; i++) { if (L ? b[i][2] >= p.tp : b[i][3] <= p.tp) return { out: '미체결', R: 0 }; if (L ? b[i][3] <= e : b[i][2] >= e) break; } if (i >= b.length || b[i][0] >= s.T + FILL) return { out: '미체결', R: 0 }; } }
  const risk = S * (e - p.sl); if (!(risk > 0) || !(S * (p.tp - e) > 0)) throw new Error(`장면 ${s.id}: 손절·목표 방향 오류`);
  const fee = C.COST * e / risk, i0 = i, limit = p.entry !== '시장가';
  for (; i < b.length; i++) { const x = b[i]; if (L ? x[3] <= p.sl : x[2] >= p.sl) return { out: '손절', R: -1 - fee, e, t: x[0] }; if (!(limit && i === i0) && (L ? x[2] >= p.tp : x[3] <= p.tp)) return { out: '익절', R: S * (p.tp - e) / risk - fee, e, t: x[0] }; }
  return { out: '기한', R: S * (b[b.length - 1][4] - e) / risk - fee, e, t: b[b.length - 1][0] };
}
if (require.main === module) {
  if (cmd === 'make') make(+rest[0], +rest[1] || 1);
  else if (cmd === 'show') rest.forEach(show);
  else if (cmd === 'grade') {
    const plans = JSON.parse(fs.readFileSync(rest[0])), res = plans.map(p => ({ ...p, ...gradeOne(JSON.parse(fs.readFileSync(pub(p.id))), p) }));
    for (const r of res) { const s = JSON.parse(fs.readFileSync(pub(r.id))), hi = Math.max(...s.next.map(x => x[2])), lo = Math.min(...s.next.map(x => x[3])); console.log(r.id, r.dir, r.entry ?? '', r.out, r.R.toFixed(2), `| 14일 고 ${hi} 저 ${lo} 끝 ${s.next.at(-1)[4]}`); }
    const f = res.filter(r => !['관망', '미체결'].includes(r.out)); console.log(`체결 ${f.length}/${res.length} · 합 ${f.reduce((a, r) => a + r.R, 0).toFixed(2)}R`); fs.writeFileSync(rest[0].replace(/\.json$/, '-result.json'), JSON.stringify(res, null, 1));
  }
}
module.exports = { gradeOne };
