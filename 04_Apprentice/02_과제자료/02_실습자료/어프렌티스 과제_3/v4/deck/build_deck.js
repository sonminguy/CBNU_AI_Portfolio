// 발표자료 빌드: node v4/deck/build_deck.js [출력경로]
const fs = require('fs');
const path = require('path');
const pptxgen = require('pptxgenjs');
const L = require('./lib');
const P1 = require('./part1');
let P2 = null;
try { P2 = require('./part2'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }

async function main() {
  const D = JSON.parse(fs.readFileSync(path.join(__dirname, 'deck_data.json'), 'utf8'));
  const out = process.argv[2] || path.join(L.ROOT, 'presentation', 'SKAB_프로젝트3_발표_상세(질의응답용).pptx');
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE';
  pres.theme = { headFontFace: L.THEME.headFontFace, bodyFontFace: L.THEME.bodyFontFace };
  pres.title = 'SKAB 펌프 테스트베드 시계열 이상탐지';
  pres.subject = '어프렌티스 프로젝트 3';
  L.defineLayouts(pres);
  P1.cover(pres, D);
  P1.agenda(pres, D);
  P1.dataSection(pres, D);
  P1.modelSection(pres, D);
  if (P2 && D.summary) P2.build(pres, D);
  await pres.writeFile({ fileName: out });
  const { applyTheme } = require(process.env.PPTX_SKILL + '/scripts/apply_theme.js');
  await applyTheme(out, L.THEME);
  console.log('wrote', out);
}

main().catch((e) => { console.error(e); process.exit(1); });
