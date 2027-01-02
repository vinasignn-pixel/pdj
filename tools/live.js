/* 지금 유효한 셋업 한 목록을 출력한다. 홈페이지 맨 위 카드와 같은 계산(live-setups.js). 채팅·알림·분석에서 셋업을 말하기 전에 돌려 이 숫자를 그대로 쓴다.
   NODE_USE_ENV_PROXY=1 node tools/live.js [--done] */
const fs = require('fs'), path = require('path'), L = require('../live-setups.js'), S = require('./score.js'), AN = path.join(__dirname, '../data/analysis'), rd = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const load = () => L.gather(rd(path.join(AN, rd(path.join(AN, 'index.json'))[0].file)), rd(path.join(AN, '../briefing.json')), rd(path.join(AN, 'extra-setups.json')));
async function now(t = Date.now()) { const all = load(), mv = S.mainView(), M = await S.bars(Math.floor(Math.min(...all.map(x => x.T), mv ? Date.parse(mv.since) : Infinity) / 6e4) * 6e4); return { ...L.pick(all, M, mv, t), mv }; }
module.exports = { load, now };
if (require.main === module) now().then(r => {
  const f = s => `${s.L ? '롱' : '숏'} 진입 ${s.entry} 손절 ${s.sl} 익절 ${s.tp1}/${s.tp2} [${s.st}${s.why ? ' ' + s.why : ''}${s.st === '계획' ? ` ${s.after.px} ${s.after.side}` : ''}${s.t ? ' ' + S.kst(s.t) : ''}] ${s.name} (${s.src})`;
  console.log(`현재가 ${r.px} · 메인 관점 ${r.mv ? r.mv.dir + ' 폐기 ' + r.mv.invalid : '없음'}${r.broken ? ' · 폐기됨 ' + S.kst(r.broken) : ''}`); r.live.forEach((s, i) => console.log((i ? '   ' : '먼저 볼 자리 → ') + f(s))); if (!r.live.some(s => s.st !== '계획')) console.log('지금 기다릴 자리 없음'); if (process.argv.includes('--done')) { console.log('끝난 것'); r.done.forEach(s => console.log('   ' + f(s))); }
}).catch(e => { console.error('실패:', e.message); process.exit(1); });
