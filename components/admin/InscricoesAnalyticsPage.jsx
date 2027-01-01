'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, CheckCircle2, ShieldCheck, Users, UserX, Hourglass } from 'lucide-react'
import KpiCards from '@/components/admin/KpiCards'
import CategoryBarChart from '@/components/admin/charts/CategoryBarChart'
import ActivityAreaChart from '@/components/admin/charts/ActivityAreaChart'

/**
 * InscricoesAnalyticsPage — análise das fichas de inscrição.
 *
 * Números de topo e distribuições por género, nível académico, profissão,
 * faixa etária, origem, município e evento. Filtros (evento e estado) vivem
 * na URL e são aplicados no servidor.
 */

const ESTADOS = [
  { value: '', label: 'Todas' },
  { value: 'confirmada', label: 'Confirmadas' },
  { value: 'lista_espera', label: 'Lista de espera' },
  { value: 'cancelada', label: 'Canceladas' },
]

const SERIE_INSCRICOES = [{ key: 'inscricoes', label: 'Inscrições', color: 'var(--chart-2)' }]

export default function InscricoesAnalyticsPage({
  lang,
  analitica,
  eventos = [],
  filtroEvento = '',
  filtroEstado = '',
}) {
  const router = useRouter()
  const dados = analitica || {}

  function navegar(next = {}) {
    const params = new URLSearchParams()
    const evento = next.evento !== undefined ? next.evento : filtroEvento
    const estado = next.estado !== undefined ? next.estado : filtroEstado
    if (evento) params.set('evento', evento)
    if (estado) params.set('estado', estado)
    const qs = params.toString()
    router.push(`/${lang}/admin/inscritos/estatisticas${qs ? `?${qs}` : ''}`)
  }

  const eventoFiltro = eventos.find((e) => e.id === filtroEvento)

  return (
    <div className="admin-inscritos admin-analytics">
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Pessoas</span>
          <h1 className="admin-page-title">Análise de inscrições</h1>
          <p className="admin-page-subtitle">
            {eventoFiltro?.title || 'Todos os eventos'}
            {filtroEstado
              ? ` · ${ESTADOS.find((e) => e.value === filtroEstado)?.label || filtroEstado}`
              : ''}
          </p>
        </div>
        <div className="admin-page-actions">
          <Link className="admin-btn admin-btn-secondary" href={`/${lang}/admin/inscritos`}>
            <ArrowLeft size={16} /> Inscritos
          </Link>
        </div>
      </div>

      <div className="admin-analytics-filters">
        <label className="admin-sheet-sort">
          Evento
          <select
            value={filtroEvento}
            onChange={(e) => navegar({ evento: e.target.value })}
            aria-label="Filtrar por evento"
          >
            <option value="">Todos os eventos</option>
            {eventos.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-sheet-sort">
          Estado
          <select
            value={filtroEstado}
            onChange={(e) => navegar({ estado: e.target.value })}
            aria-label="Filtrar por estado"
          >
            {ESTADOS.map((estado) => (
              <option key={estado.value} value={estado.value}>
                {estado.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <KpiCards
        items={[
          { key: 'total', label: 'Inscrições', value: dados.total || 0, icon: Users, color: 'stat-blue' },
          { key: 'confirmadas', label: 'Confirmadas', value: dados.confirmadas || 0, icon: CheckCircle2, color: 'stat-green' },
          { key: 'espera', label: 'Lista de espera', value: dados.lista_espera || 0, icon: Hourglass, color: 'stat-orange' },
          { key: 'canceladas', label: 'Canceladas', value: dados.canceladas || 0, icon: UserX, color: 'stat-purple' },
          { key: 'compareceu', label: 'Compareceram', value: dados.compareceu || 0, icon: ShieldCheck, color: 'stat-black' },
        ]}
      />

      <div className="admin-analytics-grid">
        <div className="admin-dashboard-card admin-analytics-wide">
          <h3>Inscrições por dia (últimos 30 dias)</h3>
          <ActivityAreaChart
            data={dados.serie || []}
            series={SERIE_INSCRICOES}
            ariaLabel="Inscrições por dia"
            height={220}
          />
          <div className="admin-chart-legend">
            <span className="admin-chart-legend-item">
              <span className="admin-area-dot" style={{ background: 'var(--chart-2)' }} />
              Inscrições
            </span>
          </div>
        </div>

        {!filtroEvento && (
          <div className="admin-dashboard-card">
            <h3>Inscrições por evento</h3>
            <CategoryBarChart items={dados.eventos || []} />
          </div>
        )}

        <div className="admin-dashboard-card">
          <h3>Género</h3>
          <CategoryBarChart items={dados.genero || []} />
        </div>

        <div className="admin-dashboard-card">
          <h3>Nível académico</h3>
          <CategoryBarChart items={dados.nivel || []} />
        </div>

        <div className="admin-dashboard-card">
          <h3>Profissão</h3>
          <CategoryBarChart items={dados.profissao || []} />
        </div>

        <div className="admin-dashboard-card">
          <h3>Faixa etária</h3>
          <CategoryBarChart items={dados.faixa || []} />
        </div>

        <div className="admin-dashboard-card">
          <h3>Como nos conheceu</h3>
          <CategoryBarChart items={dados.origem || []} />
        </div>

        <div className="admin-dashboard-card">
          <h3>Município (top 10)</h3>
          <CategoryBarChart items={dados.municipio || []} />
        </div>
      </div>
    </div>
  )
}
