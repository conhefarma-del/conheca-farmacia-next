'use client'

import { useState, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Pencil, Trash2, Plus, Search, Archive, ArchiveRestore, Calendar, CheckCircle2, PenLine } from 'lucide-react'
import { escapeHtml } from '@/lib/security'
import { deleteEvent, toggleEventStatus, toggleEventRegistration, archiveEvent, restoreEvent } from '@/lib/actions/content'
import AnalyticsCard from '@/components/admin/AnalyticsCard'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { MobileCards, MobileCard, MobileCardHead, MobileStats, MobileMenu } from '@/components/admin/AdminMobileList'

/**
 * EventosListPage — Client Component
 *
 * Filtros: sort, status, tempo (all/upcoming/past).
 * Colunas: Título, Categoria, Data, Tipo, Status, Inscrições, Ações.
 *
 * Props:
 *   - events: Array (do server)
 *   - stats: { total, published, drafts }
 *   - lang: string
 *   - topEvents: Array
 */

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

export default function EventosListPage({ events = [], stats, lang = 'pt', topEvents = [], currentUserRole }) {
  const router = useRouter()
  const [sortField, setSortField] = useState('date-desc')
  const [statusFilter, setStatusFilter] = useState('all')
  const [timeFilter, setTimeFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [confirmAction, setConfirmAction] = useState(null) // { type: 'archive' | 'delete', id, title }
  const [actionLoading, setActionLoading] = useState(null)

  const filteredEvents = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    let filtered = events.filter((event) => {
      // Status filter
      if (statusFilter === 'archived') {
        if (!event.is_archived) return false
      } else if (statusFilter !== 'all' && event.status !== statusFilter) {
        return false
      } else if (statusFilter === 'all' && event.is_archived) {
        return false  // default 'all' esconde arquivados (parity com público)
      }

      // Time filter
      if (timeFilter !== 'all' && event.date) {
        const eventDate = new Date(event.date)
        eventDate.setHours(0, 0, 0, 0)
        if (timeFilter === 'upcoming' && eventDate < today) return false
        if (timeFilter === 'past' && eventDate >= today) return false
      }

      // Search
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

    // Sort
    filtered.sort((a, b) => {
      switch (sortField) {
        case 'date-asc': return new Date(a.date || 0) - new Date(b.date || 0)
        case 'date-desc': return new Date(b.date || 0) - new Date(a.date || 0)
        case 'title-asc': return (a.title || '').localeCompare(b.title || '', 'pt')
        case 'title-desc': return (b.title || '').localeCompare(a.title || '', 'pt')
        default: return 0
      }
    })

    return filtered
  }, [events, sortField, statusFilter, timeFilter, searchQuery])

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

  const handleDelete = useCallback(async (id) => {
    setActionLoading(`delete-${id}`)
    try {
      const result = await deleteEvent(id)
      if (!result.success) alert(result.error)
      else router.refresh()
    } catch {
      alert('Erro ao excluir evento.')
    } finally {
      setActionLoading(null)
    }
  }, [router])

  const safeStats = stats || { total: 0, published: 0, drafts: 0 }

  return (
    <>
      <div className="admin-page-header">
        <h1 className="admin-page-title">Gerir Eventos</h1>
        <p className="admin-page-subtitle">Criar, editar e gerir eventos</p>
      </div>

      {/* Stats + Analytics */}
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

      {/* Filters */}
      <div className="admin-list-filters" style={{ marginBottom: 16 }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 180, maxWidth: 280 }}>
          <Search size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--admin-text-muted)', pointerEvents: 'none' }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Pesquisar por título..."
            className="admin-select"
            style={{ width: '100%', paddingLeft: 32 }}
          />
        </div>
        <select className="admin-select" value={sortField} onChange={(e) => setSortField(e.target.value)}>
          <option value="date-desc">Mais recentes</option>
          <option value="date-asc">Mais antigos</option>
          <option value="title-asc">Título A-Z</option>
          <option value="title-desc">Título Z-A</option>
        </select>
        <select className="admin-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">Todos os status</option>
          <option value="published">Publicados</option>
          <option value="draft">Rascunhos</option>
          <option value="archived">Arquivados</option>
        </select>
        <select className="admin-select" value={timeFilter} onChange={(e) => setTimeFilter(e.target.value)}>
          <option value="all">Todos os tempos</option>
          <option value="upcoming">Próximos</option>
          <option value="past">Passados</option>
        </select>
      </div>

      {/* Table */}
      <div className="admin-dashboard-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h3>Lista de Eventos</h3>
          <Link href={`/${lang}/admin/eventos/new`} className="admin-btn admin-btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Plus size={16} />
            Adicionar Evento
          </Link>
        </div>

        {filteredEvents.length === 0 ? (
          <p style={{ color: 'var(--admin-text-muted)', textAlign: 'center', padding: 40 }}>Nenhum evento encontrado</p>
        ) : (
          <div className="admin-table-wrapper admin-desktop-only">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Categoria</th>
                  <th>Data</th>
                  <th>Tipo</th>
                  <th>Status</th>
                  <th>Inscrições</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map((event) => (
                  <tr key={event.id}>
                    <td>{escapeHtml(event.title)}</td>
                    <td>{escapeHtml(event.category_label || event.category || '-')}</td>
                    <td>{formatDate(event.date)}</td>
                    <td>{TYPE_LABELS[event.type] || event.type || '-'}</td>
                    <td>
                      <button
                        className={`admin-status-badge ${event.status === 'published' ? 'admin-status-published' : 'admin-status-draft'}`}
                        style={{ cursor: 'pointer', border: 'none' }}
                        onClick={() => handleToggleStatus(event.id, event.status)}
                        disabled={actionLoading === `status-${event.id}`}
                      >
                        {event.status === 'published' ? 'Publicado' : 'Rascunho'}
                      </button>
                      {event.is_archived && (
                        <span
                          className="admin-badge admin-badge-archived"
                          title={`Arquivado em ${new Date(event.archived_at).toLocaleDateString('pt-PT')}${event.archived_by ? ' por ' + event.archived_by : ''}`}
                        >
                          <Archive size={12} /> Arquivado
                        </span>
                      )}
                    </td>
                    <td>
                      <button
                        className={`admin-status-badge ${event.registration_enabled !== false ? 'admin-status-published' : 'admin-status-draft'}`}
                        style={{ cursor: 'pointer', border: 'none' }}
                        onClick={() => handleToggleRegistration(event.id, event.registration_enabled !== false)}
                        disabled={actionLoading === `registration-${event.id}`}
                        title="Mostrar ou esconder o botão «Inscrever-me» na página do evento"
                      >
                        {event.registration_enabled !== false ? 'Abertas' : 'Fechadas'}
                      </button>
                    </td>
                    <td>
                      <div className="admin-actions">
                        <Link href={`/${lang}/admin/eventos/${event.id}`} className="admin-btn admin-btn-secondary">
                          <Pencil size={14} /> Editar
                        </Link>
                        {!event.is_archived ? (
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: 'archive', id: event.id, title: event.title })}
                            className="admin-btn admin-btn-warning"
                            disabled={actionLoading === `archive-${event.id}`}
                          >
                            <Archive size={14} /> Arquivar
                          </button>
                        ) : (
                          currentUserRole === 'superadmin' && (
                            <button
                              type="button"
                              onClick={async () => {
                                setActionLoading(`restore-${event.id}`)
                                try {
                                  const result = await restoreEvent(event.id)
                                  if (!result.success) alert(result.error)
                                  else router.refresh()
                                } catch {
                                  alert('Erro ao restaurar evento.')
                                } finally {
                                  setActionLoading(null)
                                }
                              }}
                              className="admin-btn admin-btn-secondary"
                              disabled={actionLoading === `restore-${event.id}`}
                            >
                              <ArchiveRestore size={14} /> Restaurar
                            </button>
                          )
                        )}
                        {currentUserRole === 'superadmin' && (
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: 'delete', id: event.id, title: event.title })}
                            className="admin-btn admin-btn-danger"
                            disabled={actionLoading === `delete-${event.id}`}
                          >
                            <Trash2 size={14} /> Eliminar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Telemóvel: uma ficha por evento, com o estado no cabeçalho e as
            restantes colunas nos quatro números do corpo. */}
        {filteredEvents.length > 0 && (
          <MobileCards label="Lista de eventos">
            {filteredEvents.map((event) => (
              <MobileCard key={event.id}>
                <MobileCardHead
                  title={escapeHtml(event.title)}
                  meta={[
                    formatDate(event.date),
                    TYPE_LABELS[event.type] || event.type,
                    event.category_label || event.category,
                  ].filter(Boolean).join(' · ')}
                  status={
                    <>
                      <button
                        type="button"
                        className={`admin-status-badge ${event.status === 'published' ? 'admin-status-published' : 'admin-status-draft'}`}
                        style={{ border: 'none', cursor: 'pointer' }}
                        onClick={() => handleToggleStatus(event.id, event.status)}
                        disabled={actionLoading === `status-${event.id}`}
                      >
                        {event.status === 'published' ? 'Publicado' : 'Rascunho'}
                      </button>
                      {event.is_archived && (
                        <span className="admin-badge admin-badge-archived">Arquivado</span>
                      )}
                    </>
                  }
                />

                <MobileStats
                  items={[
                    { label: 'Data', value: formatDate(event.date) },
                    { label: 'Tipo', value: TYPE_LABELS[event.type] || event.type || '—' },
                    { label: 'Categoria', value: escapeHtml(event.category_label || event.category || '—') },
                    { label: 'Inscrições', value: event.registration_enabled !== false ? 'Abertas' : 'Fechadas' },
                  ]}
                />

                <div className="admin-mcard-actions">
                  <Link href={`/${lang}/admin/eventos/${event.id}`} className="admin-mbtn admin-mbtn-primary">
                    <Pencil size={14} /> Editar
                  </Link>
                  <MobileMenu>
                    <button
                      type="button"
                      onClick={() => handleToggleRegistration(event.id, event.registration_enabled !== false)}
                      disabled={actionLoading === `registration-${event.id}`}
                    >
                      {event.registration_enabled !== false ? 'Fechar inscrições' : 'Abrir inscrições'}
                    </button>
                    {!event.is_archived ? (
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ type: 'archive', id: event.id, title: event.title })}
                        disabled={actionLoading === `archive-${event.id}`}
                      >
                        <Archive size={14} /> Arquivar
                      </button>
                    ) : (
                      currentUserRole === 'superadmin' && (
                        <button
                          type="button"
                          onClick={async () => {
                            setActionLoading(`restore-${event.id}`)
                            try {
                              const result = await restoreEvent(event.id)
                              if (!result.success) alert(result.error)
                              else router.refresh()
                            } catch {
                              alert('Erro ao restaurar evento.')
                            } finally {
                              setActionLoading(null)
                            }
                          }}
                          disabled={actionLoading === `restore-${event.id}`}
                        >
                          <ArchiveRestore size={14} /> Restaurar
                        </button>
                      )
                    )}
                    {currentUserRole === 'superadmin' && (
                      <button
                        type="button"
                        className="admin-mmenu-danger"
                        onClick={() => setConfirmAction({ type: 'delete', id: event.id, title: event.title })}
                        disabled={actionLoading === `delete-${event.id}`}
                      >
                        <Trash2 size={14} /> Eliminar
                      </button>
                    )}
                  </MobileMenu>
                </div>
              </MobileCard>
            ))}
          </MobileCards>
        )}
      </div>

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
