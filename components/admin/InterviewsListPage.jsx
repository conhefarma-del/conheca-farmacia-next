'use client'

import { useState, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Pencil, Plus, Archive, ArchiveRestore, Trash2, Eye, Tags, CheckCircle2, PenLine } from 'lucide-react'
import { escapeHtml } from '@/lib/security'
import { deleteInterview, toggleInterviewStatus, archiveInterview, restoreInterview } from '@/lib/actions/content'
import ConfirmModal from '@/components/admin/ConfirmModal'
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
} from '@/components/admin/AdminTable'

function formatDate(dateStr) {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleDateString('pt-PT')
}

function estadoDaEntrevista(i) {
  if (i.is_archived) return { tone: 'off', label: 'Arquivado' }
  if (i.status === 'published') return { tone: 'ok', label: 'Publicado' }
  return { tone: 'draft', label: 'Rascunho' }
}

function nomeDoEntrevistado(i) {
  const nomes = (Array.isArray(i.interviewees) ? i.interviewees : [i.interviewee])
    .filter(Boolean)
    .map((p) => p?.name)
    .filter(Boolean)
  if (nomes.length === 0) return '—'
  if (nomes.length === 1) return nomes[0]
  return `${nomes[0]} +${nomes.length - 1}`
}

export default function InterviewsListPage({ interviews = [], stats, lang = 'pt', currentUserRole }) {
  const router = useRouter()
  const [sortField, setSortField] = useState('date-desc')
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [confirmAction, setConfirmAction] = useState(null)
  const [actionLoading, setActionLoading] = useState(null)

  const ehSuper = currentUserRole === 'superadmin'

  const filtered = useMemo(() => {
    const list = interviews.filter((i) => {
      if (statusFilter === 'archived') {
        if (!i.is_archived) return false
      } else if (statusFilter !== 'all' && i.status !== statusFilter) {
        return false
      } else if (statusFilter === 'all' && i.is_archived) {
        return false
      }

      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        const title = (i.title || '').toLowerCase()
        const cat = (i.category_label || i.category || '').toLowerCase()
        const people = (Array.isArray(i.interviewees) ? i.interviewees : [i.interviewee]).filter(Boolean)
        const person = people.map((p) => (p?.name || '')).join(' ').toLowerCase()
        if (!title.includes(q) && !cat.includes(q) && !person.includes(q)) return false
      }

      return true
    })

    list.sort((a, b) => {
      switch (sortField) {
        case 'date-asc': return new Date(a.date || 0) - new Date(b.date || 0)
        case 'date-desc': return new Date(b.date || 0) - new Date(a.date || 0)
        case 'title-asc': return (a.title || '').localeCompare(b.title || '', 'pt')
        case 'title-desc': return (b.title || '').localeCompare(a.title || '', 'pt')
        case 'views-desc': return (b.view_count || 0) - (a.view_count || 0)
        case 'views-asc': return (a.view_count || 0) - (b.view_count || 0)
        default: return 0
      }
    })

    return list
  }, [interviews, sortField, statusFilter, searchQuery])

  const handleToggleStatus = useCallback(async (id, currentStatus) => {
    const newLabel = currentStatus === 'published' ? 'Rascunho' : 'Publicado'
    if (!confirm(`Alterar status para "${newLabel}"?`)) return

    setActionLoading(`status-${id}`)
    try {
      const result = await toggleInterviewStatus(id, currentStatus)
      if (!result.success) alert(result.error)
      else router.refresh()
    } catch {
      alert('Erro ao alterar status.')
    } finally {
      setActionLoading(null)
    }
  }, [router])

  const handleRestore = useCallback(async (id) => {
    setActionLoading(`restore-${id}`)
    try {
      const result = await restoreInterview(id)
      if (!result.success) alert(result.error)
      else router.refresh()
    } catch {
      alert('Erro ao restaurar entrevista.')
    } finally {
      setActionLoading(null)
    }
  }, [router])

  const safeStats = stats || { total: 0, published: 0, drafts: 0, archived: 0 }

  return (
    <>
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Conteúdo</span>
          <h1 className="admin-page-title">Entrevistas</h1>
          <p className="admin-page-subtitle">Conversas com profissionais de saúde.</p>
          <p className="admin-page-facts">
            <b>{safeStats.total}</b> entrevistas · {safeStats.published} publicadas ·{' '}
            {safeStats.drafts} rascunhos · {safeStats.archived ?? 0} arquivadas
          </p>
        </div>
        <div className="admin-page-actions">
          <Link href={`/${lang}/admin/entrevistas/categorias`} className="admin-btn">
            <Tags size={16} />
            Categorias
          </Link>
          <Link href={`/${lang}/admin/entrevistas/new`} className="admin-btn admin-btn-primary">
            <Plus size={16} />
            Nova entrevista
          </Link>
        </div>
      </div>

      <Sheet>
        <SheetHead title="Todas as entrevistas" subtitle="Título, entrevistado e vistas">
          <SheetSearch
            value={searchQuery}
            onChange={(value) => { setSearchQuery(value) }}
            placeholder="Título, categoria ou entrevistado"
            label="Pesquisar entrevistas"
          />
        </SheetHead>

        <SheetTabs
          label="Filtrar entrevistas por estado"
          value={statusFilter}
          onChange={setStatusFilter}
          items={[
            { value: 'all', label: 'Todas', count: safeStats.total },
            { value: 'published', label: 'Publicadas', count: safeStats.published },
            { value: 'draft', label: 'Rascunhos', count: safeStats.drafts },
            { value: 'archived', label: 'Arquivadas', count: safeStats.archived ?? 0 },
          ]}
        />

        <SheetBar count={`${filtered.length} de ${safeStats.total}`}>
          <SheetSort
            label="Ordenar"
            value={sortField}
            onChange={setSortField}
            options={[
              { value: 'date-desc', label: 'Mais recentes' },
              { value: 'date-asc', label: 'Mais antigas' },
              { value: 'views-desc', label: 'Mais vistas' },
              { value: 'views-asc', label: 'Menos vistas' },
              { value: 'title-asc', label: 'Título A–Z' },
              { value: 'title-desc', label: 'Título Z–A' },
            ]}
          />
        </SheetBar>

        {filtered.length === 0 ? (
          <SheetEmpty>Nenhuma entrevista encontrada.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.6fr 1fr .8fr 1fr 54px' }}>
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Categoria</th>
                  <th>Vistas</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((i) => {
                  const estado = estadoDaEntrevista(i)
                  return (
                    <tr key={i.id}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{escapeHtml(i.title)}</span>
                        <span className="admin-dt-meta">
                          {escapeHtml(nomeDoEntrevistado(i))} · {formatDate(i.date)}
                        </span>
                      </td>
                      <td className="admin-dt-cell admin-dt-muted" data-label="Categoria">
                        {escapeHtml(i.category_label || i.category || '—')}
                      </td>
                      <td className="admin-dt-cell admin-dt-num" data-label="Vistas">
                        {i.view_count || 0}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                      </td>
                      <td className="admin-dt-actions">
                        <Link
                          href={`/${lang}/admin/entrevistas/${i.id}`}
                          className="admin-act admin-act-primary"
                        >
                          <Pencil />
                          Editar
                        </Link>
                        <RowMenu>
                          {!i.is_archived && (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(i.id, i.status)}
                              disabled={actionLoading === `status-${i.id}`}
                            >
                              {i.status === 'published' ? <PenLine /> : <CheckCircle2 />}
                              {i.status === 'published' ? 'Passar a rascunho' : 'Publicar'}
                            </button>
                          )}
                          {!i.is_archived ? (
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'archive', id: i.id, title: i.title })}
                              disabled={actionLoading === `archive-${i.id}`}
                            >
                              <Archive />
                              Arquivar
                            </button>
                          ) : (
                            ehSuper && (
                              <button
                                type="button"
                                onClick={() => handleRestore(i.id)}
                                disabled={actionLoading === `restore-${i.id}`}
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
                              onClick={() => setConfirmAction({ type: 'delete', id: i.id, title: i.title })}
                              disabled={actionLoading === `delete-${i.id}`}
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

        <SheetFoot count={`${filtered.length} ${filtered.length === 1 ? 'entrevista' : 'entrevistas'}`} />
      </Sheet>

      <ConfirmModal
        isOpen={!!confirmAction}
        onClose={() => setConfirmAction(null)}
        onConfirm={async () => {
          if (!confirmAction) return
          setActionLoading(`${confirmAction.type}-${confirmAction.id}`)
          try {
            const result = confirmAction.type === 'archive'
              ? await archiveInterview(confirmAction.id)
              : await deleteInterview(confirmAction.id)
            if (!result.success) alert(result.error)
            else router.refresh()
          } catch {
            alert(confirmAction.type === 'archive' ? 'Erro ao arquivar entrevista.' : 'Erro ao excluir entrevista.')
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
