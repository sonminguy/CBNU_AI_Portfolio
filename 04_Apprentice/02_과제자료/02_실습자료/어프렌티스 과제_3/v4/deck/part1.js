// 표지 · 구성 · 1장 데이터 분석 · 2장 모델 구조
const path = require('path');
const L = require('./lib');
const { HEX, MODEL, MODELS, MX, W, FIG, fitImage, content, text, bullets, card, pill, modelPill, numCircle, caption, table } = L;

const S1 = '1. 데이터 분석', S2 = '2. 이상탐지 모델 설계 및 구현', S3 = '3. 성능 개선 및 최적화', S4 = '4. 결과 분석 및 해석';

function cover(pres, D) {
  pres.addSection({ title: '표지' });
  const s = pres.addSlide({ masterName: 'TITLE', sectionTitle: '표지' });
  text(s, '어프렌티스 프로젝트 3 · 이상탐지 모델 적용, 성능 최적화', 0.8, 1.05, 7.2, 0.4, { fontSize: 14, color: HEX.navyText });
  text(s, 'SKAB 펌프 테스트베드\n시계열 이상탐지', 0.8, 1.55, 7.0, 1.9, { fontSize: 40, bold: true, color: HEX.white, valign: 'top' });
  text(s, '공식 학습 지침(파일별 앞 400행) 기반 4개 모델 비교 ·\nanomaly-free 활용 검증 · 어블레이션과 임계값 최적화', 0.8, 3.65, 7.0, 0.9,
    { fontSize: 16, color: HEX.navyText });
  fitImage(s, FIG('eda/cover.png'), 7.85, 1.0, 4.9, 3.7, { alt: 'other/7 진동 신호와 이상 구간' });
  const items = ['01  데이터 분석', '02  모델 설계 및 구현', '03  성능 개선 및 최적화', '04  결과 분석 및 해석'];
  items.forEach((t, i) => text(s, t, 0.8 + i * 3.0, 6.25, 2.9, 0.4, { fontSize: 13, color: HEX.navyText }));
  s.addShape('line', { x: 0.8, y: 6.05, w: 11.7, h: 0, line: { color: '3A5269', width: 0.75 } });
  s.addNotes('SKAB 펌프 테스트베드 데이터로 이상탐지 모델 4개를 설계·비교하고, 데이터·입력·구조·임계값 네 축에서 성능 개선 실험을 진행한 결과를 발표합니다. 발표는 과제 안내의 네 단계(데이터 분석, 모델 설계·구현, 성능 개선·최적화, 결과 분석·해석) 순서를 그대로 따릅니다.');
}

function agenda(pres, D) {
  pres.addSection({ title: '발표 구성' });
  const s = L.step(pres, '발표 구성', '과제 안내의 네 단계 순서 · 단계별 핵심 질문');
  const cols = [
    ['데이터 분석', 'SKAB는 어떤 데이터이고 정상과 이상은 어떻게 다른가?', '센서·파일 구성, 파일별 정상/이상 그래프, 센서 반응, 운전점, anomaly-free 정밀 비교'],
    ['이상탐지 모델 설계 및 구현', '서로 다른 접근의 4개 모델은 어떤 특성을 보이는가?', 'IF · PCA · Conv-AE · CATCH(SOTA) 구조, 학습 설정, 지표 6종 기준 성능과 해석'],
    ['성능 개선 및 최적화', '무엇을 바꾸면 성능이 좋아지거나 나빠지는가?', 'anomaly-free 사용 비교, 센서군·구성요소 어블레이션, 창 길이·임계값·연속경보 최적화'],
    ['결과 분석 및 해석', '어떤 조건에서 왜 가장 좋았는가?', '전체 실험 종합표, 모델별 최적 조건과 이유, 리더보드 대비, 한계와 결론'],
  ];
  const cw = 2.86, gap = 0.2, y0 = 1.65;
  cols.forEach(([h, q, d], i) => {
    const x = MX + i * (cw + gap);
    card(s, x, y0, cw, 3.9);
    numCircle(s, i + 1, x + 0.25, y0 + 0.2, 0.55, { fontSize: 18 });
    text(s, h, x + 0.25, y0 + 0.85, cw - 0.5, 0.7, { fontSize: 16, bold: true, valign: 'top' });
    text(s, q, x + 0.25, y0 + 1.6, cw - 0.5, 0.95, { fontSize: 13.5, color: HEX.teal, bold: true });
    text(s, d, x + 0.25, y0 + 2.6, cw - 0.5, 1.25, { fontSize: 12.5, color: HEX.muted });
  });
  card(s, MX, 5.8, W - 2 * MX, 0.95, { fill: HEX.tealSoft });
  text(s, [{ text: '학습 라벨 사용 여부: ', options: { bold: true, color: HEX.teal } },
    { text: '사용하지 않음. ', options: { bold: true } },
    { text: '데이터 제공자 지침대로 각 파일의 앞 400행을 정상 구간으로 학습, anomaly·changepoint 라벨은 평가에만 사용' }],
  MX + 0.3, 5.92, W - 2 * MX - 0.6, 0.75, { fontSize: 14, valign: 'middle' });
  s.addNotes('발표는 네 개의 질문에 차례로 답하는 구조입니다. 과제 안내에서 요구한 대로 학습에 라벨을 사용했는지 먼저 밝히면, 라벨은 학습에 전혀 쓰지 않았습니다. 데이터 제공자의 지침에 따라 각 파일의 앞 400행을 정상으로 간주해 학습하고, 라벨은 평가에만 사용했습니다. 단, 이 400행 규칙 때문에 한 파일(other/2)은 학습 구간에 이상이 섞이는데, 이 부분은 데이터 분석에서 따로 설명합니다.');
}

function section(pres, n, title, sub, sectionTitle, notes) {
  pres.addSection({ title: sectionTitle });
  const s = pres.addSlide({ masterName: 'SECTION', sectionTitle });
  numCircle(s, String(n).padStart(2, '0'), 0.9, 3.0, 1.0, { fontSize: 24 });
  s.addText(title, { placeholder: 'title' });
  s.addText(sub, { placeholder: 'body' });
  if (notes) s.addNotes(notes);
  return s;
}

// ------------------------------------------------------------------ 1장
function dataSection(pres, D) {
  const E = D.eda;
  section(pres, 1, '데이터 분석', 'SKAB 데이터의 구성 · 파일별 정상/이상 패턴 · 센서 반응 · 운전 조건 · anomaly-free 데이터', S1,
    '첫 번째로 데이터 분석입니다. 데이터가 무엇인지, 각 파일이 어떤 실험인지, 정상과 이상이 센서에서 어떻게 다르게 나타나는지, 그리고 anomaly-free 데이터를 어떻게 다룰지를 순서대로 보겠습니다.');

  // 1-1 개요
  let s = content(pres, S1, '1-1 데이터셋 개요', 'SKAB: 물 순환 펌프 테스트베드에서 고장을 모사한 다변량 시계열');
  fitImage(s, path.join(L.ROOT, 'vendor/skab/docs/pictures/testbed.png'), MX, 1.6, 6.3, 4.9, { align: 'left', alt: 'SKAB 테스트베드 사진' });
  caption(s, '그림: SKAB 테스트베드 (출처: github.com/waico/SKAB)', MX, 6.6, 6.3);
  const facts = [
    ['제공', 'Skoltech Anomaly Benchmark v0.9 (2020년 수집)'],
    ['설비', '탱크 → 펌프 → 밸브 → 배관 순환 루프, 모터 구동'],
    ['측정', `센서 8개 · 1초 간격 · 결측값 0`],
    ['실험 파일', `34개 · 파일마다 고장 모사 구간 1개(집단 이상)`],
    ['규모', `${E.rows_total.toLocaleString()}행 (약 ${(E.rows_total / 3600).toFixed(1)}시간), 파일당 ${E.len_range[0]}–${E.len_range[1]}행`],
    ['정상 파일', `anomaly-free 1개 · ${E.af_rows.toLocaleString()}행 (${E.af_span_min}분 기록)`],
    ['라벨', 'anomaly(시점별 0/1), changepoint(변화 시점)'],
  ];
  facts.forEach(([k, v], i) => {
    const y = 1.62 + i * 0.68;
    text(s, k, 7.3, y, 1.45, 0.55, { fontSize: 14, bold: true, color: HEX.teal, valign: 'middle' });
    text(s, v, 8.75, y, 4.0, 0.55, { fontSize: 14, valign: 'middle' });
    if (i < facts.length - 1) s.addShape('line', { x: 7.3, y: y + 0.62, w: 5.45, h: 0, line: { color: HEX.line, width: 0.75 } });
  });
  s.addNotes(`SKAB는 러시아 스콜텍에서 만든 이상탐지 벤치마크입니다. 물이 탱크에서 펌프, 밸브, 배관을 돌아 다시 탱크로 오는 순환 장치에 센서 8개를 달고 1초 간격으로 기록했습니다. 실험 파일은 34개이고 각 파일에는 밸브 닫힘, 누수, 회전자 불균형 같은 고장을 일부러 일으킨 구간이 하나씩 들어 있습니다. 전체 ${E.rows_total.toLocaleString()}행, 약 ${(E.rows_total / 3600).toFixed(1)}시간 분량이고 결측값은 없습니다. 이와 별도로 고장 없이 운전한 anomaly-free 파일이 ${E.af_span_min}분 동안 기록되어 제공됩니다.`);

  // 1-2 센서 항목
  s = content(pres, S1, '1-2 데이터 항목', '8개 센서 = 진동 · 유체 · 전기 · 열 네 그룹');
  const rows = [['그룹', '열 이름', '의미', '단위'],
    ['진동', 'Accelerometer1RMS', '펌프 진동 가속도 RMS (1번 센서)', 'g'],
    ['진동', 'Accelerometer2RMS', '펌프 진동 가속도 RMS (2번 센서)', 'g'],
    ['유체', 'Pressure', '펌프 후단 배관 압력', 'bar'],
    ['유체', 'Volume Flow RateRMS', '순환 유량', 'L/min'],
    ['전기', 'Current', '모터 전류', 'A'],
    ['전기', 'Voltage', '모터 전압', 'V'],
    ['열', 'Temperature', '모터 몸체 온도', '°C'],
    ['열', 'Thermocouple', '순환 유체 온도', '°C'],
    ['라벨', 'anomaly / changepoint', '이상 시점(0/1) / 이상 시작·종료 변화점(0/1)', '–']];
  table(s, rows, MX, 1.6, 7.9, [0.85, 2.35, 3.95, 0.75], { fontSize: 13, rowH: 0.43, zebra: true });
  card(s, 8.85, 1.6, 3.88, 4.3);
  text(s, '데이터 품질 점검', 9.1, 1.78, 3.4, 0.4, { fontSize: 16, bold: true });
  bullets(s, [
    [{ text: '결측값 없음', bold: true }, { text: ' — 8개 센서 · 35개 파일 전체' }],
    [{ text: '시간 끊김 6개 파일', bold: true }, { text: ` — 5초 초과 간격, 최대 ${Math.round(Math.max(...E.gap_list.map((g) => g.max_gap)))}초(other/2)` }],
    [{ text: '압력은 10개 값만 존재', bold: true }, { text: ' — 0.33bar 간격의 이산 센서' }],
    [{ text: '유량은 정수 단위 반올림', bold: true }, { text: ' — 32↔33처럼 계단형으로 흔들림' }],
    [{ text: '열 센서는 느리게 드리프트', bold: true }, { text: ' — 정상 중에도 서서히 변함' }],
  ], 9.1, 2.3, 3.45, 3.5, { fontSize: 13 });
  caption(s, '전처리: 파일별 학습 구간(앞 400행)의 평균·표준편차로 표준화. 결측 보간 불필요, 시간 끊김은 연속 행으로 처리(공식 예제와 동일).', MX, 6.15, 12.1, { h: 0.5 });
  s.addNotes('센서는 8개이고 진동, 유체, 전기, 열 네 그룹으로 묶을 수 있습니다. 라벨은 시점별 이상 여부와 이상이 시작·끝나는 변화점 두 가지입니다. 품질을 점검해 보면 결측값은 없지만, 압력은 값이 10종류뿐인 이산 센서이고 유량도 정수 단위로 기록되어 계단처럼 흔들립니다. 온도 센서는 정상 운전 중에도 천천히 변하는데, 이 특성이 뒤에서 오경보의 원인으로 다시 등장합니다. 전처리는 파일마다 앞 400행의 평균과 표준편차로 표준화하는 것만 했습니다.');

  // 1-3 파일 구성
  s = content(pres, S1, '1-3 파일 구성', '이상 유형·수집일 기준 네 묶음, 정상 운전점은 세 가지');
  const op = E.operating_points;
  const g = [['묶음', '파일', '모사한 이상(고장)', '수집일', '정상 운전점 (유량 · 진동)'],
    ['valve1', '16개 (0–15)', '펌프 입구 밸브 닫힘', '2020-03-09', `${op.valve1.flow.toFixed(0)} L/min · ${op.valve1.vib.toFixed(3)} g`],
    ['valve2', '4개 (0–3)', '펌프 출구 밸브 닫힘', '2020-03-09', `${op.valve2.flow.toFixed(0)} L/min · ${op.valve2.vib.toFixed(3)} g`],
    ['other/1–4', '4개', '유체 누수·추가 모사', '2020-03-01', `${op.other_low.flow.toFixed(0)} L/min · ${op.other_low.vib.toFixed(3)} g`],
    ['other/5–9', '5개', '회전자 불균형 (급격·선형·계단·순간·지수형)', '2020-02-08', `${op.other_high.flow.toFixed(0)} L/min · ${op.other_high.vib.toFixed(3)} g`],
    ['other/10–14', '5개', '수량 증가(서서히·급증), 캐비테이션 2종, 고온수 공급', '2020-02-08', '(위와 같음)'],
    [{ text: 'anomaly-free', options: { bold: true, color: HEX.teal } }, '1개', '고장 없는 정상 운전 (166분)', '2020-02-08',
      `${op.af.flow.toFixed(0)} L/min · ${op.af.vib.toFixed(3)} g`]];
  table(s, g, MX, 1.6, 12.1, [1.55, 1.35, 4.6, 1.5, 3.1], { fontSize: 13.5, rowH: 0.52, zebra: true });
  card(s, MX, 5.45, 12.1, 1.25, { fill: HEX.tealSoft });
  bullets(s, [
    [{ text: '운전점 세 가지: ', bold: true }, { text: `유량 ${op.valve1.flow.toFixed(0)}(valve) · ${op.other_low.flow.toFixed(0)}(누수) · ${op.other_high.flow.toFixed(0)} L/min(불균형 등) → 한 모델·한 기준을 모든 파일에 그대로 적용하기 어려움` }],
    [{ text: `anomaly-free는 2020-02-08 · 유량 ${op.af.flow.toFixed(0)} 운전점 `, bold: true }, { text: '→ 같은 날 기록한 other/5–14(10개)와만 운전 조건 일치' }],
  ], MX + 0.3, 5.58, 11.5, 1.05, { fontSize: 14 });
  s.addNotes('34개 파일은 이상 유형과 수집일로 네 묶음으로 나뉩니다. valve1 16개는 펌프 입구 밸브를 닫은 실험이고, valve2 4개는 출구 밸브를 닫은 실험입니다. other 1~4번은 누수, 5~9번은 회전자 불균형 다섯 가지 형태, 10~14번은 수량 변화, 캐비테이션, 고온수 공급 실험입니다. 중요한 점은 정상 운전점 자체가 유량 기준 약 32, 77, 127리터로 세 가지라는 것입니다. 그리고 anomaly-free 파일은 2월 8일, 유량 126 조건에서 기록되어 other/5~14와만 운전 조건이 같습니다. 이 사실이 뒤에서 anomaly-free 비교 결과를 해석하는 핵심이 됩니다.');

  // 1-4 길이·이상 비율
  s = content(pres, S1, '1-4 파일별 길이와 이상 비율', '테스트의 54%가 이상 구간, other/2는 학습 구간 오염');
  fitImage(s, FIG('eda/file_lengths.png'), MX, 1.5, 8.9, 4.9, { align: 'left', alt: '파일별 학습/테스트 정상·이상 행 수' });
  const stats = [
    [L.pct(E.test_anom_ratio_pooled), '테스트 구간의 이상 비율', '34개 파일 테스트 23,801행 중 이상 12,780행'],
    ['296 / 400', 'other/2 학습 구간 오염', '첫 이상이 104행에서 시작 → 공식 규칙대로면 이상을 정상으로 학습'],
    [L.f2(E.all_alarm_f1_macro), '"모든 시점 경보" F1', '이상 비율이 높아 아무것도 안 해도 얻는 F1 → 반드시 함께 비교'],
  ];
  stats.forEach(([big, lab, sub], i) => {
    const y = 1.55 + i * 1.62;
    card(s, 9.75, y, 2.98, 1.45);
    text(s, big, 9.95, y + 0.12, 2.6, 0.55, { fontSize: 26, bold: true, color: i === 1 ? HEX.red : HEX.teal });
    text(s, lab, 9.95, y + 0.66, 2.6, 0.3, { fontSize: 13, bold: true });
    text(s, sub, 9.95, y + 0.95, 2.65, 0.45, { fontSize: 11, color: HEX.muted });
  });
  caption(s, '막대 1개 = 파일 1개. 점선 아래는 학습 구간(앞 400행), 위는 테스트 구간.', MX, 6.55, 8.9);
  s.addNotes(`파일마다 길이는 ${E.len_range[0]}~${E.len_range[1]}행이고, 앞 400행을 학습, 나머지를 테스트로 씁니다. 테스트 구간에서 이상이 차지하는 비율이 ${L.pct(E.test_anom_ratio_pooled)}로 매우 높습니다. 그래서 모든 시점에 경보를 울리기만 해도 F1이 ${L.f2(E.all_alarm_f1_macro)}가 나옵니다. 앞으로 나오는 F1은 반드시 이 값과 비교해서 봐야 합니다. 또 other/2는 이상이 104행에서 시작해서, 공식 규칙대로 앞 400행을 학습하면 296행의 이상을 정상으로 배우게 됩니다. 라벨로 학습 구간을 고치면 라벨을 학습에 쓰는 것이 되므로, 규칙은 그대로 두고 이 파일은 결과 해석에서 따로 표시했습니다.`);

  // 1-5 대표 시계열
  s = content(pres, S1, '1-5 이상 유형별 대표 시계열', '이상 유형마다 반응 센서와 모양이 다름');
  fitImage(s, FIG('eda/representative_series.png'), MX, 1.45, 12.1, 5.0, { alt: '6개 대표 파일의 핵심 센서 시계열' });
  caption(s, '파일마다 가장 크게 반응한 센서를 표시. 파란 배경 = 학습 구간(앞 400행), 빨간 배경 = 이상 라벨 구간. 34개 파일 전체 그래프는 부록 A1·A2.', MX, 6.6, 12.1);
  s.addNotes('대표 파일 여섯 개를 보겠습니다. 밸브를 닫으면 유량이 떨어지는데, valve1/15는 32에서 23으로 크게 떨어지지만 많은 valve 파일은 1리터 정도로 미세하게만 변합니다. 누수는 유량이 76에서 74로 소폭 줄고, 회전자 불균형은 진동이 0.2g에서 0.65g까지 계단처럼 올라갑니다. 캐비테이션은 유량이 크게 떨어지고, 고온수 공급은 유체 온도가 4도 넘게 오릅니다. 즉 이상 유형마다 반응하는 센서와 모양이 전부 달라서, 특정 센서 하나만 보는 규칙으로는 탐지할 수 없습니다. 34개 파일 전체 그래프는 부록에 넣었습니다.');

  // 1-6 센서 반응 지문
  s = content(pres, S1, '1-6 이상 구간의 센서 반응', '반응 센서는 유량·진동·온도뿐, 전류·전압·압력은 무반응');
  fitImage(s, FIG('eda/sensor_fingerprint.png'), MX, 1.45, 12.1, 4.3, { alt: '파일별 센서 반응 히트맵' });
  const take = [
    ['밸브 닫힘 · 누수', '유량 감소 (−4 ~ −16σ)', '변화가 작아 탐지 난이도 높음'],
    ['회전자 불균형', '진동 급증 (+70 ~ +210σ)', '매우 뚜렷함'],
    ['캐비테이션 · 고온수', '유량 −90σ · 유체 온도 +210σ', '센서 1개에 집중'],
    ['전류 · 전압 · 압력', '모든 파일 |Δ| < 0.5σ', '이상 정보 거의 없음 → 잡음 입력'],
  ];
  take.forEach(([a, b, c], i) => {
    const x = MX + i * 3.05;
    card(s, x, 5.85, 2.9, 0.95);
    text(s, a, x + 0.15, 5.92, 2.65, 0.3, { fontSize: 13, bold: true });
    text(s, b, x + 0.15, 6.2, 2.65, 0.3, { fontSize: 12, color: HEX.teal, bold: true });
    text(s, c, x + 0.15, 6.47, 2.65, 0.3, { fontSize: 11, color: HEX.muted });
  });
  s.addNotes('34개 파일 전부에 대해, 이상 구간 평균이 정상 구간보다 표준편차 몇 배만큼 움직였는지를 센서별로 계산한 그림입니다. 빨강은 증가, 파랑은 감소입니다. 밸브와 누수는 유량이 표준편차 4~16배 정도 떨어지고, 불균형은 진동이 70~210배로 아주 크게 오릅니다. 캐비테이션과 고온수는 각각 유량과 유체 온도 하나에 집중됩니다. 반면 전류, 전압, 압력은 어떤 이상에도 거의 움직이지 않습니다. 이 센서들은 탐지에 정보가 없는 잡음 입력일 가능성이 높고, 3장에서 센서 그룹을 빼는 어블레이션으로 이 가설을 검증합니다.');

  // 1-7 상관
  s = content(pres, S1, '1-7 센서 간 관계', '정상 상태 센서는 서로 거의 독립, 이상 시 관계 변화');
  fitImage(s, FIG('eda/correlation_normal_vs_anomaly.png'), MX, 1.45, 8.6, 5.1, { align: 'left', alt: '정상/이상 구간 센서 상관 히트맵' });
  card(s, 9.45, 1.55, 3.28, 4.95);
  text(s, '읽는 법과 의미', 9.7, 1.72, 2.9, 0.35, { fontSize: 15, bold: true });
  bullets(s, [
    [{ text: '정상: ', bold: true }, { text: `진동1–진동2(${L.f2(E.corr_normal.Accel1.Accel2)}), 전류–전압(${L.f2(E.corr_normal.Current.Voltage)})만 상관. 나머지는 0에 가까운 잡음` }],
    [{ text: '이상: ', bold: true }, { text: `유량–유체온도(${L.f2(E.corr_anomaly.Flow.Thermo)}), 유량–진동2(${L.f2(E.corr_anomaly.Flow.Accel2)}) 등 새 관계가 생김` }],
    [{ text: '시사점: ', bold: true }, { text: '센서 간 상관을 쓰는 PCA·CATCH가 정상에서 배울 구조가 적음 → 개별 센서의 수준 변화가 핵심 신호' }],
  ], 9.7, 2.2, 2.85, 4.2, { fontSize: 13 });
  caption(s, '파일별로 학습 구간 기준 표준화한 뒤 34개 파일을 합쳐 계산한 Spearman 상관.', MX, 6.6, 8.6);
  s.addNotes(`센서 간 관계를 정상과 이상으로 나눠 본 상관 행렬입니다. 정상일 때는 진동 두 개끼리, 전류와 전압끼리만 0.3대 상관이 있고 나머지는 거의 0입니다. 즉 정상 상태는 센서마다 독립적인 잡음에 가깝습니다. 이상 구간에서는 유량과 유체 온도처럼 원래 없던 관계가 생깁니다. 이 결과는 뒤에서 PCA나 CATCH처럼 센서 간 관계를 학습하는 모델이 기대보다 약했던 이유를 설명하는 근거가 됩니다.`);

  // 1-8 운전점 + anomaly-free
  s = content(pres, S1, '1-8 anomaly-free 데이터의 정체', '34개 중 10개 파일과만 운전 조건 일치');
  fitImage(s, FIG('eda/operating_points.png'), MX, 1.45, 6.4, 5.0, { align: 'left', alt: '파일별 정상 운전점 산점도' });
  card(s, 7.25, 1.55, 5.48, 2.3, { fill: HEX.tint });
  text(s, '데이터 제공자 설명 (GitHub issue #9, 2021-03-21)', 7.5, 1.68, 5.0, 0.32, { fontSize: 13, bold: true, color: HEX.teal });
  text(s, '"anomaly-free 파일은 수집 과정의 문제로 다른 데이터셋들과 특성이 너무 달라, 알고리즘이 잘못된 패턴을 학습했다. 그래서 공식 예제는 각 파일의 처음 400포인트를 정상 구간으로 학습에 사용한다."',
    7.5, 2.05, 5.0, 1.7, { fontSize: 13.5, italic: true });
  card(s, 7.25, 4.0, 5.48, 2.45, { fill: HEX.tealSoft });
  text(s, '우리 데이터 분석으로 확인한 이유', 7.5, 4.13, 5.0, 0.32, { fontSize: 14, bold: true });
  const d = E.af_distance_sigma;
  bullets(s, [
    [{ text: 'other/5–14와 운전점 일치', bold: true }, { text: ` (같은 날 수집, 유량 차이 ${d.other_high.Flow}σ)` }],
    [{ text: 'valve1·valve2(20개)와는 완전히 다름', bold: true }, { text: ` — 유량 ${d.valve1.Flow}σ, 진동 ${Math.round(d.valve1.Accel1)}σ 차이` }],
    [{ text: '누수 파일(4개)과도 다름', bold: true }, { text: ` — 유량 ${d.other_low.Flow}σ 차이` }],
  ], 7.5, 4.55, 5.0, 1.85, { fontSize: 13.5 });
  s.addNotes('anomaly-free 데이터를 학습에 쓰면 정상 데이터가 크게 늘어나니 좋아 보입니다. 하지만 제공자는 이 파일이 다른 데이터와 너무 달라서 잘못된 패턴을 학습시킨다고 설명했고, 대신 각 파일의 처음 400포인트를 학습에 쓰라고 안내했습니다. 왜 다른지 직접 확인해 보니, anomaly-free는 2월 8일 유량 126 조건에서 기록되어 같은 날 실험한 other/5~14 열 개 파일과만 운전점이 같았습니다. valve 파일 20개와는 유량과 진동 수준이 표준편차 수백 배 차이가 납니다. 즉 "수집 문제"의 실체는 운전 조건 불일치라고 볼 수 있습니다.');

  // 1-9 af 분포 + 결정
  s = content(pres, S1, '1-9 anomaly-free 분포 비교', '기본 실험은 공식 지침, anomaly-free 효과는 별도 비교');
  fitImage(s, FIG('eda/af_vs_groups.png'), MX, 1.45, 8.3, 5.0, { align: 'left', alt: '센서별 묶음 간 정상 분포 상자그림' });
  card(s, 9.15, 1.55, 3.58, 2.25);
  text(s, '기본 실험 (모든 비교의 기준)', 9.4, 1.7, 3.2, 0.32, { fontSize: 14, bold: true, color: HEX.teal });
  text(s, '파일마다 앞 400행만으로 학습\n= 제공자 지침, 공식 리더보드와 동일\n→ 파일의 운전점에 맞춘 "정상" 학습', 9.4, 2.08, 3.2, 1.6, { fontSize: 13 });
  card(s, 9.15, 3.95, 3.58, 2.5, { fill: HEX.tealSoft });
  text(s, 'anomaly-free 비교 실험 (3장)', 9.4, 4.1, 3.2, 0.32, { fontSize: 14, bold: true });
  text(s, '① 단독 학습: anomaly-free만으로 학습해 34개 파일 평가\n② 추가 학습: 파일의 400행 + anomaly-free\n→ 운전점이 같은 10개와 나머지 24개를 나눠 해석', 9.4, 4.48, 3.2, 1.9, { fontSize: 13 });
  caption(s, 'v1·v2 = valve1·valve2, o1–4 = 누수, o5–14 = 불균형 등, AF = anomaly-free. 상자 = 사분위 범위.', MX, 6.6, 8.3);
  s.addNotes('센서별로 네 묶음의 정상 구간과 anomaly-free의 분포를 나란히 놓으면, anomaly-free는 진동, 전류, 유량 모두 o5~14 묶음과만 겹칩니다. 그래서 모든 비교의 기준이 되는 기본 실험은 제공자 지침대로 파일마다 앞 400행으로 학습했습니다. 공식 리더보드와 같은 방식이라 결과를 비교할 수도 있습니다. anomaly-free는 3장에서 두 가지로 따로 실험합니다. 하나는 anomaly-free만으로 학습하는 경우, 다른 하나는 파일의 400행에 anomaly-free를 더하는 경우입니다.');

  // 1-10 문제 정의
  s = content(pres, S1, '1-10 문제 정의와 실험 프로토콜', '정상만 학습해 테스트의 모든 시점에 점수를 매기는 준지도 이상탐지');
  const y0 = 1.75;
  text(s, '파일 1개의 시간축', MX, y0 - 0.05, 4, 0.3, { fontSize: 13, bold: true, color: HEX.muted });
  s.addShape('rect', { x: MX, y: y0 + 0.35, w: 4.2, h: 0.62, fill: { color: '86B6EF' }, line: { color: 'FFFFFF', width: 2 } });
  s.addShape('rect', { x: MX + 4.2, y: y0 + 0.35, w: 2.4, h: 0.62, fill: { color: 'D9D8D4' }, line: { color: 'FFFFFF', width: 2 } });
  s.addShape('rect', { x: MX + 6.6, y: y0 + 0.35, w: 3.6, h: 0.62, fill: { color: 'F4B4B3' }, line: { color: 'FFFFFF', width: 2 } });
  s.addShape('rect', { x: MX + 10.2, y: y0 + 0.35, w: 1.9, h: 0.62, fill: { color: 'D9D8D4' }, line: { color: 'FFFFFF', width: 2 } });
  text(s, '학습: 앞 400행 (정상으로 간주)', MX + 0.15, y0 + 0.35, 4.0, 0.62, { fontSize: 13, bold: true, valign: 'middle' });
  text(s, '정상', MX + 4.2, y0 + 0.35, 2.4, 0.62, { fontSize: 13, align: 'center', valign: 'middle' });
  text(s, '이상 (고장 모사)', MX + 6.6, y0 + 0.35, 3.6, 0.62, { fontSize: 13, align: 'center', valign: 'middle', bold: true });
  text(s, '복귀', MX + 10.2, y0 + 0.35, 1.9, 0.62, { fontSize: 13, align: 'center', valign: 'middle' });
  text(s, '테스트: 400행 이후 전부 (34개 파일 합계 23,801시점) — 모든 시점을 채점', MX + 4.2, y0 + 1.02, 7.9, 0.3, { fontSize: 12, color: HEX.muted });
  const steps = [
    ['파일별 표준화', '학습 구간의 평균·표준편차만 사용 (테스트 정보 미사용)'],
    ['정상만으로 학습', '파일마다 모델을 따로 학습 (공식 방식)'],
    ['시점별 이상 점수', '창 기반 모델은 과거 W초 창의 평균 복원오차 (미래 미사용)'],
    ['임계값 결정', '학습 구간 점수의 99백분위 = 기본 경보 기준'],
    ['평가', '라벨과 비교해 지표 6종 → 34개 파일 평균, seed 3개 평균'],
  ];
  steps.forEach(([a, b], i) => {
    const x = MX + i * 2.45;
    card(s, x, 3.35, 2.3, 2.2);
    numCircle(s, i + 1, x + 0.18, 3.5, 0.45, { fontSize: 14 });
    text(s, a, x + 0.18, 4.05, 2.0, 0.35, { fontSize: 14, bold: true });
    text(s, b, x + 0.18, 4.45, 2.0, 1.05, { fontSize: 12, color: HEX.muted });
  });
  card(s, MX, 5.75, 12.1, 0.95, { fill: HEX.tealSoft });
  text(s, [{ text: '비교 기준선  ', options: { bold: true, color: HEX.teal } },
    { text: `AUROC 무작위 = 0.5  ·  AUPRC 무작위 = 이상 비율 ${L.f2(E.test_anom_ratio_macro)}  ·  "모든 시점 경보" F1 = ${L.f2(E.all_alarm_f1_macro)}  ·  리더보드(F1): Conv-AE 0.78, T²+Q(PCA) 0.76, IF 0.29` }],
  MX + 0.3, 5.85, 11.5, 0.75, { fontSize: 13.5, valign: 'middle' });
  s.addNotes(`문제를 정리하면, 정상 데이터만으로 학습하고 테스트의 모든 시점에 이상 점수를 매기는 이상탐지입니다. 강의에서 다룬 신규성 탐지와 같은 구조입니다. 파일마다 앞 400행으로 표준화와 학습을 하고, 400행 이후 전부를 테스트로 씁니다. 창을 쓰는 모델은 과거 창만 보고 점수를 내므로 실시간 감시에도 그대로 쓸 수 있습니다. 경보 기준은 학습 구간 점수의 99백분위로 정했습니다. 결과는 무작위 기준선과 모든 시점 경보 F1, 그리고 공식 리더보드 값과 함께 비교합니다.`);
}

// ------------------------------------------------------------------ 2장 구조
function modelSection(pres, D) {
  section(pres, 2, '이상탐지 모델 설계 및 구현', '서로 다른 접근의 4개 모델 · 구조 · 학습 설정 · 평가지표 6종 · 기본 성능과 해석', S2,
    '두 번째로 모델 설계와 구현입니다. 접근 방식이 서로 다른 모델 네 개를 골랐고, 각각의 구조와 학습 설정, 평가지표를 설명한 뒤 기본 성능을 보겠습니다.');
  let s = content(pres, S2, '2-1 모델 선정', '강의의 이상탐지 분류에서 서로 다른 네 가지 접근을 하나씩 선정');
  const M = [
    ['IF', 'Isolation Forest', '모델 기반 (3-1)', '무작위 분할 트리에서 빨리 고립되는 점 = 이상', '한 시점의 8개 센서 값', '가정이 적고 빠름 · SKAB 공식 기준선'],
    ['PCA', 'PCA 재구성 오차', '재구성 오차 기반 · 선형 (4-2)', '정상의 주성분 공간으로 복원했을 때 남는 잔차(SPE)', '한 시점의 8개 센서 값', '센서 간 선형 관계 위반 탐지 · 공식 T²+Q 계열'],
    ['ConvAE', 'Convolutional AE', '재구성 오차 기반 · 딥러닝 (4-3)', '시간 창을 병목으로 압축했다가 복원, 복원 오차 = 이상', '60초 × 8센서 창', '시간 패턴 학습 · 리더보드 F1 1위'],
    ['CATCH', 'CATCH (ICLR 2025)', 'SOTA · 주파수 + 채널 관계', '주파수 패치마다 관련 있는 센서끼리만 연결해 복원', '64초 × 8센서 창', '최신 다변량 시계열 이상탐지 SOTA'],
  ];
  M.forEach(([m, name, kind, idea, inp, why], i) => {
    const x = MX + i * 3.05, y = 1.6, w = 2.9;
    card(s, x, y, w, 5.05);
    modelPill(s, m, x + 0.2, y + 0.22, 1.35);
    text(s, name, x + 0.2, y + 0.75, w - 0.4, 0.35, { fontSize: 15, bold: true });
    text(s, kind, x + 0.2, y + 1.12, w - 0.4, 0.3, { fontSize: 12, color: HEX.teal, bold: true });
    text(s, '핵심 아이디어', x + 0.2, y + 1.6, w - 0.4, 0.28, { fontSize: 11, color: HEX.muted, bold: true });
    text(s, idea, x + 0.2, y + 1.88, w - 0.4, 0.95, { fontSize: 13 });
    text(s, '입력', x + 0.2, y + 2.9, w - 0.4, 0.28, { fontSize: 11, color: HEX.muted, bold: true });
    text(s, inp, x + 0.2, y + 3.18, w - 0.4, 0.4, { fontSize: 13 });
    text(s, '선정 이유', x + 0.2, y + 3.7, w - 0.4, 0.28, { fontSize: 11, color: HEX.muted, bold: true });
    text(s, why, x + 0.2, y + 3.98, w - 0.4, 0.9, { fontSize: 13 });
  });
  s.addNotes('모델은 강의에서 배운 이상탐지 분류에서 서로 다른 접근을 하나씩 골랐습니다. Isolation Forest는 모델 기반 방법으로, 무작위로 데이터를 쪼갤 때 빨리 고립되는 점을 이상으로 봅니다. PCA는 선형 재구성 오차 방법이고, Convolutional AutoEncoder는 시간 창을 압축했다 복원하는 딥러닝 재구성 오차 방법입니다. 마지막 CATCH는 2025년 ICLR에 발표된 최신 SOTA 모델로, 주파수 영역에서 센서들 사이의 관계를 선택적으로 학습합니다. 앞의 두 모델은 한 시점만 보고, 뒤의 두 모델은 수십 초의 시간 창을 봅니다.');

  // 2-2 IF/PCA 구조
  s = content(pres, S2, '2-2 IF · PCA 구조', '한 시점의 8개 센서 값으로 정상에서 벗어난 정도 측정');
  [['IF', 'Isolation Forest'], ['PCA', 'PCA 재구성 오차 (SPE)']].forEach(([m, nm], i) => {
    const x = MX + i * 6.15, w = 5.95;
    card(s, x, 1.6, w, 5.05);
    modelPill(s, m, x + 0.25, 1.8, 1.2);
    text(s, nm, x + 1.6, 1.8, 4.0, 0.36, { fontSize: 16, bold: true, valign: 'middle' });
  });
  // IF 트리 그림
  const tx = MX + 1.0, ty = 2.5;
  const node = (x, y, c) => s.addShape('ellipse', { x, y, w: 0.3, h: 0.3, fill: { color: c }, line: { color: 'FFFFFF', width: 1 } });
  const edge = (x1, y1, x2, y2) => s.addShape('line', { x: Math.min(x1, x2) + 0.15, y: y1 + 0.3, w: Math.abs(x2 - x1), h: y2 - y1 - 0.3,
    flipH: x2 < x1, line: { color: '8A9099', width: 1.25 } });
  node(tx + 1.8, ty, HEX.ink); edge(tx + 1.8, ty, tx + 0.9, ty + 0.8); edge(tx + 1.8, ty, tx + 2.7, ty + 0.8);
  node(tx + 0.9, ty + 0.8, HEX.ink); node(tx + 2.7, ty + 0.8, MODEL.IF);
  edge(tx + 0.9, ty + 0.8, tx + 0.4, ty + 1.6); edge(tx + 0.9, ty + 0.8, tx + 1.4, ty + 1.6);
  node(tx + 0.4, ty + 1.6, HEX.ink); node(tx + 1.4, ty + 1.6, HEX.ink);
  edge(tx + 0.4, ty + 1.6, tx + 0.1, ty + 2.4); edge(tx + 0.4, ty + 1.6, tx + 0.7, ty + 2.4);
  node(tx + 0.1, ty + 2.4, '9AA3AD'); node(tx + 0.7, ty + 2.4, '9AA3AD');
  text(s, '이상: 2번 분할로 고립', tx + 3.1, ty + 0.78, 1.9, 0.35, { fontSize: 12, color: MODEL.IF, bold: true });
  text(s, '정상: 깊이 들어가야 고립', tx + 1.15, ty + 2.4, 2.6, 0.35, { fontSize: 12, color: HEX.muted });
  bullets(s, [
    [{ text: '점수 = ', bold: true }, { text: '300개 트리의 평균 고립 깊이 (짧을수록 이상)' }],
    [{ text: '설정: ', bold: true }, { text: '트리 300개, 트리당 표본 256개, 파일별 학습' }],
    [{ text: '특징: ', bold: true }, { text: '분포 가정 없음 · 학습 범위 밖 값은 점수가 포화' }],
  ], MX + 0.3, 5.3, 5.4, 1.3, { fontSize: 13 });
  // PCA 흐름
  const px = MX + 6.45, py = 2.55;
  const box = (x, y, w, t, c) => { s.addShape('roundRect', { x, y, w, h: 0.7, rectRadius: 0.06, fill: { color: c || 'FFFFFF' },
    line: { color: HEX.line, width: 1 } }); text(s, t, x, y, w, 0.7, { fontSize: 12.5, align: 'center', valign: 'middle', bold: true }); };
  const arrow = (x, y, w) => s.addShape('line', { x, y, w, h: 0, line: { color: '8A9099', width: 1.5, endArrowType: 'triangle' } });
  box(px, py, 1.2, '입력 x\n(8센서)'); arrow(px + 1.2, py + 0.35, 0.35);
  box(px + 1.55, py, 1.45, '주성분 투영\n(k개 축)', 'FDE8DE'); arrow(px + 3.0, py + 0.35, 0.35);
  box(px + 3.35, py, 1.35, '복원 x′');
  s.addShape('roundRect', { x: px + 0.6, y: py + 1.25, w: 3.4, h: 0.62, rectRadius: 0.06, fill: { color: 'FDE8DE' }, line: { color: MODEL.PCA, width: 1 } });
  text(s, '점수 SPE = ‖x − x′‖²', px + 0.6, py + 1.25, 3.4, 0.62, { fontSize: 14, bold: true, align: 'center', valign: 'middle' });
  text(s, '정상의 상관 구조로 설명되지 않는 부분이 클수록 이상', px, py + 2.0, 5.3, 0.35, { fontSize: 12, color: HEX.muted });
  bullets(s, [
    [{ text: '점수 = ', bold: true }, { text: '주성분 공간 밖 잔차 제곱합 (Q 통계량)' }],
    [{ text: '설정: ', bold: true }, { text: '설명분산 85%가 되는 성분 수 k (파일별 6–7개)' }],
    [{ text: '특징: ', bold: true }, { text: '결정적(seed 무관) · 센서 간 선형 관계에 의존' }],
  ], MX + 6.45, 5.3, 5.4, 1.3, { fontSize: 13 });
  s.addNotes('먼저 시점 단위로 판단하는 두 모델입니다. Isolation Forest는 값을 무작위로 쪼개는 트리를 300개 만들고, 적은 분할로 금방 고립되는 점일수록 이상 점수를 높게 줍니다. 분포 가정이 없다는 장점이 있지만, 학습 범위를 벗어난 값은 얼마나 벗어났든 비슷한 점수를 받는 포화 특성이 있습니다. PCA는 정상 데이터의 주성분 축으로 투영했다가 복원하고, 복원되지 않고 남는 잔차를 점수로 씁니다. 공식 T²+Q 방법의 Q 통계량과 같고, 설명분산 85% 기준으로 성분을 6~7개 썼습니다.');

  // 2-3 ConvAE
  s = content(pres, S2, '2-3 Conv-AE 구조', '60초 창을 절반으로 압축 후 복원, 복원 오차 = 이상 점수');
  const layers = [
    ['입력', '60 × 8', 'E6EEF8'], ['Conv1D\n32, k7, s2', '30 × 32', 'D3F0E4'], ['Conv1D\n16, k7, s2', '15 × 16', '9FDFC4'],
    ['ConvT\n16, k7, s2', '30 × 16', 'D3F0E4'], ['ConvT\n32, k7, s2', '60 × 32', 'D3F0E4'], ['ConvT\n8, k7', '60 × 8', 'E6EEF8'],
  ];
  const lx = MX + 0.15, ly = 2.0, lw = 1.6, lg = 0.38;
  const hs = [2.2, 1.7, 1.1, 1.7, 2.2, 2.2];
  layers.forEach(([a, b, c], i) => {
    const x = lx + i * (lw + lg), h = hs[i], y = ly + (2.2 - h) / 2;
    s.addShape('roundRect', { x, y, w: lw, h, rectRadius: 0.08, fill: { color: c }, line: { color: i === 2 ? MODEL.ConvAE : HEX.line, width: i === 2 ? 2 : 1 } });
    text(s, a, x, y + 0.1, lw, h * 0.55, { fontSize: 12.5, bold: true, align: 'center', valign: 'middle' });
    text(s, b, x, y + h - 0.5, lw, 0.4, { fontSize: 12, align: 'center', valign: 'middle', color: HEX.muted });
    if (i < layers.length - 1) s.addShape('line', { x: x + lw + 0.04, y: ly + 1.1, w: lg - 0.08, h: 0, line: { color: '8A9099', width: 1.5, endArrowType: 'triangle' } });
  });
  text(s, '인코더', lx, 4.35, 2 * lw + lg + lw, 0.3, { fontSize: 12, color: HEX.muted, align: 'center' });
  text(s, '병목 = 입력의 50%', lx + 2 * (lw + lg) - 0.2, 4.35, lw + 0.4, 0.3, { fontSize: 12, color: '0F8A5F', bold: true, align: 'center' });
  text(s, '디코더', lx + 3 * (lw + lg), 4.35, 3 * lw + 2 * lg, 0.3, { fontSize: 12, color: HEX.muted, align: 'center' });
  const cfgs = [
    ['구조 출처', 'SKAB 공식 Conv_AE와 같은 층 구성 (Keras → PyTorch 이식) · ReLU · Dropout 0.2 · 파라미터 12,648개'],
    ['학습', 'MSE 손실 · Adam 학습률 0.001 · 배치 32 · 최대 100 epoch · 창의 마지막 10%로 조기종료(5 epoch)'],
    ['점수', '시점 t로 끝나는 60초 창의 평균 |x − x′| (과거만 사용)'],
  ];
  cfgs.forEach(([a, b], i) => {
    const y = 4.85 + i * 0.6;
    text(s, a, MX + 0.2, y, 1.4, 0.5, { fontSize: 13.5, bold: true, color: HEX.teal, valign: 'middle' });
    text(s, b, MX + 1.6, y, 10.4, 0.5, { fontSize: 13.5, valign: 'middle' });
  });
  s.addNotes('Conv-AE는 SKAB 공식 저장소의 구조를 그대로 PyTorch로 옮겼습니다. 60초, 8개 센서 창을 받아서 stride 2 컨볼루션 두 번으로 15×16 크기, 즉 입력의 절반으로 압축하고 전치 컨볼루션으로 다시 복원합니다. 병목이 있어야 정상 패턴만 복원하는 법을 배우고, 처음 보는 이상 패턴은 복원하지 못해 오차가 커집니다. 뒤 어블레이션에서 이 병목을 없애면 어떻게 되는지도 확인합니다. 점수는 각 시점에서 끝나는 과거 60초 창의 평균 복원 오차입니다.');

  // 2-4 CATCH
  s = content(pres, S2, '2-4 CATCH 구조 (ICLR 2025 SOTA)', '주파수 패치마다 연결할 센서를 학습해 복원');
  const fl = [
    ['입력 창', '64 × 8'], ['RevIN', '창별 평균·분산\n정규화'], ['FFT', '주파수 영역\n(실수·허수)'], ['주파수 패치', '16칸, stride 8\n→ 7개'],
  ];
  const bw = 1.75, bg = 0.32, by = 1.75;
  fl.forEach(([a, b], i) => {
    const x = MX + i * (bw + bg);
    s.addShape('roundRect', { x, y: by, w: bw, h: 1.15, rectRadius: 0.08, fill: { color: i === 1 ? 'FCEFC7' : 'F7F1DE' }, line: { color: HEX.line, width: 1 } });
    text(s, a, x, by + 0.1, bw, 0.4, { fontSize: 13.5, bold: true, align: 'center' });
    text(s, b, x, by + 0.5, bw, 0.6, { fontSize: 11.5, align: 'center', color: HEX.muted });
    s.addShape('line', { x: x + bw + 0.03, y: by + 0.57, w: bg - 0.06, h: 0, line: { color: '8A9099', width: 1.5, endArrowType: 'triangle' } });
  });
  // Channel Fusion Module
  const cx = MX + 4 * (bw + bg), cw2 = 3.55;
  s.addShape('roundRect', { x: cx, y: by - 0.15, w: cw2, h: 2.55, rectRadius: 0.08, fill: { color: 'FFF6DA' }, line: { color: MODEL.CATCH, width: 2 } });
  text(s, 'Channel Fusion Module', cx, by - 0.08, cw2, 0.35, { fontSize: 14, bold: true, align: 'center' });
  s.addShape('roundRect', { x: cx + 0.2, y: by + 0.35, w: cw2 - 0.4, h: 0.9, rectRadius: 0.06, fill: { color: 'FFFFFF' }, line: { color: HEX.line } });
  text(s, '마스크 생성기\n센서 쌍 연결 여부를 학습 (Gumbel)', cx + 0.2, by + 0.38, cw2 - 0.4, 0.85, { fontSize: 11.5, align: 'center', valign: 'middle' });
  s.addShape('roundRect', { x: cx + 0.2, y: by + 1.35, w: cw2 - 0.4, h: 0.9, rectRadius: 0.06, fill: { color: 'FFFFFF' }, line: { color: HEX.line } });
  text(s, '마스크드 어텐션 Transformer\n3층 · 2 heads (연결된 센서끼리만)', cx + 0.2, by + 1.35, cw2 - 0.4, 0.9, { fontSize: 11.5, align: 'center', valign: 'middle' });
  // 출력
  const oy = 4.6;
  const out = [['선형 헤드', '패치 → 주파수 복원'], ['iFFT', '시간 영역으로'], ['RevIN 역변환', '원래 수준 복원'], ['복원 창', '64 × 8']];
  out.forEach(([a, b], i) => {
    const x = cx + cw2 - bw - i * (bw + bg);
    s.addShape('roundRect', { x, y: oy, w: bw, h: 0.95, rectRadius: 0.08, fill: { color: 'F7F1DE' }, line: { color: HEX.line, width: 1 } });
    text(s, a, x, oy + 0.08, bw, 0.4, { fontSize: 13, bold: true, align: 'center' });
    text(s, b, x, oy + 0.48, bw, 0.4, { fontSize: 11.5, align: 'center', color: HEX.muted });
    if (i < out.length - 1) s.addShape('line', { x: x - bg + 0.03, y: oy + 0.47, w: bg - 0.06, h: 0, flipH: true, line: { color: '8A9099', width: 1.5, endArrowType: 'triangle' } });
  });
  s.addShape('line', { x: cx + cw2 - bw / 2, y: by + 2.42, w: 0, h: oy - by - 2.45, line: { color: '8A9099', width: 1.5, endArrowType: 'triangle' } });
  const cc = [
    ['손실', '시간 MSE + 0.005 × 주파수 복원 손실 + 0.005 × 채널 대조 손실 (원 논문 기본값)'],
    ['점수', '시간 복원 오차 + 0.05 × 주파수 복원 오차, 64초 창 평균 (원 논문 점수식)'],
    ['구현', '저자 공개 코드의 모델 본체 그대로 사용 · 파라미터 510만 개 · Adam 학습률 0.0001 (정상 검증 손실로 선택)'],
  ];
  cc.forEach(([a, b], i) => {
    const y = 5.75 + i * 0.42;
    text(s, a, MX, y, 0.9, 0.4, { fontSize: 13, bold: true, color: HEX.teal, valign: 'middle' });
    text(s, b, MX + 0.9, y, 11.2, 0.4, { fontSize: 13, valign: 'middle' });
  });
  s.addNotes('CATCH는 2025년 ICLR에 발표된 다변량 시계열 이상탐지 SOTA입니다. 입력 창을 RevIN으로 창마다 정규화하고, FFT로 주파수 영역으로 바꾼 뒤 주파수 대역을 패치로 자릅니다. 핵심은 Channel Fusion Module입니다. 패치마다 어떤 센서끼리 정보를 주고받을지 마스크로 학습하고, 연결된 센서끼리만 어텐션을 계산합니다. 관련 없는 센서의 잡음은 막고 관련 있는 센서의 관계만 쓰겠다는 아이디어입니다. 복원한 결과를 다시 시간 영역으로 돌려 시간 오차와 주파수 오차를 합해 점수로 씁니다. 저자 공개 코드의 모델 본체를 그대로 썼고, 학습률은 정상 검증 손실이 가장 낮은 0.0001을 골랐습니다.');
}

module.exports = { cover, agenda, section, dataSection, modelSection, S1, S2, S3, S4 };
