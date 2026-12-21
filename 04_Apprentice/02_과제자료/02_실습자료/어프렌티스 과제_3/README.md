# SKAB 프로젝트 3 — 이상탐지 모델 적용, 성능 최적화

| 경로 | 내용 |
| --- | --- |
| `presentation/SKAB_프로젝트3_발표_5분.pptx` | 발표용 (16장, 5분: 표지 + 데이터 분석 4 · 모델 설계 4 · 성능 개선 4 · 결과 해석 3) — 슬라이드 노트에 발표 대본 |
| `presentation/SKAB_프로젝트3_발표_상세(질의응답용).pptx` | 상세본 (45장) — 질의응답 대비 |
| `v4/` | 실험 코드·결과·그림·발표 생성 코드 — 실행 방법은 [v4/README.md](v4/README.md) |
| `vendor/skab` | SKAB 원본 데이터 (waico/SKAB, 커밋은 `vendor/sources.lock.json`) |
| `vendor/catch` | CATCH 저자 공개 코드 중 모델 본체 (decisionintelligence/CATCH) |
| `8주차_*.pdf` | 과제 안내 자료 |

이전 v1~v3 실험(34개 파일 단일 모델·전역 임계값 방식)은 SKAB 공식 프로토콜과 달라 폐기하고, 2026-11-09에 v4로 다시 설계·실험했다.
