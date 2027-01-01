'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  Users,
  UserX,
  Hourglass,
  FileDown,
  FileSpreadsheet,
  SlidersHorizontal,
  CalendarDays,
  ChevronDown,
  FilterX,
} from 'lucide-react'
import KpiCards from '@/components/admin/KpiCards'
import {
  InscricoesArea,
  InscricoesBarras,
  InscricoesDonut,
  InscricoesFunil,
} from '@/components/admin/charts/BklitInscricoes'

/**
 * InscricoesAnalyticsPage — análise das fichas de inscrição.
 *
 * Números de topo e distribuições por género, nível académico, profissão,
 * faixa etária, origem, município e evento. Filtros (evento e estado) vivem
 * na URL e são aplicados no servidor.
 *
 * Gráficos com bklit (@bklit/ui): área, barras horizontais, donut e funil.
 */

const ESTADOS = [
  { value: '', label: 'Todas' },
  { value: 'confirmada', label: 'Confirmadas' },
  { value: 'lista_espera', label: 'Lista de espera' },
  { value: 'cancelada', label: 'Canceladas' },
]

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

  const queryExport = () => {
    const params = new URLSearchParams()
    if (filtroEvento) params.set('evento', filtroEvento)
    if (filtroEstado) params.set('estado', filtroEstado)
    const qs = params.toString()
    return qs ? `&${qs}` : ''
  }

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
          <a
            className="admin-btn admin-btn-secondary"
            href={`/api/admin/inscricoes/estatisticas/export?formato=pdf${queryExport()}`}
          >
            <FileDown size={16} /> PDF
          </a>
          <a
            className="admin-btn admin-btn-secondary"
            href={`/api/admin/inscricoes/estatisticas/export?formato=xlsx${queryExport()}`}
          >
            <FileSpreadsheet size={16} /> Excel
          </a>
          <Link className="admin-btn admin-btn-secondary" href={`/${lang}/admin/inscritos`}>
            <ArrowLeft size={16} /> Inscritos
          </Link>
        </div>
      </div>

      <div className="admin-analytics-filterbar">
        <div className="admin-analytics-filterbar-head">
          <span className="admin-analytics-filterbar-title">
            <SlidersHorizontal size={15} /> Filtros
          </span>
          {(filtroEvento || filtroEstado) && (
            <button
              type="button"
              className="admin-analytics-clear"
              onClick={() => navegar({ evento: '', estado: '' })}
            >
              <FilterX size={14} /> Limpar filtros
            </button>
          )}
        </div>

        <div className="admin-analytics-filterbar-body">
          <label
            className={`admin-analytics-field admin-analytics-field-event${filtroEvento ? ' is-active' : ''}`}
          >
            <span className="admin-analytics-field-label">
              <CalendarDays size={14} /> Evento
            </span>
            <span className="admin-analytics-select-wrap">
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
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </label>

          <div className="admin-analytics-field admin-analytics-field-estado">
            <span className="admin-analytics-field-label">Estado</span>
            <div className="admin-analytics-pills" role="group" aria-label="Filtrar por estado">
              {ESTADOS.map((estado) => {
                const ativo = filtroEstado === estado.value
                return (
                  <button
                    key={estado.value || 'todas'}
                    type="button"
                    className={`admin-analytics-pill${ativo ? ' is-active' : ''}`}
                    aria-pressed={ativo}
                    onClick={() => navegar({ estado: estado.value })}
                  >
                    {estado.label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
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
          <InscricoesArea serie={dados.serie || []} />
        </div>

        <div className="admin-dashboard-card admin-analytics-wide">
          <h3>Funil de presença</h3>
          <InscricoesFunil dados={dados} />
        </div>

        {!filtroEvento && (
          <div className="admin-dashboard-card">
            <h3>Inscrições por evento</h3>
            <InscricoesBarras items={dados.eventos || []} />
          </div>
        )}

        <div className="admin-dashboard-card">
          <h3>Descarregar PDF por evento</h3>
          {eventos.length === 0 ? (
            <p className="admin-chart-empty">Sem eventos.</p>
          ) : (
            <ul className="admin-analytics-pdf-list">
              {eventos.map((ev) => {
                const params = new URLSearchParams({ formato: 'pdf', evento: ev.id })
                if (filtroEstado) params.set('estado', filtroEstado)
                return (
                  <li key={ev.id} className="admin-analytics-pdf-row">
                    <span className="admin-analytics-pdf-name" title={ev.title}>
                      {ev.title}
                    </span>
                    <a
                      className="admin-btn admin-btn-secondary admin-analytics-pdf-link"
                      href={`/api/admin/inscricoes/estatisticas/export?${params.toString()}`}
                      title={`Descarregar PDF de ${ev.title}`}
                    >
                      <FileDown size={14} /> PDF
                    </a>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="admin-dashboard-card">
          <h3>Género</h3>
          <InscricoesDonut items={dados.genero || []} centroLabel="Inscrições" />
        </div>

        <div className="admin-dashboard-card">
          <h3>Nível académico</h3>
          <InscricoesBarras items={dados.nivel || []} />
        </div>

        <div className="admin-dashboard-card">
          <h3>Profissão</h3>
          <InscricoesBarras items={dados.profissao || []} />
        </div>

        <div className="admin-dashboard-card">
          <h3>Faixa etária</h3>
          <InscricoesBarras items={dados.faixa || []} />
        </div>

        <div className="admin-dashboard-card">
          <h3>Como nos conheceu</h3>
          <InscricoesBarras items={dados.origem || []} />
        </div>

        <div className="admin-dashboard-card">
          <h3>Município (top 10)</h3>
          <InscricoesBarras items={dados.municipio || []} />
        </div>
      </div>
    </div>
  )
}
