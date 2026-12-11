'use client'

import { useCallback, useState } from 'react'
import { getDailySeries } from '@/lib/actions/dashboard'
import ActivityAreaChart from '@/components/admin/charts/ActivityAreaChart'
import CategoryBarChart from '@/components/admin/charts/CategoryBarChart'
import DashboardKpis from '@/components/admin/charts/DashboardKpis'

/**
 * DashboardCharts — Client Component wrapper
 *
 * Guarda o período escolhido e a série diária. Ao mudar de período chama a
 * Server Action `getDailySeries`, que lê a RPC `admin_dashboard_daily`.
 *
 * Props:
 *   - initialSeries: série de 7 dias vinda do servidor
 *   - categoryDistribution: Array<{ category, count }> de artigos, eventos e lives
 */

const PERIODS = [
  { days: 7, label: '7 dias' },
  { days: 30, label: '30 dias' },
  { days: 180, label: '6 meses' },
  { days: 365, label: '12 meses' },
]

function formatLabel(label) {
  return String(label || '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

export default function DashboardCharts({ initialSeries = [], categoryDistribution = [] }) {
  const [period, setPeriod] = useState(7)
  const [series, setSeries] = useState(initialSeries)
  const [loading, setLoading] = useState(false)

  const handlePeriodChange = useCallback(
    async (days) => {
      if (loading || days === period) return

      setLoading(true)
      setPeriod(days)

      try {
        const next = await getDailySeries(days)
        setSeries(next || [])
      } catch {
        // Em erro, mantém a série anterior: melhor um gráfico velho do que vazio.
      } finally {
        setLoading(false)
      }
    },
    [loading, period]
  )

  const categories = (Array.isArray(categoryDistribution) ? categoryDistribution : []).map(
    (item) => ({
      label: formatLabel(item.category),
      value: item.count,
    })
  )

  return (
    <>
      <DashboardKpis data={series} />

      <div className="admin-dashboard-grid">
        <div className="admin-dashboard-card">
          <h3>Distribuição por categoria</h3>
          <CategoryBarChart items={categories} />
        </div>

        <div className="admin-dashboard-card">
          <div className="admin-chart-header">
            <h3>Actividade do site</h3>
            <div className="admin-chart-filters">
              {PERIODS.map(({ days, label }) => (
                <button
                  key={days}
                  type="button"
                  className={`admin-chart-filter-btn${period === days ? ' active' : ''}`}
                  onClick={() => handlePeriodChange(days)}
                  disabled={loading}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <ActivityAreaChart data={series} loading={loading} />

          <div className="admin-chart-legend">
            <span className="admin-chart-legend-item">
              <span className="admin-area-dot" style={{ background: 'var(--chart-1)' }} />
              Visitas
            </span>
            <span className="admin-chart-legend-item">
              <span className="admin-area-dot" style={{ background: 'var(--chart-2)' }} />
              Inscrições
            </span>
          </div>
        </div>
      </div>
    </>
  )
}
