/* 오후 3시 BTC 파동 예상 카드: data/briefing.json(매일 15:00 KST 갱신)을 읽어 결론 탭 맨 위에 보여준다 */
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
#wavePlan details summary{cursor:pointer;color:var(--mut);font-size:13px;margin-top:8px}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function kst(iso) {
    try { return new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso; }
  }
  function render(b) {
    const box = document.getElementById('wavePlan'); if (!box) return;
    const cls = /상승|롱/.test(b.view) ? 'up' : /하락|숏/.test(b.view) ? 'dn' : 'wt';
    const p = b.plan || {};
    const age = (Date.now() - new Date(b.updatedAt).getTime()) / 36e5;
    const stale = age > 30 ? `<p class="dn" style="font-size:13px">마지막 갱신이 ${Math.floor(age)}시간 전입니다. 오늘 브리핑이 아직 올라오지 않았어요.</p>` : '';
    const row = (k, v) => v ? `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>` : '';
    const tfRows = (b.arrangement || []).map(x => `<tr><td>${esc(x.tf)}</td><td>${esc(x.txt)}</td></tr>`).join('');
    box.innerHTML = `<div class="card">
 <div class="wp-top"><span class="wp-tag">오후 3시 파동 예상</span><span class="mut" style="font-size:13px">${esc(b.symbol || 'BTCUSDT')} · 기준 차트 ${esc(b.baseTf || '')} · ${esc(kst(b.updatedAt))} 기준 · 가격 ${esc(b.price ? Number(b.price).toLocaleString('en-US') : '')}</span></div>
 <div class="wp-view ${cls}">${esc(b.view || '')}</div>
 <div class="wp-head">${esc(b.headline || '')}</div>${stale}
 ${p.dir ? `<div class="wp-plan"><div>방향<b>${esc(p.dir)}</b></div><div>진입 조건<b>${esc(p.entry || '')}</b></div><div>손절<b>${esc(p.sl || '')}</b></div><div>1차 익절<b>${esc(p.tp1 || '')}</b></div><div>2차 익절<b>${esc(p.tp2 || '')}</b></div><div>손익비<b>${esc(p.rr || '')}</b></div></div>` : ''}
 <table>${row('힘의 근원', b.force)}${row('파동 위치', b.wave)}${row('도달 범위', b.reach)}${row('대안 시나리오', b.alt)}${row('무효화', b.invalid)}${row('확신도', b.confidence)}</table>
 ${tfRows ? `<details><summary>시간봉별 배열 보기</summary><table>${tfRows}</table></details>` : ''}
 <div class="wp-foot">${esc(b.evidence || '')}${b.source ? ' · 시세: ' + esc(b.source) : ''}<br>참고용 분석이며 매수·매도 권유가 아닙니다.</div>
</div>`;
  }
  function load() {
    fetch('data/briefing.json?ts=' + Date.now(), { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(b => { if (b) render(b); })
      .catch(() => {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load); else load();
  setInterval(load, 10 * 60 * 1000);
})();
