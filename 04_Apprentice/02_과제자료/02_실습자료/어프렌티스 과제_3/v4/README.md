# SKAB 프로젝트 3 — v4 재설계 실험

이전 v1~v3 실험을 대체하는 재설계 버전이다 (v1~v3 파일은 2026-11-09 정리 시 휴지통으로 이동).

## 왜 다시 했나

| v3까지 | v4 |
| --- | --- |
| 34개 파일을 하나의 모델로 학습, 전역 임계값 1개 | **SKAB 공식 지침**: 파일마다 앞 400행으로 표준화·학습, 파일별 임계값 |
| Test 정상 = 각 파일 정상 구간의 마지막 15%뿐 (이상 비율 0.615) | Test = 400행 이후 전부 (23,801시점, 이상 비율 0.537) |
| F1 0.05–0.15 (전부 경보 F1 0.759보다 낮음), CATCH AUROC 0.508 | 기본 F1 0.51–0.71, 개선 후 F1 0.60–0.75 (FAR ≤ 15%) |
| ConvAE에 병목 없음(8→32→16→8→16→32→8), CATCH 9천만 파라미터 | 공식 Conv_AE 구조 이식, CATCH 510만 파라미터 |

anomaly-free 관련 제공자 원문(GitHub issue #9, 2021-03-21): 수집 과정 문제로 다른 데이터셋들과 특성이 너무 달라 잘못된 패턴을 학습 → 공식 예제는 **각 파일의 처음 400포인트**를 학습에 사용.

## 실행 (Python 3.11 + torch cu128 환경: `C:\Users\zcz84\.venvs\skab`)

```powershell
$PY = "C:\Users\zcz84\.venvs\skab\Scripts\python.exe"
& $PY v4/scripts/eda.py               # 1장 그림·수치 → v4/figures/eda, v4/results/eda_*.{csv,json}
& $PY v4/scripts/run_experiments.py   # 전체 실험 큐(완료분은 건너뜀) → v4/results/scores/<구성>/<모델>/seed*.npz
& $PY v4/scripts/analyze.py           # 지표·스윕·교차 확인 → v4/results/tables
& $PY v4/scripts/far_split.py         # 오경보 위치(이상 이전/이후) → v4/results/tables/far_split.csv
& $PY v4/scripts/figures.py           # 결과 그림 → v4/figures/results
& $PY v4/scripts/deck_data.py         # 발표 수치 모음 → v4/deck/deck_data.json
$env:NODE_PATH = "C:\Users\zcz84\.venvs\decknode\node_modules"
node v4/deck/build_short.js           # → presentation/SKAB_프로젝트3_발표_5분.pptx (발표용 16장)
node v4/deck/build_deck.js            # → presentation/SKAB_프로젝트3_발표_상세(질의응답용).pptx (45장)
# pptxgenjs 빌드 후 테마 적용에 PPTX 스킬의 apply_theme.js를 쓰므로 PPTX_SKILL 환경변수가 필요
```

## 프로토콜 요약

- 학습: 파일별 앞 400행 중 **정상 행만**(준지도 이상탐지, `skab4.data.train_segments`). 33개 파일은 400행 전부, other/2는 104행부터 이상이라 정상 104행만 사용.
  - 처음엔 other/2도 400행 전부(이상 296행 포함)로 학습했으나 정상만 학습한다는 전제에 어긋나 2026-11-09 수정. `run_experiments.py --patch --files other/2`로 모든 구성의 other/2만 다시 학습.
  - 창 120초(cae_w120)·128초(catch_w128)는 정상 104행으로 학습 창을 만들 수 없어 other/2를 빼고 33개 파일로 평균.
- 표준화: 파일별 정상 학습 행의 평균·표준편차. 임계값 기준 점수도 정상 학습 행의 점수만 사용.
- 점수: IF·PCA는 시점별, Conv-AE(60초)·CATCH(64초)는 시점 t로 끝나는 과거 창의 평균 복원오차(인과적).
- 기본 임계값: 학습 구간 점수 99백분위. 판정 최적화: τ = 중앙값 + k·(Q99 − 중앙값), 연속 n초 조건.
- 지표: Precision, Recall, F1, AUROC, AUPRC, Range-F1(+ FAR, PA-F1 등 보조). 파일별 계산 → 34개 평균 → seed 3개 평균.
- 설정 선택: FAR ≤ 15%에서 F1 최대. 각 그룹 안에서 파일을 번갈아 두 묶음으로 나눠 한쪽에서 고르고 다른 쪽에서 평가(교차 확인).

## 주요 파일

- `skab4/` 데이터·모델·지표 구현 (CATCH는 `vendor/catch` 저자 코드의 모델 본체 사용)
- `scripts/run_experiments.py` 실험 구성 목록(`CONFIGS`)
- `results/tables/summary.csv` 구성×모델 요약, `sweep_summary.csv` 임계값 스윕, `cv_selection.json` 교차 확인
- `deck/` 발표자료 생성 코드(pptxgenjs), `deck/narrative.json` 결과 해석 문구
