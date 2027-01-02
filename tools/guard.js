/* 셋업 점검(2026-12-31, 30일 48,902 숏이 정식 규칙 U4를 어긴 채 나간 뒤 추가). 롱·숏에 똑같이 적용한다.
   쓰는 법:  NODE_USE_ENV_PROXY=1 node tools/guard.js data/analysis/<파일>.json | data/briefing.json    저장 전 셋업 문구 점검
             NODE_USE_ENV_PROXY=1 node tools/guard.js --at 숏 2026-12-30T14:50Z                          신호 시각에 들어가도 되는지(체결 기록 전)
             node tools/guard.js --text <파일...>                                                       시세 없이 문구만
   막음(종료 코드 1): U4. 10분 신호로 들어가는 셋업은 '1H 대파동이 매매 방향'이 필수 조건이어야 한다. '1H 중파동 또는 대파동'은 안 된다.
   막음: 결론 방향(final.dir, 브리핑은 view 첫머리)이 롱·숏이 아니면 막는다(사용자 결정 2027-01-02 '관점 필수'). 최근 5번 중 관점이 나온 횟수도 보여 준다.
   막음: 파동 위치(final.count, 브리핑은 count)가 없거나 1·2·3파, 틀리는 가격, 2파의 몇 번째·모양이 빠지면 막는다(사용자 지시 2027-01-02, ANALYSIS.md 3-0-2).
   막음: 말하는 방식(ANALYSIS.md). '확신도 낮음' 문구, '관점 폐기' 문장 없음, 손절 라인과 1순위 셋업 손절 불일치.
   막음: 결론 첫 문장이 '할 일: …(가격)'이 아니거나, 결론에 양쪽을 다 말하는 문장이 있을 때(사용자 지시 2027-01-03).
   막음: 30분 이평 타점·손절 간격(사용자 결정 2027-01-03, ANALYSIS.md 3-2, tools/entry.js). 새 셋업은 swing(직전 1H 고점·저점)에서 1H 평균폭 절반 이상 띄운 sl 이어야 하고, 메인 방향에 ma 셋업이 하나 있어야 한다.
   경고: B5(4H 중파동 반대 패턴 성립 = 4H 대파동 힘의 소멸), B6(2D 중파동이 반대이고 20이평 미도달). 과거 시험에서 피한다고 나아지지 않아 막지 않고, 셋업에 값으로 적게 한다. */
const F0 = require('./force.js'), fs = require('fs'), W = require('../wet-engine.js'), H = 36e5;
const isL = s => /^롱/.test(s.dir);
/* 문구 점검: null = 통과 또는 해당 없음 */
function text(s) {
  const t = [s.trigger, s.entry].filter(x => typeof x === 'string').join(' '), L = isL(s);
  if (/진행 중\)/.test(s.name || '') || !/10분/.test(t)) return null;
  if (s.early) return /1H[^.]*대파동[^.]*(두 번째|세 번째)[^.]*확정 전/.test(t) ? null : "선진입 셋업은 trigger 에 '1H 대파동 두 번째 바닥(봉우리) 확정 전'과 근거 값을 적어야 합니다";
  if (/1H 중파동\s*(또는|이나|나|혹은|\/)\s*(1H )?대파동|1H 대파동\s*(또는|이나|나|혹은|\/)\s*(1H )?중파동|1H 중[·/]대파동 중/.test(t)) return "'1H 중파동 또는 대파동'은 1H 대파동이 반대여도 통과됩니다";
  const m = [...t.matchAll(/1H(?:[·, ]+\d+H)*\s*대파동[^.]{0,30}?%D\s*(위|아래)/g)].map(x => x[1]);
  if (!m.length) return '1H 대파동 방향 조건이 없습니다';
  return m.includes(L ? '위' : '아래') ? null : '1H 대파동 조건이 매매 방향과 반대입니다';
}
async function kl(iv, end, n) { const r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=${iv}&limit=${n}&endTime=${end - 1}`); if (!r.ok) throw new Error('HTTP ' + r.status); return (await r.json()).map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] })); }
/* 그 시각까지 마감된 봉의 값 */
async function forces(T) {
  const [h, d] = await Promise.all([kl('1h', T, 1000), kl('1d', T, 1000)]), px = h[h.length - 1].c, o = { px };
  for (const [tf, b] of [['60', h], ['240', h], ['2D', d]]) o[tf] = W.analyzeTF(W.resample(b, W.MS[tf]).filter(x => x.t + W.MS[tf] <= T), tf);
  return o;
}
function judge(F, L) {
  const s = L ? 1 : -1, r = { block: [], warn: [] }, v = (tf, w) => { const A = F[tf], i = A.n - 1; return [A.st[w].k[i], A.st[w].d[i]]; }, f = ([k, d]) => k.toFixed(1) + '/' + d.toFixed(1), no = ([k, d]) => (k - d) * s <= 0;
  const b1 = v('60', 'big'), m1 = v('60', 'mid'), b4 = v('240', 'big'), m4 = v('240', 'mid'), m2 = v('2D', 'mid'), ma = F['2D'].ma[20][F['2D'].n - 1];
  r.gate = F0.gateAt(F['60'], F['240'], Infinity, L);
  r.val = `1H 대 ${f(b1)} 중 ${f(m1)} · 4H 대 ${f(b4)} 중 ${f(m4)} · 2D 중 ${f(m2)}, 2D 20이평 ${Math.round(ma)}`;
  if (no(b1)) r.block.push(`U4: 1H 대파동 ${f(b1)}이 매매 방향과 반대`);
  const q = W.waveState(F['240'], 'mid', F['240'].n - 1, !L); if (q.n >= 2 && !q.open && q.cross) r.warn.push(`B5: 4H 중파동 ${L ? '쌍봉' : '쌍바닥'}(${q.base.slice(-2).map(x => x.ext.toFixed(1)).join(' → ')})이 성립`);
  if (no(m2) && (ma - F.px) * s < 0) r.warn.push(`B6: 2D 중파동 ${f(m2)}이 반대이고 20이평 ${Math.round(ma)} 미도달`);
  return r;
}
module.exports = { text, forces, judge };
if (require.main === module) (async () => {
  const a = process.argv.slice(2); let bad = 0;
  if (a[0] === '--at') {
    const T = Date.parse(a[2]); if (!/^(롱|숏)$/.test(a[1]) || !isFinite(T)) throw new Error('--at 롱|숏 시각(UTC)');
    const j = judge(await forces(T), a[1] === '롱'); if (j.gate) j.block.push('큰 차트 반대(준비): ' + j.gate); bad = j.block.length;
    console.log(`${a[1]} ${a[2]} 직전 마감 값: ${j.val}\n${bad ? '[진입 금지] ' + j.block.join(' · ') : '[U4 통과]'}${j.warn.length ? '\n[맞서는 힘] ' + j.warn.join('\n[맞서는 힘] ') : ''}`);
  } else {
    const only = a[0] === '--text'; if (only) a.shift(); if (!a.length) throw new Error('파일을 적으십시오');
    for (const file of a) {
      const j = JSON.parse(fs.readFileSync(file, 'utf8')), list = j.setups || j.plans || [], F = only ? null : await forces(Date.parse(j.asOf || j.createdAt || j.updatedAt));
      list.forEach((s, i) => { const x = text(s), g = F && !/진행 중\)/.test(s.name || '') ? judge(F, isL(s)) : null; if (x) bad++;
        /* 큰 차트 반대(1H 대파동 반대 + 4H 중파동 또는 1H 이평 기울기 반대)면 '준비'로만 적어야 한다(2027-01-03) */
        const gt = g && g.gate && s.early && /10분/.test(String(s.trigger)) && !(/준비/.test(String(s.trigger)) && new RegExp('1H 대파동이 %D ' + (isL(s) ? '위' : '아래') + '로 마감').test(String(s.trigger)));
        if (gt) { bad++; console.log(`[막음] ${file} #${i + 1} ${s.name}: 큰 차트 반대(${g.gate}). trigger 에 '준비'와 '1H 대파동이 %D ${isL(s) ? '위' : '아래'}로 마감한 뒤에만'을 적으십시오`); }
        if (x) console.log(`[막음] ${file} #${i + 1} ${s.name}: ${x} (U4)`);
        else if (!only) console.log(`[통과] #${i + 1} ${s.name}`);
        if (g) for (const w of [...g.block.map(y => y + (s.early ? ' (선진입이라 막지 않음, 확정 전이라는 뜻. 값만 적음)' : s.limit ? ' (되돌림 지정가라 막지 않음, 값만 적음)' : ' → 지금은 진입 불가, 돌아선 뒤에만')), ...g.warn]) console.log(`   맞서는 힘 ${w}`); });
      const ct = j.final ? j.final.count : j.count, cb = !Array.isArray(ct) || !ct.length ? '칸이 없습니다' : ct.some(x => !x.tf || !/상승|하락/.test(x.dir) || ![1, 2, 3].includes(x.wave) || !isFinite(x.wrong) || typeof x.wrong !== 'number') ? 'tf·방향·1~3파·틀리는 가격(숫자) 중 빠진 것이 있습니다' : ct.some(x => x.wave === 2 && (!x.leg || !x.shape)) ? '2파의 몇 번째(leg)와 모양(shape)이 빠졌습니다' : ''; if (cb) { bad++; console.log(`[막음] ${file} 파동 위치: ${cb} (ANALYSIS.md 3-0-2)`); }
      const pub = JSON.stringify(j, (k, x) => k === 'conf' ? undefined : x), say = (j.final ? j.final.text : j.invalid) || ''; // 말하는 방식(사용자 지시 2027-01-02)
      if (/확신도[^.'"]{0,15}낮/.test(pub) || list.some(s => /^낮음/.test(s.prob || '')) || /^낮음/.test(j.confidence || '')) { bad++; console.log(`[막음] ${file} 말투: '확신도 낮음' 대신 손절 라인과 맞은 조건 수를 씁니다(등급은 conf 에만)`); }
      if (!/관점\s*폐기/.test(say)) { bad++; console.log(`[막음] ${file} 말투: '손절 라인 ○○을 넘으면 관점 폐기' 문장이 없습니다`); }
      if (Date.parse(j.createdAt || j.updatedAt || j.asOf) >= Date.parse('2027-01-02T16:30:00Z')) { /* 할 일 하나(사용자 지시 2027-01-03 01:20) */
        const act = String((j.final ? j.final.text : j.headline) || ''), both = [act, j.view, j.final ? '' : j.invalid].join(' ').match(/[^.]{0,30}(수도 있|않을 수 있|할 수 있|될 수 있|가능성)[^.]{0,15}/);
        if (!/^할 일:[^.]*\d{2},?\d{3}/.test(act)) { bad++; console.log(`[막음] ${file} 말투: 결론 첫 문장은 '할 일: …'로 시작하고 가격이 있어야 합니다`); }
        if (both) { bad++; console.log(`[막음] ${file} 말투: 양쪽을 다 말하는 문장 '${both[0].trim()}'. 할 일과 틀리는 가격으로 바꾸십시오`); }
      }
      if (j.final) { const top = list.find(s => s.dir === j.final.dir); if (!top || +top.sl !== +j.final.invalid) { bad++; console.log(`[막음] ${file} 손절 라인 ${j.final.invalid} 이 1순위 ${j.final.dir} 셋업 손절 ${top && top.sl} 과 다릅니다`); } }
      /* 메인 관점 하나(사용자 결정 2027-01-03): 방향·폐기 가격이 main-view.json 과 같고, 반대 셋업은 폐기 가격 뒤의 계획만, 같은 가격대에 롱·숏을 함께 내지 않는다 */
      const SC = require('./score.js'), mv = SC.mainView();
      if (mv && Date.parse(j.createdAt || j.updatedAt || j.asOf) >= Date.parse(mv.since)) {
        const dv = String((j.final ? j.final.dir : j.view) || '').slice(0, 1) === '롱' ? '롱' : '숏', say2 = m => { bad++; console.log(`[막음] ${file} 메인 관점: ${m}`); };
        if (dv !== mv.dir) say2(`결론 ${dv}이 메인 관점 ${mv.dir}과 다릅니다. 폐기 가격 ${mv.invalid}을 넘었거나 기준 차트의 힘이 바뀌었을 때만 main-view.json 을 이유와 함께 고치십시오`);
        if (j.final && +j.final.invalid !== +mv.invalid) say2(`폐기 가격 ${j.final.invalid}이 main-view.json 의 ${mv.invalid}과 다릅니다`);
        const zn = s => { const z = s.lv && Array.isArray(s.lv.entry) ? s.lv.entry : (String(s.zone || s.entry || '').match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => +x.replace(/,/g, '')); return z.length ? [Math.min(...z), Math.max(...z)] : null; }, af = s => SC.afterOf(s);
        for (const s of list) { if (/진행 중\)/.test(s.name || '')) continue; if (!SC.fits(mv, isL(s), af(s))) say2(`'${s.name}'은 반대 방향인데 폐기 가격 ${mv.invalid} 뒤의 계획이 아닙니다(after 를 넣거나 빼십시오)`); }
        const lv = list.filter(s => !/진행 중\)/.test(s.name || '')); for (const a1 of lv.filter(isL)) for (const b1 of lv.filter(s => !isL(s))) { const p = zn(a1), q = zn(b1); if (p && q && p[0] <= q[1] && q[0] <= p[1] && !af(a1) && !af(b1)) say2(`'${a1.name}'과 '${b1.name}'이 같은 가격대입니다`); }
      }
      if (F && Date.parse(j.createdAt || j.updatedAt) >= Date.parse('2027-01-02T16:30:00Z')) { /* 30분 이평 타점·손절 간격 */
        const E = require('./entry.js'), T0 = Date.parse(j.asOf || j.createdAt || j.updatedAt), L0 = /^롱/.test(String(j.final ? j.final.dir : j.view)), lv = await E.levels(T0, L0), say3 = m => { bad++; console.log(`[막음] ${file} ${m}`); };
        const self = Date.parse(j.createdAt || j.updatedAt), old = SC.collect().filter(x => x.T < self - 6e4), live = list.filter(s => !/진행 중\)/.test(s.name || '')), slOf = s => s.lv && s.lv.sl ? +s.lv.sl : +String(s.sl).replace(/,/g, '').match(/\d+(\.\d+)?/)[0];
        for (const s of live) { const L = isL(s), sl = slOf(s); if (s.limit || old.some(x => x.L === L && +x.sl === sl)) continue; /* 이미 안내한 손절은 옮기지 않는다. limit 은 pullback.js 가 1 ATR 띄움 */
          if (!isFinite(s.swing)) say3(`'${s.name}': swing(손절 기준이 된 직전 1H 고점·저점 숫자)이 없습니다`);
          else if ((L ? s.swing - sl : sl - s.swing) < E.GAP * lv.atr1H - 2) say3(`'${s.name}': 손절 ${sl}이 직전 고점·저점 ${s.swing}에서 ${Math.round(Math.abs(sl - s.swing))}만 떨어졌습니다. 1H 평균폭 절반 ${Math.round(E.GAP * lv.atr1H)} 이상 띄우십시오`);
          const nz = z => (String(z || '').match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => +x.replace(/,/g, '')), e0 = s.lv ? (L ? Math.max(...s.lv.entry) : Math.min(...s.lv.entry)) : +s.entry, t1 = s.lv ? +s.lv.tp1 : nz(s.tp1)[0], t2 = s.lv ? +s.lv.tp2 : nz(s.tp2)[0], rt = (t1 - e0) / (t2 - e0);
          if (self >= Date.parse('2027-01-02T16:20:00Z') && !(Math.abs(rt - E.TP1) <= .05)) say3(`'${s.name}': 1차 익절 ${t1}이 목표 ${t2}까지 거리의 ${Math.round(rt * 100)}%입니다. 70%(${Math.round(e0 + E.TP1 * (t2 - e0))})에 두십시오`); }
        const mine = live.filter(s => isL(s) === L0 && s.ma);
        if (lv.list.length && !mine.length && !(j.noMa && j.noMa.length > 10)) say3("30분 이평 타점(ma) 셋업이 없습니다. tools/entry.js 를 돌려 넣거나, 손익비 1 이상인 자리가 없으면 noMa 에 이유를 적으십시오");
        for (const s of mine) { const m = s.ma; if (![10, 20, 40, 60, 120].includes(m.p) || !isFinite(m.px) || !m.reach || !isFinite(m.reach.h24) || !m.fib) say3(`'${s.name}': ma 에 p·px·reach{h3,h6,h24}·fib 가 모두 있어야 합니다`);
          const x = lv.list.find(y => y.p === m.p); if (x && Math.abs(x.px - m.px) > .5 * lv.atr1H) say3(`'${s.name}': 30분 ${m.p}이평은 ${x.px}인데 ${m.px}로 적혀 있습니다`);
          const why = judge(F, L0).gate; if (why && !/준비/.test(s.name + s.trigger)) say3(`'${s.name}': 큰 차트 반대(${why})라 '준비'로만 냅니다`); }
      }
      const v = j.final ? j.final.dir : j.view; if (!/^(롱|숏)/.test(v || '')) { bad++; console.log(`[막음] ${file} 결론 '${String(v).slice(0, 20)}': 롱 또는 숏 관점이 있어야 합니다(관점 필수)`); }
      if (F) console.log('   값: ' + judge(F, true).val);
    }
    try { const q = JSON.parse(fs.readFileSync(require('path').join(__dirname, '../data/analysis/index.json'), 'utf8')).slice(0, 5); console.log(`최근 분석 ${q.length}번 중 관점 ${q.filter(x => /^(롱|숏)/.test(x.dir || '')).length}번(최소 4번)`); } catch (e) {}
    console.log(bad ? `막힌 항목 ${bad}개. 고친 뒤 다시 돌리십시오` : '막힌 셋업 없음');
  }
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('점검 실패:', e.message); process.exit(2); });
