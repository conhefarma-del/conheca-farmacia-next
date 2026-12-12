'use client'

import { useState, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Pencil, Plus, Archive, ArchiveRestore, Trash2, CheckCircle2, PenLine, FileText } from 'lucide-react'
import { escapeHtml } from '@/lib/security'
import { deleteArticle, toggleArticleStatus, archiveArticle, restoreArticle } from '@/lib/actions/content'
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
} from '@/components/admin/AdminTable'

/**
 * ArtigosListPage — Client Component
 *
 * Padrão único de tabela (docs/PLANO_TABELAS_ADMIN.md):
 * uma caixa com pesquisa, separadores, ordenação, linhas e paginação.
 * Os números que eram cartões passam a uma linha de factos no cabeçalho.
 *
 * Props:
 *   - articles, stats, lang, topArticles, currentUserRole
 */

const PAGE_SIZE = 20

function formatDate(dateStr) {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleDateString('pt-PT')
}

function formatNumber(value) {
  return new Intl.NumberFormat('pt-PT').format(Number(value) || 0)
}

function formatReadingTime(seconds) {
  if (!seconds) return '—'
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`
  if (seconds >= 60) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
  return `${seconds}s`
}

/** Estado do artigo em ponto + palavra. */
function estadoDoArtigo(article) {
  if (article.is_archived) return { tone: 'off', label: 'Arquivado' }
  if (article.status === 'published') return { tone: 'ok', label: 'Publicado' }
  return { tone: 'draft', label: 'Rascunho' }
}

export default function ArtigosListPage({ articles = [], stats, lang = 'pt', topArticles = [], currentUserRole }) {
  const router = useRouter()
  const [sortField, setSortField] = useState('date-desc')
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const [confirmAction, setConfirmAction] = useState(null) // { type: 'archive' | 'delete', id, title }
  const [actionLoading, setActionLoading] = useState(null)

  const filteredArticles = useMemo(() => {
    const filtered = articles.filter((article) => {
      if (statusFilter === 'archived') {
        if (!article.is_archived) return false
      } else if (statusFilter !== 'all' && article.status !== statusFilter) {
        return false
      } else if (statusFilter === 'all' && article.is_archived) {
        return false // «Todos» esconde arquivados
      }

      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        const title = (article.title || '').toLowerCase()
        const excerpt = (article.excerpt || '').toLowerCase()
        const category = (article.category_label || article.category || '').toLowerCase()
        const author = (article.author_name || '').toLowerCase()
        if (!title.includes(q) && !excerpt.includes(q) && !category.includes(q) && !author.includes(q)) {
          return false
        }
      }

      return true
    })

    filtered.sort((a, b) => {
      switch (sortField) {
        case 'date-asc': return new Date(a.published_date || 0) - new Date(b.published_date || 0)
        case 'date-desc': return new Date(b.published_date || 0) - new Date(a.published_date || 0)
        case 'title-asc': return (a.title || '').localeCompare(b.title || '', 'pt')
        case 'title-desc': return (b.title || '').localeCompare(a.title || '', 'pt')
        case 'views-desc': return (b.view_count || 0) - (a.view_count || 0)
        default: return 0
      }
    })

    return filtered
  }, [articles, sortField, statusFilter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredArticles.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const visible = filteredArticles.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const rangeStart = filteredArticles.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredArticles.length)

  const handleToggleStatus = useCallback(async (id, currentStatus) => {
    const newLabel = currentStatus === 'published' ? 'Rascunho' : 'Publicado'
    if (!confirm(`Alterar status para "${newLabel}"?`)) return

    setActionLoading(`status-${id}`)
    try {
      const result = await toggleArticleStatus(id, currentStatus)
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
      const result = await restoreArticle(id)
      if (!result.success) alert(result.error)
      else router.refresh()
    } catch {
      alert('Erro ao restaurar artigo.')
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
          <h1 className="admin-page-title">Artigos</h1>
          <p className="admin-page-subtitle">Escrever, publicar e arquivar artigos do site.</p>
        </div>
        <Link href={`/${lang}/admin/artigos/new`} className="admin-btn admin-btn-primary">
          <Plus size={16} />
          Novo artigo
        </Link>
      </div>

      {/* Números de topo: total, publicados, rascunhos e arquivados */}
      <div className={`admin-stats-grid admin-stats-grid-4${searchQuery ? ' admin-search-active' : ''}`} style={{ marginBottom: 24 }}>
        <div className="admin-stats-scroll">
          <div className="admin-stat-card stat-green">
            <div className="admin-stat-card-icon">
              <FileText size={24} />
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
        title="Artigos com mais alcance"
        subtitle="Publicados, por visitas"
        rows={topArticles}
        columns={[
          { key: 'views', label: 'Vistas', render: (row) => formatNumber(row.view_count) },
          { key: 'shares', label: 'Partilhas', render: (row) => formatNumber(row.share_count) },
          { key: 'reading', label: 'Leitura', render: (row) => formatReadingTime(row.total_reading_time) },
        ]}
        emptyText="Sem artigos publicados com visitas."
      />

      <Sheet>
        <SheetHead title="Todos os artigos" subtitle="Português · com tradução em inglês">
          <SheetSearch
            value={searchQuery}
            onChange={(value) => { setSearchQuery(value); setPage(1) }}
            placeholder="Título, autor ou categoria"
            label="Pesquisar artigos"
          />
        </SheetHead>

        <SheetTabs
          label="Filtrar artigos por estado"
          items={tabs}
          value={statusFilter}
          onChange={(value) => { setStatusFilter(value); setPage(1) }}
        />

        <SheetBar count={`${filteredArticles.length} de ${articles.length}`}>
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

        {filteredArticles.length === 0 ? (
          <SheetEmpty>Nenhum artigo encontrado com estes filtros.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.6fr 1fr .85fr .8fr 54px' }}>
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Categoria</th>
                  <th>Estado</th>
                  <th>Vistas</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((article) => {
                  const estado = estadoDoArtigo(article)
                  const ehSuper = currentUserRole === 'superadmin'
                  return (
                    <tr key={article.id}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{escapeHtml(article.title)}</span>
                        <span className="admin-dt-meta">
                          {[article.author_name, formatDate(article.published_date)].filter(Boolean).join(' · ') ||
                            'Sem autor'}
                        </span>
                      </td>
                      <td className="admin-dt-cell admin-dt-muted" data-label="Categoria">
                        {escapeHtml(article.category_label || article.category || '—')}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                      </td>
                      <td className="admin-dt-cell admin-dt-num" data-label="Vistas">
                        {formatNumber(article.view_count)}
                      </td>
                      <td className="admin-dt-actions">
                        <Link href={`/${lang}/admin/artigos/${article.id}`} className="admin-act admin-act-primary">
                          <Pencil />
                          Editar
                        </Link>
                        <RowMenu>
                          {!article.is_archived && (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(article.id, article.status)}
                              disabled={actionLoading === `status-${article.id}`}
                            >
                              {article.status === 'published' ? <PenLine /> : <CheckCircle2 />}
                              {article.status === 'published' ? 'Passar a rascunho' : 'Publicar'}
                            </button>
                          )}
                          {!article.is_archived ? (
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'archive', id: article.id, title: article.title })}
                              disabled={actionLoading === `archive-${article.id}`}
                            >
                              <Archive />
                              Arquivar
                            </button>
                          ) : (
                            ehSuper && (
                              <button
                                type="button"
                                onClick={() => handleRestore(article.id)}
                                disabled={actionLoading === `restore-${article.id}`}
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
                              onClick={() => setConfirmAction({ type: 'delete', id: article.id, title: article.title })}
                              disabled={actionLoading === `delete-${article.id}`}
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

        <SheetFoot count={`A mostrar ${rangeStart}–${rangeEnd} de ${filteredArticles.length} artigos`}>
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
              ? await archiveArticle(confirmAction.id)
              : await deleteArticle(confirmAction.id)
            if (!result.success) alert(result.error)
            else router.refresh()
          } catch {
            alert(confirmAction.type === 'archive' ? 'Erro ao arquivar artigo.' : 'Erro ao excluir artigo.')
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
