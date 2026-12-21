// 3장 성능 개선 및 최적화
const L = require('./lib');
const { HEX, MODEL, MODELS, MX, W, FIG, fitImage, content, text, bullets, card, modelPill, caption, table, barChart,
  heat, divColor, f3, f2, pct, sgn } = L;
const { S3 } = require('./part1');
const { mk, MLAB, GROUPS } = require('./part2');
const FAR_MAX = 0.15;

function helpers(D) {
  const base = mk(D);
  const OP = (c, m, g) => D.op.find((r) => r.config === c && r.model === m && r.opgroup === g);
  // FAR ≤ 15% 조건에서 F1이 가장 높은 (k, n)
  const best = (c, m) => {
    const rows = D.sweep.filter((r) => r.config === c && r.model === m && r.far <= FAR_MAX);
    return rows.length ? rows.reduce((a, b) => (b.f1 > a.f1 ? b : a)) : null;
  };
  return Object.assign(base, { OP, best });
}

// 3-2 anomaly-free
function afSlides(pres, D) {
  const H = helpers(D);
  const { S, OP } = H;
  const conds = [['base', '파일 앞 400행 (기본)', '9AA3AD'], ['af_only', 'anomaly-free 단독', 'E34948'], ['af_plus', '400행 + anomaly-free', '6250D6']];
  let s = content(pres, S3, '3-2 데이터: anomaly-free 비교', '대체·추가 모두 개선 없음');
  const ser = (key) => conds.map(([c, n]) => ({ name: n, labels: MODELS.map((m) => MLAB[m]), values: MODELS.map((m) => S(c, m)[key]) }));
  barChart(pres, s, ser('auroc'), MX, 1.45, 6.0, 3.6, { colors: conds.map((c) => c[2]), title: 'AUROC (탐지 능력)', min: 0.4, max: 0.9, major: 0.1, labelSize: 9 });
  barChart(pres, s, ser('far'), MX + 6.1, 1.45, 6.0, 3.6, { colors: conds.map((c) => c[2]), title: 'FAR (정상 시점 오경보율, 낮을수록 좋음)', min: 0, max: 1, major: 0.2, labelSize: 9 });
  const d = (c, m, k) => S(c, m)[k] - S('base', m)[k];
  const lines = [
    [{ text: '단독 학습: ', bold: true }, { text: `IF·Conv-AE·CATCH의 AUROC가 최대 ${sgn(Math.min(d('af_only', 'IF', 'auroc'), d('af_only', 'ConvAE', 'auroc'), d('af_only', 'CATCH', 'auroc')), 2)} 하락하고, IF·Conv-AE는 FAR 0.8 이상 = 거의 모든 시점 경보. 제공자 경고("잘못된 패턴 학습")를 수치로 재현` }],
    [{ text: '추가 학습: ', bold: true }, { text: `정상 데이터가 24배로 늘어도 IF·Conv-AE·CATCH의 AUROC는 기본 이하 (IF ${sgn(d('af_plus', 'IF', 'auroc'), 2)}, Conv-AE ${sgn(d('af_plus', 'ConvAE', 'auroc'), 2)}, CATCH ${sgn(d('af_plus', 'CATCH', 'auroc'), 2)}). 다른 운전점의 정상이 섞여 "정상의 범위"가 넓어짐` }],
    [{ text: '예외 PCA: ', bold: true }, { text: `AUROC가 단독 ${f2(S('af_only', 'PCA').auroc)} · 추가 ${f2(S('af_plus', 'PCA').auroc)}로 기본(${f2(S('base', 'PCA').auroc)})보다 상승. 학습 데이터와 표준화 기준이 함께 바뀐 결과라 원인은 분리하지 못함 (단독 학습 FAR ${f2(S('af_only', 'PCA').far)} → 경보로는 실용 불가)` }],
  ];
  bullets(s, lines, MX, 5.2, 12.1, 1.6, { fontSize: 13 });
  s.addNotes(`anomaly-free 데이터를 학습에 쓴 결과입니다. 회색이 기본, 빨강이 anomaly-free만으로 학습한 경우, 보라가 파일의 400행에 anomaly-free를 더한 경우입니다. anomaly-free만으로 학습하면 IF, Conv-AE, CATCH의 AUROC가 떨어지고, IF와 Conv-AE는 오경보율이 0.8을 넘어 사실상 모든 시점에 경보를 냅니다. 제공자가 말한 잘못된 패턴 학습을 수치로 재현한 것입니다. 400행에 더하는 경우도 정상 데이터가 24배로 늘었는데 AUROC는 오히려 기본보다 낮거나 같습니다. 다른 운전점의 정상이 섞이면서 정상의 범위가 넓어졌기 때문입니다. PCA만 예외로 순위 지표가 올랐는데, 이 경우는 표준화 기준과 학습 데이터가 동시에 바뀌어서 원인을 분리하지 못했고, 오경보율이 높아 실제 경보로는 쓸 수 없습니다.`);

  // 3-3 운전점 일치 여부
  s = content(pres, S3, '3-3 운전점 일치 여부별 비교', '같은 운전점에선 차이가 작고, 다른 운전점에선 크게 하락');
  const hdr = [['모델', '일치 · 기본', '일치 · AF 단독', '불일치 · 기본', '불일치 · AF 단독']];
  const cell = (v, ref, inv) => ({ text: f3(v), options: { fill: { color: divColor(inv ? ref - v : v - ref, inv ? 0.6 : 0.25) }, bold: Math.abs(v - ref) >= 0.1 } });
  const mkT = (key, inv) => hdr.concat(MODELS.map((m) => [{ text: MLAB[m], options: { bold: true } },
    f3(OP('base', m, 'match')[key]), cell(OP('af_only', m, 'match')[key], OP('base', m, 'match')[key], inv),
    f3(OP('base', m, 'mismatch')[key]), cell(OP('af_only', m, 'mismatch')[key], OP('base', m, 'mismatch')[key], inv)]));
  text(s, 'AUROC (탐지 능력)', MX, 1.5, 6, 0.3, { fontSize: 13, bold: true, color: HEX.teal });
  table(s, mkT('auroc', false), MX, 1.85, 7.6, [1.2, 1.6, 1.6, 1.6, 1.6], { fontSize: 13, rowH: 0.4 });
  text(s, 'FAR (정상 시점 오경보율, 1에 가까울수록 "전부 경보")', MX, 4.12, 7.6, 0.3, { fontSize: 13, bold: true, color: HEX.teal });
  table(s, mkT('far', true), MX, 4.47, 7.6, [1.2, 1.6, 1.6, 1.6, 1.6], { fontSize: 13, rowH: 0.4 });
  caption(s, '일치 = AF와 같은 운전점의 other/5–14 (10개) · 불일치 = 나머지 24개 · 파랑 좋음, 빨강 나쁨', MX, 6.72, 7.6);
  card(s, 8.5, 1.55, 4.23, 5.1, { fill: HEX.tealSoft });
  text(s, '해석', 8.75, 1.7, 3.8, 0.35, { fontSize: 15, bold: true });
  const dd = (g, k) => MODELS.filter((m) => m !== 'PCA').map((m) => OP('af_only', m, g)[k] - OP('base', m, g)[k]);
  const df1 = MODELS.map((m) => OP('af_only', m, 'match').f1 - OP('base', m, 'match').f1);
  bullets(s, [
    [{ text: '운전점이 같으면 차이 작음: ', bold: true }, { text: `일치 10개 파일에서 F1 변화 ${sgn(Math.min(...df1), 2)}~${sgn(Math.max(...df1), 2)}, AUROC 변화 최대 ${sgn(Math.min(...dd('match', 'auroc')), 2)} → anomaly-free 자체가 망가진 데이터는 아님` }],
    [{ text: '운전점이 다르면 붕괴: ', bold: true }, { text: `불일치 24개에서 IF·Conv-AE의 AUROC가 최대 ${sgn(Math.min(...dd('mismatch', 'auroc')), 2)}, FAR ${f2(Math.min(OP('af_only', 'IF', 'mismatch').far, OP('af_only', 'ConvAE', 'mismatch').far))}(= 사실상 전부 경보). 유량 32인 밸브 파일 전체가 "처음 보는 상태"가 됨. 반대로 CATCH는 FAR ${f3(OP('af_only', 'CATCH', 'mismatch').far)} — 운전점 차이 자체를 못 봄` }],
    [{ text: '결론: ', bold: true }, { text: '정상 데이터는 양보다 대상 설비의 운전 조건과 맞는지가 중요 → 기본 실험은 파일별 400행 유지' }],
  ], 8.75, 2.15, 3.8, 4.4, { fontSize: 13 });
  s.addNotes('왜 안 되는지 보기 위해, anomaly-free와 운전점이 같은 10개 파일과 다른 24개 파일을 나눠 봤습니다. 운전점이 같은 파일에서는 anomaly-free로 학습해도 F1이 기본과 거의 같고 AUROC도 소폭만 낮습니다. 즉 anomaly-free 데이터 자체가 망가진 것은 아닙니다. 하지만 운전점이 다른 24개 파일에서는 순위 지표가 크게 떨어집니다. 유량 32로 운전하는 밸브 파일 전체가 모델 입장에서는 처음 보는 상태가 되기 때문입니다. 정리하면, 정상 데이터는 양보다 대상 설비의 운전 조건과 맞는지가 중요하고, 그래서 기본 실험은 파일별 400행을 유지했습니다.');
}

// 3-4 센서군 제거
function sensorSlide(pres, D) {
  const { S } = helpers(D);
  const G = [['drop_vib', '진동 제거'], ['drop_hyd', '유체 제거'], ['drop_elec', '전기 제거'], ['drop_therm', '열 제거']];
  const s = content(pres, S3, '3-4 입력: 센서군 제거', '유체는 필수, 전기는 잡음, 온도는 신호이자 오경보의 원인');
  const tbl = (key, lim, invert) => [['모델', ...G.map((g) => g[1])]].concat(MODELS.map((m) => [{ text: `${MLAB[m]} (${f2(S('base', m)[key])})`, options: { bold: true } },
    ...G.map(([c]) => { if (!S(c, m)) return '–'; const v = S(c, m)[key] - S('base', m)[key]; return { text: sgn(v, 3), options: { fill: { color: divColor(invert ? -v : v, lim) }, bold: Math.abs(v) >= lim / 2 } }; })]));
  text(s, 'ΔAUROC (탐지 능력 변화, 괄호 = 기본값)', MX, 1.5, 6, 0.3, { fontSize: 13, bold: true, color: HEX.teal });
  table(s, tbl('auroc', 0.15, false), MX, 1.85, 6.0, [1.6, 1.1, 1.1, 1.1, 1.1], { fontSize: 12.5, rowH: 0.4 });
  text(s, 'ΔFAR (오경보율 변화, 파랑 = 감소 = 좋음)', MX + 6.15, 1.5, 6, 0.3, { fontSize: 13, bold: true, color: HEX.teal });
  table(s, tbl('far', 0.5, true), MX + 6.15, 1.85, 5.95, [1.55, 1.1, 1.1, 1.1, 1.1], { fontSize: 12.5, rowH: 0.4 });
  const dv = (c, m, k) => S(c, m)[k] - S('base', m)[k];
  const items = [
    ['유체(압력·유량) 제거', `IF·Conv-AE·CATCH에서 가장 큰 하락 (Conv-AE AUROC ${sgn(dv('drop_hyd', 'ConvAE', 'auroc'), 2)}, IF ${sgn(dv('drop_hyd', 'IF', 'auroc'), 2)}) → 밸브·누수·캐비테이션의 핵심 신호. EDA의 센서 반응 분석과 일치 (PCA는 진동 제거 하락이 더 큼)`],
    ['열(온도 2종) 제거', `모든 모델에서 FAR 감소 (PCA ${f2(S('base', 'PCA').far)}→${f2(S('drop_therm', 'PCA').far)}, IF ${f2(S('base', 'IF').far)}→${f2(S('drop_therm', 'IF').far)}, Conv-AE ${f2(S('base', 'ConvAE').far)}→${f2(S('drop_therm', 'ConvAE').far)}) → 정상 중 온도 드리프트가 오경보의 주원인. Conv-AE는 AUROC도 ${f2(S('base', 'ConvAE').auroc)}→${f2(S('drop_therm', 'ConvAE').auroc)} 상승. 단 고온수·수량 이상은 온도가 신호라 Recall은 하락`],
    ['전기(전류·전압) 제거', `IF F1 ${f2(S('base', 'IF').f1)}→${f2(S('drop_elec', 'IF').f1)}, AUROC ${sgn(dv('drop_elec', 'IF', 'auroc'), 2)} → 이상에 반응하지 않는 센서(1-6)가 빠지며 무작위 분할이 유효 센서에 집중된 것으로 해석`],
    ['진동 제거', `불균형 이상의 신호라 대체로 소폭 하락 (IF ${sgn(dv('drop_vib', 'IF', 'auroc'), 2)}, PCA ${sgn(dv('drop_vib', 'PCA', 'auroc'), 2)})`],
  ];
  items.forEach(([a, b], i) => {
    const y = 4.15 + i * 0.66;
    text(s, a, MX, y, 2.4, 0.6, { fontSize: 13, bold: true, valign: 'middle' });
    text(s, b, MX + 2.4, y, 9.7, 0.6, { fontSize: 12.5, valign: 'middle' });
  });
  s.addNotes(`입력 센서를 그룹별로 하나씩 뺀 어블레이션입니다. 왼쪽은 AUROC 변화, 오른쪽은 오경보율 변화입니다. 유량과 압력을 빼면 IF, Conv-AE, CATCH가 가장 크게 떨어집니다. 데이터 분석에서 본 것처럼 유량이 밸브, 누수, 캐비테이션의 핵심 신호이기 때문입니다. 가장 흥미로운 것은 온도입니다. 온도 두 개를 빼면 오경보율이 크게 줄어드는데, 정상 운전 중에도 온도가 천천히 움직이는 드리프트가 오경보의 주원인이었다는 뜻입니다. Conv-AE는 AUROC까지 ${f2(S('base', 'ConvAE').auroc)}에서 ${f2(S('drop_therm', 'ConvAE').auroc)}로 올랐습니다. 다만 고온수 공급처럼 온도 자체가 이상 신호인 경우는 놓치게 되므로, 온도는 신호이자 잡음이라고 정리할 수 있습니다. 전류와 전압은 이상에 반응하지 않는 센서라, 빼면 IF의 F1이 오히려 올랐습니다.`);
}

// 공통: 변형 비교 슬라이드 (AUROC·AUPRC 막대 + FAR≤15% 최고 F1 표)
function variantBlock(pres, s, D, model, variants, x, y, w, h, o = {}) {
  const { S, best } = helpers(D);
  const labels = variants.map((v) => v[1]);
  const ser = [['auroc', 'AUROC'], ['auprc', 'AUPRC']].map(([k, n]) => ({ name: n, labels, values: variants.map(([c]) => S(c, model)[k]) }));
  barChart(pres, s, ser, x, y, w, h, { colors: o.colors || ['0E7C86', '86C5CA'], min: o.min || 0.5, max: o.max || 0.95, major: 0.1,
    labelSize: 9, catSize: 11, title: o.title });
  const rows = [['구성', 'AUROC', 'F1*', 'FAR*', '선택 k·n']].concat(variants.map(([c, n]) => {
    const b = best(c, model);
    const isBase = c === 'base';
    return [{ text: n.replace('\n', ' '), options: { bold: isBase } }, f3(S(c, model).auroc), b ? f3(b.f1) : '–', b ? f3(b.far) : '–',
      b ? `${b.k} · ${b.n}초` : '–'];
  }));
  return rows;
}

function caeSlide(pres, D) {
  const { S, best } = helpers(D);
  const V = [['base', '기본\n(60초, 병목)'], ['cae_nobottleneck', '병목 제거\n(stride 1)'], ['cae_w30', '창 30초'], ['cae_w120', '창 120초']];
  const s = content(pres, S3, '3-5 구조: Conv-AE', '병목을 없애도 순위는 그대로, 창 길이는 경보 품질에만 영향');
  const rows = variantBlock(pres, s, D, 'ConvAE', V, MX, 1.45, 6.6, 3.7, { colors: ['1BAF7A', '9FDFC4'] });
  table(s, rows, MX, 5.3, 6.6, [2.0, 1.1, 1.1, 1.1, 1.3], { fontSize: 12, rowH: 0.27 });
  caption(s, '* FAR 15% 이하를 만족하는 임계값 계수 k·연속경보 n 중 F1 최고 (3-8 참고)', MX, 6.75, 6.6, { fontSize: 10.5, h: 0.25 });
  card(s, 7.45, 1.55, 5.28, 5.1);
  text(s, '결과와 해석', 7.7, 1.7, 4.8, 0.35, { fontSize: 15, bold: true });
  const nb = S('cae_nobottleneck', 'ConvAE'), b0 = S('base', 'ConvAE'), w30 = S('cae_w30', 'ConvAE'), w120 = S('cae_w120', 'ConvAE');
  const FW = (c) => (D.far_split || []).find((r) => r.setting === 'window_k2' && r.config === c && r.model === 'ConvAE') || {};
  bullets(s, [
    [{ text: '병목 제거: ', bold: true }, { text: `AUROC ${f3(b0.auroc)} → ${f3(nb.auroc)}로 차이 없음. 정상 상태가 센서 잡음 위주라(1-7) 압축이 없어도 잡음까지 복원하지는 못함 → 병목 없이도 "정상만 복원" 원리가 유지된 것으로 해석` }],
    [{ text: '창 길이: ', bold: true }, { text: `AUROC는 30초 ${f3(w30.auroc)} · 60초 ${f3(b0.auroc)} · 120초 ${f3(w120.auroc)}로 비슷. 그러나 같은 임계값(k=2)에서 이상 이후 FAR이 30초 ${f2(FW('cae_w30').far_post)} · 60초 ${f2(FW('base').far_post)} · 120초 ${f2(FW('cae_w120').far_post)} → 긴 창일수록 이상이 끝난 뒤에도 경보가 끌림 (120초는 FAR 15% 이하 설정 없음)` }],
    [{ text: '시사점: ', bold: true }, { text: 'Conv-AE의 약점은 구조보다 입력(온도 드리프트)과 임계값 → 3-4·3-8에서 해결' }],
  ], 7.7, 2.15, 4.85, 4.4, { fontSize: 13 });
  s.addNotes(`Conv-AE의 구조 어블레이션입니다. 먼저 병목을 없애 stride 1로 압축 없이 복원하게 해 봤는데, AUROC가 ${f3(b0.auroc)}에서 ${f3(nb.auroc)}로 거의 같았습니다. 압축이 없으면 입력을 그대로 베끼는 항등 함수가 될 거라고 예상했지만, 이 데이터의 정상 상태는 센서 잡음 위주라서 압축이 없어도 잡음까지 복원하지는 못했고, 결과적으로 탐지 원리가 유지됐습니다. 창 길이는 30, 60, 120초를 비교했는데 순위 능력 차이는 작고, 긴 창은 이상이 끝난 뒤에도 점수가 늦게 내려와 경보가 길게 끌리는 차이가 있었습니다. 결국 Conv-AE의 약점은 구조보다 입력과 임계값에 있었습니다.`);
}

function catchSlide(pres, D) {
  const { S, G, OP, best } = helpers(D);
  const V = [['base', '기본'], ['catch_no_revin', 'RevIN\n제거'], ['catch_no_mask', '채널 마스크\n제거'], ['catch_no_freq_loss', '주파수 손실\n제거'],
    ['catch_time_score', '주파수 점수\n제거'], ['catch_w32', '창 32'], ['catch_w128', '창 128']].filter(([c]) => S(c, 'CATCH'));
  const a = (c) => S(c, 'CATCH').auroc, a0 = a('base'), nr = 'catch_no_revin';
  const s = content(pres, S3, '3-6 구조: CATCH', `RevIN 하나가 성능을 좌우, 제거 시 AUROC ${f2(a0)} → ${f2(a(nr))}`);
  const rows = variantBlock(pres, s, D, 'CATCH', V, MX, 1.4, 7.0, 3.2, { colors: ['EDA100', 'F6D58A'], min: 0.3, max: 0.9 });
  table(s, rows, MX, 4.7, 7.0, [2.2, 1.1, 1.1, 1.1, 1.5], { fontSize: 10.5, rowH: 0.24 });
  card(s, 7.85, 1.55, 4.88, 5.1);
  text(s, '결과와 해석', 8.1, 1.7, 4.4, 0.35, { fontSize: 15, bold: true });
  const others = ['catch_no_mask', 'catch_no_freq_loss', 'catch_time_score'].filter((c) => S(c, 'CATCH'));
  const maxd = Math.max(...others.map((c) => Math.abs(a(c) - a0)));
  const wins = ['catch_w32', 'catch_w128'].filter((c) => S(c, 'CATCH'));
  bullets(s, [
    [{ text: 'RevIN 제거: ', bold: true }, { text: `AUROC ${sgn(a(nr) - a0, 2)}. 특히 수준 변화형 이상에서 크게 상승 (누수 ${f2(G('base', 'CATCH', 'other_low').auroc)}→${f2(G(nr, 'CATCH', 'other_low').auroc)}, valve1 ${f2(G('base', 'CATCH', 'valve1').auroc)}→${f2(G(nr, 'CATCH', 'valve1').auroc)}) → 창마다 평균·분산을 맞추는 RevIN이 "수준이 바뀌는" 이상 신호를 지움. 3-3에서 운전점이 전혀 다른 파일에도 경보를 거의 안 낸 것(FAR ${f3(OP('af_only', 'CATCH', 'mismatch').far)})과 같은 원인` }],
    [{ text: '채널 마스크·주파수 요소: ', bold: true }, { text: maxd < 0.03 ? `셋 다 제거해도 AUROC 변화 ±${f3(maxd)} 이내 → 정상 상태 센서 간 관계가 약해(1-7) CATCH 고유의 채널 선택·주파수 모델링이 이 데이터에서는 이득이 작음` : `제거 시 AUROC 변화 최대 ${f2(maxd)} (표 참조)` }],
    [{ text: '창 길이: ', bold: true }, { text: wins.length ? `32 ${f3(a('catch_w32'))} · 64 ${f3(a0)} · 128 ${f3(a('catch_w128'))}` : '–' }],
    [{ text: '다음 단계: ', bold: true }, { text: `RevIN을 빼면 수준이 살아나는 대신 온도 드리프트에도 반응(FAR ${f2(S(nr, 'CATCH').far)}) → Conv-AE와 같은 처방(온도 제거)을 결합 (4-1)` }],
  ], 8.1, 2.15, 4.45, 4.45, { fontSize: 12 });
  s.addNotes(`CATCH의 구성요소를 하나씩 제거해 봤습니다. 결과는 분명했습니다. RevIN을 제거하자 AUROC가 ${f2(a0)}에서 ${f2(a(nr))}로 크게 올랐고, 특히 유량이 줄어드는 누수와 밸브 이상에서 효과가 컸습니다. RevIN은 원래 시계열 예측에서 분포 변화에 강해지려고 입력 창마다 평균과 분산을 맞추는 기법인데, 이상탐지에서는 바로 그 "수준의 변화"가 이상 신호이기 때문에 신호를 지워 버린 것입니다. 앞에서 anomaly-free로 학습했을 때 CATCH만 운전점이 전혀 다른 파일에서도 경보를 거의 내지 않았던 것도 같은 이유입니다. 반면 CATCH의 핵심인 채널 마스크와 주파수 요소는 빼도 차이가 작았는데, 데이터 분석에서 본 것처럼 정상 상태 센서 간 관계가 약해 활용할 구조가 적었기 때문으로 해석합니다. RevIN을 빼면 수준 정보가 살아나는 대신 Conv-AE처럼 온도 드리프트에도 반응하므로, 온도 제거를 함께 적용한 결합 실험을 진행했습니다.`);
}

function ifpcaSlide(pres, D) {
  const { S, best } = helpers(D);
  const s = content(pres, S3, '3-7 구조: IF · PCA', 'PCA는 T² 추가로 크게 개선, IF는 시간 특징이 오히려 방해');
  const VI = [['base', '기본\n(트리 300)'], ['if_trees100', '트리 100'], ['if_temporal', '시간 특징\n추가']];
  const VP = [['base', '기본\n(SPE, 85%)'], ['pca_var95', '분산 95%'], ['pca_var99', '분산 99%'], ['pca_t2q', 'T²+Q 결합']];
  const ri = variantBlock(pres, s, D, 'IF', VI, MX, 1.4, 5.0, 2.65, { colors: ['2A78D6', '9EC5F4'], title: 'IF' });
  const rp = variantBlock(pres, s, D, 'PCA', VP, MX + 5.3, 1.4, 6.8, 2.65, { colors: ['EB6834', 'F6B89C'], title: 'PCA' });
  table(s, ri, MX, 4.12, 5.0, [1.5, 0.85, 0.85, 0.85, 0.95], { fontSize: 11, rowH: 0.27 });
  table(s, rp, MX + 5.3, 4.12, 6.8, [1.9, 1.1, 1.1, 1.1, 1.6], { fontSize: 11, rowH: 0.27 });
  const t = S('pca_t2q', 'PCA'), p0 = S('base', 'PCA'), it = S('if_temporal', 'IF'), i0 = S('base', 'IF');
  const { G } = helpers(D);
  const bi = best('base', 'IF'), bt = best('if_temporal', 'IF');
  bullets(s, [
    [{ text: 'PCA T²+Q: ', bold: true }, { text: `주성분 공간 "안"의 이탈(T²)까지 함께 보자 AUROC ${f3(p0.auroc)}→${f3(t.auroc)}. 특히 유량이 줄어드는 밸브·누수 유형에서 상승 (valve1 ${f2(G('base', 'PCA', 'valve1').auroc)}→${f2(G('pca_t2q', 'PCA', 'valve1').auroc)}, 누수 ${f2(G('base', 'PCA', 'other_low').auroc)}→${f2(G('pca_t2q', 'PCA', 'other_low').auroc)}) → 잔차(SPE)만으로는 주성분 방향의 수준 변화를 놓친다고 해석. 공식 리더보드에서 T²+Q가 PCA 계열 최고인 이유와 일치` }],
    [{ text: 'IF 시간 특징: ', bold: true }, { text: `과거 30초 평균·표준편차를 더해도 AUROC는 ${f3(i0.auroc)}→${f3(it.auroc)}로 그대로이고, 경보 F1*만 ${f2(bi.f1)}→${f2(bt.f1)}로 하락 → 이 데이터에서 IF에 시간 문맥을 주는 이점은 없음. 트리 수(100/300)도 영향 미미` }],
  ], MX, 5.85, 12.1, 1.0, { fontSize: 12 });
  s.addNotes(`IF와 PCA의 변형 실험입니다. PCA는 잔차만 보는 SPE에 주성분 공간 안에서의 이탈을 재는 T² 통계량을 더하자 AUROC가 ${f3(p0.auroc)}에서 ${f3(t.auroc)}로 크게 올랐습니다. 유량이 떨어지는 이상은 주성분 방향으로 움직이기 때문에 잔차만 보면 놓치는데, T²가 이것을 잡아 줍니다. 공식 리더보드에서 T²+Q 방식이 PCA 계열 중 가장 좋은 이유이기도 합니다. 반대로 IF에 과거 30초의 평균과 표준편차를 특징으로 더해 시간 정보를 주었더니, 순위 능력은 그대로이고 경보 품질만 떨어졌습니다. 이 데이터에서는 IF에 시간 문맥을 주는 이점이 없었습니다.`);
}

function thresholdSlide(pres, D) {
  const { S, SW, best } = helpers(D);
  const s = content(pres, S3, '3-8 판정: 임계값 · 연속경보', 'IF는 임계값을 낮추고 AE 계열은 높이는 방향이 최적');
  fitImage(s, FIG('results/threshold_tradeoff.png'), MX, 1.45, 7.6, 3.4, { align: 'left', alt: '임계값 계수별 정밀도-재현율, 연속경보별 Range-F1' });
  const rows = [['모델', '기본 F1 / FAR', '최적 k · n', 'F1* / FAR*', 'Range-F1*']].concat(MODELS.map((m) => {
    const b0 = S('base', m), b = best('base', m);
    return [{ text: MLAB[m], options: { bold: true } }, `${f3(b0.f1)} / ${f3(b0.far)}`, b ? `${b.k} · ${b.n}초` : '–',
      b ? { text: `${f3(b.f1)} / ${f3(b.far)}`, options: { bold: true, color: HEX.teal } } : '–', b ? f3(b.range_f1) : '–'];
  }));
  table(s, rows, MX, 5.0, 7.6, [1.2, 1.75, 1.35, 1.9, 1.4], { fontSize: 12.5, rowH: 0.33 });
  caption(s, '임계값 τ = 중앙값 + k × (학습 점수 99백분위 − 중앙값), k=1이 기본. * FAR 15% 이하에서 F1 최고 조건.', MX, 6.72, 7.6, { fontSize: 10.5, h: 0.25 });
  card(s, 8.45, 1.55, 4.28, 5.1);
  text(s, '해석', 8.7, 1.7, 3.8, 0.35, { fontSize: 15, bold: true });
  const vc = (m) => (D.val_calibration || []).find((r) => r.model === m && r.config === 'base');
  const sr = (m) => ((D.score_ratio || []).find((r) => r.model === m) || {}).val_over_train;
  bullets(s, [
    [{ text: '왜 기준 하나로 안 되나: ', bold: true }, { text: `AE 계열은 학습에 안 쓴 구간의 점수가 학습 구간보다 ${f2(sr('CATCH'))}–${f2(sr('ConvAE'))}배 높아(중앙값) 학습 기준 임계값이 너무 낮고(과다 경보), IF는 점수 포화로 너무 높음(과소 경보)` }],
    [{ text: 'IF: ', bold: true }, { text: `k를 낮추고(${best('base', 'IF').k}) 연속 ${best('base', 'IF').n}초 조건으로 잡음 경보 제거 → F1 ${f2(S('base', 'IF').f1)}→${f2(best('base', 'IF').f1)}` }],
    [{ text: 'Conv-AE: ', bold: true }, { text: `FAR 15%를 맞추려면 k=${best('base', 'ConvAE').k}까지 올려야 해 Recall 손실이 큼 → 근본 해결은 온도 드리프트 제거(3-4)` }],
    [{ text: '검증 창 보정: ', bold: true }, { text: vc('ConvAE') ? `학습에 안 쓴 검증 창으로 임계값을 정해도 Conv-AE FAR ${f2(S('base', 'ConvAE').far)}→${f2(vc('ConvAE').far)}로 미미 → 과적합보다 정상 드리프트가 주원인` : '' }],
  ], 8.7, 2.15, 3.85, 4.45, { fontSize: 12.5 });
  s.addNotes('판정 단계 최적화입니다. 임계값을 학습 점수 99백분위의 몇 배로 둘지를 k로, 몇 초 연속으로 넘어야 경보를 낼지를 n으로 바꿔 가며 평가했습니다. 정상 오경보율 15% 이하라는 조건을 걸고 F1이 가장 높은 조건을 찾았습니다. 흥미롭게도 모델마다 방향이 반대였습니다. IF는 점수가 포화되어 기본 임계값이 너무 높았기 때문에 k를 낮추고 연속 조건으로 잡음 경보를 걸러야 했고, Conv-AE와 CATCH는 반대로 임계값을 크게 올려야 했습니다. 학습에 쓰지 않은 검증 창으로 임계값을 정해 보기도 했지만 효과가 거의 없었는데, 이는 과적합보다는 정상 운전 중의 드리프트가 오경보의 주원인이라는 뜻입니다.');
}

module.exports = { helpers, afSlides, sensorSlide, caeSlide, catchSlide, ifpcaSlide, thresholdSlide, FAR_MAX };
