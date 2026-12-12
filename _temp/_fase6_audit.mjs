// Fase 6: encontra no admin.css os seletores do sistema antigo e diz quantas
// vezes cada classe aparece fora do CSS. Só apaga o que estiver a zero.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const css = readFileSync('styles/admin/admin.css', 'utf8')

// Ficheiros de código (components + app), sem o próprio CSS.
function walk(dir, out = []) {
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(jsx?|mjs)$/.test(nome)) out.push(p)
  }
  return out
}
const ficheiros = [...walk('components'), ...walk('app')]
const fonte = ficheiros.map((f) => readFileSync(f, 'utf8')).join('\n')

// Blocos de topo: seletor { ... } — chega para a auditoria.
const alvos = [
  'admin-table', 'admin-table-wrapper', 'admin-list-filters', 'admin-filters',
  'admin-actions', 'admin-desktop-only', 'admin-mobile-only', 'admin-badge-archived',
  'admin-mcard', 'admin-stat-card', 'admin-stats-grid', 'admin-dashboard-card',
]

const blocos = []
const re = /(^|\n)([^{}\n][^{}]*?)\{([^{}]*)\}/g
let m
while ((m = re.exec(css))) {
  const sel = m[2].trim()
  if (sel.startsWith('@') || sel.startsWith('.admin-') || sel.startsWith('/*')) blocos.push(sel)
}

for (const alvo of alvos) {
  const classes = new Set()
  for (const sel of blocos) {
    const matches = sel.match(new RegExp(`\\.${alvo}[a-zA-Z0-9_-]*`, 'g') || [])
    matches?.forEach((c) => classes.add(c.slice(1)))
  }
  const linhas = []
  for (const classe of [...classes].sort()) {
    const re2 = new RegExp(classe.replace(/[-]/g, '\\-') + '(?![a-zA-Z0-9_-])', 'g')
    const usos = (fonte.match(re2) || []).length
    linhas.push(`${usos.toString().padStart(3)}  ${classe}`)
  }
  console.log(`\n### ${alvo}\n${linhas.join('\n')}`)
}
