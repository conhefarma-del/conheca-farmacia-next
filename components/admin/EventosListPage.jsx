'use client'

import { useState, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Pencil, Plus, Archive, ArchiveRestore, Trash2, CheckCircle2, PenLine, Calendar, CalendarPlus, CalendarX, Users, Download } from 'lucide-react'
import { escapeHtml } from '@/lib/security'
import { deleteEvent, toggleEventStatus, toggleEventRegistration, archiveEvent, restoreEvent } from '@/lib/actions/content'
import AnalyticsCard from '@/components/admin/AnalyticsCard'
import ConfirmModal from '@/components/admin/ConfirmModal'
import AdminPagination from '@/components/admin/AdminPagination'
import RowMenu from '@/components/admin/RowMenu'
import {
  Sheet,
  SheetHead,
  SheetSearch,
  SheetTabs,
  SheetBar,
  SheetSort,
  SheetEmpty,
  SheetFoot,
  StatusDot,
  Lotacao,
} from '@/components/admin/AdminTable'

/**
 * EventosListPage — Client Component
 *
 * Padrão único de tabela (docs/PLANO_TABELAS_ADMIN.md):
 * uma caixa com pesquisa, separadores, ordenação e filtro de tempo.
 * A coluna «Inscrições» usa a barra de lotação.
 */

const PAGE_SIZE = 20

function formatDate(dateStr) {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleDateString('pt-PT')
}

function formatNumber(value) {
  return new Intl.NumberFormat('pt-PT').format(Number(value) || 0)
}

function formatDays(days) {
  if (days === null || days === undefined) return '—'
  if (days < 0) return 'Realizado'
  if (days === 0) return 'Hoje'
  if (days === 1) return 'Amanhã'
  return `${days} dias`
}

const TYPE_LABELS = {
  online: 'Online',
  presencial: 'Presencial',
  hibrido: 'Híbrido',
}

/** Data de hoje à meia-noite, para comparar com a data do evento. */
function hoje() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

function estadoDoEvento(event) {
  if (event.is_archived) return { tone: 'off', label: 'Arquivado' }
  if (event.status === 'published') return { tone: 'ok', label: 'Publicado' }
  return { tone: 'draft', label: 'Rascunho' }
}

export default function EventosListPage({ events = [], stats, lang = 'pt', topEvents = [], currentUserRole }) {
  const router = useRouter()
  const [sortField, setSortField] = useState('date-desc')
  const [statusFilter, setStatusFilter] = useState('all')
  const [timeFilter, setTimeFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const [confirmAction, setConfirmAction] = useState(null) // { type: 'archive' | 'delete', id, title }
  const [actionLoading, setActionLoading] = useState(null)

  const filteredEvents = useMemo(() => {
    const today = hoje()

    const filtered = events.filter((event) => {
      if (statusFilter === 'archived') {
        if (!event.is_archived) return false
      } else if (statusFilter !== 'all' && event.status !== statusFilter) {
        return false
      } else if (statusFilter === 'all' && event.is_archived) {
        return false // «Todos» esconde arquivados
      }

      if (timeFilter !== 'all' && event.date) {
        const eventDate = new Date(event.date)
        eventDate.setHours(0, 0, 0, 0)
        if (timeFilter === 'upcoming' && eventDate < today) return false
        if (timeFilter === 'past' && eventDate >= today) return false
      }

      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        const title = (event.title || '').toLowerCase()
        const category = (event.category_label || event.category || '').toLowerCase()
        const location = (event.location || '').toLowerCase()
        if (!title.includes(q) && !category.includes(q) && !location.includes(q)) {
          return false
        }
      }

      return true
    })

    filtered.sort((a, b) => {
      switch (sortField) {
        case 'date-asc': return new Date(a.date || 0) - new Date(b.date || 0)
        case 'date-desc': return new Date(b.date || 0) - new Date(a.date || 0)
        case 'title-asc': return (a.title || '').localeCompare(b.title || '', 'pt')
        case 'title-desc': return (b.title || '').localeCompare(a.title || '', 'pt')
        case 'views-desc': return (b.view_count || 0) - (a.view_count || 0)
        default: return 0
      }
    })

    return filtered
  }, [events, sortField, statusFilter, timeFilter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const visible = filteredEvents.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const rangeStart = filteredEvents.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredEvents.length)

  const handleToggleStatus = useCallback(async (id, currentStatus) => {
    const newLabel = currentStatus === 'published' ? 'Rascunho' : 'Publicado'
    if (!confirm(`Alterar status para "${newLabel}"?`)) return

    setActionLoading(`status-${id}`)
    try {
      const result = await toggleEventStatus(id, currentStatus)
      if (!result.success) alert(result.error)
      else router.refresh()
    } catch {
      alert('Erro ao alterar status.')
    } finally {
      setActionLoading(null)
    }
  }, [router])

  // Inscrições abertas/fechadas: não mexe no status do evento (continua
  // publicado), só mostra ou esconde o botão «Inscrever-me» na página dele.
  const handleToggleRegistration = useCallback(async (id, isEnabled) => {
    if (!confirm(isEnabled ? 'Fechar as inscrições deste evento?' : 'Abrir as inscrições deste evento?')) return

    setActionLoading(`registration-${id}`)
    try {
      const result = await toggleEventRegistration(id)
      if (!result.success) alert(result.error)
      else router.refresh()
    } catch {
      alert('Erro ao alterar as inscrições.')
    } finally {
      setActionLoading(null)
    }
  }, [router])

  const handleRestore = useCallback(async (id) => {
    setActionLoading(`restore-${id}`)
    try {
      const result = await restoreEvent(id)
      if (!result.success) alert(result.error)
      else router.refresh()
    } catch {
      alert('Erro ao restaurar evento.')
    } finally {
      setActionLoading(null)
    }
  }, [router])

  const safeStats = stats || { total: 0, published: 0, drafts: 0, archived: 0 }

  const tabs = [
    { value: 'all', label: 'Todos', count: safeStats.total },
    { value: 'published', label: 'Publicados', count: safeStats.published },
    { value: 'draft', label: 'Rascunhos', count: safeStats.drafts },
    { value: 'archived', label: 'Arquivados', count: safeStats.archived ?? 0 },
  ]

  return (
    <>
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Conteúdo</span>
          <h1 className="admin-page-title">Eventos</h1>
          <p className="admin-page-subtitle">Agenda de eventos, inscrições e presenças.</p>
        </div>
        <Link href={`/${lang}/admin/eventos/new`} className="admin-btn admin-btn-primary">
          <Plus size={16} />
          Novo evento
        </Link>
      </div>

      {/* Números de topo: total, publicados, rascunhos e arquivados */}
      <div className={`admin-stats-grid admin-stats-grid-4${searchQuery ? ' admin-search-active' : ''}`} style={{ marginBottom: 24 }}>
        <div className="admin-stats-scroll">
          <div className="admin-stat-card stat-purple">
            <div className="admin-stat-card-icon">
              <Calendar size={24} />
            </div>
            <div>
              <div className="admin-stat-card-value">{safeStats.total}</div>
              <div className="admin-stat-card-label">Total</div>
            </div>
          </div>
          <div className="admin-stat-card stat-blue">
            <div className="admin-stat-card-icon">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <div className="admin-stat-card-value">{safeStats.published}</div>
              <div className="admin-stat-card-label">Publicados</div>
            </div>
          </div>
          <div className="admin-stat-card stat-orange">
            <div className="admin-stat-card-icon">
              <PenLine size={24} />
            </div>
            <div>
              <div className="admin-stat-card-value">{safeStats.drafts}</div>
              <div className="admin-stat-card-label">Rascunhos</div>
            </div>
          </div>
          {safeStats.archived > 0 && (
            <div className="admin-stat-card stat-purple">
              <div className="admin-stat-card-icon">
                <Archive size={24} />
              </div>
              <div>
                <div className="admin-stat-card-value">{safeStats.archived}</div>
                <div className="admin-stat-card-label">Arquivados</div>
              </div>
            </div>
          )}
        </div>
      </div>

      <AnalyticsCard
        title="Eventos com mais procura"
        subtitle="Publicados, por visitas"
        rows={topEvents}
        columns={[
          { key: 'views', label: 'Vistas', render: (row) => formatNumber(row.view_count) },
          {
            key: 'fill',
            label: 'Lotação',
            render: (row) => row.lotacao === null
              ? '—'
              : <>{`${row.lotacao} %`}<small>{row.inscritos}/{row.capacity}</small></>,
          },
          { key: 'next', label: 'Faltam', render: (row) => formatDays(row.dias) },
        ]}
        emptyText="Sem eventos publicados com visitas."
      />

      <Sheet>
        <SheetHead title="Agenda" subtitle="Os eventos passados ficam no fundo da lista">
          <SheetSearch
            value={searchQuery}
            onChange={(value) => { setSearchQuery(value); setPage(1) }}
            placeholder="Título, local ou categoria"
            label="Pesquisar eventos"
          />
        </SheetHead>

        <SheetTabs
          label="Filtrar eventos por estado"
          items={tabs}
          value={statusFilter}
          onChange={(value) => { setStatusFilter(value); setPage(1) }}
        />

        <SheetBar count={`${filteredEvents.length} de ${events.length}`}>
          <SheetSort
            label="Tempo"
            value={timeFilter}
            onChange={(value) => { setTimeFilter(value); setPage(1) }}
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'upcoming', label: 'Próximos' },
              { value: 'past', label: 'Passados' },
            ]}
          />
          <SheetSort
            label="Ordenar"
            value={sortField}
            onChange={(value) => { setSortField(value); setPage(1) }}
            options={[
              { value: 'date-desc', label: 'Mais recentes' },
              { value: 'date-asc', label: 'Mais antigos' },
              { value: 'title-asc', label: 'Título A–Z' },
              { value: 'title-desc', label: 'Título Z–A' },
              { value: 'views-desc', label: 'Mais vistas' },
            ]}
          />
        </SheetBar>

        {filteredEvents.length === 0 ? (
          <SheetEmpty>Nenhum evento encontrado com estes filtros.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.5fr .95fr .8fr .95fr .85fr 54px' }}>
              <thead>
                <tr>
                  <th>Evento</th>
                  <th>Data</th>
                  <th>Tipo</th>
                  <th>Inscrições</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((event) => {
                  const estado = estadoDoEvento(event)
                  const ehSuper = currentUserRole === 'superadmin'
                  const inscricoesAbertas = event.registration_enabled !== false
                  return (
                    <tr key={event.id}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{escapeHtml(event.title)}</span>
                        <span className="admin-dt-meta">
                          {[event.location, event.category_label || event.category].filter(Boolean).join(' · ') ||
                            'Sem local'}
                        </span>
                      </td>
                      <td className="admin-dt-cell" data-label="Data">{formatDate(event.date)}</td>
                      <td className="admin-dt-cell admin-dt-muted" data-label="Tipo">
                        {TYPE_LABELS[event.type] || event.type || '—'}
                      </td>
                      <td className="admin-dt-cell" data-label="Inscrições">
                        <Lotacao
                          inscritos={event.inscricoes_count ?? 0}
                          capacidade={event.capacity}
                          label={`${event.inscricoes_count ?? 0} inscritos${event.capacity ? ` de ${event.capacity}` : ''}`}
                        />
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                      </td>
                      <td className="admin-dt-actions">
                        <Link href={`/${lang}/admin/eventos/${event.id}`} className="admin-act admin-act-primary">
                          <Pencil />
                          Editar
                        </Link>
                        <RowMenu>
                          <Link href={`/${lang}/admin/inscritos?evento=${event.id}`}>
                            <Users />
                            Ver inscritos
                          </Link>
                          <a href={`/api/admin/inscricoes/export?evento=${event.id}`} download>
                            <Download />
                            Exportar CSV
                          </a>
                          {!event.is_archived && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleRegistration(event.id, inscricoesAbertas)}
                                disabled={actionLoading === `registration-${event.id}`}
                              >
                                {inscricoesAbertas ? <CalendarX /> : <CalendarPlus />}
                                {inscricoesAbertas ? 'Fechar inscrições' : 'Abrir inscrições'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(event.id, event.status)}
                                disabled={actionLoading === `status-${event.id}`}
                              >
                                {event.status === 'published' ? <PenLine /> : <CheckCircle2 />}
                                {event.status === 'published' ? 'Passar a rascunho' : 'Publicar'}
                              </button>
                            </>
                          )}
                          {!event.is_archived ? (
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'archive', id: event.id, title: event.title })}
                              disabled={actionLoading === `archive-${event.id}`}
                            >
                              <Archive />
                              Arquivar
                            </button>
                          ) : (
                            ehSuper && (
                              <button
                                type="button"
                                onClick={() => handleRestore(event.id)}
                                disabled={actionLoading === `restore-${event.id}`}
                              >
                                <ArchiveRestore />
                                Restaurar
                              </button>
                            )
                          )}
                          {ehSuper && (
                            <button
                              type="button"
                              className="is-danger"
                              onClick={() => setConfirmAction({ type: 'delete', id: event.id, title: event.title })}
                              disabled={actionLoading === `delete-${event.id}`}
                            >
                              <Trash2 />
                              Eliminar
                            </button>
                          )}
                        </RowMenu>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <SheetFoot count={`A mostrar ${rangeStart}–${rangeEnd} de ${filteredEvents.length} eventos`}>
          <AdminPagination page={safePage} totalPages={totalPages} onPageChange={setPage} />
        </SheetFoot>
      </Sheet>

      <ConfirmModal
        isOpen={!!confirmAction}
        onClose={() => setConfirmAction(null)}
        onConfirm={async () => {
          if (!confirmAction) return
          setActionLoading(`${confirmAction.type}-${confirmAction.id}`)
          try {
            const result = confirmAction.type === 'archive'
              ? await archiveEvent(confirmAction.id)
              : await deleteEvent(confirmAction.id)
            if (!result.success) alert(result.error)
            else router.refresh()
          } catch {
            alert(confirmAction.type === 'archive' ? 'Erro ao arquivar evento.' : 'Erro ao excluir evento.')
          } finally {
            setActionLoading(null)
            setConfirmAction(null)
          }
        }}
        title={confirmAction?.type === 'delete' ? 'Eliminar definitivamente?' : 'Arquivar?'}
        message={
          confirmAction?.type === 'delete'
            ? `"${confirmAction?.title}" será removido permanentemente. Esta ação não pode ser revertida.`
            : `"${confirmAction?.title}" ficará oculto do público mas pode ser restaurado depois.`
        }
        confirmLabel={confirmAction?.type === 'delete' ? 'Eliminar' : 'Arquivar'}
        variant={confirmAction?.type === 'delete' ? 'danger' : 'warning'}
        loading={!!actionLoading && actionLoading.startsWith(confirmAction?.type ?? '')}
      />
    </>
  )
}
