/** Utilitários CSV simples (RFC 4180) partilhados pelo admin. */

function escapeCell(value) {
  const str = value === null || value === undefined ? '' : String(value)
  if (/["\n\r;,]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/** Gera CSV com BOM (Excel) e detecção de delimitador no import. */
export function buildCsv(headers, rows, delimiter = ';') {
  const lines = [headers.map(escapeCell).join(delimiter)]
  for (const row of rows) {
    lines.push(row.map(escapeCell).join(delimiter))
  }
  return `\uFEFF${lines.join('\r\n')}`
}

export function downloadCsv(filename, content) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(link.href)
}

function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/)[0] || ''
  let commas = 0
  let semis = 0
  let inQuotes = false
  for (const ch of firstLine) {
    if (ch === '"') inQuotes = !inQuotes
    else if (!inQuotes && ch === ',') commas += 1
    else if (!inQuotes && ch === ';') semis += 1
  }
  return semis > commas ? ';' : ','
}

/** Lê texto CSV em matriz de linhas/células (suporta aspas e quebras de linha). */
export function parseCsv(text) {
  const clean = String(text || '').replace(/^\uFEFF/, '')
  const delimiter = detectDelimiter(clean)
  const rows = []
  let row = []
  let cell = ''
  let inQuotes = false

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i]
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        cell += ch
      }
      continue
    }
    if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i += 1
      row.push(cell)
      cell = ''
      if (row.some((value) => value.trim() !== '')) rows.push(row)
      row = []
    } else {
      cell += ch
    }
  }
  row.push(cell)
  if (row.some((value) => value.trim() !== '')) rows.push(row)

  if (rows.length < 2) return []
  const header = rows[0].map((h) => h.trim().toLowerCase())
  return rows.slice(1).map((cells) => {
    const obj = {}
    header.forEach((key, idx) => {
      obj[key] = (cells[idx] || '').trim()
    })
    return obj
  })
}
