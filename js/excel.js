// Exportar a Excel (.xlsx) con el formato de la planilla: hojas "Registros" y "Ahorros".
// El archivo se arma aquí mismo (XML + zip sin comprimir), sin librerías ni internet.

// ---------- escritor .xlsx mínimo ----------
const XL_STYLE = { text: 0, date: 1, money: 2, head: 3 };
const xmlEsc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const colName = i => (i >= 26 ? colName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
const excelDate = ymd => { const [y, m, d] = ymd.split('-').map(Number); return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5; };

// sheet: { name, cols: [{ title, width, type: 'text'|'date'|'money' }], rows: [[...valores]] }
function sheetXml(sh) {
  const cell = (v, type, ref) => {
    if (v === '' || v === null || v === undefined) return '';
    if (type === 'date') return `<c r="${ref}" s="${XL_STYLE.date}"><v>${excelDate(v)}</v></c>`;
    if (type === 'money') return `<c r="${ref}" s="${XL_STYLE.money}"><v>${Number(v)}</v></c>`;
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
  };
  const head = `<row r="1">${sh.cols.map((c, i) => `<c r="${colName(i)}1" t="inlineStr" s="${XL_STYLE.head}"><is><t>${xmlEsc(c.title)}</t></is></c>`).join('')}</row>`;
  const body = sh.rows.map((r, j) => `<row r="${j + 2}">${r.map((v, i) => cell(v, sh.cols[i].type, colName(i) + (j + 2))).join('')}</row>`).join('');
  const last = colName(sh.cols.length - 1) + (sh.rows.length + 1);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${sh.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width}" customWidth="1"/>`).join('')}</cols>
<sheetData>${head}${body}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`;
}

function xlsxFiles(sheets) {
  const x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const files = {
    '[Content_Types].xml': x + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': x + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': x + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${sheets.map((s, i) => `<sheet name="${xmlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
<definedNames>${sheets.map((s, i) => `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${s.name}'!$A$1:$${colName(s.cols.length - 1)}$${s.rows.length + 1}</definedName>`).join('')}</definedNames></workbook>`,
    'xl/_rels/workbook.xml.rels': x + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}
<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': x + `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="dd-mm-yyyy"/><numFmt numFmtId="165" formatCode="&quot;$&quot;#,##0"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8368F"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  sheets.forEach((s, i) => files[`xl/worksheets/sheet${i + 1}.xml`] = sheetXml(s));
  return files;
}

// zip "store" (sin compresión): suficiente para Excel y simple de verificar
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipStore(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nm = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const loc = new DataView(new ArrayBuffer(30));
    loc.setUint32(0, 0x04034b50, true); loc.setUint16(4, 20, true); loc.setUint16(6, 0x0800, true); // UTF-8
    loc.setUint32(14, crc, true); loc.setUint32(18, data.length, true); loc.setUint32(22, data.length, true); loc.setUint16(26, nm.length, true);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true); cen.setUint16(28, nm.length, true);
    cen.setUint32(42, offset, true);
    parts.push(loc, nm, data); central.push(cen, nm);
    offset += 30 + nm.length + data.length;
  }
  const size = central.reduce((s, p) => s + p.byteLength, 0), n = Object.keys(files).length;
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, n, true); end.setUint16(10, n, true);
  end.setUint32(12, size, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// ---------- datos de la app → hojas de la planilla ----------
// Categorías de la planilla: Egreso = Servicios / Gastos / Deuda / Ahorro · Ingreso = Sueldo / Saldo mes anterior / Otros
const EXCEL_CAT = { servicios: 'Servicios', deuda: 'Deuda', ahorro: 'Ahorro', sueldo: 'Sueldo', saldo: 'Saldo mes anterior' };
const excelCat = m => EXCEL_CAT[m.cat] || (m.type === 'ingreso' ? 'Otros' : 'Gastos');
const monthWord = d => { const s = new Date(d + 'T12:00').toLocaleDateString('es-CL', { month: 'long' }); return s[0].toUpperCase() + s.slice(1); };
const byDateAsc = (a, b) => a.date.localeCompare(b.date) || (a.created || 0) - (b.created || 0);
const BASE_COLS = [
  { title: 'Fecha', width: 12, type: 'date' }, { title: 'Mes', width: 12 }, { title: 'Tipo', width: 10 },
  { title: 'Categoría', width: 18 }, { title: 'Concepto', width: 32 }, { title: 'Presupuesto', width: 13, type: 'money' },
  { title: 'Monto', width: 13, type: 'money' },
];
function excelSheets() {
  const registros = {
    name: 'Registros',
    cols: [...BASE_COLS, { title: 'Categoría app', width: 18 }, { title: 'Tarjeta', width: 14 }],
    rows: [...db.movements].sort(byDateAsc).map(m => [
      m.date, monthWord(m.date), m.type === 'ingreso' ? 'Ingreso' : 'Egreso', excelCat(m), m.note || '', '', m.amount,
      catOf(m.cat).name, m.tc ? (cardById(m.cardId) ? cardById(m.cardId).name : 'TC') : '',
    ]),
  };
  const ahorros = {
    name: 'Ahorros', cols: BASE_COLS,
    rows: [...db.savings].sort(byDateAsc).map(s => [
      s.date, monthWord(s.date), s.type === 'deposito' ? 'Ingreso' : 'Egreso', s.fund, s.note || '', '', s.amount,
    ]),
  };
  return [registros, ahorros];
}
function excelBlob() { return zipStore(xlsxFiles(excelSheets())); }

$('btnXlsx').onclick = () => {
  if (!db.movements.length && !db.savings.length) { toast('No hay datos para exportar'); return; }
  const blob = excelBlob();
  download(`gastos-${today()}.xlsx`, blob, blob.type);
  toast('Excel exportado');
};
