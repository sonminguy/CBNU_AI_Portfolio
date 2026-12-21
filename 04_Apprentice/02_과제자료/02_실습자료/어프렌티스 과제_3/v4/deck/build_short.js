// 5분 발표용 축약본: node v4/deck/build_short.js [출력경로]
// 상세본(build_deck.js)과 같은 데이터(deck_data.json)·테마를 쓰고, 단계마다 핵심 메시지 1개만 남긴다.
const fs = require('fs');
const path = require('path');
const pptxgen = require('pptxgenjs');
const L = require('./lib');
const { HEX, MODEL, MODELS, MX, W, FIG, fitImage, step, text, bullets, card, modelPill, numCircle, caption, table, barChart,
  f2, f3, pct, sgn } = L;
const { helpers } = require('./part3');
const { MLAB } = require('./part2');
const { CNAME } = require('./part4');

const S1 = '1. 데이터 분석', S2 = '2. 이상탐지 모델 설계 및 구현', S3 = '3. 성능 개선 및 최적화', S4 = '4. 결과 분석 및 해석';
const METRICS = ['precision', 'recall', 'f1', 'auroc', 'auprc', 'range_f1'];
const MNAME = { precision: 'Precision', recall: 'Recall', f1: 'F1', auroc: 'AUROC', auprc: 'AUPRC', range_f1: 'Range-F1' };

function build(pres, D) {
  const H = helpers(D);
  const { S, G, OP } = H;
  const E = D.eda;
  const cv = Object.fromEntries(D.cv.map((r) => [r.model, r]));
  const o = (m) => cv[m].oracle;
  const FS = (set, m) => D.far_split.find((r) => r.setting === set && r.model === m);

  // ------------------------------------------------------------ 표지
  pres.addSection({ title: '표지' });
  let s = pres.addSlide({ masterName: 'TITLE', sectionTitle: '표지' });
  text(s, '어프렌티스 프로젝트 3 · 이상탐지 모델 적용, 성능 최적화', 0.8, 1.05, 7.2, 0.4, { fontSize: 14, color: HEX.navyText });
  text(s, 'SKAB 펌프 테스트베드\n시계열 이상탐지', 0.8, 1.55, 7.0, 1.9, { fontSize: 40, bold: true, color: HEX.white });
  text(s, '4개 모델 비교 · anomaly-free 활용 검증 · 어블레이션과 임계값 최적화', 0.8, 3.65, 7.0, 0.9, { fontSize: 14, color: HEX.navyText });
  fitImage(s, FIG('eda/cover.png'), 7.85, 1.0, 4.9, 3.7, { alt: 'other/7 진동 신호와 이상 구간' });
  ['01  데이터 분석', '02  모델 설계 및 구현', '03  성능 개선 및 최적화', '04  결과 분석 및 해석'].forEach((t, i) =>
    text(s, t, 0.8 + i * 3.0, 6.25, 2.9, 0.4, { fontSize: 13, color: HEX.navyText }));
  s.addShape('line', { x: 0.8, y: 6.05, w: 11.7, h: 0, line: { color: '3A5269', width: 0.75 } });

  // ------------------------------------------------------------ 1-1 데이터 구성 (센서 + 파일 + 기준선)
  pres.addSection({ title: S1 });
  s = step(pres, S1, '① 데이터 구성 — 물 순환 펌프 테스트베드, 센서 8개 · 고장 실험 34개 + 정상 파일 1개');
  const sensorRows = [['그룹', '센서 (열 이름)', '의미', '단위'],
    ['진동', 'Accelerometer1RMS', '펌프 진동 가속도 1', 'g'], ['진동', 'Accelerometer2RMS', '펌프 진동 가속도 2', 'g'],
    ['유체', 'Pressure', '펌프 후단 배관 압력', 'bar'], ['유체', 'Volume Flow RateRMS', '순환 유량', 'L/min'],
    ['전기', 'Current', '모터 전류', 'A'], ['전기', 'Voltage', '모터 전압', 'V'],
    ['열', 'Temperature', '모터 몸체 온도', '°C'], ['열', 'Thermocouple', '순환 유체 온도', '°C'],
    ['라벨', 'anomaly · changepoint', '이상 시점 · 변화점 (0/1)', '–']];
  text(s, '센서 항목', MX, 1.5, 3, 0.3, { fontSize: 13, bold: true, color: HEX.teal });
  table(s, sensorRows, MX, 1.82, 5.8, [0.62, 2.1, 2.43, 0.65], { fontSize: 11.5, rowH: 0.31, zebra: true });
  caption(s, `1초 간격 · ${E.rows_total.toLocaleString()}행(약 ${(E.rows_total / 3600).toFixed(1)}시간) · 결측값 없음`, MX, 5.0, 5.8, { h: 0.28 });
  const op = E.operating_points;
  const fileRows = [['묶음', '파일', '모사한 이상(고장)', '수집일', '유량'],
    ['valve1', '16개', '펌프 입구 밸브 닫힘', '03-09', `${op.valve1.flow.toFixed(0)}`],
    ['valve2', '4개', '펌프 출구 밸브 닫힘', '03-09', `${op.valve2.flow.toFixed(0)}`],
    ['other/1–4', '4개', '유체 누수·추가', '03-01', `${op.other_low.flow.toFixed(0)}`],
    ['other/5–14', '10개', '회전자 불균형 5종 · 수량 증가 · 캐비테이션 · 고온수', '02-08', `${op.other_high.flow.toFixed(0)}`],
    [{ text: 'anomaly-free', options: { bold: true, color: HEX.teal } }, '1개', '고장 없는 정상 운전', '02-08', `${op.af.flow.toFixed(0)}`]];
  text(s, '파일 구성', 6.6, 1.5, 3, 0.3, { fontSize: 13, bold: true, color: HEX.teal });
  table(s, fileRows, 6.6, 1.82, 6.13, [1.3, 0.6, 2.88, 0.7, 0.65], { fontSize: 11.5, rowH: 0.42, zebra: true });
  caption(s, '수집일 = 2020년 · 유량 = 정상 구간 중앙값(L/min) → 정상 운전점이 세 가지', 6.6, 5.0, 6.13, { h: 0.28 });
  const stats = [
    [pct(E.test_anom_ratio_pooled, 0), '테스트 구간의 이상 비율', '파일마다 앞 400행 이후를 테스트로 쓰면 절반 이상이 이상'],
    [f2(E.all_alarm_f1_macro), '기준선 F1 (전부 경보)', '모든 시점에 경보만 울려도 얻는 F1 → 결과 비교의 기준'],
    ['104 / 400', 'other/2 정상 학습 행', '104행부터 이상 시작 → 앞 400행 중 정상 104행만 학습'],
  ];
  stats.forEach(([big, lab, sub], i) => {
    const x = MX + i * 4.1;
    card(s, x, 5.42, 3.9, 1.28);
    text(s, big, x + 0.2, 5.5, 1.55, 0.55, { fontSize: 22, bold: true, color: HEX.teal, valign: 'middle' });
    text(s, lab, x + 1.75, 5.52, 2.05, 0.5, { fontSize: 12.5, bold: true, valign: 'middle' });
    text(s, sub, x + 0.2, 6.1, 3.55, 0.5, { fontSize: 11.5, color: HEX.muted });
  });

  // ------------------------------------------------------------ 1-2 대표 시계열
  s = step(pres, S1, '② 정상/이상 패턴 — 이상 유형마다 다른 센서에서 수준 변화로 발생');
  fitImage(s, FIG('eda/representative_series.png'), MX, 1.5, 9.15, 5.15, { align: 'left', alt: '이상 유형별 대표 시계열' });
  card(s, 9.95, 1.55, 2.78, 5.1);
  text(s, '읽는 법', 10.15, 1.68, 2.4, 0.32, { fontSize: 13, bold: true, color: HEX.teal });
  text(s, '파란 배경 = 학습 구간(앞 400행)\n빨간 배경 = 이상 라벨 구간', 10.15, 2.0, 2.45, 0.7, { fontSize: 11.5, color: HEX.muted });
  bullets(s, [
    [{ text: '밸브: ', bold: true }, { text: '유량 감소 (valve1/15: 32→23)' }],
    [{ text: '누수: ', bold: true }, { text: '유량 소폭 감소 (76→74)' }],
    [{ text: '불균형: ', bold: true }, { text: '진동 3배 계단 상승' }],
    [{ text: '캐비테이션: ', bold: true }, { text: '유량 급감' }],
    [{ text: '고온수: ', bold: true }, { text: '유체 온도 +4℃' }],
  ], 10.15, 2.8, 2.45, 3.0, { fontSize: 12.5, paraSpaceAfter: 7 });
  text(s, '→ 센서 하나만 보는 규칙으로는 모든 유형을 잡기 어려움', 10.15, 5.75, 2.45, 0.8, { fontSize: 12, bold: true });

  // ------------------------------------------------------------ 1-4 센서 반응 지문
  s = step(pres, S1, '③ 센서별 반응 — 유량·진동·온도만 반응, 전류·전압·압력은 거의 무반응');
  fitImage(s, FIG('eda/sensor_fingerprint.png'), MX, 1.5, 12.1, 4.1, { alt: '파일별 센서 반응 히트맵' });
  caption(s, '칸 값 = 이상 구간 평균이 학습 구간 정상보다 표준편차(σ) 몇 배 움직였는지 · 빨강 증가 / 파랑 감소 · 열 1개 = 파일 1개', MX, 5.62, 12.1, { h: 0.3, fontSize: 11 });
  [['밸브 · 누수', '유량 감소 −4 ~ −16σ', '변화가 작아 탐지 난이도 높음'], ['회전자 불균형', '진동 급증 +70 ~ +210σ', '매우 뚜렷함'],
    ['캐비테이션 · 고온수', '유량 −90σ · 유체 온도 +210σ', '센서 1개에 집중'], ['전류 · 전압 · 압력', '모든 파일 |Δ| < 0.5σ', '이상 정보 없음 → 잡음 입력']].forEach(([a, b2, c], i) => {
    const x = MX + i * 3.05;
    card(s, x, 5.98, 2.9, 0.85);
    text(s, a, x + 0.15, 6.03, 2.65, 0.28, { fontSize: 12.5, bold: true });
    text(s, b2, x + 0.15, 6.3, 2.65, 0.26, { fontSize: 11.5, color: HEX.teal, bold: true });
    text(s, c, x + 0.15, 6.55, 2.65, 0.26, { fontSize: 11, color: HEX.muted });
  });

  // ------------------------------------------------------------ 1-5 anomaly-free
  s = step(pres, S1, '④ anomaly-free 검토 — 10개 파일과만 운전 조건 일치 → 파일별 앞 400행의 정상 구간으로 학습');
  fitImage(s, FIG('eda/operating_points.png'), MX, 1.45, 6.4, 5.1, { align: 'left', alt: '파일별 정상 운전점' });
  card(s, 7.25, 1.55, 5.48, 2.2);
  text(s, '제공자 설명 (GitHub issue #9)', 7.5, 1.68, 5.0, 0.32, { fontSize: 13, bold: true, color: HEX.teal });
  text(s, '"anomaly-free는 다른 데이터와 특성이 너무 달라,\n잘못된 패턴을 학습시킨다 “\n\n“각 파일의 처음 400포인트로 학습하라"', 7.5, 2.05, 5.0, 1.6, { fontSize: 14, italic: true });
  card(s, 7.25, 3.9, 5.48, 2.75, { fill: HEX.tealSoft });
  const dsg = E.af_distance_sigma;
  bullets(s, [
    [{ text: '원인 확인: ', bold: true }, { text: `anomaly-free는 유량 ${E.operating_points.af.flow.toFixed(0)} L/min 운전점 → 같은 날 수집한 other/5~14와만 일치, 밸브 파일과는 유량 ${Math.round(dsg.valve1.Flow)}σ · 진동 ${Math.round(dsg.valve1.Accel1)}σ 차이` }],
    [{ text: '학습 방식: ', bold: true }, { text: '파일마다 앞 400행 중 정상 행만으로 표준화·학습, 400행 이후 전부 테스트 (준지도 이상탐지)' }],
    [{ text: '라벨 사용: ', bold: true }, { text: '학습 구간의 정상 확인(other/2는 정상 104행만 사용)과 평가에만 사용' }],
  ], 7.5, 4.05, 5.0, 2.5, { fontSize: 13, paraSpaceAfter: 8 });
  caption(s, '점 1개 = 파일 1개의 학습 구간 중앙값 · ★ = anomaly-free', MX, 6.62, 6.4, { h: 0.28, fontSize: 11 });

  // ------------------------------------------------------------ 2-1 모델
  pres.addSection({ title: S2 });
  s = step(pres, S2, '① 모델 선정과 평가 방법 — 접근이 다른 4개 모델, 같은 데이터·같은 경보 규칙으로 비교');
  const M = [
    ['IF', '고립 깊이 · 트리', '무작위 분할로\n빨리 고립되는 점 = 이상', '1시점 × 8센서', '트리 300개', '평균 고립 깊이', '가정 없음·빠름 · 공식 기준선'],
    ['PCA', '재구성 오차 · 선형', '주성분으로 복원했을 때\n남는 잔차', '1시점 × 8센서', '설명분산 85%', '잔차 제곱합(SPE)', '센서 간 선형 관계 위반 탐지'],
    ['ConvAE', '재구성 오차 · 딥러닝', 'Conv 병목(32→16)으로\n압축 후 복원', '60초 × 8센서', 'Adam 학습률 0.001', '창 평균 복원 오차', '시간 패턴 학습 · 리더보드 1위'],
    ['CATCH', 'SOTA (ICLR 2025)', '주파수 패치마다 연결할\n센서를 골라 Transformer로 복원', '64초 × 8센서', 'Adam 학습률 0.0001', '시간+주파수 오차', '최신 다변량 이상탐지 SOTA'],
  ];
  M.forEach(([m, kind, idea, inp, cfg, score, why], i) => {
    const x = MX + i * 3.05, w = 2.9, y = 1.55;
    card(s, x, y, w, 3.85);
    modelPill(s, m, x + 0.2, y + 0.2, 1.35);
    text(s, kind, x + 0.2, y + 0.7, w - 0.4, 0.32, { fontSize: 13, bold: true, color: HEX.teal });
    text(s, idea, x + 0.2, y + 1.05, w - 0.4, 0.8, { fontSize: 13.5 });
    [['입력', inp], ['설정', cfg], ['점수', score]].forEach(([a, v], j) => {
      text(s, a, x + 0.2, y + 1.9 + j * 0.42, 0.6, 0.38, { fontSize: 12, color: HEX.muted, valign: 'middle' });
      text(s, v, x + 0.8, y + 1.9 + j * 0.42, w - 1.0, 0.38, { fontSize: 13, valign: 'middle' });
    });
    text(s, why, x + 0.2, y + 3.25, w - 0.4, 0.45, { fontSize: 12, bold: true, color: HEX.muted, valign: 'middle' });
  });
  card(s, MX, 5.55, 12.1, 1.15, { fill: HEX.tealSoft });
  text(s, '평가지표 6종', MX + 0.3, 5.62, 3, 0.3, { fontSize: 14, bold: true, color: HEX.teal });
  text(s, '경보 기준: 정상 학습 구간 점수의 99백분위 초과 · 모델 간 분할·표준화·seed 동일', MX + 4.5, 5.62, 7.3, 0.3, { fontSize: 12.5, color: HEX.muted, align: 'right' });
  const groups = [['경보 품질', 'Precision · Recall · F1'], ['탐지 능력 (임계값 무관)', 'AUROC · AUPRC'], ['구간 단위', 'Range-F1']];
  groups.forEach(([a, b], i) => {
    const x = MX + 0.3 + i * 3.95;
    text(s, a, x, 5.95, 3.8, 0.28, { fontSize: 12, color: HEX.muted });
    text(s, b, x, 6.22, 3.8, 0.38, { fontSize: 15, bold: true });
  });

  // 구조도 공통 도형 (s는 현재 슬라이드를 가리킴)
  const arrowR = (x, y, w2) => s.addShape('line', { x, y, w: w2, h: 0, line: { color: '8A9099', width: 1.25, endArrowType: 'triangle' } });
  const arrowD = (x, y, h2) => s.addShape('line', { x, y, w: 0, h: h2, line: { color: '8A9099', width: 1.25, endArrowType: 'triangle' } });
  const blk = (x, y, w2, h2, t1, t2, fill, strong) => {
    s.addShape('roundRect', { x, y, w: w2, h: h2, rectRadius: 0.06, fill: { color: fill }, line: { color: strong || HEX.line, width: strong ? 1.75 : 0.75 } });
    text(s, t1, x, y + 0.06, w2, h2 * 0.5, { fontSize: 11.5, bold: true, align: 'center', valign: 'middle' });
    if (t2) text(s, t2, x, y + h2 * 0.5, w2, h2 * 0.45, { fontSize: 10.5, align: 'center', valign: 'middle', color: HEX.muted });
  };

  // ------------------------------------------------------------ 2-2 IF · PCA 구조와 학습 설정
  s = step(pres, S2, '② 머신러닝 모델 구조 — IF는 트리로 고립 깊이 측정, PCA는 주성분 공간 밖 잔차로 판단');
  // IF
  card(s, MX, 1.5, 5.95, 5.2);
  modelPill(s, 'IF', MX + 0.2, 1.65, 1.35);
  text(s, 'scikit-learn 구현 · 트리 300개 · 트리당 256행', MX + 1.7, 1.65, 4.1, 0.36, { fontSize: 12, color: HEX.muted, valign: 'middle' });
  const tx = MX + 0.45, ty = 2.32;  // 트리 그림 원점 (노드 중심 기준)
  const nodes = { R: [1.35, 0], A: [0.55, 0.45], B: [2.15, 0.45], C: [1.75, 0.9], D: [2.55, 0.9], E: [1.5, 1.35], F: [2.0, 1.35], G: [2.3, 1.35], H: [2.8, 1.35] };
  [['R', 'A'], ['R', 'B'], ['B', 'C'], ['B', 'D'], ['C', 'E'], ['C', 'F'], ['D', 'G'], ['D', 'H']].forEach(([p, c]) => {
    const [x1, y1] = nodes[p], [x2, y2] = nodes[c];
    s.addShape('line', { x: tx + Math.min(x1, x2), y: ty + y1, w: Math.abs(x2 - x1), h: y2 - y1, flipH: x2 < x1, line: { color: 'A0A7B0', width: 1.25 } });
  });
  Object.entries(nodes).forEach(([k, [x, y]]) => s.addShape('ellipse', { x: tx + x - 0.12, y: ty + y - 0.12, w: 0.24, h: 0.24, fill: { color: k === 'A' ? HEX.red : '9AA3AD' }, line: { color: 'FFFFFF', width: 1 } }));
  text(s, '무작위 센서·값 분할', MX + 0.05, ty - 0.17, 1.6, 0.34, { fontSize: 10, color: HEX.muted, align: 'right', valign: 'middle' });
  text(s, '이상 → 깊이 1', tx + 0.55 - 0.7, ty + 0.62, 1.4, 0.3, { fontSize: 11, bold: true, color: HEX.red, align: 'center' });
  text(s, '정상 → 깊이 3', tx + 1.4, ty + 1.52, 1.5, 0.3, { fontSize: 11, bold: true, align: 'center' });
  [['트리 300개', '각각 무작위 분할', 'E3EDFA'], ['평균 고립 깊이', '300개 트리 평균', 'C9DCF5'], ['이상 점수', '깊이가 얕을수록 ↑', 'E3EDFA']].forEach(([a, bb, fill], i) => {
    const y = 2.1 + i * 0.7;
    blk(MX + 3.75, y, 1.95, 0.6, a, bb, fill, i === 1 ? MODEL.IF : null);
    if (i < 2) arrowD(MX + 3.75 + 0.975, y + 0.61, 0.08);
  });
  bullets(s, [
    [{ text: '원리: ', bold: true }, { text: '무작위로 고른 센서·분할값으로 데이터를 반복해 둘로 나눔 → 정상 무리에서 떨어진 이상은 몇 번 만에 고립' }],
    [{ text: '학습: ', bold: true }, { text: '파일별 정상 학습 행 · 트리마다 최대 256행 추출' }],
    [{ text: '점수: ', bold: true }, { text: '평균 고립 깊이가 얕을수록 높음 · 시점마다 계산' }],
    [{ text: '한계: ', bold: true }, { text: '한 시점만 봐서 시간 흐름(추세·지속) 미반영' }],
  ], MX + 0.25, 4.25, 5.5, 2.4, { fontSize: 14, paraSpaceAfter: 8 });
  // PCA
  const pcaInfo = JSON.parse(fs.readFileSync(path.join(L.ROOT, 'v4', 'results', 'scores', 'base', 'PCA', 'seed0.json'), 'utf8')).info;
  const ks = Object.entries(pcaInfo).filter(([f]) => f !== 'AF').map(([, v]) => v.n_components);
  const kCnt = {}; ks.forEach((k) => { kCnt[k] = (kCnt[k] || 0) + 1; });
  const kMode = +Object.keys(kCnt).sort((p, q) => kCnt[q] - kCnt[p])[0];
  const px2 = MX + 6.15;
  card(s, px2, 1.5, 5.95, 5.2);
  modelPill(s, 'PCA', px2 + 0.2, 1.65, 1.35);
  text(s, 'scikit-learn 구현 · 설명분산 85% · 파일별 학습', px2 + 1.7, 1.65, 4.1, 0.36, { fontSize: 12, color: HEX.muted, valign: 'middle' });
  [['입력', '8센서', 1.2, 'FCE6DA'], ['주성분 투영', `k = ${kMode}`, 0.75, 'F8CDB4'], ['복원', '8센서', 1.2, 'FCE6DA'], ['잔차 SPE', '(입력 − 복원)²', 0.95, 'FDF1EA']].forEach(([a, bb, hh, fill], i) => {
    const x = px2 + 0.25 + i * 1.37, y = 2.2 + (1.2 - hh) / 2;
    blk(x, y, 1.15, hh, a, bb, fill, i === 1 ? MODEL.PCA : null);
    if (i < 3) arrowR(x + 1.17, 2.8, 0.18);
  });
  text(s, `k = 설명분산 85%에 필요한 주성분 수 (34개 파일 중 ${kCnt[kMode]}개가 ${kMode}개, 범위 ${Math.min(...ks)}–${Math.max(...ks)})`, px2 + 0.25, 3.5, 5.45, 0.3,
    { fontSize: 11, bold: true, color: 'C2541F', align: 'center' });
  bullets(s, [
    [{ text: '원리: ', bold: true }, { text: '정상 학습 구간의 센서 간 상관 구조를 주성분 k개로 요약 → 이 구조를 벗어난 시점은 복원 후 잔차가 커짐' }],
    [{ text: '학습: ', bold: true }, { text: '파일별 정상 학습 행의 공분산을 고유분해해 주성분 선택 · 반복 학습 없이 한 번에 계산' }],
    [{ text: '점수: ', bold: true }, { text: '주성분 공간 밖 잔차 제곱합 SPE(Q), 시점마다 계산 → 공간 안 거리 T²는 3장 개선에서 결합' }],
    [{ text: '한계: ', bold: true }, { text: '선형 관계만 표현 · 한 시점만 봐서 시간 패턴 미반영' }],
  ], px2 + 0.25, 3.95, 5.5, 2.65, { fontSize: 14, paraSpaceAfter: 8 });

  // ------------------------------------------------------------ 2-3 Conv-AE · CATCH 구조와 학습 설정
  s = step(pres, S2, '③ 딥러닝 모델 구조 — Conv-AE는 병목 압축·복원, CATCH는 주파수 패치 + 센서 연결 선택');
  // Conv-AE
  card(s, MX, 1.5, 5.95, 5.2);
  modelPill(s, 'ConvAE', MX + 0.2, 1.65, 1.35);
  text(s, 'SKAB 공식 Conv_AE 구조 이식 · 파라미터 12,648개', MX + 1.7, 1.65, 4.1, 0.36, { fontSize: 12, color: HEX.muted, valign: 'middle' });
  const cl = [['입력', '60×8', 1.2, 'E6EEF8'], ['Conv 32', '30×32', 0.95, 'D3F0E4'], ['Conv 16', '15×16', 0.7, '9FDFC4'], ['ConvT ×2', '60×32', 0.95, 'D3F0E4'], ['출력', '60×8', 1.2, 'E6EEF8']];
  cl.forEach(([a, bb, hh, fill], i) => {
    const x = MX + 0.25 + i * 1.12, y = 2.25 + (1.2 - hh) / 2;
    blk(x, y, 0.92, hh, a, bb, fill, i === 2 ? MODEL.ConvAE : null);
    if (i < 4) arrowR(x + 0.94, 2.85, 0.16);
  });
  text(s, '병목 = 입력의 50%', MX + 0.25 + 2 * 1.12 - 0.3, 3.5, 1.55, 0.3, { fontSize: 11, bold: true, color: '0F8A5F', align: 'center' });
  bullets(s, [
    [{ text: '원리: ', bold: true }, { text: '60초 창을 절반 크기로 압축했다 복원 → 정상만 학습했으므로 처음 보는 이상은 복원 오차가 커짐' }],
    [{ text: '학습: ', bold: true }, { text: 'MSE 손실 · Adam 학습률 0.001 · 배치 32 · 검증 손실 5 epoch 정체 시 조기종료' }],
    [{ text: '점수: ', bold: true }, { text: '시점 t까지의 60초 창 평균 복원 오차 (과거만 사용)' }],
  ], MX + 0.25, 3.95, 5.5, 2.65, { fontSize: 14, paraSpaceAfter: 10 });
  // CATCH
  const cx2 = MX + 6.15;
  card(s, cx2, 1.5, 5.95, 5.2);
  modelPill(s, 'CATCH', cx2 + 0.2, 1.65, 1.35);
  text(s, 'ICLR 2025 · 저자 코드 사용 · 파라미터 510만 개', cx2 + 1.7, 1.65, 4.1, 0.36, { fontSize: 12, color: HEX.muted, valign: 'middle' });
  [['입력', '64×8'], ['RevIN', '창별 정규화'], ['FFT', '주파수 변환'], ['주파수 패치', '16칸 ×7']].forEach(([a, bb], i) => {
    const x = cx2 + 0.25 + i * 1.42;
    blk(x, 2.2, 1.2, 0.72, a, bb, i === 1 ? 'FCEFC7' : 'F7F1DE');
    if (i < 3) arrowR(x + 1.22, 2.56, 0.18);
  });
  s.addShape('roundRect', { x: cx2 + 0.25, y: 3.08, w: 3.55, h: 0.82, rectRadius: 0.06, fill: { color: 'FFF6DA' }, line: { color: MODEL.CATCH, width: 1.75 } });
  text(s, 'Channel Fusion Module', cx2 + 0.25, 3.1, 3.55, 0.36, { fontSize: 11.5, bold: true, align: 'center', valign: 'middle' });
  text(s, '마스크로 연결할 센서 쌍 선택 → 마스크드 어텐션', cx2 + 0.25, 3.44, 3.55, 0.4, { fontSize: 10.5, align: 'center', valign: 'middle', color: HEX.muted });
  arrowR(cx2 + 3.83, 3.49, 0.2);
  blk(cx2 + 4.06, 3.08, 1.64, 0.82, '헤드 · iFFT', '복원 64×8', 'F7F1DE');
  bullets(s, [
    [{ text: '원리: ', bold: true }, { text: '주파수 대역마다 관련 있는 센서끼리만 정보를 주고받게 해 잡음 센서 차단, 복원 오차로 판단' }],
    [{ text: '학습: ', bold: true }, { text: '시간 MSE + 0.005×주파수 손실 + 0.005×채널 대조 손실 · Adam 학습률 0.0001 (마스크 0.00001)' }],
    [{ text: '점수: ', bold: true }, { text: '시간 복원 오차 + 0.05×주파수 복원 오차, 64초 창 평균 (원 논문 점수식)' }],
  ], cx2 + 0.25, 4.1, 5.5, 2.5, { fontSize: 14, paraSpaceAfter: 10 });

  // ------------------------------------------------------------ 2-4 기본 성능
  s = step(pres, S2, '④ 기본 성능과 진단 — 순위는 Conv-AE 최고·SOTA CATCH 최하, 경보는 모두 실용 미달');
  const series = MODELS.map((m) => ({ name: MLAB[m], labels: METRICS.map((k) => MNAME[k]), values: METRICS.map((k) => S('base', m)[k]) }));
  barChart(pres, s, series, MX, 1.45, 7.3, 4.6, { colors: MODELS.map((m) => MODEL[m]), labelSize: 9 });
  caption(s, `34개 파일 · seed 3개 평균. 참고: AUROC 무작위 0.5 · AUPRC 무작위 ${f2(E.test_anom_ratio_macro)} · 모든 시점 경보 F1 ${f2(E.all_alarm_f1_macro)}`, MX, 6.15, 7.3, { h: 0.5 });
  const b = (m) => S('base', m);
  const diag = [
    ['IF', '보수적', `Precision ${f2(b('IF').precision)}로 최고지만 Recall ${f2(b('IF').recall)} — 이상의 절반 이상을 놓침`],
    ['PCA', '오경보', `온도 드리프트에 반응해 이상 전부터 경보 (FAR ${f2(b('PCA').far)})`],
    ['ConvAE', '임계값 문제', `AUROC ${f2(b('ConvAE').auroc)} 최고지만 FAR ${f2(b('ConvAE').far)} — 사실상 전부 경보`],
    ['CATCH', '수준 변화를 못 봄', `AUROC ${f2(b('CATCH').auroc)}, 누수 파일 ${f2(G('base', 'CATCH', 'other_low').auroc)} — 이상을 더 정상으로 판단`],
  ];
  diag.forEach(([m, tag, d], i) => {
    const y = 1.55 + i * 1.27;
    card(s, 8.15, y, 4.58, 1.15);
    modelPill(s, m, 8.32, y + 0.15, 1.15, { h: 0.32, fontSize: 12 });
    text(s, tag, 9.6, y + 0.15, 3.0, 0.32, { fontSize: 13.5, bold: true, valign: 'middle' });
    text(s, d, 8.32, y + 0.55, 4.25, 0.55, { fontSize: 12 });
  });

  // ------------------------------------------------------------ 3-1 anomaly-free
  pres.addSection({ title: S3 });
  // 비교 기준 = anomaly-free와 운전점(같은 날·유량 약 126 L/min)이 같은 other/5–14, 10개 파일
  s = step(pres, S3, '① anomaly-free 활용 비교 — 운전점이 같은 10개 파일에서도 단독·추가 모두 탐지 능력 개선 없음');
  const conds = [['base', '파일 정상 구간 (기본)', '9AA3AD'], ['af_only', 'anomaly-free 단독', 'E34948'], ['af_plus', '정상 구간 + anomaly-free', '6250D6']];
  const om = (c, m) => OP(c, m, 'match');
  caption(s, '비교 대상 = anomaly-free와 같은 날·같은 유량(약 126 L/min)인 other/5–14, 10개 파일 (나머지 24개는 운전점이 달라 제외)',
    MX, 1.4, 12.1, { h: 0.28, fontSize: 11 });
  conds.forEach(([, n, col], i) => {  // 세 그래프 공통 범례
    const x = MX + 2.2 + i * 2.85;
    s.addShape('rect', { x, y: 1.77, w: 0.17, h: 0.17, fill: { color: col }, line: { color: col } });
    text(s, n, x + 0.25, 1.7, 2.5, 0.3, { fontSize: 12, valign: 'middle' });
  });
  const dAf = (c) => MODELS.map((m) => om(c, m).auroc - om('base', m).auroc);
  const ifB = om('base', 'IF'), ifP = om('af_plus', 'IF'), pcB = om('base', 'PCA'), pcP = om('af_plus', 'PCA');
  const AFC = [
    ['auroc', 'AUROC (탐지 능력)', 0, 1.1, '탐지 능력 그대로',
      `기본 대비 ${sgn(Math.min(...dAf('af_only'), ...dAf('af_plus')), 2)} ~ ${sgn(Math.max(...dAf('af_only'), ...dAf('af_plus')), 2)} (개선 없음)`],
    ['f1', 'F1 (경보 품질)', 0, 1.1, 'F1도 오르지 않음', `합치면 IF ${f2(ifB.f1)}→${f2(ifP.f1)} · PCA ${f2(pcB.f1)}→${f2(pcP.f1)}`],
    ['far', 'FAR (오경보율 · 낮을수록 좋음)', 0, 1.15, '경보량만 변함', `합치면 오경보↓ 재현율도↓ (IF ${f2(ifB.recall)}→${f2(ifP.recall)})`],
  ];
  AFC.forEach(([k, title, lo, hi, head, body], i) => {
    const x = MX + i * 4.08;
    barChart(pres, s, conds.map(([c, n]) => ({ name: n, labels: MODELS.map((m) => MLAB[m]), values: MODELS.map((m) => om(c, m)[k]) })),
      x, 2.0, 3.95, 3.5, { colors: conds.map((c) => c[2]), title, min: lo, max: hi, major: k === 'auroc' ? 0.1 : 0.2, labelSize: 9, catSize: 11,
        legend: false, barDir: 'bar', gap: 45, extra: { catAxisOrientation: 'maxMin', valAxisHidden: true, titleFontSize: 13 } });
    card(s, x, 5.55, 3.95, 0.82, { fill: i === 2 ? HEX.tealSoft : HEX.tint });
    text(s, head, x + 0.16, 5.6, 3.65, 0.28, { fontSize: 12.5, bold: true });
    text(s, body, x + 0.16, 5.9, 3.65, 0.45, { fontSize: 11, color: HEX.muted });
  });
  caption(s, '원인: 유량은 같아도 기록 시각이 달라 온도·진동 수준이 다름 (유체 온도 약 12σ) → 정상 데이터는 양보다 그 파일 자신의 정상 상태가 중요\n* other/5는 테스트 172행이 anomaly-free 끝부분과 같은 기록이라 anomaly-free에 유리 — 빼고 9개 파일로 봐도 결론 동일',
    MX, 6.45, 12.1, { h: 0.5, fontSize: 10.5 });

  // ------------------------------------------------------------ 3-2 입력: 센서군 제거
  s = step(pres, S3, '② 입력: 센서군 제거 — 유체는 필수, 전기는 잡음, 온도는 신호이자 오경보의 원인');
  const GR = [['drop_vib', '진동 제거'], ['drop_hyd', '유체 제거'], ['drop_elec', '전기 제거'], ['drop_therm', '열 제거']];
  const dS = (c, m, k) => S(c, m)[k] - S('base', m)[k];
  const tblS = (key, lim, inv) => [['모델 (기본값)', ...GR.map((g) => g[1])]].concat(MODELS.map((m) => [
    { text: `${MLAB[m]} (${f2(S('base', m)[key])})`, options: { bold: true } },
    ...GR.map(([c]) => { const v = dS(c, m, key); return { text: sgn(v, 2), options: { fill: { color: L.divColor(inv ? -v : v, lim) }, bold: Math.abs(v) >= lim / 2 } }; })]));
  text(s, 'AUROC 변화 (탐지 능력)', MX, 1.5, 5.9, 0.3, { fontSize: 13, bold: true, color: HEX.teal });
  table(s, tblS('auroc', 0.15, false), MX, 1.82, 5.95, [1.75, 1.05, 1.05, 1.05, 1.05], { fontSize: 12, rowH: 0.36 });
  text(s, 'FAR 변화 (오경보율 · 파랑 = 감소 = 좋음)', MX + 6.15, 1.5, 5.9, 0.3, { fontSize: 13, bold: true, color: HEX.teal });
  table(s, tblS('far', 0.5, true), MX + 6.15, 1.82, 5.95, [1.75, 1.05, 1.05, 1.05, 1.05], { fontSize: 12, rowH: 0.36 });
  [['유체(압력·유량) 제거', `IF·Conv-AE·CATCH에서 가장 큰 하락 (Conv-AE AUROC ${sgn(dS('drop_hyd', 'ConvAE', 'auroc'), 2)}) → 밸브·누수·캐비테이션의 핵심 신호`],
    ['열(온도 2종) 제거', `모든 모델 FAR 감소 (PCA ${f2(S('base', 'PCA').far)}→${f2(S('drop_therm', 'PCA').far)}) · Conv-AE AUROC ${f2(S('base', 'ConvAE').auroc)}→${f2(S('drop_therm', 'ConvAE').auroc)} → 정상 중 온도 드리프트가 오경보의 주원인 (단, 고온수 파일은 IF·PCA 재현율 하락)`],
    ['전기(전류·전압) 제거', `IF F1 ${f2(S('base', 'IF').f1)}→${f2(S('drop_elec', 'IF').f1)} → 이상에 반응하지 않는 센서(데이터 분석 ③)가 빠지며 개선`]].forEach(([a, bb], i) => {
    const y = 4.15 + i * 0.85;
    card(s, MX, y, 12.1, 0.75, { fill: i === 1 ? HEX.tealSoft : HEX.tint });
    text(s, a, MX + 0.2, y, 2.6, 0.75, { fontSize: 13.5, bold: true, valign: 'middle' });
    text(s, bb, MX + 2.8, y, 9.15, 0.75, { fontSize: 13, valign: 'middle' });
  });

  // ------------------------------------------------------------ 3-3 구조: 구성요소 어블레이션
  s = step(pres, S3, '③ 구조: 구성요소 어블레이션 — CATCH는 RevIN, PCA는 T², Conv-AE는 병목과 무관');
  // [모델, 막대(구성, 라벨), 바꾼 구성요소 설명, 결과 제목, 해석]
  const AB = [
    ['CATCH', [['base', '기본'], ['catch_no_revin', 'RevIN\n제거'], ['catch_no_mask', '채널 마스크\n제거'], ['catch_no_freq_loss', '주파수 손실\n제거']],
      [['RevIN', '입력 창마다 평균·표준편차로 정규화했다가 출력에서 되돌리는 층'],
        ['채널 마스크', '주파수 패치마다 정보를 주고받을 센서 쌍을 고르는 0/1 마스크 (제거 = 모든 센서 연결)'],
        ['주파수 손실', '학습 손실 중 주파수 영역 복원 오차 항 (0.005×)']],
      `RevIN 제거로 ${f2(S('base', 'CATCH').auroc)}→${f2(S('catch_no_revin', 'CATCH').auroc)}`, '창 평균을 빼는 RevIN이 "수준 변화" 신호를 지움 · 마스크·주파수 손실은 영향 거의 없음'],
    ['PCA', [['base', '기본\n(SPE)'], ['pca_var99', '분산\n99%'], ['pca_t2q', 'T²+Q\n결합']],
      [['SPE(Q)', '주성분 공간 밖으로 벗어난 잔차 제곱합 = 상관 구조 위반 정도 (기본 점수)'],
        ['T²', '주성분 공간 안에서 정상 중심까지의 거리 (주성분 점수² ÷ 분산의 합)'],
        ['분산 99%', '주성분 수를 설명분산 85% → 99% 기준으로 늘림']],
      `T² 추가로 ${f2(S('base', 'PCA').auroc)}→${f2(S('pca_t2q', 'PCA').auroc)}`, 'Q만으로는 주성분 방향의 유량 감소를 놓침 → 공식 리더보드 T²+Q와 같은 결론'],
    ['ConvAE', [['base', '기본\n(60초)'], ['cae_nobottleneck', '병목\n제거'], ['cae_w30', '창\n30초'], ['cae_w120', '창\n120초*']],
      [['병목', '인코더 Conv의 stride 2로 시간축을 60→15칸으로 압축 (제거 = stride 1, 압축 없음)'],
        ['창', '한 번에 입력하는 구간 길이 (기본 60초)']],
      `병목 제거해도 ${f2(S('base', 'ConvAE').auroc)}→${f2(S('cae_nobottleneck', 'ConvAE').auroc)}`, '압축 없이도 성능 그대로 → 약점은 구조가 아니라 입력·임계값'],
  ];
  const wAB = [3.93, 3.93, 3.94];
  let xAB = MX;
  AB.forEach(([m, vars, gloss, head, why], i) => {
    const w2 = wAB[i];
    barChart(pres, s, [{ name: 'AUROC', labels: vars.map((v) => v[1]), values: vars.map(([c]) => S(c, m).auroc) }], xAB, 1.4, w2, 2.55,
      { colors: [MODEL[m]], min: 0.5, max: 0.9, major: 0.1, labelSize: 10, catSize: 10, title: `${MLAB[m]} · AUROC`, legend: false });
    card(s, xAB, 4.0, w2 - 0.12, 2.6, { fill: HEX.tint });
    text(s, '바꾼 구성요소', xAB + 0.18, 4.07, w2 - 0.45, 0.25, { fontSize: 10.5, bold: true, color: HEX.teal });
    text(s, gloss.map(([term, desc], j) => [{ text: `${term}: `, options: { bold: true, color: HEX.ink } },
      { text: desc, options: { breakLine: j < gloss.length - 1 } }]).flat(), xAB + 0.18, 4.33, w2 - 0.42, 1.15,
    { fontSize: 10, color: HEX.muted, paraSpaceAfter: 2 });
    s.addShape('line', { x: xAB + 0.18, y: 5.52, w: w2 - 0.48, h: 0, line: { color: HEX.line, width: 0.75 } });
    text(s, head, xAB + 0.18, 5.58, w2 - 0.45, 0.32, { fontSize: 13, bold: true, color: HEX.teal });
    text(s, why, xAB + 0.18, 5.92, w2 - 0.45, 0.62, { fontSize: 11.5 });
    xAB += w2 + 0.15;
  });
  caption(s, '* 창 120초: other/2는 정상 학습 구간(104행)이 창보다 짧아 학습할 수 없어 33개 파일 평균', MX, 6.68, 12.1, { h: 0.28, fontSize: 10.5 });

  // ------------------------------------------------------------ 3-4 판정: 임계값 · 연속경보
  // 각 모델의 최종 입력 구성에서 k만 바꿔 본 결과 (연속 조건 n은 선택값 고정) — 4-① 최종 결과와 같은 설정
  const TF = JSON.parse(fs.readFileSync(path.join(L.ROOT, 'v4', 'results', 'tables', 'threshold_final.json'), 'utf8'));
  s = step(pres, S3, '④ 판정: 임계값 · 연속경보 — 오경보 15% 이하에서 F1 최대: IF·PCA는 낮추고 Conv-AE·CATCH는 높임');
  fitImage(s, FIG('results/threshold_final.png'), MX, 1.38, 7.75, 5.3, { align: 'left', alt: '모델별 임계값 계수 k에 따른 F1과 오경보율' });
  caption(s, '각 모델의 최종 입력 구성 기준(4장 ① 표와 같은 설정) · 34개 파일 평균 · 기본 k=1 = 학습 점수 99백분위', MX, 6.7, 7.75, { h: 0.26, fontSize: 10 });
  card(s, 8.5, 1.45, 4.23, 5.25, { fill: HEX.tint });
  text(s, '왜 방향이 반대인가', 8.72, 1.55, 3.9, 0.32, { fontSize: 14, bold: true, color: HEX.teal });
  text(s, '학습에 안 쓴 정상 구간 점수 ÷ 학습 점수 (파일별 중앙값)', 8.72, 1.88, 3.9, 0.28, { fontSize: 10.5, color: HEX.muted });
  const bx = 9.75, bw = 2.5, rMax = 2.0;  // 막대: 비율 0~2를 폭 2.5"에 표시
  MODELS.forEach((m, i) => {
    const r = TF[m].unseen_over_train, y = 2.28 + i * 0.42;
    text(s, MLAB[m], 8.72, y, 1.0, 0.32, { fontSize: 12, bold: true, valign: 'middle' });
    s.addShape('rect', { x: bx, y: y + 0.04, w: bw * Math.min(r, rMax) / rMax, h: 0.24, fill: { color: MODEL[m] }, line: { color: MODEL[m] } });
    text(s, `${f2(r)}배`, bx + bw * Math.min(r, rMax) / rMax + 0.06, y, 0.75, 0.32, { fontSize: 11.5, valign: 'middle' });
  });
  s.addShape('line', { x: bx + bw / rMax, y: 2.22, w: 0, h: 1.72, line: { color: HEX.ink, width: 1, dashType: 'dash' } });
  text(s, '1배 = 학습 때와 같음', bx + bw / rMax - 0.9, 3.95, 1.8, 0.24, { fontSize: 9.5, color: HEX.muted, align: 'center' });
  const near1 = ['IF', 'PCA'].map((m) => f2(TF[m].unseen_over_train)), hi = ['CATCH', 'ConvAE'].map((m) => f2(TF[m].unseen_over_train));
  bullets(s, [
    [{ text: '≈1배 (IF·PCA): ', bold: true }, { text: '기본 임계값이 보수적 → 낮춰서 놓친 이상을 더 잡음' }],
    [{ text: `${hi[0]}–${hi[1]}배 (Conv-AE·CATCH): `, bold: true }, { text: '신경망이 학습 창에 맞춰져 처음 보는 정상도 임계값을 넘음 → 높여서 오경보를 줄임' }],
    [{ text: '선택 규칙: ', bold: true }, { text: `FAR 15% 이하에서 F1 최대인 k와 연속 n초 (IF ${TF.IF.n}초 · CATCH ${TF.CATCH.n}초)` }],
  ], 8.72, 4.3, 3.85, 2.35, { fontSize: 12, paraSpaceAfter: 7 });

  // ------------------------------------------------------------ 4 결과 종합
  pres.addSection({ title: S4 });
  const oF1 = MODELS.map((m) => o(m).f1);
  const f1Range = `${f2(Math.min(...oF1))}–${f2(Math.max(...oF1))}`;
  s = step(pres, S4, `① 최종 결과 — 네 모델 모두 FAR 15% 이하에서 F1 ${f1Range}, 절반 파일 교차 확인에서도 개선 유지`);
  const rows = [['모델', '최종 조건', 'F1 (기본 → 최종)', 'FAR (기본 → 최종)', 'AUROC (기본 → 최종)', '교차 확인 F1']].concat(MODELS.map((m) => {
    const oo = o(m), bb = S('base', m);
    const cn = { combo_vib_hyd: '− 전기 · − 열', drop_elec: '− 전기(전류·전압)' }[oo.config] || CNAME[oo.config];
    return [{ text: MLAB[m], options: { bold: true } }, `${cn} · k=${oo.k} · 연속 ${oo.n}초`,
      { text: `${f3(bb.f1)} → ${f3(oo.f1)}`, options: { bold: true } }, `${f3(bb.far)} → ${f3(oo.far)}`, `${f3(bb.auroc)} → ${f3(oo.auroc)}`,
      { text: f3(cv[m].cv_f1), options: { bold: true, color: HEX.teal } }];
  }));
  table(s, rows, MX, 1.6, 12.1, [1.15, 3.45, 1.85, 1.85, 2.1, 1.7], { fontSize: 13.5, rowH: 0.55 });
  const fz = (m) => FS('final', m);
  const tl = [
    ['리더보드 수준 도달', `34개 파일 합산 F1: Conv-AE ${f3(o('ConvAE').pooled_f1)} (리더보드 0.78) · PCA T²+Q ${f3(o('PCA').pooled_f1)} (0.76)`],
    ['남은 오경보는 복귀 구간', `이상 이전 FAR ${pct(Math.min(...MODELS.map((m) => fz(m).far_pre)), 1)}–${pct(Math.max(...MODELS.map((m) => fz(m).far_pre)), 1)}, 나머지는 이상이 끝난 뒤 설비가 원래 상태로 돌아오기 전 구간에 집중`],
  ];
  tl.forEach(([a, bb2], i) => {
    const x = MX + i * 6.1;
    card(s, x, 4.75, 5.95, 1.75, { fill: i === 0 ? HEX.tint : HEX.tealSoft });
    text(s, a, x + 0.25, 4.92, 5.4, 0.38, { fontSize: 16, bold: true });
    text(s, bb2, x + 0.25, 5.4, 5.45, 1.0, { fontSize: 14.5 });
  });

  // ------------------------------------------------------------ 4-2 추론 결과 시각화 (최종 설정의 경보 vs 정답)
  const FI = JSON.parse(fs.readFileSync(path.join(L.ROOT, 'v4', 'results', 'tables', 'final_inference.json'), 'utf8'));
  const fst = FI.stats;
  const valveF = FI.picks.filter((f) => fst[f].group.startsWith('valve'));
  const vF1 = valveF.flatMap((f) => ['PCA', 'ConvAE', 'CATCH'].map((m) => fst[f][m].f1));
  const ifWorst = valveF.reduce((a, f) => (fst[f].IF.f1 < fst[a].IF.f1 ? f : a));
  const dly = (m) => FI.picks.map((f) => fst[f][m].delay_s).filter((v) => v !== null);
  const dRange = (m) => `${Math.min(...dly(m))}–${Math.max(...dly(m))}초`;
  const aft = (f) => MODELS.reduce((a, m) => a + fst[f][m].after_gt_s, 0);
  const recF = FI.picks.reduce((a, f) => (aft(f) > aft(a) ? f : a));
  const recTxt = MODELS.filter((m) => fst[recF][m].after_gt_s > 0).map((m) => `${MLAB[m]} ${fst[recF][m].after_gt_s}초`).join(' · ');
  s = step(pres, S4, '② 추론 결과 시각화 — 최종 설정의 경보를 정답(GT) 구간과 겹쳐 비교');
  fitImage(s, FIG('results/final_inference.png'), MX, 1.38, 12.1, 4.45, { alt: '그룹별 대표 파일에서 최종 설정 4개 모델의 경보와 정답 구간 비교' });
  caption(s, '대표 파일 = 그룹마다 4개 모델의 평균 F1이 중앙값에 가장 가까운 파일(좋은 예만 고르지 않음) · 맨 위 = 이상 때 가장 크게 변한 센서 · 경보 띠 = seed 0',
    MX, 5.86, 12.1, { h: 0.26, fontSize: 10.5 });
  [['밸브: 이상 구간 대부분 포착', `PCA·Conv-AE·CATCH F1 ${f2(Math.min(...vF1))}–${f2(Math.max(...vF1))}, IF는 ${ifWorst}에서 ${f2(fst[ifWorst].IF.f1)}로 거의 놓침`],
    ['경보 시작은 GT보다 늦음', `PCA ${dRange('PCA')} · Conv-AE ${dRange('ConvAE')} · CATCH ${dRange('CATCH')} (창 길이·연속 조건만큼)`],
    ['이상이 끝난 뒤에도 경보 지속', `${recF}: ${recTxt} → 4장 ①의 복귀 구간 오경보`]].forEach(([a, bb], i) => {
    const x = MX + i * 4.07;
    card(s, x, 6.17, 3.96, 0.8, { fill: i === 2 ? HEX.tealSoft : HEX.tint });
    text(s, a, x + 0.16, 6.22, 3.7, 0.26, { fontSize: 12, bold: true });
    text(s, bb, x + 0.16, 6.48, 3.7, 0.46, { fontSize: 10.5, color: HEX.muted });
  });

  // ------------------------------------------------------------ 결론
  // 실험으로 확인한 '문제 → 원인 → 해결 → 효과' (수치는 모두 결과 파일에서 계산)
  const CF = JSON.parse(fs.readFileSync(path.join(L.ROOT, 'v4', 'results', 'tables', 'conclusion_facts.json'), 'utf8'));
  const afR = [...dAf('af_only'), ...dAf('af_plus')];
  const o2 = CF.other2_base_auroc, hw = CF.hotwater_recall_drop_therm.PCA;
  const cvF = MODELS.map((m) => cv[m].cv_f1);
  s = step(pres, S4, '③ 결론 — 성능 문제의 원인은 모델 크기가 아니라 정상 기준의 어긋남, 원인별 처방으로 해결');
  const B = (t) => ({ text: t, options: { bold: true } });
  const T = (t) => ({ text: t, options: { bold: true, color: HEX.teal } });
  table(s, [['확인된 문제', '원인 (실험으로 확인)', '해결', '효과'],
    [B(`정상인데 경보\n(PCA FAR ${f2(S('base', 'PCA').far)} · Conv-AE ${f2(S('base', 'ConvAE').far)})`), '정상 운전 중에도 온도가 천천히 변함 (이상과 무관한 드리프트)',
      '온도 센서 2종 제외', T(`PCA FAR ${f2(S('base', 'PCA').far)}→${f2(S('drop_therm', 'PCA').far)}\nConv-AE AUROC ${f2(S('base', 'ConvAE').auroc)}→${f2(S('drop_therm', 'ConvAE').auroc)}`)],
    [B(`SOTA인 CATCH가 최하위\n(AUROC ${f2(S('base', 'CATCH').auroc)})`), 'RevIN이 창마다 평균을 빼서 수준이 바뀌는 이상을 지움 (채널 마스크는 영향 없음)',
      'RevIN 제거 + 온도 제외', T(`AUROC ${f2(S('base', 'CATCH').auroc)}→${f2(o('CATCH').auroc)}`)],
    [B(`신경망 경보가 거의 상시\n(Conv-AE FAR ${f2(TF.ConvAE.base.far)})`), `처음 보는 정상의 점수가 학습의 ${f2(TF.CATCH.unseen_over_train)}–${f2(TF.ConvAE.unseen_over_train)}배 → 학습 점수로 정한 임계값이 너무 낮음`,
      `모델별 임계값 (k=${TF.ConvAE.k})`, T(`FAR ${f2(TF.ConvAE.base.far)}→${f2(TF.ConvAE.chosen.far)}\nF1 ${f2(TF.ConvAE.base.f1)}→${f2(TF.ConvAE.chosen.f1)}`)],
    [B('정상 데이터를 늘리거나\n이상이 섞이면 악화'), '기록 시각이 다르면 정상 수준이 다르고, 학습에 이상이 섞이면 판단이 뒤집힘',
      '각 파일의 확인된 정상 구간만 학습', T(`anomaly-free 추가 AUROC ${sgn(Math.min(...afR), 2)}~${sgn(Math.max(...afR), 2)}\nother/2 Conv-AE AUROC ${f2(o2.before.ConvAE)}→${f2(o2.after.ConvAE)}`)],
  ], MX, 1.42, 12.1, [2.75, 4.05, 2.15, 3.15], { fontSize: 12, rowH: 0.64 });
  card(s, MX, 4.98, 12.1, 0.72, { fill: HEX.tealSoft });
  text(s, [{ text: '종합  ', options: { bold: true, color: HEX.teal } },
    { text: `원인별 처방 후 Conv-AE F1 ${f2(o('ConvAE').f1)} · FAR ${f2(o('ConvAE').far)} (34개 파일 합산 F1 ${f3(o('ConvAE').pooled_f1)}, 리더보드 0.78) → 모델을 키우기보다 입력·정규화·임계값을 데이터에 맞추는 것이 효과적` }],
  MX + 0.2, 4.98, 11.75, 0.72, { fontSize: 13, valign: 'middle' });
  text(s, [{ text: '한계  ', options: { bold: true, color: HEX.teal } },
    { text: `온도 제외는 온도 자체가 변하는 이상에 둔감해질 위험(온도만 제외 시 고온수 파일 PCA 재현율 ${f2(hw.base)}→${f2(hw.drop_therm)}) · 남은 오경보는 복귀 구간 · 설정 선택에 테스트 파일 사용(교차 확인 F1 ${f2(Math.min(...cvF))}–${f2(Math.max(...cvF))})` }],
  MX, 5.85, 12.1, 0.55, { fontSize: 12 });
  text(s, [{ text: '향후  ', options: { bold: true, color: HEX.teal } }, { text: '온도는 제외 대신 변화량(Δ)으로 활용 · 이상 종료(복귀) 판정 분리 · 운전점별 정상 데이터를 모은 통합 학습 비교' }],
    MX, 6.5, 12.1, 0.35, { fontSize: 12 });

  // ------------------------------------------------------------ 발표 대본 (슬라이드 노트) — 전체 약 6분 20초
  const b0 = (m) => S('base', m);
  const SCRIPT = [
    ['약 10초', `안녕하세요. SKAB 펌프 테스트베드 데이터로 이상탐지 모델 네 개를 비교하고 성능을 개선한 프로젝트를 발표하겠습니다. 과제 안내의 네 단계 순서로 진행하겠습니다.`],
    ['약 30초', `먼저 데이터입니다. SKAB는 물이 탱크, 펌프, 밸브, 배관을 도는 순환 장치에서 센서 여덟 개를 1초 간격으로 기록한 데이터입니다.
왼쪽처럼 센서는 진동, 유체, 전기, 열 네 그룹이고, 오른쪽처럼 고장을 일부러 일으킨 실험 34개와 정상 파일 1개로 구성됩니다.
오른쪽 끝 유량 열을 보시면 정상 운전점이 32, 77, 127리터로 세 가지입니다.
아래 수치처럼 테스트 구간의 ${pct(E.test_anom_ratio_pooled, 0)}가 이상이라 모든 시점에 경보만 울려도 F1이 ${f2(E.all_alarm_f1_macro)}이므로, 이 값을 기준선으로 삼았습니다.`],
    ['약 20초', `이상 유형별 대표 파일입니다. 파란 배경이 학습 구간, 빨간 배경이 이상 구간입니다.
밸브를 닫으면 유량이 떨어지고, 회전자 불균형은 진동이 세 배까지 오르고, 고온수는 유체 온도가 오릅니다.
유형마다 반응하는 센서가 달라서 센서 하나만 보는 규칙으로는 탐지가 어렵습니다.`],
    ['약 25초', `이것을 34개 파일 전체로 확인했습니다.
각 칸은 이상 구간이 정상보다 표준편차 몇 배 움직였는지입니다.
유량, 진동, 온도만 크게 움직이고, 전류·전압·압력은 어떤 이상에도 거의 반응하지 않았습니다.
또 온도는 이상과 관계없이 정상 중에도 천천히 변합니다. 이 두 가지가 뒤의 개선 실험에서 중요한 단서가 됩니다.`],
    ['약 25초', `또한, 별도의 anomaly-free 정상 데이터가 존재하는데, 해당 파일은 데이터가 많지만, 제공자는 다른 데이터와 너무 달라 잘못된 패턴을 학습시킨다고 안내했습니다.
운전점을 찍어 보니 이 파일은 같은 날 실험한 열 개 파일과만 겹쳤습니다.
그래서 해당 데이터는 별도로 학습에 사용한 모델과 미사용한 모델의 비교실험에 사용했습니다.
해당 실험은 뒤에서 후술하겠습니다.

그래서 전체적인 학습은 제공자 지침대로 파일마다 앞 400행으로 학습했는데, other의 2번 파일은 104행부터 이상이 시작돼 그 앞의 정상 104행만 학습에 썼습니다.
라벨은 이렇게 학습 구간이 정상인지 확인하고 평가하는 데만 썼고, 모델 학습 자체에는 쓰지 않았습니다.`],
    ['약 25초', `모델은 강의의 이상탐지 분류에서 접근이 다른 네 가지를 골랐습니다.
모델 기반의 Isolation Forest, 선형 재구성 오차의 PCA, 딥러닝 재구성 오차의 Conv-AE, 그리고 2025년 SOTA 모델인 CATCH입니다.
네 모델 모두 학습 구간 점수의 99백분위를 넘으면 경보를 내도록 맞췄고, 경보 품질, 탐지 능력, 구간 단위의 세 관점에서 지표 여섯 개로 평가했습니다.`],
    ['약 30초', `먼저 머신러닝 모델 두 개의 구조입니다.

Isolation Forest는 센서와 분할값을 무작위로 골라 데이터를 계속 둘로 나누는 트리를 300개 만듭니다.
정상 데이터는 서로 몰려 있어 여러 번 나눠야 떨어지지만, 이상 데이터는 몇 번 만에 고립되기 때문에, 평균 고립 깊이가 얕을수록 이상 점수가 높습니다.

PCA는 정상 학습 구간의 센서 간 상관 구조를 주성분 ${kMode}개 정도로 요약합니다.
새 시점을 이 주성분으로 복원했을 때 남는 잔차가 크면, 정상의 상관 구조를 벗어났다고 보고 이상으로 판단합니다.`],
    ['약 30초', `두 딥러닝 모델의 구조입니다.

Conv-AE는 SKAB 공식 구조를 옮긴 것으로, 60초 창을 절반 크기로 압축했다가 복원합니다.
정상만 학습했으므로 처음 보는 이상은 복원 오차가 커집니다.

CATCH는 입력을 RevIN으로 정규화하고 주파수 영역의 패치로 나눈 뒤, 패치마다 어떤 센서끼리 정보를 주고받을지 마스크로 골라 복원합니다.
관련 없는 센서의 잡음을 막겠다는 아이디어입니다.`],
    ['약 30초', `기본 결과입니다.
임계값과 무관한 AUROC는 Conv-AE가 ${f2(b0('ConvAE').auroc)}로 가장 높고, 최신 모델인 CATCH가 ${f2(b0('CATCH').auroc)}로 가장 낮았습니다.
하지만 경보 품질은 모두 부족했습니다.
IF는 너무 보수적이라 이상을 많이 놓쳤고, PCA는 온도 드리프트로 이상 전부터 경보를 냈고, Conv-AE는 오경보율이 ${f2(b0('ConvAE').far)}로 사실상 항상 경보를 냈습니다.
CATCH는 누수 이상을 오히려 정상으로 판단했습니다.
이 진단을 바탕으로 개선 실험을 했습니다.`],
    ['약 30초', `먼저 anomaly-free를 학습에 써 봤습니다.
비교는 anomaly-free와 같은 날, 같은 유량에서 기록된 10개 파일을 기준으로 했습니다.
나머지 24개 파일은 운전점이 달라, anomaly-free만으로 학습하면 거의 모든 시점에 경보가 울려 비교 자체가 의미 없었습니다.
회색이 기본으로 anomaly-free 없이 학습, 빨강이 anomaly-free만으로 학습, 보라가 둘을 합친 경우입니다.
왼쪽 AUROC를 보면 운전점이 같은데도 탐지 능력은 오르지 않았습니다.
오른쪽 오경보율처럼 합쳐서 학습하면 경보를 덜 울리게 될 뿐, 가운데 F1은 오히려 떨어졌습니다.
유량은 같아도 기록 시각이 달라 온도와 진동 수준이 파일마다 달랐기 때문입니다.
정상 데이터는 양보다 그 파일 자신의 정상 상태가 중요했고, 그래서 파일별 정상 구간만 사용했습니다.`],
    ['약 25초', `다음은 입력 센서를 그룹별로 하나씩 뺀 실험입니다.
유량과 압력을 빼면 크게 떨어져 핵심 신호임을 확인했고, 전류·전압을 빼면 IF가 오히려 좋아졌습니다.
가장 중요한 것은 온도로, 빼면 모든 모델의 오경보율이 줄었고 Conv-AE는 AUROC도 올랐습니다.
정상 중 온도 드리프트가 오경보의 주원인이었던 것입니다.`],
    ['약 30초', `모델 구조의 구성요소를 하나씩 뺀 결과입니다.
CATCH는 RevIN 정규화 레이어를 빼자 AUROC가 ${f2(b0('CATCH').auroc)}에서 ${f2(S('catch_no_revin', 'CATCH').auroc)}로 크게 올랐습니다.
창마다 평균을 빼는 정규화가 수준이 바뀌는 이상 신호를 지우고 있었고, 반대로 센서 연결을 고르는 핵심 부품인 채널 마스크는 빼도 거의 그대로였습니다.
PCA는 기본 점수인 주성분 공간 밖 잔차(Q)에, 주성분 공간 안에서 정상 중심까지의 거리인 T²를 더하자 밸브 이상을 잡기 시작했습니다.
Conv-AE는 시간축을 압축하는 병목을 없애도 그대로여서 약점이 구조가 아니라 입력과 임계값에 있음을 알 수 있었습니다.`],
    ['약 35초', `마지막으로 판정 기준입니다.
각 모델의 최종 입력에서 임계값 계수 k를 바꿔 가며, 오경보율 15% 이하라는 조건 안에서 F1이 가장 높은 값을 골랐습니다.
그래프의 빨간 영역은 오경보율이 15%를 넘어 쓸 수 없는 구간이고, 점선이 기본값 k=1, 별이 선택한 값입니다.
IF와 PCA는 기본값이 이미 허용 영역 안이라, 임계값을 낮춰 이상을 더 잡는 쪽이 좋았습니다.
반대로 Conv-AE와 CATCH는 기본값에서 오경보가 너무 많아 임계값을 높여야 했습니다.
이유는 오른쪽처럼, 학습에 안 쓴 정상 구간의 점수가 IF와 PCA는 학습 때와 거의 같지만, 신경망은 ${f2(TF.CATCH.unseen_over_train)}배에서 ${f2(TF.ConvAE.unseen_over_train)}배 높게 나오기 때문입니다.
그래서 학습 점수로 정한 기본 임계값이 신경망에는 너무 낮았습니다.`],
    ['약 30초', `이 개선 요소들을 결합한 최종 결과입니다.
네 모델 모두 오경보율 15% 이하에서 F1이 ${f1Range.replace('–', '에서 ')} 사이가 됐습니다.
Conv-AE는 오경보율이 ${f2(b0('ConvAE').far)}에서 ${f2(o('ConvAE').far)}로 줄었고, CATCH는 AUROC가 최하위인 ${f2(b0('CATCH').auroc)}에서 ${f2(o('CATCH').auroc)}까지 올라왔습니다.
파일을 반씩 나눠 한쪽에서 고른 설정을 다른 쪽에 적용해도 개선이 유지됐고, 공식 리더보드와 같거나 높은 수준이었습니다.
남은 오경보는 대부분 이상이 끝난 뒤 복귀 구간에서 생겼습니다.`],
    ['약 30초', `최종 설정으로 실제 추론한 경보를 정답 구간과 겹쳐 본 결과입니다.
좋은 예만 고르지 않도록, 그룹마다 네 모델의 평균 F1이 중앙값에 가장 가까운 파일을 골랐습니다.
맨 위가 센서 값, 빨간 띠가 정답, 그 아래가 모델별 경보입니다.
밸브 고장은 PCA, Conv-AE, CATCH가 이상 구간 대부분을 잡았지만, IF는 ${ifWorst}를 거의 놓쳤습니다.
경보는 창 길이와 연속 조건만큼 늦게 켜져서, CATCH는 ${Math.min(...dly('CATCH'))}초 이상 늦었습니다.
그리고 ${recF}처럼 이상이 끝난 뒤에도 센서 값이 원래대로 돌아오지 않으면 경보가 계속 울리는데, 이것이 앞에서 말한 복귀 구간 오경보입니다.`],
    ['약 40초', `정리하면, 성능 문제의 원인은 모델의 크기가 아니라 정상 기준이 데이터와 어긋난 데 있었습니다.
첫째, 정상인데도 울리던 경보는 온도 드리프트 때문이었고, 온도 센서를 빼자 PCA 오경보율이 ${f2(S('base', 'PCA').far)}에서 ${f2(S('drop_therm', 'PCA').far)}로 줄었습니다.
둘째, SOTA인 CATCH가 최하위였던 것은 RevIN이 수준이 바뀌는 이상을 지웠기 때문이고, 이를 빼자 AUROC가 ${f2(S('base', 'CATCH').auroc)}에서 ${f2(o('CATCH').auroc)}까지 올랐습니다.
셋째, 신경망은 처음 보는 정상에도 점수가 높게 나와서, 모델별로 임계값을 높이자 오경보율이 ${f2(TF.ConvAE.base.far)}에서 ${f2(TF.ConvAE.chosen.far)}로 줄었습니다.
넷째, 정상 데이터는 양보다 그 파일의 확인된 정상 구간만 쓰는 것이 중요했습니다.
이렇게 원인별로 고친 결과, Conv-AE는 공식 리더보드보다 높은 F1을 얻었습니다.
한계와 향후 과제는 아래와 같습니다. 감사합니다.`],
  ];
  if (pres.slides.length !== SCRIPT.length) throw new Error(`대본 ${SCRIPT.length}개 ≠ 슬라이드 ${pres.slides.length}장`);
  pres.slides.forEach((sl, i) => sl.addNotes(`[${SCRIPT[i][0]}]\n${SCRIPT[i][1]}`));
}

async function main() {
  const D = JSON.parse(fs.readFileSync(path.join(__dirname, 'deck_data.json'), 'utf8'));
  const out = process.argv[2] || path.join(L.ROOT, 'presentation', 'SKAB_프로젝트3_발표_5분.pptx');
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE';
  pres.theme = { headFontFace: L.THEME.headFontFace, bodyFontFace: L.THEME.bodyFontFace };
  pres.title = 'SKAB 펌프 테스트베드 시계열 이상탐지 (5분 발표)';
  L.defineLayouts(pres);
  build(pres, D);
  await pres.writeFile({ fileName: out });
  const { applyTheme } = require(process.env.PPTX_SKILL + '/scripts/apply_theme.js');
  await applyTheme(out, L.THEME);
  console.log('wrote', out);
}

main().catch((e) => { console.error(e); process.exit(1); });
