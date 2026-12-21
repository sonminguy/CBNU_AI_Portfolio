// 공통: 테마·레이아웃·헬퍼
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const V4 = path.join(ROOT, 'v4');
const FIG = (p) => path.join(V4, 'figures', p);

const THEME = {
  name: 'SKAB Pump',
  headFontFace: 'Malgun Gothic',
  bodyFontFace: 'Malgun Gothic',
  colors: {
    dk1: '1F2430', lt1: 'FFFFFF', dk2: '13293D', lt2: 'F2F5F7',
    accent1: '0E7C86', accent2: '2A78D6', accent3: 'EB6834', accent4: '1BAF7A',
    accent5: 'EDA100', accent6: 'E34948', hlink: '0E7C86', folHlink: '6250D6',
  },
};
const HEX = {
  ink: '1F2430', muted: '5E6470', line: 'DCE1E6', tint: 'F2F5F7', navy: '13293D', teal: '0E7C86',
  tealSoft: 'DDF0F1', red: 'E34948', redSoft: 'FBE3E3', white: 'FFFFFF', navyText: 'C9D6E2',
};
const MODEL = { IF: '2A78D6', PCA: 'EB6834', ConvAE: '1BAF7A', CATCH: 'EDA100' };
const MODELS = ['IF', 'PCA', 'ConvAE', 'CATCH'];
const W = 13.333, H = 7.5, MX = 0.6;

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

// 박스(x,y,w,h) 안에 비율을 유지해 이미지 배치
function fitImage(slide, file, x, y, w, h, opts = {}) {
  const s = pngSize(file);
  const r = Math.min(w / s.w, h / s.h);
  const iw = s.w * r, ih = s.h * r;
  const ix = opts.align === 'left' ? x : x + (w - iw) / 2;
  const iy = opts.valign === 'top' ? y : y + (h - ih) / 2;
  slide.addImage({ path: file, x: ix, y: iy, w: iw, h: ih, altText: opts.alt || path.basename(file),
    objectName: opts.name || path.basename(file) });
  return { x: ix, y: iy, w: iw, h: ih };
}

function defineLayouts(pres) {
  const C = pres.SchemeColor;
  pres.defineSlideMaster({
    title: 'TITLE', background: { color: HEX.navy },
    objects: [],
  });
  pres.defineSlideMaster({
    title: 'SECTION', background: { color: HEX.navy },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 2.35, y: 2.95, w: 10.2, h: 0.95, fontSize: 36, bold: true,
        color: HEX.white, valign: 'middle', margin: 0, align: 'left' }, text: '' } },
      { placeholder: { options: { name: 'body', type: 'body', x: 2.35, y: 3.95, w: 10.2, h: 1.1, fontSize: 16,
        color: HEX.navyText, valign: 'top', margin: 0, align: 'left' }, text: '' } },
    ],
    slideNumber: { x: 12.35, y: 7.0, w: 0.6, h: 0.3, fontSize: 10, color: '8FA3B5', align: 'right' },
  });
  pres.defineSlideMaster({
    title: 'CONTENT', background: { color: HEX.white },
    objects: [
      { placeholder: { options: { name: 'label', type: 'body', x: MX, y: 0.32, w: 9, h: 0.3, fontSize: 12, bold: true,
        color: HEX.teal, margin: 0, valign: 'middle', align: 'left' }, text: '' } },
      { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 0.62, w: W - 2 * MX, h: 0.72, fontSize: 25,
        bold: true, color: HEX.ink, margin: 0, valign: 'middle', align: 'left' }, text: '' } },
    ],
    slideNumber: { x: 12.35, y: 7.05, w: 0.6, h: 0.28, fontSize: 10, color: '8A9099', align: 'right' },
  });
  defineStepLayout(pres);
}

// 대제목 = 과제 단계명(1. 데이터 분석 …), 소제목 = 개조식 핵심 메시지
function defineStepLayout(pres) {
  pres.defineSlideMaster({
    title: 'STEP', background: { color: HEX.white },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 0.34, w: W - 2 * MX, h: 0.62, fontSize: 28, bold: true,
        color: HEX.ink, margin: 0, valign: 'middle', align: 'left' }, text: '' } },
      { placeholder: { options: { name: 'sub', type: 'body', x: MX, y: 0.98, w: W - 2 * MX, h: 0.42, fontSize: 16, bold: true,
        color: HEX.teal, margin: 0, valign: 'middle', align: 'left' }, text: '' } },
    ],
    slideNumber: { x: 12.35, y: 7.05, w: 0.6, h: 0.28, fontSize: 10, color: '8A9099', align: 'right' },
  });
}

function step(pres, section, sub) {
  const s = pres.addSlide({ masterName: 'STEP', sectionTitle: section });
  s.addText(section, { placeholder: 'title' });
  s.addText(sub, { placeholder: 'sub' });
  return s;
}

// 상세본 본문: 대제목 = 단계명(부록은 '부록'), 소제목 = "1-1 주제" + 개조식 메시지
function content(pres, section, label, title) {
  const s = pres.addSlide({ masterName: 'STEP', sectionTitle: section });
  s.addText(section, { placeholder: 'title' });
  s.addText([{ text: label + '   ', options: { color: HEX.teal } }, { text: title, options: { color: HEX.ink } }], { placeholder: 'sub' });
  return s;
}

function text(slide, t, x, y, w, h, o = {}) {
  slide.addText(t, Object.assign({ x, y, w, h, fontSize: 15, color: HEX.ink, margin: 0, valign: 'top',
    isTextBox: true, fit: 'none', paraSpaceAfter: 4 }, o));
}

function bullets(slide, items, x, y, w, h, o = {}) {
  const runs = items.map((it, i) => {
    const t = typeof it === 'string' ? [{ text: it }] : it;
    return t.map((r, j) => ({ text: r.text, options: Object.assign({ bullet: j === 0 ? { indent: 15 } : undefined,
      breakLine: j === t.length - 1 && i < items.length - 1, bold: r.bold, color: r.color }, r.options || {}) }));
  }).flat();
  slide.addText(runs, Object.assign({ x, y, w, h, fontSize: 15, color: HEX.ink, margin: 0, valign: 'top',
    isTextBox: true, paraSpaceAfter: 7 }, o));
}

function card(slide, x, y, w, h, o = {}) {
  slide.addShape('roundRect', { x, y, w, h, rectRadius: 0.08, fill: { color: o.fill || HEX.tint },
    line: { color: o.line || o.fill || HEX.tint, width: o.lineWidth || 0.75 }, objectName: o.name || 'card' });
}

function pill(slide, label, x, y, w, color, o = {}) {
  const h = o.h || 0.36;
  slide.addShape('roundRect', { x, y, w, h, rectRadius: h / 2, fill: { color }, line: { color }, objectName: `pill ${label}` });
  slide.addText(label, { x, y, w, h, fontSize: o.fontSize || 13, bold: true, color: o.textColor || HEX.white,
    align: 'center', valign: 'middle', margin: 0, isTextBox: true });
}

function modelPill(slide, m, x, y, w = 1.25, o = {}) {
  pill(slide, m === 'ConvAE' ? 'Conv-AE' : m, x, y, w, MODEL[m], Object.assign({ textColor: m === 'CATCH' || m === 'ConvAE' ? HEX.ink : HEX.white }, o));
}

function numCircle(slide, n, x, y, d = 0.5, o = {}) {
  slide.addShape('ellipse', { x, y, w: d, h: d, fill: { color: o.fill || HEX.teal }, line: { color: o.fill || HEX.teal },
    objectName: `num ${n}` });
  slide.addText(String(n), { x, y, w: d, h: d, fontSize: o.fontSize || 16, bold: true, color: o.color || HEX.white,
    align: 'center', valign: 'middle', margin: 0, isTextBox: true });
}

function caption(slide, t, x, y, w, o = {}) {
  text(slide, t, x, y, w, o.h || 0.3, Object.assign({ fontSize: 11, color: HEX.muted }, o));
}

// 숫자 포맷
const f3 = (v) => (v === null || v === undefined || Number.isNaN(v) ? '–' : Number(v).toFixed(3));
const f2 = (v) => (v === null || v === undefined || Number.isNaN(v) ? '–' : Number(v).toFixed(2));
const pct = (v, d = 1) => `${(100 * v).toFixed(d)}%`;
const sgn = (v, d = 3) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}`;

// 표: rows = [[cell...]], cell = string | {text, options}
function table(slide, rows, x, y, w, colW, o = {}) {
  const head = o.head !== false;
  const data = rows.map((r, i) => r.map((c) => {
    const cell = typeof c === 'object' && c !== null && 'text' in c ? c : { text: String(c) };
    const base = { fontSize: o.fontSize || 13, color: HEX.ink, valign: 'middle', margin: [3, 6, 3, 6],
      fontFace: 'Malgun Gothic', border: { type: 'solid', color: HEX.line, pt: 0.75 } };
    if (head && i === 0) Object.assign(base, { bold: true, color: HEX.white, fill: { color: HEX.navy } });
    else if (o.zebra && i % 2 === 0) Object.assign(base, { fill: { color: 'F7F9FA' } });
    return { text: cell.text, options: Object.assign(base, cell.options || {}) };
  }));
  slide.addTable(data, { x, y, w, colW, rowH: o.rowH || 0.36, autoPage: false });
}

// 값(0~1)을 흰→청록 색으로 (표 셀 강조용)
function heat(v, lo, hi) {
  const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  const a = [255, 255, 255], b = [91, 176, 183];
  const c = a.map((x, i) => Math.round(x + (b[i] - x) * t));
  return c.map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}
// 증감(Δ) 발산색: 음수 빨강, 양수 파랑, 0 회색
function divColor(v, lim) {
  const t = Math.max(-1, Math.min(1, v / lim));
  const mid = [240, 239, 236], pos = [134, 182, 239], neg = [242, 160, 160];
  const tgt = t >= 0 ? pos : neg;
  const c = mid.map((x, i) => Math.round(x + (tgt[i] - x) * Math.abs(t)));
  return c.map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}

// 네이티브 막대 차트 (편집 가능). series = [{name, labels, values}], colors = hex 배열
function barChart(pres, slide, series, x, y, w, h, o = {}) {
  slide.addChart(pres.charts.BAR, series, Object.assign({
    x, y, w, h, barDir: o.barDir || 'col', barGrouping: 'clustered', barGapWidthPct: o.gap || 60,
    chartColors: o.colors, showValue: o.showValue !== false, dataLabelFormatCode: o.fmt || '0.00',
    dataLabelFontSize: o.labelSize || 10, dataLabelColor: HEX.ink, dataLabelPosition: 'outEnd', dataLabelFontFace: '+mn-lt',
    catAxisLabelFontSize: o.catSize || 12, catAxisLabelColor: HEX.ink, catAxisLabelFontFace: '+mn-lt',
    valAxisLabelFontSize: 10, valAxisLabelColor: '6B6A66', valAxisLabelFontFace: '+mn-lt',
    valAxisMinVal: o.min !== undefined ? o.min : 0, valAxisMaxVal: o.max !== undefined ? o.max : 1,
    valAxisMajorUnit: o.major || 0.2, valAxisLabelFormatCode: o.axisFmt || '0.0',
    valGridLine: { color: 'E4E7EB', size: 0.5 }, catGridLine: { style: 'none' },
    catAxisLineShow: true, catAxisLineColor: 'C9CED4', valAxisLineShow: false,
    showLegend: o.legend !== false && series.length > 1, legendPos: o.legendPos || 't', legendFontSize: 12,
    legendFontFace: '+mn-lt', legendColor: HEX.ink,
    showTitle: !!o.title, title: o.title, titleFontSize: 14, titleColor: HEX.ink, titleFontFace: '+mn-lt', titleBold: true,
  }, o.extra || {}));
}

module.exports = { barChart, defineStepLayout, step, THEME, HEX, MODEL, MODELS, W, H, MX, ROOT, V4, FIG, pngSize, fitImage, defineLayouts, content, text,
  bullets, card, pill, modelPill, numCircle, caption, table, heat, divColor, f3, f2, pct, sgn };
