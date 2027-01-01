// Gera um ficheiro Excel (.xlsx) mínimo e válido, sem dependências de Excel:
// junta os XML das folhas num ZIP com o `fflate`.
//
// Uso:
//   buildXlsx([
//     { nome: 'Resumo', linhas: [['Métrica', 'Valor'], ['Inscrições', 42]] },
//   ])
//
// Regras:
//   - strings usam inlineStr (sem sharedStrings);
//   - a primeira linha de cada folha leva negrito (estilo 1);
//   - fórmulas não são geradas; texto que comece por =, +, - ou @ é
//     prefixado com ' para evitar execução de fórmulas no Excel.

import { zipSync, strToU8 } from 'fflate'

const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/></font>
  </fonts>
  <fills count="2">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
  </cellXfs>
</styleSheet>`

function escXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function colName(index) {
  let n = index + 1
  let out = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    out = String.fromCharCode(65 + rem) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

function cellXml(value, ref, bold) {
  const style = bold ? ' s="1"' : ''
  if (value == null || value === '') return `<c r="${ref}"${style}/>`
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<c r="${ref}"${style}><v>${value}</v></c>`
  }
  let text = String(value)
  if (/^[=+\-@]/.test(text)) text = `'${text}`
  return `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${escXml(text)}</t></is></c>`
}

function sheetXml(sheet) {
  const linhas = Array.isArray(sheet.linhas) ? sheet.linhas : []
  const rowsXml = linhas
    .map((linha, rIdx) => {
      const cells = (Array.isArray(linha) ? linha : [])
        .map((value, cIdx) => cellXml(value, `${colName(cIdx)}${rIdx + 1}`, rIdx === 0))
        .join('')
      return `<row r="${rIdx + 1}">${cells}</row>`
    })
    .join('')

  const larguras = []
  for (let c = 0; c < Math.max(1, ...linhas.map((l) => (Array.isArray(l) ? l.length : 0))); c++) {
    const maxLen = Math.max(
      8,
      ...linhas.map((l) => String((Array.isArray(l) ? l[c] : '') ?? '').length)
    )
    larguras.push(`<col min="${c + 1}" max="${c + 1}" width="${Math.min(60, maxLen + 2)}" customWidth="1"/>`)
  }

  const lastCol = colName(Math.max(0, Math.max(0, ...linhas.map((l) => (Array.isArray(l) ? l.length : 1))) - 1))
  const ref = `A1:${lastCol}${Math.max(1, linhas.length)}`
  const autofilter = linhas.length > 1 ? `<autoFilter ref="${ref}"/>` : ''

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <cols>${larguras.join('')}</cols>
  <sheetData>${rowsXml}</sheetData>
  ${autofilter}
</worksheet>`
}

function nomeFolha(nome, usados) {
  let base = String(nome || 'Folha').replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Folha'
  let final = base
  let i = 2
  while (usados.has(final.toLowerCase())) {
    const suf = ` (${i})`
    final = `${base.slice(0, 31 - suf.length)}${suf}`
    i++
  }
  usados.add(final.toLowerCase())
  return final
}

export function buildXlsx(sheets) {
  const usados = new Set()
  const folhas = (Array.isArray(sheets) ? sheets : []).map((s) => ({
    nome: nomeFolha(s.nome, usados),
    xml: sheetXml(s),
  }))

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${folhas
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ')}
</Types>`

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`

  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${folhas
      .map((f, i) => `<sheet name="${escXml(f.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join('\n    ')}
  </sheets>
</workbook>`

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${folhas
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('\n  ')}
  <Relationship Id="rId${folhas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`

  const entries = {
    '[Content_Types].xml': strToU8(contentTypes),
    '_rels/.rels': strToU8(rels),
    'xl/workbook.xml': strToU8(workbook),
    'xl/_rels/workbook.xml.rels': strToU8(workbookRels),
    'xl/styles.xml': strToU8(ESTILOS),
  }
  folhas.forEach((f, i) => {
    entries[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(f.xml)
  })

  const zipped = zipSync(entries)
  return Buffer.from(zipped)
}
