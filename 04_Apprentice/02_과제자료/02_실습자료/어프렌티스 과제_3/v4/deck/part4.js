// 4장 결과 분석 및 해석 + 결론
const L = require('./lib');
const { HEX, MODEL, MODELS, MX, W, FIG, fitImage, content, text, bullets, card, modelPill, caption, table, barChart,
  heat, divColor, f3, f2, pct, sgn } = L;
const { S4 } = require('./part1');
const { MLAB } = require('./part2');
const { helpers, FAR_MAX } = require('./part3');

const CNAME = {
  base: '기본', af_only: 'anomaly-free 단독', af_plus: '400행 + anomaly-free',
  drop_vib: '− 진동', drop_hyd: '− 유체(압력·유량)', drop_elec: '− 전기(전류·전압)', drop_therm: '− 열(온도 2종)',
  if_trees100: '트리 100개', if_temporal: '시간 특징 추가',
  pca_var95: '분산 95%', pca_var99: '분산 99%', pca_t2q: 'T²+Q 결합',
  cae_nobottleneck: '병목 제거', cae_w30: '창 30초', cae_w120: '창 120초',
  catch_no_revin: 'RevIN 제거', catch_no_mask: '채널 마스크 제거', catch_no_freq_loss: '주파수 손실 제거',
  catch_time_score: '주파수 점수 제거', catch_w32: '창 32', catch_w128: '창 128',
  combo_vib_hyd: '진동+유체만 (−전기 −열)', pca_t2q_var99: 'T²+Q · 분산 99%', pca_t2q_notherm: 'T²+Q · − 열',
  pca_t2q_noelec: 'T²+Q · − 전기', cae_notherm_w30: '− 열 · 창 30초', catch_no_revin_notherm: 'RevIN 제거 · − 열',
};

function summaryTables(pres, D) {
  const H = helpers(D);
  const { S, best } = H;
  const cell = (c, m, key) => {
    const r = S(c, m);
    if (!r) return { text: '·', options: { color: 'B8BDC4', align: 'center' } };
    let v, ref;
    if (key === 'f1s') { const b = best(c, m), b0 = best('base', m); v = b ? b.f1 : NaN; ref = b0 ? b0.f1 : NaN; }
    else { v = r[key]; ref = S('base', m)[key]; }
    if (Number.isNaN(v)) return { text: '–', options: { align: 'center' } };
    const dlt = v - ref;
    return { text: f3(v), options: { align: 'center', fill: { color: c === 'base' ? 'FFFFFF' : divColor(dlt, 0.2) }, bold: c === 'base' || Math.abs(dlt) >= 0.05 } };
  };
  const hdr = ['실험', ...MODELS.flatMap((m) => [`${MLAB[m]} AUROC`, `${MLAB[m]} F1*`])];
  const mkRows = (cfgs) => [hdr].concat(cfgs.map(([grp, c]) => [{ text: (grp ? `[${grp}] ` : '') + CNAME[c], options: { bold: c === 'base' } },
    ...MODELS.flatMap((m) => [cell(c, m, 'auroc'), cell(c, m, 'f1s')])]));
  const cw = [3.3, ...Array(8).fill(1.1)];
  // (1/2) 공통 실험
  let s = content(pres, S4, '4-1 실험 종합 (1/2)', '데이터·입력 축: "유체는 필수, 온도는 양날의 검, anomaly-free는 대체 불가"');
  const common = [[null, 'base'], ['데이터', 'af_only'], ['데이터', 'af_plus'], ['입력', 'drop_vib'], ['입력', 'drop_hyd'], ['입력', 'drop_elec'], ['입력', 'drop_therm'], ['결합', 'combo_vib_hyd']];
  table(s, mkRows(common), MX, 1.55, 12.1, cw, { fontSize: 11.5, rowH: 0.47 });
  caption(s, `F1* = FAR ${Math.round(FAR_MAX * 100)}% 이하 조건에서 임계값 계수 k·연속경보 n을 고른 최고 F1. 색: 기본 대비 파랑 = 상승, 빨강 = 하락, 굵게 = 변화 ±0.05 이상. – = FAR 15% 이하를 만족하는 설정 없음. · = 미실시.`, MX, 5.95, 12.1, { h: 0.5 });
  s.addNotes('지금까지의 실험을 한 표로 정리했습니다. 각 모델마다 임계값과 무관한 AUROC와, 오경보율 15% 이하 조건에서 고른 F1을 함께 적었습니다. 파란색은 기본보다 좋아진 것, 빨간색은 나빠진 것입니다. 유체 센서를 빼면 모든 모델이 빨갛게 떨어지고, anomaly-free 단독 학습은 PCA를 제외하면 모두 떨어집니다. 온도를 빼면 Conv-AE와 PCA 계열의 F1이 크게 오르지만 IF는 떨어져서, 온도의 효과가 모델마다 다르다는 것을 알 수 있습니다.');
  // (2/2) 모델별 구조 실험
  s = content(pres, S4, '4-1 실험 종합 (2/2)', '구조 축: PCA는 T²+Q, CATCH는 RevIN 제거, Conv-AE는 입력 정리가 핵심');
  const per = {
    IF: ['if_trees100', 'if_temporal'], PCA: ['pca_var95', 'pca_var99', 'pca_t2q', 'pca_t2q_var99', 'pca_t2q_noelec', 'pca_t2q_notherm'],
    ConvAE: ['cae_nobottleneck', 'cae_w30', 'cae_w120', 'cae_notherm_w30'],
    CATCH: ['catch_no_revin', 'catch_no_mask', 'catch_no_freq_loss', 'catch_time_score', 'catch_w32', 'catch_w128', 'catch_no_revin_notherm'],
  };
  const half = (ms) => {
    const rows = [['모델', '실험', 'AUROC', 'F1*', 'FAR*']];
    ms.forEach((m) => {
      const b0 = best('base', m);
      ['base', ...per[m]].forEach((c, i) => {
        const r = S(c, m);
        if (!r) return;
        const b = best(c, m);
        const da = r.auroc - S('base', m).auroc, df = b && b0 ? b.f1 - b0.f1 : NaN;
        const col = (v, d, lim) => (c === 'base' || Number.isNaN(d) ? { text: v, options: { bold: c === 'base' } }
          : { text: v, options: { fill: { color: divColor(d, lim) }, bold: Math.abs(d) >= 0.05 } });
        rows.push([i === 0 ? { text: MLAB[m], options: { bold: true, color: m === 'CATCH' ? 'B37900' : (m === 'ConvAE' ? '0F8A5F' : MODEL[m]) } } : '',
          { text: CNAME[c], options: { bold: c === 'base' } }, col(f3(r.auroc), da, 0.15), col(b ? f3(b.f1) : '–', df, 0.2), b ? f3(b.far) : '–']);
      });
    });
    return rows;
  };
  const cwh = [0.95, 2.45, 0.85, 0.85, 0.85];
  table(s, half(['IF', 'PCA']), MX, 1.5, 5.95, cwh, { fontSize: 11, rowH: 0.3 });
  table(s, half(['ConvAE', 'CATCH']), MX + 6.15, 1.5, 5.95, cwh, { fontSize: 11, rowH: 0.3 });
  caption(s, 'F1* · FAR* = FAR 15% 이하에서 임계값을 고른 최고 F1과 그때의 FAR. 색: 기본 대비 파랑 = 상승, 빨강 = 하락, 굵게 = ±0.05 이상. – = FAR 15% 이하 설정 없음.', MX, 6.82, 12.1, { h: 0.25, fontSize: 10.5 });
  s.addNotes('모델별 구조 실험과 결합 실험의 결과입니다. 각 모델의 첫 줄이 기본이고, 아래가 한 가지씩 바꾼 결과와 개선 요소를 결합한 결과입니다. PCA는 T²와 Q를 함께 보고 온도를 뺀 조합이, Conv-AE는 온도를 뺀 입력이, CATCH는 RevIN을 제거한 것이 가장 큰 개선 요소였습니다.');
}

function bestSlide(pres, D) {
  const H = helpers(D);
  const { S, best } = H;
  const cv = Object.fromEntries((D.cv || []).map((r) => [r.model, r]));
  const s = content(pres, S4, '4-2 모델별 최적 조건과 그 이유', D.extra && D.extra.best_title ? D.extra.best_title : '모델별 최적 조건과 그 이유');
  const why = D.extra && D.extra.why ? D.extra.why : {};
  MODELS.forEach((m, i) => {
    const x = MX + (i % 2) * 6.1, y = 1.55 + Math.floor(i / 2) * 2.62, w = 5.95;
    const o = cv[m] ? cv[m].oracle : null;
    card(s, x, y, w, 2.47);
    modelPill(s, m, x + 0.22, y + 0.18, 1.3);
    if (o) {
      text(s, `${CNAME[o.config]} · k=${o.k} · 연속 ${o.n}초`, x + 1.7, y + 0.18, w - 1.9, 0.36, { fontSize: 14, bold: true, valign: 'middle' });
      const b0 = S('base', m);
      text(s, `F1 ${f3(b0.f1)} → ${f3(o.f1)}  ·  FAR ${f3(b0.far)} → ${f3(o.far)}  ·  AUROC ${f3(b0.auroc)} → ${f3(o.auroc)}`,
        x + 0.22, y + 0.66, w - 0.44, 0.32, { fontSize: 12.5, bold: true, color: HEX.teal });
    }
    text(s, why[m] || '', x + 0.22, y + 1.05, w - 0.44, 1.35, { fontSize: 12.5 });
  });
  caption(s, '화살표 왼쪽 = 2-7의 기본 설정(k=1), 오른쪽 = 최종 설정(FAR 15% 이하에서 F1 최대). 34개 파일 평균 · seed 평균.', MX, 6.82, 12.1, { h: 0.25, fontSize: 10.5 });
  s.addNotes(D.extra && D.extra.why_notes ? D.extra.why_notes : `모델별로 가장 좋았던 조건과 그 이유를 정리했습니다. 위쪽 숫자는 2장의 기본 설정과 최종 설정을 비교한 것입니다. ${MODELS.map((m) => { const oo = cv[m] ? cv[m].oracle : null; return oo ? `${MLAB[m]}는 ${CNAME[oo.config]} 조건에서 F1 ${f2(S('base', m).f1)}에서 ${f2(oo.f1)}로, 오경보율은 ${f2(S('base', m).far)}에서 ${f2(oo.far)}로 바뀌었습니다.` : ''; }).join(' ')} 공통점은 정상 운전 중의 온도 드리프트와, 유량처럼 수준이 바뀌는 이상을 어떻게 다루느냐가 성능을 갈랐다는 점입니다.`);
}

function farSlide(pres, D) {
  const F = (set, m) => (D.far_split || []).find((r) => r.setting === set && r.model === m);
  const s = content(pres, S4, '4-3 오경보는 어디서 발생하는가', '남은 오경보는 대부분 이상 종료 후 "복귀 구간"에 집중');
  const labels = MODELS.map((m) => MLAB[m]);
  const series = [
    { name: '이상 이전 · 기본', labels, values: MODELS.map((m) => F('base', m).far_pre) },
    { name: '이상 이전 · 최종', labels, values: MODELS.map((m) => F('final', m).far_pre) },
    { name: '이상 이후(복귀) · 기본', labels, values: MODELS.map((m) => F('base', m).far_post) },
    { name: '이상 이후(복귀) · 최종', labels, values: MODELS.map((m) => F('final', m).far_post) },
  ];
  barChart(pres, s, series, MX, 1.45, 7.3, 4.6, { colors: ['9FD3D6', '0E7C86', 'F4B4B3', 'C0392B'], title: '정상 시점 오경보율(FAR)을 위치별로 분리', min: 0, max: 1, major: 0.2, labelSize: 9 });
  const fz = F('final', 'ConvAE');
  caption(s, `테스트 정상 시점 = 이상 이전 ${fz.n_pre.toLocaleString()}개 + 이상 이후 ${fz.n_post.toLocaleString()}개 (34개 파일 합계). 최종 = 4-2의 모델별 최적 설정.`, MX, 6.15, 7.3, { h: 0.5 });
  card(s, 8.25, 1.55, 4.48, 5.1);
  text(s, '해석', 8.5, 1.7, 4.0, 0.35, { fontSize: 15, bold: true });
  bullets(s, [
    [{ text: '이상 이전은 거의 해결: ', bold: true }, { text: `최종 Conv-AE의 이상 이전 오경보는 ${pct(fz.far_pre)} (기본 ${pct(F('base', 'ConvAE').far_pre)})` }],
    [{ text: '남은 오경보는 복귀 구간: ', bold: true }, { text: `네 모델 모두 이상 이후 FAR ${pct(Math.min(...MODELS.map((m) => F('final', m).far_post)), 0)}–${pct(Math.max(...MODELS.map((m) => F('final', m).far_post)), 0)}` }],
    [{ text: '이유 ① 물리적 미복귀: ', bold: true }, { text: '라벨은 정상이지만 상태는 다름 (예: other/14 고온수 공급 후 유체 온도가 끝까지 33℃ 유지)' }],
    [{ text: '이유 ② 창의 기억: ', bold: true }, { text: '창 기반 점수는 이상 구간이 창에서 빠질 때까지 높게 남음' }],
    [{ text: '시사점: ', bold: true }, { text: '실무에서는 "이상 → 복귀 확인" 단계를 분리해 운영해야 하며, 평가에서도 복귀 구간 처리 기준을 명시해야 함' }],
  ], 8.5, 2.15, 4.05, 4.45, { fontSize: 12.5 });
  s.addNotes(`오경보가 어디서 나는지 위치별로 나눠 봤습니다. 테스트 구간의 정상 시점은 이상이 오기 전과 이상이 끝난 뒤 복귀 구간으로 나뉩니다. 최종 설정에서 이상 이전 구간의 오경보는 크게 줄어서, Conv-AE는 ${pct(fz.far_pre)}에 불과합니다. 남은 오경보는 대부분 이상이 끝난 뒤 복귀 구간에서 납니다. 이유는 두 가지입니다. 첫째, 라벨상으로는 정상으로 돌아왔지만 실제 설비 상태는 다릅니다. 예를 들어 고온수를 공급한 파일은 이상이 끝난 뒤에도 유체 온도가 33도로 유지됩니다. 둘째, 창 기반 점수는 이상 구간이 창에서 빠져나갈 때까지 높게 남습니다. 그래서 실무에서는 이상 탐지와 복귀 확인을 분리해서 운영해야 하고, 평가할 때도 복귀 구간을 어떻게 볼지 기준을 밝혀야 합니다.`);
}

function finalSlide(pres, D) {
  const H = helpers(D);
  const { S, best } = H;
  const cv = Object.fromEntries((D.cv || []).map((r) => [r.model, r]));
  const s = content(pres, S4, '4-4 개선 전후 비교와 검증', '절반 파일에서 고른 설정을 나머지 절반에 적용해도 개선 유지');
  const labels = MODELS.map((m) => MLAB[m]);
  const series = [
    { name: '기본 구성', labels, values: MODELS.map((m) => (best('base', m) || {}).f1 || 0) },
    { name: '최종 구성', labels, values: MODELS.map((m) => (cv[m] ? cv[m].oracle.f1 : 0)) },
    { name: '최종 · 교차 확인', labels, values: MODELS.map((m) => (cv[m] ? cv[m].cv_f1 : 0)) },
  ];
  barChart(pres, s, series, MX, 1.45, 6.3, 3.9, { colors: ['B8BDC4', '86B6EF', '0E7C86'], title: 'F1* (세 경우 모두 FAR 15% 이하에서 임계값 선택)', min: 0, max: 0.9, major: 0.1, labelSize: 9 });
  const rows = [['모델', 'A에서 고른 설정 → B 평가', 'B에서 고른 설정 → A 평가', 'F1 (교차)', 'FAR (교차)', 'AUROC']].concat(MODELS.map((m) => {
    const c = cv[m];
    const fmtSel = (a) => `${CNAME[a[0]]} · k${a[1]} · n${a[2]}`;
    return [{ text: MLAB[m], options: { bold: true } }, c ? fmtSel(c.chosen_on_A) : '–', c ? fmtSel(c.chosen_on_B) : '–',
      c ? { text: f3(c.cv_f1), options: { bold: true, color: HEX.teal } } : '–', c ? f3(c.cv_far) : '–', c ? f3(c.cv_auroc) : '–'];
  }));
  table(s, rows, MX, 5.45, 12.1, [1.1, 3.75, 3.75, 1.15, 1.15, 1.2], { fontSize: 11, rowH: 0.27 });
  card(s, 7.15, 1.55, 5.58, 3.8);
  text(s, '공식 리더보드와 비교 (34개 파일 합산 F1)', 7.4, 1.7, 5.1, 0.35, { fontSize: 14, bold: true });
  const lb = [['Conv-AE', 0.78, 'ConvAE'], ['T²+Q (PCA)', 0.76, 'PCA'], ['Isolation Forest', 0.29, 'IF']];
  const lrows = [['방법', '리더보드', '본 실험 최종', '최종 FAR']].concat(lb.map(([n, v, m]) => {
    const o = cv[m] ? cv[m].oracle : null;
    return [n, f2(v), o ? { text: f3(o.pooled_f1), options: { bold: true } } : '–', o ? pct(o.pooled_far) : '–'];
  }));
  table(s, lrows, 7.4, 2.15, 5.1, [1.75, 1.05, 1.25, 1.05], { fontSize: 12, rowH: 0.36 });
  text(s, '리더보드 Conv-AE는 시점마다 이후 약 60초 창까지 보고 판정(비인과적), 본 실험은 과거 창만 사용(실시간 감시 가정). 리더보드 IF는 경보 비율을 0.05%로 고정한 매우 보수적 설정. CATCH는 리더보드에 없음.',
    7.4, 3.75, 5.1, 1.5, { fontSize: 11.5, color: HEX.muted });
  s.addNotes(D.extra && D.extra.final_notes ? D.extra.final_notes : `개선 전후를 같은 조건, 즉 오경보율 15% 이하에서 비교했습니다. 회색은 기본 구성에서 임계값만 조정한 경우, 파랑은 최종 구성, 청록은 파일을 그룹별로 번갈아 두 묶음으로 나눠 한 묶음에서 설정을 고르고 다른 묶음에서 평가한 교차 확인 결과입니다. 설정을 테스트 결과를 보고 골랐다는 한계가 있기 때문에 이 교차 확인을 넣었고, 교차 확인 값도 기본보다 높게 유지되어 개선이 우연이 아님을 확인했습니다. 오른쪽은 공식 리더보드와의 비교인데, Conv-AE는 ${f3(cv.ConvAE.oracle.pooled_f1)}, PCA 계열은 ${f3(cv.PCA.oracle.pooled_f1)}로 리더보드와 같거나 높은 수준입니다. 다만 리더보드 방식은 이후 60초 창까지 보고 판정하므로 오경보율을 직접 비교할 수는 없습니다.`);
}

function conclusion(pres, D) {
  const { S } = helpers(D);
  const cv = Object.fromEntries((D.cv || []).map((r) => [r.model, r]));
  const F = (set, m) => (D.far_split || []).find((r) => r.setting === set && r.model === m) || {};
  const o = (m) => cv[m].oracle;
  const rank = [...MODELS].sort((a, b) => S('base', b).auroc - S('base', a).auroc).map((m) => `${MLAB[m]} ${f2(S('base', m).auroc)}`).join(' > ');
  const C = Object.assign({ limits: [], future: [] }, (D.extra && D.extra.conclusion) || {});
  if (!C.points || !C.points.length) {
    C.points = [
      ['데이터 이해가 출발점: ', 'SKAB는 운전점 3종 + 미세한 수준 변화형 이상 → 파일별 400행 정상 학습·표준화(제공자 지침)가 필수, anomaly-free는 운전 조건이 같은 파일에서만 유효'],
      ['모델 비교: ', `기본 순위 능력은 ${rank}. 최신 SOTA인 CATCH도 기본 구성(RevIN)이 데이터와 맞지 않아 최하위, RevIN·온도 제거 후 AUROC ${f2(S('base', 'CATCH').auroc)}→${f2(o('CATCH').auroc)}로 회복`],
      ['개선은 입력과 판정에서: ', `온도 드리프트 제거 + 모델별 임계값으로 Conv-AE F1 ${f2(S('base', 'ConvAE').f1)}→${f2(o('ConvAE').f1)} (FAR ${f2(S('base', 'ConvAE').far)}→${f2(o('ConvAE').far)}), PCA ${f2(S('base', 'PCA').f1)}→${f2(o('PCA').f1)}, CATCH ${f2(S('base', 'CATCH').f1)}→${f2(o('CATCH').f1)}, 절반 파일 교차 확인에서도 유지`],
      ['남은 오경보는 복귀 구간: ', `최종 설정의 이상 이전 오경보는 ${pct(Math.min(...MODELS.map((m) => F('final', m).far_pre)), 1)}–${pct(Math.max(...MODELS.map((m) => F('final', m).far_pre)), 1)}, 나머지는 이상 이후 복귀 구간에 집중`],
    ];
  }
  const s = content(pres, S4, '4-5 결론 · 한계 · 향후 과제', C.title || '성능을 가른 것은 모델의 복잡도보다 "정상의 정의"와 "판정 기준"');
  card(s, MX, 1.55, 7.3, 5.1, { fill: HEX.tealSoft });
  text(s, '결론', MX + 0.25, 1.7, 6.8, 0.35, { fontSize: 16, bold: true, color: HEX.teal });
  bullets(s, C.points.map((p) => [{ text: p[0], bold: true }, { text: p[1] }]), MX + 0.25, 2.15, 6.85, 4.4, { fontSize: 13, paraSpaceAfter: 9 });
  card(s, 8.1, 1.55, 4.63, 2.75);
  text(s, '한계', 8.35, 1.7, 4.1, 0.35, { fontSize: 15, bold: true });
  bullets(s, C.limits, 8.35, 2.1, 4.2, 2.15, { fontSize: 12 });
  card(s, 8.1, 4.45, 4.63, 2.2);
  text(s, '향후 과제', 8.35, 4.6, 4.1, 0.35, { fontSize: 15, bold: true });
  bullets(s, C.future, 8.35, 5.0, 4.2, 1.6, { fontSize: 12 });
  s.addNotes(C.notes || `결론입니다. 첫째, 이 프로젝트에서 가장 중요했던 것은 데이터를 먼저 읽는 일이었습니다. 운전점이 세 가지이고 이상이 미세한 수준 변화로 나타난다는 것을 알았기 때문에, 파일별 정상 학습과 표준화라는 제공자 지침이 왜 필요한지, anomaly-free가 왜 일부 파일에서만 쓸 만한지 설명할 수 있었습니다. 둘째, 기본 설정에서 순위 능력은 ${rank} 순이었고, 최신 SOTA 모델도 기본 구성이 데이터와 맞지 않으면 가장 약할 수 있었습니다. 셋째, 가장 큰 개선은 모델 구조보다 입력 정리와 판정 기준에서 나왔습니다. 온도 드리프트를 제거하고 모델별로 임계값을 조정하자 Conv-AE의 F1이 ${f2(S('base', 'ConvAE').f1)}에서 ${f2(o('ConvAE').f1)}로, 오경보율은 ${f2(S('base', 'ConvAE').far)}에서 ${f2(o('ConvAE').far)}로 바뀌었고, 파일을 절반씩 나눈 교차 확인에서도 개선이 유지됐습니다. 마지막으로 남은 오경보는 대부분 이상이 끝난 뒤 복귀 구간에 있어서, 복귀 판정을 분리하는 것이 다음 과제입니다. 한계로는 설정 선택에 테스트 파일을 썼다는 점, 오염된 파일 하나를 그대로 둔 점, 단일 데이터셋이라는 점이 있습니다. 감사합니다.`);
}

module.exports = { summaryTables, bestSlide, farSlide, finalSlide, conclusion, CNAME };
