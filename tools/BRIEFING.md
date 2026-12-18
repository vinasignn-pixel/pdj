# 오후 3시 BTC 파동 브리핑 갱신 절차

1. `data/btc-snapshot.json` 의 `createdAt` 이 2시간 이내인지 확인한다.
   오래됐으면 `gh api -X POST repos/vinasignn-pixel/pdj/actions/workflows/btc-snapshot.yml/dispatches -f ref=main` 로
   스냅샷 작업을 돌리고, 1~2분 뒤 `git pull` 해서 새 파일을 받는다.
2. 스냅샷(시간봉별 이평 배열·기울기·이격도, 스토캐스틱 소·중·대 K/D·과매수/과매도·바닥/천장 패턴, 최근 캔들)을
   파동에너지 이론 기준(분석 프로토콜: 배열 → 힘의 근원 → 파동 위치 → 도달 범위 → 크로스 충격 → 지지저항·거래량 → 시나리오·무효화)으로 판단한다.
   기준 차트는 4H 이상. 1D가 역배열이면 롱 스윙을 올리지 않는다. 데이터에 없는 값은 지어내지 않고 '미확인'으로 적는다.
3. `data/briefing.json` 을 아래 필드로 덮어쓴다(모든 문장은 한국어 존댓말).
   - `symbol`, `updatedAt`(ISO UTC), `snapshotAt`, `price`, `baseTf`
   - `view`(한 줄 결론), `headline`(2~3문장 요약)
   - `plan`: `dir`, `entry`(반전 신호 확인 조건 포함), `sl`, `tp1`, `tp2`, `rr` — 관망이면 `plan` 을 `{}` 로 둔다
   - `force`, `wave`, `reach`, `alt`, `invalid`, `confidence`
   - `arrangement`: `[{tf, txt}]` (2H·4H·6H·12H·1D·2D·1W)
   - `evidence`, `source`
4. `git commit` 후 `main` 에 push 한다. GitHub Pages가 1~2분 안에 반영한다.

카드는 `wave-brief.js` 가 그리며, 맨 아래에 "참고용 분석이며 매수·매도 권유가 아닙니다."를 자동으로 붙인다.
