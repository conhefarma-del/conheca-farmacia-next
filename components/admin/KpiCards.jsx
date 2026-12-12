import { FileText, CheckCircle2, PenLine, Archive, Layers, Users, UserCheck, UserX, Mail, Mic, Hourglass } from 'lucide-react'

/**
 * KpiCards — cartões de números das listas do painel.
 *
 * Sem estado e sem `'use client'`: usa-se em Server e Client Components.
 * No telemóvel os três primeiros cartões deslizam em fila e o resto fica
 * na linha de baixo (o padrão que Artigos, Eventos e Newsletter já tinham).
 *
 * Uso:
 *   <KpiCards
 *     items={[
 *       { key: 'total', label: 'Total', value: 42, icon: FileText, color: 'stat-green' },
 *       { key: 'arquivados', label: 'Arquivados', value: 3, icon: Archive, color: 'stat-purple', hidden: n === 0 },
 *     ]}
 *   />
 *
 * `color` usa as classes já existentes: stat-green, stat-blue, stat-orange,
 * stat-purple, stat-cyan, stat-pink, stat-black.
 * `hidden: true` esconde o cartão (ex.: só mostrar arquivados quando há).
 */

/** Ícones mais usados, para as páginas não repetirem imports. */
export const KPI_ICONS = {
  total: FileText,
  published: CheckCircle2,
  draft: PenLine,
  archived: Archive,
  decks: Layers,
  people: Users,
  confirmed: UserCheck,
  cancelled: UserX,
  mail: Mail,
  interview: Mic,
  waiting: Hourglass,
}

function formatNumber(value) {
  return new Intl.NumberFormat('pt-PT').format(Number(value) || 0)
}

function Cartao({ label, value, icon: Icon, color = 'stat-blue' }) {
  return (
    <div className={`admin-stat-card ${color}`}>
      {Icon ? (
        <div className="admin-stat-card-icon">
          <Icon size={24} />
        </div>
      ) : null}
      <div>
        {/* Números levam separador de milhares; texto (ex.: «Misto», «82%») fica tal e qual. */}
        <div className="admin-stat-card-value">
          {typeof value === 'number' ? formatNumber(value) : (value ?? '—')}
        </div>
        <div className="admin-stat-card-label">{label}</div>
      </div>
    </div>
  )
}

export default function KpiCards({ items = [], className = '' }) {
  const visiveis = items.filter((item) => item && item.hidden !== true)
  if (visiveis.length === 0) return null

  const fila = visiveis.slice(0, 3)
  const resto = visiveis.slice(3)

  return (
    <div
      className={`admin-stats-grid admin-stats-grid-4${className ? ' ' + className : ''}`}
      style={{ marginBottom: 24 }}
    >
      <div className="admin-stats-scroll">
        {fila.map((item) => (
          <Cartao key={item.key} {...item} />
        ))}
      </div>
      {resto.map((item) => (
        <Cartao key={item.key} {...item} />
      ))}
    </div>
  )
}
