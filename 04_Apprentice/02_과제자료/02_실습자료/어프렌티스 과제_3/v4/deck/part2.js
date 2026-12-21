// 2장 결과 · 3장 개선 실험 · 4장 종합 · 부록
const L = require('./lib');
const { HEX, MODEL, MODELS, MX, W, FIG, fitImage, content, text, bullets, card, modelPill, numCircle, caption, table, barChart,
  heat, divColor, f3, f2, pct, sgn } = L;
const { S2, S3, S4, section } = require('./part1');
const ST = require('./part2_static');

const MLAB = { IF: 'IF', PCA: 'PCA', ConvAE: 'Conv-AE', CATCH: 'CATCH' };
const METRICS = ['precision', 'recall', 'f1', 'auroc', 'auprc', 'range_f1'];
const MNAME = { precision: 'Precision', recall: 'Recall', f1: 'F1', auroc: 'AUROC', auprc: 'AUPRC', range_f1: 'Range-F1' };
const GROUPS = ['valve1', 'valve2', 'other_low', 'other_high'];
const GNAME = { valve1: 'valve1\n입구 밸브', valve2: 'valve2\n출구 밸브', other_low: 'other/1–4\n누수', other_high: 'other/5–14\n불균형 등' };
const colors = (ms) => ms.map((m) => MODEL[m]);

function mk(D) {
  const S = (c, m) => D.summary.find((r) => r.config === c && r.model === m);
  const G = (c, m, g) => D.group.find((r) => r.config === c && r.model === m && r.group === g);
  const SW = (c, m, k, n) => D.sweep.find((r) => r.config === c && r.model === m && r.k === k && r.n === n);
  return { S, G, SW };
}

// ------------------------------------------------------------------ 2장 결과
function baseResults(pres, D) {
  const { S, G } = mk(D);
  const E = D.eda;
  // 2-7 기본 성능
  let s = content(pres, S2, '2-7 기본 성능 (지표 6종)', '순위 능력은 Conv-AE 최고, SOTA인 CATCH 최하');
  const series = MODELS.map((m) => ({ name: MLAB[m], labels: METRICS.map((k) => MNAME[k]), values: METRICS.map((k) => S('base', m)[k]) }));
  barChart(pres, s, series, MX, 1.45, 8.0, 3.55, { colors: colors(MODELS), labelSize: 9, fmt: '0.00' });
  const rows = [['모델', ...METRICS.map((k) => MNAME[k]), 'FAR']].concat(MODELS.map((m) => {
    const r = S('base', m);
    return [{ text: MLAB[m], options: { bold: true } }, ...METRICS.map((k) => {
      const best = Math.max(...MODELS.map((mm) => S('base', mm)[k]));
      return { text: f3(r[k]), options: { bold: r[k] === best, color: r[k] === best ? HEX.teal : HEX.ink } };
    }), f3(r.far)];
  }));
  table(s, rows, MX, 5.08, 8.0, [1.1, 0.98, 0.98, 0.98, 0.98, 0.98, 1.02, 0.98], { fontSize: 12, rowH: 0.3 });
  card(s, 8.95, 1.55, 3.78, 5.15);
  text(s, '비교 기준선', 9.2, 1.7, 3.3, 0.35, { fontSize: 15, bold: true });
  const ref = [
    ['AUROC 무작위', '0.50'], ['AUPRC 무작위 (이상 비율)', f2(E.test_anom_ratio_macro)], ['"모든 시점 경보" F1', f2(E.all_alarm_f1_macro)],
  ];
  ref.forEach(([a, b], i) => {
    text(s, a, 9.2, 2.15 + i * 0.42, 2.4, 0.36, { fontSize: 12.5, valign: 'middle' });
    text(s, b, 11.6, 2.15 + i * 0.42, 0.9, 0.36, { fontSize: 13, bold: true, align: 'right', valign: 'middle' });
  });
  s.addShape('line', { x: 9.2, y: 3.5, w: 3.3, h: 0, line: { color: HEX.line, width: 0.75 } });
  bullets(s, [
    [{ text: '순위(AUROC·AUPRC): ', bold: true }, { text: `Conv-AE ${f2(S('base', 'ConvAE').auroc)} > IF ${f2(S('base', 'IF').auroc)} > PCA ${f2(S('base', 'PCA').auroc)} > CATCH ${f2(S('base', 'CATCH').auroc)}` }],
    [{ text: '경보(F1): ', bold: true }, { text: `네 모델 모두 "모든 시점 경보"(${f2(E.all_alarm_f1_macro)}) 이하 → 기본 임계값으로는 실용 수준이 아님` }],
    [{ text: '편차: ', bold: true }, { text: 'seed 3개 간 표준편차 ≤ 0.006 → 차이는 우연이 아님' }],
  ], 9.2, 3.65, 3.35, 3.0, { fontSize: 12.5 });
  caption(s, '34개 파일 평균 · seed 3개 평균 · 임계값 = 학습 구간 점수 99백분위. 표의 청록색 굵은 값 = 지표별 최고.', MX, 6.72, 8.0, { h: 0.25, fontSize: 10.5 });
  s.addNotes(`기본 설정의 결과입니다. 임계값과 무관한 AUROC와 AUPRC를 보면 Conv-AE가 ${f2(S('base', 'ConvAE').auroc)}, ${f2(S('base', 'ConvAE').auprc)}로 가장 높고, IF, PCA 순이며, 최신 모델인 CATCH가 ${f2(S('base', 'CATCH').auroc)}로 가장 낮았습니다. 그런데 F1은 네 모델 모두 모든 시점에 경보를 울렸을 때의 ${f2(E.all_alarm_f1_macro)}보다 낮거나 비슷합니다. 즉 점수 자체는 어느 정도 이상을 구분하지만, 기본 임계값으로 경보를 내리면 실용적이지 않다는 뜻입니다. seed 간 편차는 0.006 이하라 모델 간 차이는 우연이 아닙니다.`);

  // 2-8 지표별 해석
  s = content(pres, S2, '2-8 지표로 본 모델별 특성', '지표별 강약으로 본 모델별 문제 진단');
  const b = (m) => S('base', m);
  const diag = [
    ['IF', `Precision ${f2(b('IF').precision)} 최고 · Recall ${f2(b('IF').recall)}`, '보수적 탐지기',
      '경보는 정확하지만 이상의 절반 이상을 놓침. 학습 범위를 벗어나면 얼마나 벗어났든 점수가 비슷해지는 "점수 포화" 때문에 이상 구간에서도 점수가 임계값 근처를 오르내림'],
    ['PCA', `AUROC ${f2(b('PCA').auroc)} · Range-F1 ${f2(b('PCA').range_f1)} 최하`, '조각난 경보',
      `정상 센서 간 상관이 약해 성분 6–7개가 필요 → 잔차 공간이 좁음. 온도 드리프트에 반응해 이상 전부터 점수 상승, 경보가 잘게 끊김(FAR ${f2(b('PCA').far)})`],
    ['ConvAE', `AUROC ${f2(b('ConvAE').auroc)} 최고 · Recall ${f2(b('ConvAE').recall)} · FAR ${f2(b('ConvAE').far)}`, '임계값이 너무 낮음',
      `이상 구간 점수는 임계값의 수 배~10배로 순위는 최고. 그러나 학습 창에 맞춰진 오차로 임계값을 정해 정상 테스트 구간도 대부분 경보 → F1 ${f2(b('ConvAE').f1)} ≈ 모든 시점 경보`],
    ['CATCH', `AUROC ${f2(b('CATCH').auroc)} 최하 · 누수 파일 ${f2(G('base', 'CATCH', 'other_low').auroc)}`, '수준 변화를 못 봄',
      '유량이 떨어지는 밸브·누수 이상에서 점수가 오르지 않거나 오히려 낮아짐(2-10). 입력 창마다 평균을 빼는 RevIN이 "수준 자체가 바뀌는" 이상 신호를 지운다는 가설 → 3장에서 RevIN 제거로 검증'],
  ];
  diag.forEach(([m, k, tag, why], i) => {
    const x = MX + (i % 2) * 6.1, y = 1.6 + Math.floor(i / 2) * 2.6, w = 5.95;
    card(s, x, y, w, 2.42);
    modelPill(s, m, x + 0.22, y + 0.2, 1.3);
    text(s, tag, x + 1.7, y + 0.2, w - 1.9, 0.36, { fontSize: 15, bold: true, valign: 'middle' });
    text(s, k, x + 0.22, y + 0.7, w - 0.44, 0.32, { fontSize: 13, bold: true, color: HEX.teal });
    text(s, why, x + 0.22, y + 1.08, w - 0.44, 1.25, { fontSize: 12.5 });
  });
  s.addNotes(`지표를 같이 놓고 보면 모델별 문제가 드러납니다. IF는 Precision이 ${f2(b('IF').precision)}로 가장 높지만 Recall이 ${f2(b('IF').recall)}에 그칩니다. 경보는 정확하지만 이상을 많이 놓치는 보수적 탐지기인데, 학습 범위를 벗어난 정도를 구분하지 못하는 점수 포화가 원인입니다. PCA는 Range-F1이 가장 낮은데, 온도 드리프트에 반응해 경보가 잘게 끊기기 때문입니다. Conv-AE는 AUROC가 가장 높고 Recall이 거의 1이지만 FAR도 ${f2(b('ConvAE').far)}입니다. 순위는 최고인데 임계값이 너무 낮아서 거의 항상 경보를 울리는 상태입니다. CATCH는 유량이 떨어지는 수준 변화형 이상에서 점수가 오르지 않거나 오히려 낮아지는 현상이 보였습니다. 입력 창마다 평균을 빼는 RevIN이 원인이라는 가설을 세웠고, 3장 어블레이션에서 검증합니다.`);

  // 2-9 이상 유형별
  s = content(pres, S2, '2-9 유형별 AUROC', '불균형은 쉽고 밸브·누수는 어려움, Conv-AE만 전 유형 0.76 이상');
  const hdr = ['모델', ...GROUPS.map((g) => GNAME[g]), '전체'];
  const trs = [hdr].concat(MODELS.map((m) => [{ text: MLAB[m], options: { bold: true } },
    ...GROUPS.map((g) => { const v = G('base', m, g).auroc; return { text: f3(v), options: { fill: { color: heat(v, 0.45, 0.9) }, bold: v >= 0.8 } }; }),
    { text: f3(S('base', m).auroc), options: { bold: true } }]));
  table(s, trs, MX, 1.65, 8.2, [1.3, 1.45, 1.45, 1.45, 1.45, 1.1], { fontSize: 14.5, rowH: 0.78 });
  caption(s, '색이 진할수록 AUROC가 높음 (0.5 = 무작위). 파일 수: valve1 16 · valve2 4 · 누수 4 · 불균형 등 10.', MX, 5.85, 8.2);
  card(s, 9.05, 1.65, 3.68, 5.0);
  text(s, '해석', 9.3, 1.8, 3.2, 0.35, { fontSize: 15, bold: true });
  bullets(s, [
    [{ text: '불균형·캐비테이션(other/5–14): ', bold: true }, { text: '진동·유량이 수십~수백 σ 변해 대부분 모델이 잘 잡음' }],
    [{ text: '밸브·누수: ', bold: true }, { text: '유량이 1–2 L/min만 줄어드는 미세 변화 → PCA·CATCH는 무작위 수준까지 하락' }],
    [{ text: 'Conv-AE: ', bold: true }, { text: '60초 창으로 미세한 수준 변화를 누적해 보므로 유형에 덜 민감' }],
    [{ text: 'CATCH 누수 ' + f2(G('base', 'CATCH', 'other_low').auroc) + ': ', bold: true }, { text: '0.5 미만 = 이상을 오히려 더 정상으로 판단' }],
  ], 9.3, 2.25, 3.25, 4.3, { fontSize: 12.5 });
  s.addNotes(`이상 유형별로 AUROC를 나눠 봤습니다. 회전자 불균형처럼 진동이 크게 변하는 이상은 대부분 모델이 잘 잡지만, 밸브 닫힘과 누수처럼 유량이 1~2리터만 줄어드는 이상은 어렵습니다. PCA와 CATCH는 이 유형에서 무작위 수준까지 떨어지고, CATCH는 누수 파일에서 ${f2(G('base', 'CATCH', 'other_low').auroc)}로 0.5보다 낮습니다. Conv-AE만 모든 유형에서 0.76 이상을 유지했는데, 60초 창으로 작은 수준 변화를 누적해서 보기 때문으로 해석됩니다.`);

  // 2-10 사례
  s = content(pres, S2, '2-10 사례: 누수 파일 other/1', '점수 궤적으로 본 지표 뒤의 원인');
  fitImage(s, FIG('results/trace_other1.png'), MX, 1.4, 8.6, 5.35, { align: 'left', alt: 'other/1 네 모델 점수 궤적' });
  card(s, 9.4, 1.5, 3.33, 5.15);
  bullets(s, [
    [{ text: 'IF: ', bold: true, color: MODEL.IF }, { text: '이상 구간에서도 임계값 근처에서 진동 → 드문드문 경보' }],
    [{ text: 'PCA: ', bold: true, color: MODEL.PCA }, { text: '이상 2분 전부터 점수 상승 → 정상 구간 오경보' }],
    [{ text: 'Conv-AE: ', bold: true, color: '0F8A5F' }, { text: '이상에서 크게 오르지만, 학습 직후부터 이미 임계값 위' }],
    [{ text: 'CATCH: ', bold: true, color: 'B37900' }, { text: '학습 끝부분에서 계단처럼 오른 뒤, 유량이 줄어드는 이상 구간에서는 오히려 하락' }],
  ], 9.6, 1.7, 2.95, 4.8, { fontSize: 12.5, paraSpaceAfter: 10 });
  s.addNotes('누수 파일 하나의 점수 궤적입니다. 맨 위가 유량이고, 아래 네 줄이 각 모델의 점수를 임계값으로 나눈 값입니다. 점선 위로 올라가면 경보입니다. IF는 이상 구간에서도 점수가 임계값 근처를 오르내려 드문드문만 경보를 냅니다. PCA와 Conv-AE는 이상이 시작되기 전부터 점수가 오릅니다. 특히 Conv-AE는 이상 구간 점수가 가장 높지만 학습 직후부터 이미 임계값을 넘습니다. CATCH는 학습 구간 끝에서 점수가 계단처럼 오른 뒤, 정작 유량이 떨어지는 이상 구간에서는 점수가 오히려 내려갑니다. 이상의 "수준 변화"를 보지 못한다는 뜻입니다.');
}

function appendixResults(pres, D) {
  let s = content(pres, '부록', 'A3 파일별 AUROC (기본 설정)', '모델마다 강한 파일이 다르고, 학습 구간이 오염된 o2는 모두 약함');
  fitImage(s, FIG('results/per_file_auroc_base.png'), MX, 1.5, 12.1, 4.6, { alt: '파일별 모델별 AUROC 히트맵' });
  caption(s, '셀 값 = seed 3개 평균 AUROC(소수점 앞 0 생략). 빨강 = 0.5 미만(무작위보다 나쁨), 파랑 = 높음. 흰 세로선 = valve1 | valve2 | 누수 | 기타 경계.', MX, 6.3, 12.1, { h: 0.45 });
  [['valve1_15', 'A4 사례: valve1/15 (입구 밸브 닫힘)', '유량이 32→23으로 떨어지는 동안 Conv-AE·PCA는 크게 반응, IF는 점수 포화'],
    ['other7', 'A5 사례: other/7 (회전자 불균형, 계단형)', '진동이 3배로 뛰는 쉬운 이상도 경보 품질은 임계값에 좌우']].forEach(([f, t, sub]) => {
    s = content(pres, '부록', t, sub);
    fitImage(s, FIG(`results/trace_${f}.png`), MX, 1.45, 12.1, 5.3, { alt: t });
  });
}

function build(pres, D) {
  const P1 = require('./part1');
  const P3 = require('./part3');
  const P4 = require('./part4');
  ST.trainingSetup(pres, D);
  ST.metricsSlide(pres, D);
  baseResults(pres, D);
  P1.section(pres, 3, '성능 개선 및 최적화', '데이터(anomaly-free) · 입력(센서군) · 구조(구성요소·하이퍼파라미터) · 판정(임계값) 네 축의 실험', P1.S3,
    '세 번째로 성능 개선과 최적화입니다. 앞에서 진단한 문제들을 데이터, 입력, 구조, 판정의 네 축에서 하나씩 바꿔 가며 검증했습니다.');
  ST.designSlide(pres, D);
  P3.afSlides(pres, D);
  P3.sensorSlide(pres, D);
  P3.caeSlide(pres, D);
  P3.catchSlide(pres, D);
  P3.ifpcaSlide(pres, D);
  P3.thresholdSlide(pres, D);
  P1.section(pres, 4, '결과 분석 및 해석', '전체 실험 종합 · 모델별 최적 조건과 이유 · 개선 전후 비교와 검증 · 결론', P1.S4,
    '마지막으로 전체 결과를 종합하고, 어떤 조건에서 왜 가장 좋았는지 해석한 뒤 결론을 정리하겠습니다.');
  P4.summaryTables(pres, D);
  P4.bestSlide(pres, D);
  P4.farSlide(pres, D);
  P4.finalSlide(pres, D);
  P4.conclusion(pres, D);
  ST.appendix(pres, D);
  appendixResults(pres, D);
}

module.exports = { baseResults, build, mk, MLAB, METRICS, MNAME, GROUPS, GNAME, ST };
