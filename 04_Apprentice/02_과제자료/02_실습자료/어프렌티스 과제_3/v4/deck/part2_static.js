// 결과와 무관한 2·3장 설명 슬라이드와 부록
const L = require('./lib');
const { HEX, MODEL, MODELS, MX, W, FIG, fitImage, content, text, bullets, card, modelPill, numCircle, caption, table } = L;
const { S2, S3 } = require('./part1');

function trainingSetup(pres, D) {
  const s = content(pres, S2, '2-5 학습 설정', '같은 데이터 · 표준화 · 경보 규칙으로 네 모델을 공정하게 비교');
  const rows = [['모델', '입력', '주요 하이퍼파라미터', '학습', '이상 점수'],
    [{ text: 'IF', options: { bold: true, color: MODEL.IF } }, '1시점 × 8', '트리 300개 · 표본 256개', '파일별 1회 적합', '−(평균 고립 깊이)'],
    [{ text: 'PCA', options: { bold: true, color: MODEL.PCA } }, '1시점 × 8', '설명분산 85% (성분 6–7개)', '파일별 1회 적합', 'SPE (Q 통계량)'],
    [{ text: 'Conv-AE', options: { bold: true, color: '0F8A5F' } }, '60초 × 8', 'Conv 32→16 (stride 2) · Dropout 0.2', 'Adam 학습률 0.001 · 배치 32 · ≤100 epoch', '창 평균 |x − x′|'],
    [{ text: 'CATCH', options: { bold: true, color: 'B37900' } }, '64초 × 8', '패치 16/8 · d_model 64 · 3층 · 2 heads', 'Adam 학습률 0.0001 (마스크 0.00001) · 배치 32 · ≤100 epoch', '시간 오차 + 0.05 × 주파수 오차']];
  table(s, rows, MX, 1.6, 12.1, [1.3, 1.25, 3.75, 3.4, 2.4], { fontSize: 13, rowH: 0.52, zebra: true });
  const ctrl = [
    ['같은 분할', '34개 파일 모두 앞 400행 학습 · 나머지 테스트 (23,801시점)'],
    ['같은 표준화', '파일별 학습 구간 평균·표준편차 (테스트 통계 미사용)'],
    ['같은 경보 규칙', '학습 구간 점수의 99백분위를 넘으면 경보'],
    ['같은 seed', '0 · 1 · 2 세 번 반복 후 평균 (PCA는 결정적이라 1회)'],
    ['조기종료', '신경망: 학습 창의 마지막 10%를 검증으로 떼어 5 epoch 무개선 시 중단'],
  ];
  ctrl.forEach(([a, b], i) => {
    const y = 4.55 + i * 0.46;
    text(s, a, MX, y, 1.6, 0.4, { fontSize: 13.5, bold: true, color: HEX.teal, valign: 'middle' });
    text(s, b, MX + 1.6, y, 10.5, 0.4, { fontSize: 13.5, valign: 'middle' });
  });
  s.addNotes('학습 설정입니다. IF와 PCA는 한 시점의 8개 센서 값을 입력으로 받고, Conv-AE와 CATCH는 60초, 64초 창을 받습니다. 하이퍼파라미터는 공식 예제나 원 논문의 기본값을 따랐고, CATCH 학습률만 정상 검증 손실로 골랐습니다. 비교가 공정하도록 네 모델 모두 같은 분할, 같은 표준화, 같은 경보 규칙을 썼고, 무작위성이 있는 모델은 seed 세 개로 반복해 평균을 냈습니다.');
}

function metricsSlide(pres, D) {
  const E = D.eda;
  const s = content(pres, S2, '2-6 평가지표 6종', '임계값 의존 · 임계값 무관 · 구간 기반의 세 관점');
  const groups = [
    ['임계값 의존 (경보 품질)', ['Precision', '경보 중 실제 이상의 비율 — 높을수록 헛경보가 적음'], ['Recall', '실제 이상 중 잡아낸 비율 — 높을수록 놓침이 적음'],
      ['F1', 'Precision과 Recall의 조화평균 — 공식 리더보드 주 지표']],
    ['임계값 무관 (탐지 능력)', ['AUROC', '이상 시점에 더 높은 점수를 줄 확률. 0.5 = 무작위'],
      ['AUPRC', '정밀도–재현율 곡선 면적. 무작위 = 이상 비율(' + L.f2(E.test_anom_ratio_macro) + ')'], null],
    ['구간 기반 (시계열 특성)', ['Range-F1', '이상 "구간"을 얼마나 겹쳐 잡았는지 (Tatbul 2018). 잘게 쪼개진 경보는 감점'], null, null],
  ];
  const cw = 3.95;
  groups.forEach(([h, ...items], i) => {
    const x = MX + i * (cw + 0.13);
    card(s, x, 1.6, cw, 4.05);
    text(s, h, x + 0.25, 1.75, cw - 0.5, 0.35, { fontSize: 15, bold: true, color: HEX.teal });
    items.filter(Boolean).forEach(([m, d], j) => {
      const y = 2.25 + j * 1.1;
      text(s, m, x + 0.25, y, cw - 0.5, 0.35, { fontSize: 16, bold: true });
      text(s, d, x + 0.25, y + 0.38, cw - 0.5, 0.65, { fontSize: 12.5, color: HEX.muted });
    });
  });
  text(s, '보조 지표: FAR(정상 시점 중 경보 비율) · 이상 구간 탐지율 · 평균 탐지 지연(초) · PA-F1(점 조정 F1, 과대평가 확인용)',
    MX + 2 * (cw + 0.13) + 0.25, 3.55, cw - 0.5, 1.9, { fontSize: 12.5 });
  card(s, MX, 5.85, 12.1, 0.85, { fill: HEX.tealSoft });
  text(s, [{ text: '집계 방법  ', options: { bold: true, color: HEX.teal } },
    { text: '파일마다 지표 계산 → 34개 파일 단순 평균 → seed 3개 평균. 공식 리더보드와 비교할 때만 34개 파일 혼동행렬을 합산(pooled)한 F1·FAR·MAR 사용. 점 조정(PA)은 주 지표에 적용하지 않음.' }],
  MX + 0.3, 5.92, 11.5, 0.72, { fontSize: 13, valign: 'middle' });
  s.addNotes('평가지표는 여섯 개를 썼고 세 관점으로 나눴습니다. Precision, Recall, F1은 임계값을 정한 뒤의 경보 품질입니다. AUROC와 AUPRC는 임계값과 상관없이 이상 시점에 더 높은 점수를 주는지, 즉 모델 자체의 탐지 능력을 봅니다. Range-F1은 시계열 이상이 구간으로 나타난다는 점을 반영해, 이상 구간을 얼마나 겹쳐 잡았는지를 봅니다. 강의에서 주의하라고 했던 점 조정 방식은 F1을 부풀리기 때문에 주 지표에는 쓰지 않고 참고용으로만 계산했습니다.');
}

function designSlide(pres, D) {
  const s = content(pres, S3, '3-1 개선 실험 설계', '네 축에서 한 번에 한 가지만 변경, 기본 실험과 짝지어 비교');
  const axes = [
    ['데이터', 'anomaly-free 사용', ['단독 학습: anomaly-free만으로 학습', '추가 학습: 파일 400행 + anomaly-free'], '4모델 × 2조건'],
    ['입력', '센서군 제거 (어블레이션)', ['진동 · 유체(압력·유량) · 전기(전류·전압) · 열(온도 2종) 그룹을 하나씩 제거'], '4모델 × 4조건'],
    ['구조', '구성요소·하이퍼파라미터', ['Conv-AE: 병목 제거 · 창 30/120초', 'CATCH: RevIN · 채널 마스크 · 주파수 손실 · 주파수 점수 제거, 창 32/128', 'IF: 시간 특징 · 트리 100개 / PCA: 분산 95·99% · T²+Q', '효과가 확인된 요소의 결합'], '모델별 3–7조건'],
    ['판정', '임계값 · 후처리 최적화', ['임계값 계수 k = 0.5–5 (7단계)', '연속 n초 초과 시에만 경보 (n = 1·5·10·30·60)', '신경망: 검증 창으로 임계값 보정', '선택 기준: FAR 15% 이하에서 F1 최대'], '재학습 없이 점수 재평가'],
  ];
  const cw = 2.92;
  axes.forEach(([a, b, items, n], i) => {
    const x = MX + i * (cw + 0.137);
    card(s, x, 1.6, cw, 4.2);
    numCircle(s, i + 1, x + 0.22, 1.78, 0.48, { fontSize: 15 });
    text(s, a, x + 0.85, 1.78, cw - 1.0, 0.48, { fontSize: 18, bold: true, valign: 'middle' });
    text(s, b, x + 0.22, 2.42, cw - 0.4, 0.35, { fontSize: 13.5, bold: true, color: HEX.teal });
    bullets(s, items, x + 0.22, 2.9, cw - 0.4, 2.3, { fontSize: 12.5 });
    text(s, n, x + 0.22, 5.35, cw - 0.4, 0.3, { fontSize: 12, color: HEX.muted, bold: true });
  });
  card(s, MX, 6.0, 12.1, 0.72, { fill: HEX.tealSoft });
  text(s, [{ text: '통제 원칙  ', options: { bold: true, color: HEX.teal } },
    { text: '바꾸는 요소 1개 외에는 분할 · 표준화 · seed · 경보 규칙을 기본 실험과 동일하게 유지. 학습 실행 총 ' + (D.extra ? D.extra.n_train_runs : '–') + '회 (34개 파일 × 구성 × seed).' }],
  MX + 0.3, 6.06, 11.5, 0.6, { fontSize: 13, valign: 'middle' });
  s.addNotes('성능 개선 실험은 데이터, 입력, 구조, 판정의 네 축으로 나눴습니다. 강의에서 강조한 것처럼 한 번에 한 요소만 바꾸고, 나머지 조건은 기본 실험과 똑같이 맞춰 짝지어 비교했습니다. 데이터 축은 anomaly-free 사용 여부, 입력 축은 센서 그룹 제거, 구조 축은 모델별 구성요소 제거와 창 길이 같은 하이퍼파라미터, 판정 축은 임계값과 연속 경보 조건입니다. 판정 축은 학습을 다시 할 필요 없이 저장한 점수로 다시 평가했습니다.');
}

function appendix(pres, D) {
  pres.addSection({ title: '부록' });
  let s = content(pres, '부록', 'A1 전체 파일 그래프 — valve1 · valve2', '20개 밸브 실험: 유량이 미세하게 떨어지는 것이 주된 이상 신호');
  fitImage(s, FIG('eda/atlas_valve.png'), MX, 1.45, 12.1, 5.1, { alt: 'valve 파일 20개 센서 히트맵' });
  caption(s, '색 = 학습 구간 기준 표준화 편차(빨강 증가 · 파랑 감소, 로그 눈금) · 위쪽 빨간 막대 = 이상 라벨 · 점선 = 학습/테스트 경계(400행)', MX, 6.62, 12.1);
  s = content(pres, '부록', 'A2 전체 파일 그래프 — other 1–14', '이상 유형마다 반응 센서가 다르고, 정상 구간에도 온도 드리프트 존재');
  fitImage(s, FIG('eda/atlas_other.png'), MX, 1.45, 12.1, 5.1, { alt: 'other 파일 14개 센서 히트맵' });
  caption(s, '색 = 학습 구간 기준 표준화 편차(빨강 증가 · 파랑 감소, 로그 눈금) · 위쪽 빨간 막대 = 이상 라벨 · 점선 = 학습/테스트 경계(400행)', MX, 6.62, 12.1);
}

module.exports = { trainingSetup, metricsSlide, designSlide, appendix };
