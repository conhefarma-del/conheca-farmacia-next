// Comparador — leitor da lista de medicamentos de Angola.
//
// Os PDFs do projeto (LNME 2021 e Decreto Executivo 683/25) são digitalizados
// (imagem, sem camada de texto). É preciso passar por OCR (ex.: `ocrmypdf`)
// antes de extrair texto com `pdftotext -layout`. Este módulo lê o texto já
// extraído e devolve as linhas normalizadas para apoio interno à escolha dos
// fármacos. Não aparece ao público e não escreve na BD.

/** Normaliza texto para comparação (minúsculas, sem acentos, espaços simples). */
export function normalizeAngolaText(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Interpreta uma linha de texto da lista (formato LNME: nº, designação,
 * forma farmacêutica, dosagem, categoria). Aceita variações com tabulações
 * ou vários espaços como separadores.
 * Devolve { name, form, strength, category } ou null se a linha não parecer
 * um medicamento.
 */
export function parseAngolaLine(line) {
  const raw = String(line || '').replace(/\u00a0/g, ' ').trim()
  if (!raw || raw.length < 3) return null
  if (/^(lista|pagina|página|decreto|anexo|indice|índice|nota)\b/i.test(raw)) return null

  // Junta espaços múltiplos (colunas de pdftotext -layout) e remove numeração inicial.
  const cleaned = raw.replace(/\s{2,}/g, ' | ').replace(/^\d+[.)]?\s*\|?\s*/, '')
  const parts = cleaned.split(' | ').map((p) => p.trim()).filter(Boolean)
  if (parts.length === 0) return null

  // Dosagem: 500 mg, 250mg/5ml, 1 g, 5 %, 100 UI, etc.
  const strengthMatch = raw.match(
    /\b\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)?\s*(?:mg|g|mcg|µg|ug|ml|ui|iu|%|mg\/\d+\s*ml)\b/i
  )

  const FORMS =
    /(comprimido|comp\.?|capsula|cápsula|caps\.?|solucao|solução|xarope|suspensao|suspensão|pomada|creme|gel|colirio|colírio|gotas|injectavel|injetável|injeccao|injeção|supositorio|supositório|saqueta|po |pó |adesivo|spray|emulsao|emulsão|ampola|frasco|pen|caneta)/i

  let form = ''
  let category = ''
  const rest = []

  for (const part of parts.slice(1)) {
    if (!form && FORMS.test(part)) {
      form = part
    } else if (!form && strengthMatch && part === strengthMatch[0].trim()) {
      // a dosagem isolada fica para o campo strength
    } else if (/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ\s/,-]{3,}$/.test(part) && !/\d/.test(part)) {
      category = part
    } else {
      rest.push(part)
    }
  }

  const name = parts[0].replace(/\s+/g, ' ').trim()
  if (!name || !/[a-zA-ZÀ-ÿ]/.test(name)) return null

  return {
    name,
    detail: rest.join(' · '),
    form,
    strength: strengthMatch ? strengthMatch[0].replace(/\s+/g, ' ').trim() : '',
    category,
  }
}

/** Lê texto completo da lista e devolve os medicamentos deduplicados por nome. */
export function parseAngolaListText(text) {
  const seen = new Set()
  const out = []
  for (const line of String(text || '').split(/\r?\n/)) {
    const row = parseAngolaLine(line)
    if (!row) continue
    const key = normalizeAngolaText(row.name)
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ ...row, norm: key })
  }
  return out
}

/**
 * Liga os nomes da lista aos fármacos já existentes (`drugs`) por nome PT/EN
 * normalizado (igual ou prefixo da primeira palavra).
 * Devolve Map slug -> nome na lista de Angola.
 */
export function matchAngolaListToDrugs(entries, drugs) {
  const byNorm = new Map()
  for (const drug of drugs || []) {
    const candidates = [drug.name_pt, drug.name_en, drug.slug].map(normalizeAngolaText).filter(Boolean)
    for (const c of candidates) {
      if (!byNorm.has(c)) byNorm.set(c, drug)
    }
  }
  const matches = new Map()
  for (const entry of entries || []) {
    const direct = byNorm.get(entry.norm)
    if (direct) {
      matches.set(direct.slug, entry.name)
      continue
    }
    const head = entry.norm.split(/[\s,/]+/)[0]
    if (!head) continue
    for (const [key, drug] of byNorm) {
      if (key === head) {
        matches.set(drug.slug, entry.name)
        break
      }
    }
  }
  return matches
}
