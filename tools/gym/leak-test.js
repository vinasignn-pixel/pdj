/* 미래 새는지 검사: 데이터를 임의 시각에서 잘라 다시 계산해도 그 시각의 신호가 똑같아야 한다 */
const C = require('./core.js'); const { W } = C; const { features } = require('./features.js');
const b5 = C.load().slice(-400 * 288), tfs = C.LADDER;
const sig = (M, tf, i) => JSON.stringify([...W.detectAt(M, tf, i), ...W.formAt(M, tf, i)].map(s => [s.id, s.T, s.entry, s.sl, s.tp, features(M, s, tfs)]));
const Full = C.frames(b5, tfs); let n = 0, hit = 0, bad = 0, s = 7;
const cands = []; for (const tf of ['60', '240']) for (let i = 300; i < Full[tf].n - 5; i++) if (sig(Full, tf, i) !== '[]') cands.push([tf, i]);
for (let q = 0; q < 60; q++) {
  s = (s * 16807) % 2147483647; const [tf, i] = cands[s % cands.length], T = Full[tf].b[i].t + W.MS[tf];
  const Cut = C.frames(b5.slice(0, C.idx5(b5, T)), tfs); n++;
  const a = sig(Full, tf, i), b = sig(Cut, tf, Cut[tf].n - 1); if (a === b) hit++; else { bad++; console.log('다름', tf, new Date(T).toISOString(), a, b); }
}
console.log(`검사 ${n}건 · 일치 ${hit} · 불일치 ${bad}`); process.exit(bad ? 1 : 0);
