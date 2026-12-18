# 오후 3시 BTC 파동 브리핑 갱신 절차

1. `data/btc-snapshot.json` 의 `createdAt` 이 2시간 이내인지 확인한다.
   오래됐으면 `gh api -X POST repos/vinasignn-pixel/pdj/actions/workflows/btc-snapshot.yml/dispatches -f ref=main` 로
   스냅샷 작업을 돌리고, 1~2분 뒤 `git pull` 해서 새 파일을 받는다.
2. 스냅샷(시간봉별 이평 배열·기울기·이격도, 스토캐스틱 소·중·대 K/D·과매수/과매도·바닥/천장 패턴, 최근 캔들)을
   파동에너지 이론 기준(분석 프로토콜: 배열 → 힘의 근원 → 파동 위치 → 도달 범위 → 크로스 충격 → 지지저항·거래량 → 시나리오·무효화)으로 판단한다.
   기준 차트는 4H 이상. 1D가 역배열이면 롱 스윙을 올리지 않는다. 데이터에 없는 값은 지어내지 않고 '미확인'으로 적는다.
3. 오늘 브리핑을 쓰기 전에, 지금의 `data/briefing.json` 을 `data/history/<그 브리핑의 KST 날짜>.json` 으로 복사해 보관한다.
   스냅샷의 `recent` 캔들과 `range20` 고가·저가로 어제 시나리오가 어떻게 됐는지(진입 구간 도달 여부, 손절·익절 중 먼저 닿은 곳) 확인해 `review` 에 1~2문장으로 쓴다. 확인할 수 없으면 '미확인'으로 적는다.
   그다음 `data/briefing.json` 을 아래 필드로 덮어쓴다(모든 문장은 한국어 존댓말).
   - `symbol`, `updatedAt`(ISO UTC), `snapshotAt`, `price`(스냅샷 가격 숫자), `baseTf`
   - `view`(한 줄 결론), `headline`(2~3문장 요약), `review`(어제 예상 결과)
   - `plans`: 시나리오 배열. 보통 [기본 시나리오, 반대 방향 대안 시나리오] 2개. 각 항목:
     `name`, `dir`(롱/숏 글자 포함), `entry`(반전 신호 확인 조건 포함), `sl`, `tp1`, `tp2`, `rr`, `note`,
     `lv`: `{ "entry": [하단, 상단], "sl": 숫자, "tp1": 숫자, "tp2": 숫자 }` — 카드가 실시간 가격과 비교해 '진입 구간 도달/손절 이탈/익절 도달'을 표시하는 데 쓴다.
     1D가 역배열이면 롱은 '역추세 단타'로 표시하고, 관망이면 `plans` 를 `[]` 로 둔다.
   - `force`, `wave`, `reach`, `alt`(그 밖의 경우), `invalid`, `confidence`
   - `arrangement`: `[{tf, txt}]` (2H·4H·6H·12H·1D·2D·1W)
   - `evidence`, `source`
4. `git commit` 후 `main` 에 push 한다. GitHub Pages가 1~2분 안에 반영한다.

카드는 `wave-brief.js` 가 그리며, 맨 아래에 "참고용 분석이며 매수·매도 권유가 아닙니다."를 자동으로 붙인다.
