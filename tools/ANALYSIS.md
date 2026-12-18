# 오후 8시 BTC 차트분석 작성 절차

홈페이지 'BTC 분석' 탭에 큰 TF부터 작은 TF 순(1D → 4H → 1H → 10분)으로 차트와 관점을 올리고, 마지막에 최종 결론을 씁니다.
**내용은 이것만 씁니다**: 대파동·중파동·소파동에서 쌍바닥·쓰리바닥·쌍봉·쓰리봉이 생길 가능성, 그리고 생기면 가는 **최소 도달범위를 익절가로**.
그 밖의 내용(국면, 매물대, 거래량, 교차 확인, 뉴스 등)은 쓰지 않습니다. 모든 판단 근거는 「파동에너지 이론의 모든것」 원문입니다
(정리본: /mnt/project-files/dictionary/TF_연계분석_원문정리.md, OCR 전문: /mnt/project-files/study/book_ocr.txt).

## 1. 초안 받기
- `data/analysis/draft.json` 의 `createdAt` 이 1시간 이내인지 확인합니다. 오래됐으면
  `gh api -X POST repos/vinasignn-pixel/pdj/actions/workflows/btc-analysis.yml/dispatches -f ref=main` 로 돌리고 1~2분 뒤 `git pull` 합니다.
- 초안의 TF마다 `outlook`(파동·방향·패턴·단계·가능성·조건·과거 확정률·최소 도달범위), `kd`(5단 스토캐스틱 %K·%D), `arrangement`, `autoPath` 가 있습니다.

## 2. 먼저 복기 (지난 분석과 실제 비교)
- `data/analysis/index.json` 의 가장 최근 항목 파일을 엽니다. 그 분석의 `final`(방향·익절가·무효 기준)과 TF별 `path` 를,
  초안의 `bars`(그 분석 시각 이후 봉)와 비교합니다: 익절가에 닿았는지, 무효 기준을 먼저 깼는지, 예상한 패턴이 실제로 생겼는지.
- 결과를 `review` 에 2~4문장으로 씁니다(맞음/틀림/진행 중, 이유). 틀렸다면 **왜 틀렸는지**를 원문 기준으로 찾습니다
  (예: %K만 보고 %D 크로스를 확인하지 않음, 상위 TF 힘을 무시함, 형성 중을 확정으로 봄, 도달범위를 패턴 크기보다 크게 잡음, 시간 개념을 섞음).
- 다음부터 지킬 규칙 한두 줄을 `data/analysis/lessons.md` 끝에 날짜와 함께 추가합니다. 메모리 도구가 있으면 프로젝트 메모리
  `/channel_private/analysis-lessons.md` 에도 같은 내용을 짧게 추가합니다(없으면 새로 만들고 MEMORY.md 에 한 줄 포인터).
- 오늘 분석을 쓰기 전에 `data/analysis/lessons.md` 전체를 읽고 그 규칙을 지킵니다.

## 3. 오늘 분석 쓰기
TF마다(1D → 4H → 1H → 10분) 관점 `view` 를 2~4문장으로 씁니다.
- 대·중·소파동 순으로 생길 수 있는 쌍바닥·쓰리바닥·쌍봉·쓰리봉, 그 단계(형성 중 / 진행 중 / 다음 파동에서 가능), 성립 조건.
- 스토캐스틱은 **%K와 %D를 함께** 봅니다. 바닥 패턴은 %K가 %D 아래에서 돌아서 %D를 상향 돌파(골든크로스)할 때, 천장 패턴은 하향 돌파(데드크로스)할 때 성립합니다(책 3장).
- 최소 도달범위 = 익절가: 소파동 패턴 → 10이평, 중파동 → 20이평, 대파동 → 60이평(이미 지나쳤으면 그다음 이평). 초안 `minReach` 의 가격을 씁니다.
- 큰 TF 소파동 = 한 단계 작은 TF 대파동(1D소≈4H대, 4H소≈1H대, 1H소≈10분대)으로 짝을 맞춰 가능성을 확인합니다.
- 데이터에 없는 값은 지어내지 않습니다.
- TF마다 `path`(흰 화살표 예상 경로): `[{t, p}, ...]` (t = ms 시각, 첫 점은 그 TF 마지막 봉 시각·종가). 보통 초안 `autoPath.pts` 를 쓰고, 판단이 다르면 고칩니다.

최종 결론 `final`:
- `text`: 3~5문장. 큰 TF부터 본 가능성을 묶어 어느 파동의 어떤 패턴을 노리는지, 방향, 익절가(최소 도달범위), 무효 기준(패턴이 깨지는 가격)을 씁니다.
- `dir`("롱"/"숏"/"관망"), `tp`(익절가 숫자), `invalid`(무효 가격 숫자), `tf`(결론 차트로 쓸 TF, 보통 기준이 된 TF), `path`(흰 화살표).
- 끝에 "참고용 분석이며 매수·매도 권유가 아닙니다."를 붙입니다.

## 4. 저장
- `data/analysis/<KST 날짜 YYYY-MM-DD>.json` 에 저장합니다. 형식:
  `{ date, createdAt, source, price, review, lesson, tfs: [초안 tfs 항목 그대로 + view + path], final }`
  (초안의 bars·ma·st 를 그대로 넣어야 지난 분석도 그때 차트로 다시 그려집니다.)
- `data/analysis/index.json` (배열, 최신이 앞) 맨 앞에 `{ date, file, dir, tp, summary }` 를 넣습니다. 같은 날짜가 있으면 바꿉니다.
- 지난 분석 파일은 지우지 않습니다.
- `git add data/analysis && git commit && git push`(main). GitHub Pages가 1~2분 안에 반영합니다.
