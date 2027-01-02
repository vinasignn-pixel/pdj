/* 지금 유효한 셋업 한 목록(사용자 결정 2027-01-03). 홈페이지 맨 위 카드, 알림(tools/watch.js), 채팅·분석이 쓰는 tools/live.js 가 모두 이 파일을 쓴다.
   재료: 최신 정기 분석 · 오후 3시 브리핑 · 마지막 수시 묶음(extra-setups.json). 정기 분석과 브리핑은 목록 전체를 새로 내는 것이라 나중에 나온 것이 앞의 것을 모두 대신하고,
   수시 셋업은 같은 방향·겹치는 구간(또는 같은 30분 이평)만 대신한다. 이미 닿은 셋업은 손절·1차 익절이 날 때까지 남긴다. 1분봉(Binance 현물)으로 상태를 계산한다. */
(function (root) {
  const H = 36e5, M1 = 6e4, nums = s => (String(s ?? '').match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => +x.replace(/,/g, ''));
  function afterOf(s) { if (s.after !== undefined) return s.after; const m = (s.name || '').match(/(\d\d,\d{3})(?:이|가|을)? (이탈|돌파|회복|깨진)/); return m ? { px: nums(m[1])[0], side: /이탈|깨진/.test(m[2]) ? '아래' : '위', close: m[2] === '회복' ? '60' : null } : null; }
  function norm(s, src, id, i, T, until) {
    const L = /^롱/.test(s.dir || ''), lv = s.lv || {}, z = lv.entry || nums(s.zone), n = v => typeof v === 'number' ? v : nums(v)[0]; if (!z.length) return null;
    const o = { key: id + '#' + (i + 1), src, T, until: Math.min(until || Infinity, T + 24 * H), L, name: s.name || '', zone: [Math.min(...z), Math.max(...z)], sl: n(lv.sl ?? s.sl), tp1: n(lv.tp1 ?? s.tp1), tp2: n(lv.tp2 ?? s.tp2), after: afterOf(s), cancelAt: s.cancelAt, ma: s.ma, held: /진행 중\)/.test(s.name || ''), ready: /준비/.test((s.name || '') + ' ' + String(s.trigger || '').slice(0, 20)), trigger: s.trigger, stats: s.stats };
    o.entry = typeof s.entry === 'number' ? s.entry : L ? o.zone[1] : o.zone[0]; return [o.sl, o.tp1, o.entry].every(isFinite) ? o : null;
  }
  function gather(an, br, ex) {
    const out = []; if (an) (an.setups || []).forEach((s, i) => out.push(norm(s, '정기 분석', String(an.file || an.date || ''), i, Date.parse(an.createdAt))));
    if (br) (br.plans || []).forEach((s, i) => out.push(norm(s, '브리핑', '브리핑', i, Date.parse(br.updatedAt))));
    const b = ex && (ex.batches || []).filter(x => x.src === '수시').slice(-1)[0]; if (b) b.setups.forEach((s, i) => out.push(norm(s, '수시', b.id, i, Date.parse(b.at), b.until && Date.parse(b.until)))); return out.filter(Boolean);
  }
  const fits = (v, L, a) => !v || (v.dir === '롱') === L || !!(a && (v.dir === '숏' ? a.side === '위' && a.px >= v.invalid : a.side === '아래' && a.px <= v.invalid));
  /* 나중에 나온 것에 밀려난 셋업인지 */
  function replaced(s, all) {
    return all.some(x => x !== s && x.T > s.T && (x.src !== '수시' && x.src !== 'x' ? true : x.L === s.L && ((x.ma && s.ma && x.ma.p === s.ma.p) || (x.zone[0] <= s.zone[1] && s.zone[0] <= x.zone[1]))));
  }
  /* 상태: 계획(순서 조건 전) · 대기 · 닿음 · 끝남 */
  function state(s, M, now) {
    const g = s.L ? 1 : -1, hi = b => s.L ? b.h : b.l, lo = b => s.L ? b.l : b.h; let ok = !s.after, armed = false, in_ = s.held ? s.T : null, hc = null;
    for (const b of M) {
      if (b.t < s.T || b.t > now) continue;
      if (!in_) {
        if (b.t >= s.until) break;
        if (!ok) { const up = s.after.side === '위'; if (s.after.close) { if ((b.t + M1) % H === 0 && (up ? b.c > s.after.px : b.c < s.after.px)) ok = true; } else if (up ? b.h > s.after.px : b.l < s.after.px) ok = true; continue; }
        if (g * (lo(b) - s.entry) <= 0) { in_ = b.t; if (g * (lo(b) - s.sl) <= 0) return { st: '끝남', why: '손절가 도달', t: b.t }; continue; }
        if (s.cancelAt) { if (g * (hi(b) - s.cancelAt) > 0) return { st: '끝남', why: '닿기 전에 취소 가격 도달', t: b.t }; continue; }
        if (g * (hi(b) - s.tp1) < 0) armed = true; else if (armed) return { st: '끝남', why: '닿기 전에 1차 익절가 도달', t: b.t };
      } else { if (g * (lo(b) - s.sl) <= 0) return { st: '끝남', why: '손절가 도달', t: b.t, in: in_ }; if (g * (hi(b) - s.tp1) >= 0) return { st: '끝남', why: '1차 익절가 도달', t: b.t, in: in_ }; }
    }
    if (in_) return { st: '닿음', t: in_ }; if (now >= s.until) return { st: '끝남', why: '유효 시간 지남', t: s.until }; return { st: ok ? '대기' : '계획' };
  }
  function pick(all, M, mv, now) {
    const px = M.length ? M[M.length - 1].c : NaN, live = [], done = [], seen = new Set(); let broken = null;
    if (mv) { const b = M.find(b => b.t >= Date.parse(mv.since) && (mv.dir === '숏' ? b.h > mv.invalid : b.l < mv.invalid)); if (b) broken = b.t; }
    for (const s of [...all].sort((a, b) => b.T - a.T)) {
      const q = state(s, M, now), x = { ...s, ...q, px, gap: Math.abs(px / s.entry - 1) * 100 }; if (mv && !fits(mv, s.L, s.after)) { done.push({ ...x, st: '끝남', why: '메인 관점과 반대' }); continue; }
      if (broken && mv && (mv.dir === '롱') === s.L) { done.push({ ...x, st: '끝남', why: '관점 폐기 가격을 넘음' }); continue; }
      if (q.st === '끝남') { done.push(x); continue; } if (q.st !== '닿음' && replaced(s, all)) { done.push({ ...x, st: '끝남', why: '새 셋업으로 바뀜' }); continue; }
      const id = [s.L, s.entry, s.sl].join(); if (seen.has(id)) continue; seen.add(id); live.push(x);
    }
    /* 먼저 볼 순서: 닿은 것 → 대기 중 가까운 것 → 폐기 뒤 계획 */
    const rk = { 닿음: 0, 대기: 1, 계획: 2 }; live.sort((a, b) => rk[a.st] - rk[b.st] || a.gap - b.gap); return { px, live, done, broken };
  }
  const api = { gather, norm, replaced, state, pick, fits }; if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; } root.LIVE = api;

  /* ---------- 홈페이지 카드 ---------- */
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), f0 = x => Math.round(x).toLocaleString('en-US'), K = t => new Date(t + 9 * H).toISOString().slice(5, 16).replace('T', ' ').replace('-', '/');
  const css = document.createElement('style'); css.textContent = `#liveOne{margin-bottom:14px}#liveOne .lv-g{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin:12px 0}#liveOne .lv-g div{border:1px solid var(--ln);border-radius:10px;padding:8px 10px;font-size:12px;color:var(--mut)}#liveOne .lv-g b{display:block;font-size:20px;color:var(--ink);margin-top:2px}#liveOne .lv-t{font-size:20px;font-weight:800;line-height:1.4}#liveOne p{font-size:14px;line-height:1.6;margin:6px 0}#liveOne summary{cursor:pointer;color:var(--mut);font-size:14px;padding:8px 0}#liveOne .lv-r{border-top:1px solid var(--ln);padding:8px 0;font-size:14px;line-height:1.6}@media(min-width:700px){#liveOne .lv-g{grid-template-columns:repeat(4,1fr)}}`; document.head.appendChild(css);
  const lab = s => s.st === '닿음' ? `${K(s.t)}에 닿음` : s.st === '계획' ? `${f0(s.after.px)} ${s.after.side === '위' ? '위로 넘은' : '아래로 깨진'} 뒤에만` : `기다리는 중 · ${s.gap.toFixed(1)}% 남음`;
  function card(r, mv, at) {
    const a = r.live.filter(s => s.st !== '계획'), one = a[0], rest = r.live.filter(s => s !== one), d = s => `<b class="${s.L ? 'up' : 'dn'}">${s.L ? '롱' : '숏'}</b>`;
    let h = `<div class="card" style="border-color:var(--ac)"><p class="mut" style="margin:0">지금 유효한 셋업 · ${K(at)} 기준 · 현재가 ${f0(r.px)}</p>`;
    if (r.broken) h += `<p class="dn"><b>손절 라인 ${f0(mv.invalid)}을 넘어 ${E(mv.dir)} 관점은 폐기됐습니다.</b> 다음 분석을 기다려 주십시오.</p>`;
    if (one) { const m = one.ma && one.ma.reach; h += `<div class="lv-t">${d(one)} ${E(one.name)}${one.ready && !/준비/.test(one.name) ? ' (준비)' : ''}</div><p><b class="ac">${lab(one)}</b></p><div class="lv-g num"><div>진입<b>${f0(one.entry)}</b></div><div>손절<b class="dn">${f0(one.sl)}</b></div><div>1차 익절<b class="up">${f0(one.tp1)}</b></div><div>2차 익절<b class="up">${isFinite(one.tp2) ? f0(one.tp2) : '-'}</b></div></div>${m ? `<p>셋업을 낼 때 거리 기준, 과거에 닿은 비율: 3시간 ${m.h3}% · 6시간 ${m.h6}% · 24시간 ${m.h24}%</p>` : ''}${one.trigger ? `<details><summary>진입 조건 보기</summary><p>${E(one.trigger)}</p>${one.stats ? `<p class="mut">과거 성적: ${E(one.stats)}</p>` : ''}</details>` : ''}`; }
    else h += `<div class="lv-t">지금 기다릴 자리가 없습니다</div><p>앞의 자리는 모두 끝났습니다. 다음 분석에서 새로 냅니다.</p>`;
    if (mv && !r.broken) h += `<p>메인 관점 <b class="${mv.dir === '롱' ? 'up' : 'dn'}">${E(mv.dir)}</b> · 손절 라인 <b class="num">${f0(mv.invalid)}</b>을 ${mv.dir === '롱' ? '아래로 깨면' : '위로 넘으면'} 관점 폐기입니다.</p>`;
    if (rest.length) h += `<details><summary>다른 자리 ${rest.length}개 보기</summary>${rest.map(s => `<div class="lv-r">${d(s)} ${E(s.name)} <span class="mut">${lab(s)}</span><br><span class="num">진입 ${f0(s.entry)} · 손절 ${f0(s.sl)} · 익절 ${f0(s.tp1)}${isFinite(s.tp2) ? ' / ' + f0(s.tp2) : ''}</span></div>`).join('')}</details>`;
    return h + `<p class="mut" style="font-size:12px">참고용 분석이며 매수·매도 권유가 아닙니다.</p></div>`;
  }
  let D = null, DT = 0, M = [], busy = false, KEY = '';
  const J = async u => { const r = await fetch(/^http/.test(u) ? u : u + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw Error(r.status); return r.json(); };
  async function tick() {
    const box = document.getElementById('liveOne'); if (!box || document.hidden || busy) return; busy = true;
    try {
      if (!D || Date.now() - DT > 3e5) { const ix = await J('data/analysis/index.json'), [an, br, ex, mv] = await Promise.all([J('data/analysis/' + ix[0].file), J('data/briefing.json'), J('data/analysis/extra-setups.json'), J('data/analysis/main-view.json').catch(() => null)]); D = { all: gather(an, br, ex), mv }; DT = Date.now(); M = []; }
      let s = M.length ? M[M.length - 1].t : Math.min(Date.now() - 12e4, ...D.all.map(x => x.T), D.mv ? Date.parse(D.mv.since) : Infinity); s = Math.floor(s / M1) * M1;
      for (let i = 0; i < 20; i++) { const b = (await J(`https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1m&limit=1000&startTime=${s}`)).map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4] })); if (!b.length) break; M = M.filter(x => x.t < b[0].t).concat(b); s = b[b.length - 1].t + M1; if (b.length < 1000) break; }
      const op = [...box.querySelectorAll('details')].map(x => x.open), now = Date.now(), h = card(pick(D.all, M, D.mv, now), D.mv, now); if (h !== KEY) { KEY = h; box.innerHTML = h; box.querySelectorAll('details').forEach((x, i) => { if (op[i]) x.open = true; }); }
    } catch (e) { if (!KEY) box.innerHTML = '<div class="card"><p class="dn">시세를 불러오지 못해 유효한 셋업을 계산하지 못했습니다. 잠시 뒤 새로고침해 주십시오.</p></div>'; }
    busy = false;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick); else tick(); setInterval(tick, 2e4);
})(typeof window !== 'undefined' ? window : globalThis);
