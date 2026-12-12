// Fase 6: apaga do admin.css os blocos do sistema antigo de tabelas.
// Só remove seletores que não têm uso no código. O que o dashboard usa
// (admin-stat-card, admin-stats-grid, admin-dashboard-card, admin-mcard)
// fica intacto — está na lista de proteção.
import { readFileSync, writeFileSync } from 'node:fs'

const ALVO = 'styles/admin/admin.css'
let css = readFileSync(ALVO, 'utf8')

const MORTO = [
  'admin-table', 'admin-table-wrapper', 'admin-table-actions', 'admin-table-empty',
  'admin-table-row-archived', 'admin-table-expanded-row', 'admin-table-sub',
  'admin-list-filters',
  'admin-filters', 'admin-filters-search', 'admin-filters-search-wrap',
  'admin-filters-select', 'admin-filters-select-groups', 'admin-filters-count',
  'admin-actions', 'admin-desktop-only', 'admin-mobile-only', 'admin-badge-archived',
  'admin-stat-card-actions', 'admin-stat-card-btn',
]
const VIVO = [
  'admin-dt', 'admin-sheet', 'admin-mcard', 'admin-stat-card',
  'admin-stats-grid', 'admin-dashboard-card', 'admin-doc', 'admin-ins',
  'admin-pager', 'admin-rowmenu',
]

const contem = (sel, lista) => lista.some((t) => new RegExp(`${t}(?![a-zA-Z0-9_-])`).test(sel))

/** Divide um trecho de CSS em blocos { start, end, sel, body }. */
function blocos(texto) {
  const out = []
  let i = 0
  while (i < texto.length) {
    const abre = texto.indexOf('{', i)
    if (abre === -1) break
    const sel = texto.slice(i, abre)
    let depth = 0
    let fim = abre
    for (; fim < texto.length; fim++) {
      if (texto[fim] === '{') depth++
      else if (texto[fim] === '}') {
        depth--
        if (depth === 0) break
      }
    }
    out.push({ start: i, end: fim + 1, sel: sel.trim().replace(/\/\*[\s\S]*?\*\//g, '').trim(), body: texto.slice(abre + 1, fim), abre })
    i = fim + 1
  }
  return out
}

let removidos = 0

function limpar(texto) {
  let saida = ''
  let cursor = 0
  for (const b of blocos(texto)) {
    const sel = b.sel
    let manter = true

    if (sel.startsWith('@media')) {
      // Repetir a limpeza dentro do @media, se ele próprio não for alvo.
      const corpoLimpo = limpar(b.body)
      if (corpoLimpo.trim() !== b.body.trim()) {
        saida += texto.slice(cursor, b.start) + sel + '{' + corpoLimpo + '}'
        cursor = b.end
        continue
      }
    } else if (contem(sel, MORTO) && !contem(sel, VIVO)) {
      manter = false
      removidos += 1
    }

    if (!manter) {
      saida += texto.slice(cursor, b.start).replace(/\s+$/, '\n')
      cursor = b.end
    }
  }
  saida += texto.slice(cursor)
  return saida
}

css = limpar(css)
css = css.replace(/\n{3,}/g, '\n\n')
writeFileSync(ALVO, css)
console.log(`blocos removidos: ${removidos}`)
