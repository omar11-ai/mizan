// Native OOXML chart injection (round 14, Bug 2).
// ExcelJS cannot write charts; this module post-processes the finished
// buffer with JSZip (an ExcelJS dependency; vendored for the browser):
// injects xl/charts/chart{1,2,3}.xml + a drawing part anchored on the
// Dashboard sheet, wired through [Content_Types].xml and the sheet rels,
// so Excel renders REAL interactive charts bound to live ranges.

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Collapse a parenthesized multi-area reference like ('S'!$A$60,'S'!$A$61,'S'!$A$62)
// into the contiguous range 'S'!$A$60:$A$62 (Excel rejects area lists in chart refs).
function normAreaRef(f) {
  const m = String(f).match(/^\((.+)\)$/);
  if (!m) return f;
  const parsed = m[1].split(',').map(p => p.trim().match(/^(.*)!\$([A-Za-z]+)\$(\d+)$/));
  if (!parsed.length || parsed.some(p => !p)) return f;
  const sheet = parsed[0][1], col = parsed[0][2];
  if (!parsed.every(p => p[1] === sheet && p[2] === col)) return f;
  const rows = parsed.map(p => Number(p[3]));
  if (!rows.every((r, i) => i === 0 || r === rows[i - 1] + 1)) return f;
  return `${sheet}!$${col}$${rows[0]}:$${col}$${rows[rows.length - 1]}`;
}

// The series-name cell must be the header directly above the category block
// in the value column (e.g. val 'Ratios!$C$5:$C$8' + cat starting row 5 → tx 'Ratios!$C$4').
function normTxRef(tx, val, cat) {
  const t = String(tx).match(/^(.*)!\$([A-Za-z]+)\$(\d+)$/);
  const c = String(cat).match(/^(.*)!\$([A-Za-z]+)\$(\d+):/);
  if (!t || !c || t[1] !== c[1]) return tx;
  const v = String(val).match(/^(.*)!\$([A-Za-z]+)\$/);
  if (!v || v[1] !== t[1]) return tx;
  const headerRow = Number(c[3]) - 1;
  if (headerRow < 1) return tx;
  return `${t[1]}!$${v[2]}$${headerRow}`;
}

// Build one chart{N}.xml part. type: 'doughnut' | 'bar' (horizontal) | 'col'
function nativeChartXML(opts) {
  const { type, title, series: rawSeries, lang, legend } = opts;
  const series = (rawSeries || []).map(s => ({
    ...s,
    tx: normTxRef(normAreaRef(s.tx), normAreaRef(s.val), normAreaRef(s.cat)),
    cat: normAreaRef(s.cat),
    val: normAreaRef(s.val),
  }));
  const NS = 'xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const titleRun = (sz) =>
    `<a:rPr lang="${lang || 'ar-SA'}" sz="${sz}" b="1"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:rPr>`;

  let plotXml = '';
  if (type === 'doughnut') {
    plotXml = `
      <c:doughnutChart>
        <c:varyColors val="1"/>
        <c:ser>
          <c:idx val="0"/><c:order val="0"/>
          <c:tx><c:strRef><c:f>${esc(series[0].tx)}</c:f></c:strRef></c:tx>
          <c:cat><c:strRef><c:f>${esc(series[0].cat)}</c:f></c:strRef></c:cat>
          <c:val><c:numRef><c:f>${esc(series[0].val)}</c:f></c:numRef></c:val>
        </c:ser>
        <c:firstSliceAng val="0"/><c:holeSize val="58"/>
      </c:doughnutChart>`;
  } else {
    plotXml = `
      <c:barChart>
        <c:barDir val="${type === 'bar' ? 'bar' : 'col'}"/>
        <c:grouping val="clustered"/>
        <c:varyColors val="0"/>
        ${series.map((s, i) => `
        <c:ser>
          <c:idx val="${i}"/><c:order val="${i}"/>
          <c:tx><c:strRef><c:f>${esc(s.tx)}</c:f></c:strRef></c:tx>
          ${s.color ? `<c:spPr><a:solidFill><a:srgbClr val="${s.color}"/></a:solidFill></c:spPr>` : ''}
          <c:cat><c:strRef><c:f>${esc(s.cat)}</c:f></c:strRef></c:cat>
          <c:val><c:numRef><c:f>${esc(s.val)}</c:f></c:numRef></c:val>
        </c:ser>`).join('')}
        <c:gapWidth val="80"/>
        ${series.length > 1 ? '<c:overlap val="-20"/>' : ''}
        <c:axId val="111111111"/><c:axId val="222222222"/>
      </c:barChart>
      <c:catAx>
        <c:axId val="111111111"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="${type === 'bar' ? 'l' : 'b'}"/>
        <c:tickLblPos val="nextTo"/>
        <c:crossAx val="222222222"/>
        <c:crosses val="autoZero"/>
        <c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1100" b="1"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="${lang || 'ar-SA'}"/></a:p></c:txPr>
      </c:catAx>
      <c:valAx>
        <c:axId val="222222222"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="${type === 'bar' ? 'b' : 'l'}"/>
        <c:tickLblPos val="nextTo"/>
        <c:crossAx val="111111111"/>
        <c:crosses val="autoZero"/>
        <c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1100" b="1"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="${lang || 'ar-SA'}"/></a:p></c:txPr>
      </c:valAx>`;
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace ${NS}>
  <c:chart>
    <c:title>
      <c:tx><c:rich>
        <a:bodyPr/><a:lstStyle/>
        <a:p><a:pPr><a:defRPr sz="1400" b="1"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:defRPr></a:pPr>
        <a:r>${titleRun(1400)}<a:t>${esc(title)}</a:t></a:r></a:p>
      </c:rich></c:tx>
      <c:overlay val="0"/>
    </c:title>
    <c:autoTitleDeleted val="0"/>
    <c:plotArea><c:layout/>${plotXml}</c:plotArea>
    ${legend === 'none' ? '' : `<c:legend><c:legendPos val="${legend || (type === 'doughnut' ? 'r' : 'b')}"/><c:overlay val="0"/></c:legend>`}
    <c:plotVisOnly val="0"/>
  </c:chart>
</c:chartSpace>`;
}

function twoCellAnchor(chartNum, drawingRid, col, row, colsWide, rowsTall) {
  // rows/cols must be non-negative integers; offsets must be >= 0 EMUs
  const fromCol = Math.floor(Math.max(0, col));
  const fromRow = Math.floor(Math.max(0, row));
  const toCol = fromCol + Math.floor(Math.max(1, colsWide));
  const toRow = fromRow + Math.floor(Math.max(1, rowsTall));
  return `<xdr:twoCellAnchor>
  <xdr:from><xdr:col>${fromCol}</xdr:col><xdr:colOff>60000</xdr:colOff><xdr:row>${fromRow}</xdr:row><xdr:rowOff>60000</xdr:rowOff></xdr:from>
  <xdr:to><xdr:col>${toCol}</xdr:col><xdr:colOff>60000</xdr:colOff><xdr:row>${toRow}</xdr:row><xdr:rowOff>60000</xdr:rowOff></xdr:to>
  <xdr:graphicFrame macro="">
    <xdr:nvGraphicFramePr>
      <xdr:cNvPr id="${chartNum * 10}" name="Chart ${chartNum}"/>
      <xdr:cNvGraphicFramePr/>
    </xdr:nvGraphicFramePr>
    <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
    <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
      <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="${drawingRid}"/>
    </a:graphicData></a:graphic>
  </xdr:graphicFrame>
  <xdr:clientData/>
</xdr:twoCellAnchor>`;
}

// Post-process the written workbook buffer: chartSpecs = [{xml, col, row,
// colsWide, rowsTall}]. Returns a new Uint8Array with real chart parts.
async function injectNativeCharts(buffer, sheetName, chartSpecs) {
  const JSZipImpl = (typeof JSZip !== 'undefined' && JSZip)
    || (typeof require !== 'undefined' ? require('jszip') : null);
  if (!JSZipImpl || !chartSpecs || !chartSpecs.length) return buffer;
  const zip = await JSZipImpl.loadAsync(buffer);

  // 1) chart parts
  chartSpecs.forEach((c, i) => zip.file(`xl/charts/chart${i + 1}.xml`, c.xml));

  // 2) resolve the target sheet path from workbook.xml + its rels
  const wbXml = await zip.file('xl/workbook.xml').async('string');
  const escapedName = sheetName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const sheetMatch = wbXml.match(new RegExp(`<sheet[^>]*name="${escapedName}"[^>]*r:id="(rId\\d+)"`));
  if (!sheetMatch) return buffer;
  const wbRelsXml = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  const relMatch = wbRelsXml.match(new RegExp(`Id="${sheetMatch[1]}"[^>]*Target="([^"]+)"`));
  if (!relMatch) return buffer;
  const sheetPath = 'xl/' + relMatch[1].replace(/^\//, '');
  const relsPath = sheetPath.replace('worksheets/', 'worksheets/_rels/') + '.rels';

  // 3) drawing part with all anchors
  const drawingPath = 'xl/drawings/drawingCharts1.xml';
  const anchors = chartSpecs.map((c, i) =>
    twoCellAnchor(i + 1, 'rIdChart' + (i + 1), c.col, c.row, c.colsWide, c.rowsTall)).join('');
  zip.file(drawingPath, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
${anchors}
</xdr:wsDr>`);

  // 4) drawing rels: the CHART parts belong to the drawing, not the sheet
  const drawingRelsPath = drawingPath.replace('drawings/', 'drawings/_rels/') + '.rels';
  const chartRels = chartSpecs.map((c, i) =>
    `<Relationship Id="rIdChart${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${i + 1}.xml"/>`).join('');
  zip.file(drawingRelsPath, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${chartRels}</Relationships>`);

  // 4b) sheet rels: ONLY the drawing (merge with existing if present)
  const drawingRel = `<Relationship Id="rIdDrawing1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawingCharts1.xml"/>`;
  const existingRels = zip.file(relsPath);
  let finalRels;
  if (existingRels) {
    const cur = await existingRels.async('string');
    // strip any chart rels previously misfiled on the sheet
    const cleaned = cur.replace(/<Relationship Id="rIdChart\d+"[^>]*\/>/g, '');
    finalRels = cleaned.includes('rIdDrawing1')
      ? cleaned
      : cleaned.replace('</Relationships>', drawingRel + '</Relationships>');
  } else {
    finalRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${drawingRel}</Relationships>`;
  }
  zip.file(relsPath, finalRels);

  // 5) sheet XML: reference the drawing
  const sheetXml = await zip.file(sheetPath).async('string');
  if (!sheetXml.includes('<drawing ')) {
    zip.file(sheetPath, sheetXml.replace('</worksheet>', '<drawing r:id="rIdDrawing1"/></worksheet>'));
  }

  // 6) [Content_Types].xml declarations
  const ctXml = await zip.file('[Content_Types].xml').async('string');
  if (!ctXml.includes('/xl/charts/chart1.xml')) {
    const overrides = chartSpecs.map((c, i) =>
      `<Override PartName="/xl/charts/chart${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`).join('')
      + `<Override PartName="/${drawingPath}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`;
    zip.file('[Content_Types].xml', ctXml.replace('</Types>', overrides + '</Types>'));
  }

  // browser-safe: 'uint8array' works in both JSZip environments
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

// browser exposure (classic script tags share globals)
if (typeof window !== 'undefined') {
  window.MizanNativeCharts = { nativeChartXML, injectNativeCharts };
}
if (typeof window === 'undefined' && typeof require !== 'undefined') {
  module.exports = { nativeChartXML, injectNativeCharts };
}
