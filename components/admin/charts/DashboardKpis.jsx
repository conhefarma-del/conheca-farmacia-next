'use client'

import { Eye, Ticket } from 'lucide-react'
import Sparkline from '@/components/admin/charts/Sparkline'

/**
 * DashboardKpis — dois números de topo com sparkline e variação.
 *
 * Os cartões usam as classes `.admin-stat-card` que já existem, por isso
 * herdam o papel, o filete e o ícone tintado do resto do dashboard. Não se
 * reaproveitam os cartões de conteúdo porque esses contam registos, não
 * series diárias — um sparkline ali seria uma linha inventada.
 *
 * Props:
 *   - data: Array<{ dia, visitas, inscricoes }> da RPC admin_dashboard_daily
 */

const numberFmt = new Intl.NumberFormat('pt-PT')

function sum(values) {
  return values.reduce((total, value) => total + value, 0)
}

/** Variação entre a primeira e a segunda metade da janela, em %. */
function deltaPercent(values) {
  if (values.length < 2) return null
  const half = Math.floor(values.length / 2)
  const previous = sum(values.slice(0, half))
  const current = sum(values.slice(half))
  if (previous === 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

function Delta({ value }) {
  if (value === null) return null
  return (
    <span className={`admin-kpi-delta ${value >= 0 ? 'is-up' : 'is-down'}`}>
      {value >= 0 ? '+' : ''}
      {value}%
    </span>
  )
}

export default function DashboardKpis({ data = [] }) {
  const rows = Array.isArray(data) ? data : []
  const visitas = rows.map((row) => Number(row?.visitas) || 0)
  const inscricoes = rows.map((row) => Number(row?.inscricoes) || 0)

  const cards = [
    {
      key: 'visitas',
      label: 'Visitas ao site',
      icon: Eye,
      tone: 'stat-green',
      total: sum(visitas),
      series: visitas,
      color: 'var(--chart-1)',
    },
    {
      key: 'inscricoes',
      label: 'Inscrições em eventos',
      icon: Ticket,
      tone: 'stat-purple',
      total: sum(inscricoes),
      series: inscricoes,
      color: 'var(--chart-2)',
    },
  ]

  return (
    <div className="admin-kpi-grid">
      {cards.map(({ key, label, icon: Icon, tone, total, series, color }) => (
        <div className={`admin-stat-card ${tone}`} key={key}>
          <div className="admin-stat-card-icon">
            <Icon size={24} />
          </div>
          <div>
            <div className="admin-stat-card-value">{numberFmt.format(total)}</div>
            <div className="admin-stat-card-label">
              {label}
              <Delta value={deltaPercent(series)} />
            </div>
          </div>
          <Sparkline data={series} color={color} label={`${label} no período`} />
        </div>
      ))}
    </div>
  )
}
