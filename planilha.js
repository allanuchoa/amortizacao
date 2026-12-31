/*
  planilha.js - Gera um .xlsx sem biblioteca: um zip sem compressão com os XML mínimos.
  abas: [{ nome, larguras: [n], linhas: [[celula]] }]
  célula: texto, número (vira R$), null ou { v, t } com t = 'titulo' | 'mes' | 'data' | 'pct' | 'int' | 'total'
*/
(function (raiz) {
  'use strict';
  const ESTILO = { titulo: 1, dinheiro: 2, mes: 3, data: 4, pct: 5, int: 6, total: 7 };
  const xml = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PAC = 'http://schemas.openxmlformats.org/package/2006/';
  const dia = (a, m, d) => Date.UTC(a, m - 1, d) / 864e5 + 25569;

  function celula(c, ref) {
    if (c == null || c === '') return '';
    const o = typeof c === 'object' ? c : { v: c, t: typeof c === 'number' ? 'dinheiro' : '' };
    if (o.v == null) return '';
    const s = ESTILO[o.t] || 0;
    if (typeof o.v === 'string' && o.t === 'data') { const p = o.v.split('-').map(Number); return `<c r="${ref}" s="4"><v>${dia(p[0], p[1], p[2])}</v></c>`; }
    if (o.t === 'mes') return `<c r="${ref}" s="3"><v>${dia(Math.floor(o.v / 12), o.v % 12 + 1, 1)}</v></c>`;
    if (typeof o.v === 'number') return `<c r="${ref}" s="${s}"><v>${o.t === 'int' || o.t === 'pct' ? o.v : Math.round(o.v * 100) / 100}</v></c>`;
    return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(o.v)}</t></is></c>`;
  }
  const folha = a => CAB + `<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>`
    + a.larguras.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols><sheetData>'
    + a.linhas.map((l, r) => `<row r="${r + 1}">${l.map((c, i) => celula(c, String.fromCharCode(65 + i) + (r + 1))).join('')}</row>`).join('') + '</sheetData></worksheet>';

  const TAB = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const x of b) c = TAB[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  function zip(arquivos) {
    const enc = new TextEncoder(), partes = [], indice = []; let pos = 0;
    for (const [nome, conteudo] of arquivos) {
      const n = enc.encode(nome), d = enc.encode(conteudo), h = new DataView(new ArrayBuffer(26));
      h.setUint16(0, 20, true); h.setUint16(8, 0x21, true); h.setUint32(10, crc(d), true); h.setUint32(14, d.length, true); h.setUint32(18, d.length, true); h.setUint16(22, n.length, true);
      const cab = new Uint8Array(h.buffer), c = new DataView(new ArrayBuffer(46));
      partes.push(new Uint8Array([80, 75, 3, 4]), cab, n, d);
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); new Uint8Array(c.buffer).set(cab, 6); c.setUint32(42, pos, true);
      indice.push(new Uint8Array(c.buffer), n); pos += 30 + n.length + d.length;
    }
    const tam = indice.reduce((s, x) => s + x.length, 0), f = new DataView(new ArrayBuffer(22));
    f.setUint32(0, 0x06054b50, true); f.setUint16(8, arquivos.length, true); f.setUint16(10, arquivos.length, true); f.setUint32(12, tam, true); f.setUint32(16, pos, true);
    return new Blob([...partes, ...indice, f.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  raiz.planilha = function (abas) {
    const n = abas.map((_, i) => i + 1), fmt = [['"R$" #,##0.00', 164], ['mmm/yyyy', 165], ['dd/mm/yyyy', 166], ['0.00##"%"', 167]];
    const xf = (id, fonte) => `<xf numFmtId="${id}" fontId="${fonte}" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>`;
    return zip([
      ['[Content_Types].xml', CAB + `<Types xmlns="${PAC}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${n.map(i => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', CAB + `<Relationships xmlns="${PAC}relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', CAB + `<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${abas.map((a, i) => `<sheet name="${xml(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', CAB + `<Relationships xmlns="${PAC}relationships">${n.map(i => `<Relationship Id="rId${i}" Type="${REL}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join('')}<Relationship Id="rId${n.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', CAB + `<styleSheet xmlns="${NS}"><numFmts count="4">${fmt.map(([f, id]) => `<numFmt numFmtId="${id}" formatCode="${xml(f)}"/>`).join('')}</numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8">${xf(0, 0) + xf(0, 1) + xf(164, 0) + xf(165, 0) + xf(166, 0) + xf(167, 0) + xf(1, 0) + xf(164, 1)}</cellXfs></styleSheet>`],
      ...abas.map((a, i) => [`xl/worksheets/sheet${i + 1}.xml`, folha(a)])
    ]);
  };
  if (typeof module !== 'undefined') module.exports = raiz.planilha;
})(typeof window !== 'undefined' ? window : globalThis);
