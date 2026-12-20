/* 기준 시각(asOf) 맞추기 — 사용자 지시 2026-12-20: "가격은 차트분석을 실행한 시간 기준, 그때의 차트로".
   예전에는 TF마다 '마감봉만' 남겨서 1W는 지난주 종가, 1D는 어제 종가, 10분은 방금 종가처럼 TF별 마지막 가격이 서로 달랐다.
   이제는 모든 TF의 마지막 봉을 기준 시각까지의 '진행 중 봉'으로 다시 만들어(1시간 마감봉 + 1분 마감봉으로 합성),
   11개 TF가 같은 시각·같은 기준 가격(기준 시각에 끝난 1분봉 종가)으로 끝나게 한다.
   기준 시각은 실행 시각(분 단위 내림)이고, 환경변수 ASOF(ISO 시각)를 주면 그 시각으로 다시 만든다(지난 시점 재현용). */
const H1 = 36e5, M1 = 6e4;

function asOfTime() {
  const s = process.env.ASOF;
  let t = Date.now();
  if (s && s.trim()) {
    const x = Date.parse(s.trim());
    if (!isFinite(x)) throw new Error('ASOF 시각을 읽을 수 없음: ' + s);
    t = Math.min(x, Date.now());
  }
  return Math.floor(t / M1) * M1;
}

/* [t0, asOf) 구간 봉을 1시간 마감봉(정시까지) + 1분 마감봉(그 뒤)으로 합성. 데이터가 모자라면 null */
function rebuild(t0, asOf, h1, m1) {
  const hEnd = Math.floor(asOf / H1) * H1;
  const parts = [];
  if (t0 < hEnd) {
    const hs = h1.filter(x => x.t >= t0 && x.t < hEnd);
    const need = Math.round((hEnd - t0) / H1);
    if (hs.length < need) return null; /* 1시간봉이 빠졌으면 합성하지 않음 */
    parts.push(...hs);
  }
  const mFrom = Math.max(t0, hEnd);
  if (mFrom < asOf) {
    const ms = m1.filter(x => x.t >= mFrom && x.t + M1 <= asOf);
    if (!ms.length || ms[ms.length - 1].t + M1 !== asOf) return null; /* 기준 시각에 끝난 1분봉이 없으면 합성하지 않음 */
    parts.push(...ms);
  }
  if (!parts.length) return null;
  return { t: t0, o: parts[0].o, h: Math.max(...parts.map(x => x.h)), l: Math.min(...parts.map(x => x.l)), c: parts[parts.length - 1].c, v: parts.reduce((a, x) => a + x.v, 0) };
}

/* 봉 배열을 기준 시각에 맞춘다: 마감봉(t+ms <= asOf) + 기준 시각까지의 진행 중 봉 1개.
   반환 { bars, partial(마지막 봉이 진행 중인지), lastClosedT } */
function cutAt(bars, ms, asOf, h1, m1) {
  const closed = bars.filter(x => x.t + ms <= asOf);
  const open = bars.find(x => x.t < asOf && x.t + ms > asOf);
  const lastClosedT = closed.length ? closed[closed.length - 1].t : null;
  if (!open) return { bars: closed, partial: false, lastClosedT };
  const p = rebuild(open.t, asOf, h1 || [], m1 || []);
  if (!p) return { bars: closed, partial: false, lastClosedT, note: '진행 중 봉 합성 실패(1시간·1분봉 부족) — 마감봉까지만' };
  return { bars: closed.concat([p]), partial: true, lastClosedT };
}

module.exports = { asOfTime, rebuild, cutAt, H1, M1 };
