# BTC 과거 차트 연습장

지금 셋업과 새 규칙을, 셋업을 고를 때 보지 않은 기간에서 채점합니다.

1. `node tools/gym/fetch.js` : 5분봉 수집 (`GYM_DATA`로 저장 위치 변경 가능)
2. `node tools/gym/leak-test.js` : 미래 봉이 새지 않는지 검사
3. `node tools/gym/signals.js <5|10|15|60|120|240|720> <폴더>/s<TF>.json` : TF별 신호와 채점
4. `node tools/gym/league.js <폴더> data/bt/gym.json` : 성적표와 규칙 대결
5. `node tools/gym/scene.js make|show|grade` : 날짜·가격을 가린 장면 연습

- 기간: 고른 기간 2023-11-15~2026-12-17, 처음 보는 기간 2018-07-01~2023-11-14, 실전 기간 2026-12-18~
- 점수: 신호 봉 마감 뒤 첫 5분봉 시가 진입, 같은 봉에서 손절·목표가 모두 닿으면 손절, 왕복 비용 0.11%
- 규칙 채택: 두 기간 모두 평균 R 상승, 처음 보는 기간의 차이 90% 구간이 0 초과, 그 기간 평균이 플러스. 넷 다 맞아야 합니다.
- 처음 보는 기간을 보고 규칙을 고치면 그 기간은 더 이상 시험이 아닙니다. 새 후보는 실전 기간에서 다시 확인합니다.

- `node tools/gym/counter-bt.js data/bt/counter.json` : 반대편 힘에 맞선 10분 진입을 거르거나 일찍 정리하면 나아지는지(2026-12-31, 롱·숏 거울). `MINR=0.012` 손절 폭 하한, `GAP=20` 1H 대파동 %K·%D 최소 차이로 민감도 확인

## 이론 백테스트와 복기 자료

6. `node tools/gym/theory.js <폴더>/theory.json` : 책 공식 20개를 2018-07부터 채점 (비슷한 배열·위치·거리지만 패턴이 없는 때와 비교)
7. `node tools/gym/swings.js <폴더>/swings.json 2025-01-01 12` : 12% 이상 움직인 구간마다 힘의 근원, 도달 이평, 힘의 소멸 찾기
8. `node tools/gym/build-review.js <폴더>/swings.json <폴더>/theory.json <폴더>/theory-events.json data/knowledge`

- `data/knowledge/wet-claims.json` : `claims[]`에 공식 `id`, 쪽수 `pg`, 문장 `nm`, 결과 `all/book/after` = `{n, hit, base, diff, lo, hi}`, TF별 `tf`, 조건별 `feat`, 판정 `verdict`. `pairs[]`는 TF 짝의 상관.
- `data/knowledge/btc-swings.json` : `swings[]`에 구간별 설명 `text`와 판정 `verdict`, `signals[]`에 1D·12H 신호 전체의 도달 여부, `sig`에 신호가 큰 전환점이 된 비율.
- 구간의 시작과 끝, 힘의 근원은 지나고 나서 정한 것입니다. 구간 판정 비율을 적중률로 인용하지 않습니다. 확률은 `wet-claims.json`을 씁니다.
- 공식은 코드로 옮긴 근사 규칙이므로 결과는 책 이론 전체의 판정이 아닙니다.
- 화면의 실전 셋업은 `wet-engine.js`의 `WATCH`(관찰 후보 8종)로 제한합니다. 채점 도구는 `W.setWatch(null)`로 전체를 봅니다.

## 힘 확정 알림

9. `GYM_DATA=<btc5m.bin> node tools/gym/force-bt.js data/bt/force.json` : 1H 대파동과 2H 이상 중·대파동 패턴이 봉 마감으로 확정된 뒤의 빈도와 성적. `all`은 알리는 범위 전체, `rows`는 TF·파동별입니다. 정의는 `tools/force.js`.

## 과거 차트 복기 (2026-12-31)

10. `past-review.js link <몫> 3 <폴더>/l<몫>.json` 을 0·1·2로 돌린 뒤 `past-review.js test <세 파일을 쉼표로> data/bt/past-review.json` : 6시간봉 마감마다 연계 결론의 방향 적중, 하루 변동 폭, 눌림·바로·돌파 진입 × 손절 폭 × 손익비 24가지. `fade` 는 쏠림 반대 진입과 비용 몫(탐색), `edge <60|240>` 은 신호 가격이 구간 끝을 넘은 경우.
- `link` 결론은 엔진 `tfLink` 의 근사 규칙입니다. 사람이 차트를 보고 낸 결론이나 책 이론 전체의 판정이 아닙니다.

## 책 공식 매매 시험 (2026-12-31)

11. `GYM_DATA=<심볼5m.bin> node tools/gym/book-bt.js run <이름> <out.json>` 을 BTC·ETH·SOL(`SYM=ETHUSDT node tools/gym/fetch.js`)로 돌린 뒤 `sum`·`check`·`gate <btc> <eth> <sol> <결과>` : 책 공식 10가지 × 청산 3가지, 책 조건 10가지. 결과 `data/bt/book.json`(펀딩비 전), `book-check.json`(펀딩비 포함, 비교군·연도·롱숏), `book-gate.json`(공식 안에서의 조건 비교, 역추세 손실).
- 비교군은 그 시점에 알 수 있던 것만 씁니다(any·tr·late). 신호 앞뒤에서 뽑으면 오르기 전 진입이 섞여 비교군이 부풀어 오릅니다.
- 데이터를 2022-06에서 잘라 다시 돌려 앞선 결과 22,840건(1H~12H)이 똑같은지로 미래 값 참조가 없음을 확인했습니다.
- ETH·SOL 은 BTC 와 함께 움직여 완전히 독립된 확인은 아닙니다.

## 타임프레임 연계 전체 시험 (2027-01-01)

12. `GYM_DATA=<심볼5m.bin> node tools/gym/link-bt.js run <out.json>` 을 세 심볼로 돌린 뒤 `sum <btc> <eth> <sol> data/bt/link.json`, `SAVE=data/bt/link-sens.json TAG=<이름> … pool <btc> <eth> <sol>` : 근원 → 안쪽 파동 → 위 차트 → 2파 뒤 아래 차트 타점 → 도달 이평 → 소멸을 한 단계씩 더한 성적(A0~A6), 위 차트 힘과 반대(N5), 그 힘이 살아 있는 아무 때나(K5), '작은 파동은 큰 파동을 따라가나'(follow).
13. `GYM_DATA=<btc5m.bin> node tools/gym/inflect-bt.js data/bt/inflect.json` : 힘 확정에 이평 변곡(5-20, 20-60, 기울기 일치)과 1H 방향을 더했을 때의 방향 적중과 뒤집힘 비율. 적중은 어느 조건에서도 절반이고 뒤집힘만 줄어듭니다.
- 원문에 숫자가 없어 해석한 값은 파일 머리의 INTERP 에 있습니다. 민감도는 `STRICT=1|0`, `MIX`, `LIFE`, `GAP`, `PAD` 로 돌립니다.
- 데이터를 2022-06 에서 잘라 다시 돌려 앞선 거래 6,299건이 똑같음을 확인했습니다(1H~12H).

## 과거 시점 대량 복기 (2027-01-02)
- `learn-feat.js` 3시간마다 16개 TF 상태를 숫자로 적고 실제 결과를 붙임 → `learn-a.py`(방향·힘 예측) `learn-b.py`(눌림 깊이·폭) `learn-last.py`(힘을 맞히면 가격도 맞나). 경로는 /tmp/g 기준.
- `forming-bt.js` 두 번째 봉우리·바닥이 만들어지는 단계별 성적(실패 포함). `events-bt.py` 캔들·이평·거래량 사건 36가지. `candle_bt.py`·`candle-filter.py` 장대봉 따라가기와 반대쪽 거르기(후보 C28).
- 결과 `data/bt/learn.json`, `data/bt/events.json`.

## 이평선 × 스토캐스틱 흐름 (2027-01-02)
- `flow-bt.py` 조합 찾기 → `flow-check.py` 다른 TF·SOL 재확인 → `flow-final.py` 손절·익절·한 건씩·해마다·미래 정보 검사·작은 차트 거르기. 결과 `data/bt/flow.json`.
- 시세는 `SYM=ETHUSDT fetch.js`, SOL 은 FROM 을 2020-08-11T06:00Z 로 바꿔 받습니다.
- `python3 conf-bt.py BTC <btc5m.bin> <btc.pkl>`(자산마다) 뒤 `python3 conf-bt.py sum data/bt/conf.json <pkl...>` : 확신도 두 조건을 다른 코드로 재확인하고 10분 진입에도 통하는지 시험. 4H~1D 확정 진입에는 통하고, 10분 진입은 BTC 2023-11 이후가 0 이하라 올리는 데 쓰지 않습니다.
- `ladder-bt.py` 10분 대파동 힘이 1H·4H로 번진 비율과 단계별 성적(`data/bt/ladder.json`), `predict-bt.py` 대파동 두 번째 바닥·봉우리가 형성 중일 때 작은 파동의 꺾임으로 미리 들어간 성적과 확정 뒤 진입 비교(`data/bt/predict.json`).
- `turnband-bt.py` 5-20이평 변곡의 두 번째 바닥이 20이평에서 벗어나는 폭과 허용 폭별 성적(`data/bt/turnband.json`), `turnband-alert.js` 작은 차트 알림의 변곡 조건 허용 폭 비교(`data/bt/turnband-alert.json`).
- `gather-bt.js` 단기 차트(10분·30분·1H 중)에 힘이 모이는 단계와 확정 단계의 하루 횟수·완성 비율·방향 적중(`data/bt/gather.json`).

- `python3 tools/gym/ma-entry-bt.py <BTC|ETH|SOL> <10m|15m|30m|1H|2H|4H> <5m.bin> <out.pkl>` : 단기 차트 이평 타점(2027-01-03). 결과 `data/bt/ma-entry.json`
