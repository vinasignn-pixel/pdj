/* 오후 3시 BTC 파동 예상 카드: data/briefing.json(매일 15:00 KST 갱신)을 읽어 결론 탭 맨 위에 보여준다.
   Bybit 현재가를 15초마다 받아 시나리오별로 진입 구간 도달·손절 이탈·익절 도달을 표시한다 */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = `
#wavePlan{margin-bottom:14px}
#wavePlan .wp-top{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 12px}
#wavePlan .wp-tag{font-size:12px;color:var(--ac);border:1px solid var(--ac);border-radius:999px;padding:2px 9px}
#wavePlan .wp-view{font-size:28px;font-weight:800;letter-spacing:-.5px}
#wavePlan .wp-view.up{color:var(--up)}#wavePlan .wp-view.dn{color:var(--dn)}#wavePlan .wp-view.wt{color:var(--mut)}
#wavePlan .wp-head{font-size:16px;margin:6px 0 10px;line-height:1.5}
#wavePlan table{width:100%;border-collapse:collapse;font-size:14px}
#wavePlan td{padding:7px 8px;border-top:1px solid var(--ln);vertical-align:top;line-height:1.5;text-align:left}
#wavePlan td:first-child{color:var(--mut);white-space:nowrap;width:1%}
#wavePlan .wp-plan{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:10px 0}
#wavePlan .wp-plan div{border:1px solid var(--ln);border-radius:10px;padding:8px 10px;font-size:12px;color:var(--mut)}
#wavePlan .wp-plan b{display:block;font-size:15px;color:var(--ink);margin-top:2px}
#wavePlan .wp-foot{font-size:12px;color:var(--mut);margin-top:10px;line-height:1.5}
@media(max-width:640px){#wavePlan tr{display:block;border-top:1px solid var(--ln)}#wavePlan td{display:block;border-top:0;padding:4px 2px}#wavePlan td:first-child{width:auto;padding-top:8px;font-size:12px}#wavePlan .wp-view{font-size:23px}}
#wavePlan .wp-sc{border:1px solid var(--ln);border-radius:12px;padding:10px 12px;margin:10px 0}
#wavePlan .wp-sc.L{border-left:3px solid var(--up)}#wavePlan .wp-sc.S{border-left:3px solid var(--dn)}
#wavePlan .wp-sc h3{margin:0;font-size:15px;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:baseline}
#wavePlan .wp-st{font-size:13px;font-weight:700;border-radius:999px;padding:2px 9px;background:rgba(255,255,255,.05)}
#wavePlan .wp-st.go{color:#111;background:var(--ac)}#wavePlan .wp-st.bad{color:#fff;background:var(--dn)}#wavePlan .wp-st.ok{color:#111;background:var(--up)}
#wavePlan .wp-dist{font-size:12px;color:var(--mut);margin-top:4px}
#wavePlan .wp-live{font-size:13px;color:var(--mut)}#wavePlan .wp-live b{color:var(--ink)}
#wavePlan details summary{cursor:pointer;color:var(--mut);font-size:13px;margin-top:8px}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function kst(iso) {
    try { return new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso; }
  }
  let B = null, PX = null, PXT = 0;
  const n = x => Number(x).toLocaleString('en-US', { maximumFractionDigits: 1 });
  /* 시나리오 상태: 현재가가 진입 구간·손절·익절 중 어디에 있는지 */
  function status(lv, long) {
    if (!lv || !isFinite(PX) || !lv.entry) return null;
    const [lo, hi] = lv.entry, p = PX, sl = lv.sl, tp1 = lv.tp1, tp2 = lv.tp2;
    const pct = x => ((x / p - 1) * 100).toFixed(1) + '%';
    if (long ? p <= sl : p >= sl) return { c: 'bad', t: '손절가 이탈 · 시나리오 무효', d: '' };
    if (tp2 && (long ? p >= tp2 : p <= tp2)) return { c: 'ok', t: '2차 익절가 도달', d: '' };
    if (tp1 && (long ? p >= tp1 : p <= tp1)) return { c: 'ok', t: '1차 익절가 도달 · 절반 익절·본절', d: '' };
    if (p >= lo && p <= hi) return { c: 'go', t: '진입 구간 도달 · 하위 차트 반전 신호 확인', d: `손절까지 ${pct(sl)} · 1차 익절까지 ${pct(tp1)}` };
    const toEntry = p > hi ? hi : lo;
    return { c: '', t: '진입 구간 대기', d: `진입 구간까지 ${pct(toEntry)} · 손절가 ${n(sl)}` };
  }
  function scenario(pl, i) {
    const long = /롱|long/i.test(pl.dir || '');
    const st = status(pl.lv, long);
    return `<div class="wp-sc ${long ? 'L' : 'S'}"><h3>${esc(pl.name || (i ? '대안 시나리오' : '기본 시나리오'))}${st ? `<span class="wp-st ${st.c}">${esc(st.t)}</span>` : ''}</h3>
 <div class="wp-plan"><div>방향<b>${esc(pl.dir || '')}</b></div><div>관심 구간 박스<b>${pl.lv && pl.lv.entry ? n(pl.lv.entry[0]) + ' ~ ' + n(pl.lv.entry[1]) : esc(pl.entry || '')}</b></div><div>진입 조건<b>${esc(pl.entry || '')}</b></div><div>손절<b>${esc(pl.sl || '')}</b></div><div>1차 익절<b>${esc(pl.tp1 || '')}</b></div><div>2차 익절<b>${esc(pl.tp2 || '')}</b></div><div>손익비<b>${esc(pl.rr || '')}</b></div></div>
 ${pl.trigger ? `<div class="wp-dist"><b>진입 신호</b> ${esc(pl.trigger)}</div>` : ''}${pl.invalid ? `<div class="wp-dist"><b>무효화</b> ${esc(pl.invalid)}</div>` : ''}${pl.note ? `<div class="wp-dist">${esc(pl.note)}</div>` : ''}${st && st.d ? `<div class="wp-dist">${esc(st.d)}</div>` : ''}</div>`;
  }
  async function tick() {
    if (!B || document.hidden) return;
    try {
      const j = await (await fetch('https://api.bybit.com/v5/market/tickers?category=linear&symbol=' + encodeURIComponent(B.symbol || 'BTCUSDT'))).json();
      const x = j && j.result && j.result.list && j.result.list[0];
      if (x) { PX = +x.lastPrice; PXT = Date.now(); render(B); }
    } catch (e) {}
  }
  /* 브리핑 차트(사용자 요청 2026-12-19): 기준 차트 캔들·이평·5단 스토 + 흰 화살표 예상 경로 + 하이라이터 예상 무빙.
     15초마다 다시 그리는 카드와 따로, 브리핑이 바뀔 때만 그린다(analysis-tab.js 의 AN.chart 사용) */
  let CHEL = null, CHKEY = '', CHL = [];
  function drawChart(b) {
    const c = b.chart; if (!c || !c.bars || !window.AN || !window.AN.chart) return null;
    const key = (b.updatedAt || '') + (c.bars.length) + (c.hl ? 'h' : '');
    if (!CHEL) CHEL = document.createElement('div');
    if (key !== CHKEY) {
      CHL.forEach(x => { try { x.remove(); } catch (e) {} }); CHL = []; CHEL.innerHTML = ''; CHKEY = key;
      const host = document.createElement('div'); CHEL.appendChild(host);
      if (c.hl && c.hl.note) { const p = document.createElement('p'); p.className = 'ac'; p.style.cssText = 'font-size:14px;line-height:1.7;margin:8px 0 0'; p.textContent = '하이라이터 예측: ' + c.hl.note; CHEL.appendChild(p); }
      const cap = document.createElement('p'); cap.className = 'mut'; cap.style.cssText = 'font-size:12px;margin:4px 0 0'; cap.textContent = (c.name || c.tf || '') + ' 기준 차트 · 흰 화살표 = 예상 경로 · 반투명 굵은 선 = 그 경로대로 갈 때 이평(선 색 그대로)·스토캐스틱 예상 무빙'; CHEL.appendChild(cap);
      setTimeout(() => window.AN.chart(host, c, c.path, c.hl, CHL), 0);
    }
    return CHEL;
  }
  function render(b) {
    B = b;
    const box = document.getElementById('wavePlan'); if (!box) return;
    const cls = /상승|롱/.test(b.view) ? 'up' : /하락|숏/.test(b.view) ? 'dn' : 'wt';
    const plans = Array.isArray(b.plans) && b.plans.length ? b.plans : (b.plan && b.plan.dir ? [b.plan] : []);
    const live = isFinite(PX) && PX ? `<span class="wp-live">실시간 <b>${n(PX)}</b> (${((PX / b.price - 1) * 100).toFixed(2)}% · 브리핑 이후)</span>` : '';
    const age = (Date.now() - new Date(b.updatedAt).getTime()) / 36e5;
    const stale = age > 30 ? `<p class="dn" style="font-size:13px">마지막 갱신이 ${Math.floor(age)}시간 전입니다. 오늘 브리핑이 아직 올라오지 않았어요.</p>` : '';
    const row = (k, v) => v ? `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>` : '';
    const tfRows = (b.arrangement || []).map(x => `<tr><td>${esc(x.tf)}</td><td>${esc(x.txt)}</td></tr>`).join('');
    box.innerHTML = `<div class="card">
 <div class="wp-top"><span class="wp-tag">오후 3시 파동 예상</span><span class="mut" style="font-size:13px">${esc(b.symbol || 'BTCUSDT')} · 기준 차트 ${esc(b.baseTf || '')} · 기준 시각 ${esc(b.asOfKST || kst(b.asOf || b.updatedAt))} · 기준 가격 ${esc(b.price ? Number(b.price).toLocaleString('en-US') : '')}</span></div>
 <div class="wp-view ${cls}">${esc(b.view || '')}</div>
 <div class="wp-head">${esc(b.headline || '')}</div>${live}${stale}
 <div id="wpChart"></div>
 <details><summary>브리핑을 쓸 때의 시나리오 ${plans.length}개 (기록). 지금 유효한 셋업은 맨 위 카드만 봐 주십시오</summary>${plans.map(scenario).join('')}</details>
 <table>${(b.count || []).map(x => row('파동 위치', `${x.tf} ${x.dir} ${x.wave}파${x.leg ? ' · ' + x.leg : ''}${x.shape ? ' · ' + x.shape : ''}${x.role ? ' (' + x.role + ')' : ''}. ${x.pts || ''}${x.next ? ' · ' + x.next : ''} · 틀리는 가격 ${Number(x.wrong).toLocaleString('en-US')}`)).join('')}${row('TF 연계', b.link)}${row('교차 확인', b.cross)}${row('국면', b.phase)}${row('매매 구간', b.zones)}${row('관점 폐기', b.invalid)}${row('조건과 성적', b.confidence)}${row('어제 예상 결과', b.review)}</table>
 <details><summary>근거 보기 · 힘의 근원·파동 위치·도달 범위·시간봉 배열</summary><table>${row('힘의 근원', b.force)}${row('파동 위치', b.wave)}${row('도달 범위', b.reach)}${row('그 밖의 경우', b.alt)}${tfRows}</table></details>
 <div class="wp-foot">${esc(b.evidence || '')}${b.source ? ' · 시세: ' + esc(b.source) : ''}<br>참고용 분석이며 매수·매도 권유가 아닙니다.</div>
</div>`;
    const ce = drawChart(b), slot = document.getElementById('wpChart'); if (ce && slot) slot.appendChild(ce);
  }
  function load() {
    fetch('data/briefing.json?ts=' + Date.now(), { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(b => { if (b) render(b); })
      .catch(() => {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load); else load();
  setInterval(load, 10 * 60 * 1000);
  setInterval(tick, 15000);
  setTimeout(tick, 1500);
})();
