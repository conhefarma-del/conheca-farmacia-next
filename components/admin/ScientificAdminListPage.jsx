'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Pencil, Plus, Archive, ArchiveRestore, Trash2, Tags, CheckCircle2, PenLine, FileText } from 'lucide-react'
import KpiCards from '@/components/admin/KpiCards'
import { escapeHtml } from '@/lib/security'
import {
  deleteScientificArticle,
  toggleScientificArticleStatus,
  archiveScientificArticle,
  restoreScientificArticle,
} from '@/lib/actions/scientific'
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

const PAGE_SIZE = 10

function formatDate(dateStr) {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleDateString('pt-PT')
}

function estadoDoArtigo(article) {
  if (article.is_archived) return { tone: 'off', label: 'Arquivado' }
  if (article.status === 'published') return { tone: 'ok', label: 'Publicado' }
  return { tone: 'draft', label: 'Rascunho' }
}

/**
 * ScientificAdminListPage — lista dos artigos científicos.
 * Uma caixa com pesquisa, separadores de estado, categoria e ordenação.
 */
export default function ScientificAdminListPage({
  articles = [],
  categories = [],
  currentUserRole,
  lang = 'pt',
}) {
  const router = useRouter()
  const [sortField, setSortField] = useState('date-desc')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const [confirmAction, setConfirmAction] = useState(null)
  const [actionLoading, setActionLoading] = useState(null)

  const catById = useMemo(() => {
    const m = new Map()
    categories.forEach((c) => m.set(c.id, c))
    return m
  }, [categories])

  const ehSuper = currentUserRole === 'superadmin'

  const filteredArticles = useMemo(() => {
    const filtered = articles.filter((article) => {
      if (statusFilter === 'archived') {
        if (!article.is_archived) return false
      } else if (statusFilter !== 'all' && article.status !== statusFilter) {
        return false
      } else if (statusFilter === 'all' && article.is_archived) {
        return false
      }
      if (categoryFilter !== 'all' && article.categoryId !== categoryFilter) return false
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        const haystack = [
          article.title,
          article.abstract,
          article.doi,
          article.category?.name,
          (article.authors || []).map((a) => a.name).join(' '),
        ].filter(Boolean).join(' ').toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })

    filtered.sort((a, b) => {
      switch (sortField) {
        case 'date-asc': return new Date(a.publishedAt || 0) - new Date(b.publishedAt || 0)
        case 'date-desc': return new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0)
        case 'title-asc': return (a.title || '').localeCompare(b.title || '', 'pt')
        case 'title-desc': return (b.title || '').localeCompare(a.title || '', 'pt')
        default: return 0
      }
    })

    return filtered
  }, [articles, sortField, statusFilter, categoryFilter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredArticles.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageArticles = filteredArticles.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const rangeStart = filteredArticles.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredArticles.length)

  const handleToggleStatus = async (id, currentStatus) => {
    const newLabel = currentStatus === 'published' ? 'Rascunho' : 'Publicado'
    if (!confirm(`Alterar status para "${newLabel}"?`)) return
    setActionLoading(`status-${id}`)
    try {
      const result = await toggleScientificArticleStatus(id, currentStatus)
      if (!result.success) alert(result.error)
      else router.refresh()
    } catch {
      alert('Erro ao alterar status.')
    } finally {
      setActionLoading(null)
    }
  }

  const handleRestore = async (id) => {
    setActionLoading(`restore-${id}`)
    try {
      const result = await restoreScientificArticle(id)
      if (!result.success) alert(result.error)
      else router.refresh()
    } catch {
      alert('Erro ao restaurar artigo.')
    } finally {
      setActionLoading(null)
    }
  }

  const publicados = articles.filter((a) => a.status === 'published' && !a.is_archived).length
  const rascunhos = articles.filter((a) => a.status !== 'published' && !a.is_archived).length
  const arquivados = articles.filter((a) => a.is_archived).length

  return (
    <>
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Conteúdo</span>
          <h1 className="admin-page-title">Artigos Científicos</h1>
          <p className="admin-page-subtitle">Publicações académicas com perfil próprio, separado dos Artigos.</p>
        </div>
        <div className="admin-page-actions">
          <Link href={`/${lang}/admin/cientificos/categorias`} className="admin-btn">
            <Tags size={16} />
            Categorias
          </Link>
          <Link href={`/${lang}/admin/cientificos/new`} className="admin-btn admin-btn-primary">
            <Plus size={16} />
            Novo artigo
          </Link>
        </div>
      </div>

      {/* Números de topo: total, publicados, rascunhos e arquivados */}
      <KpiCards
        className={searchQuery ? 'admin-search-active' : ''}
        items={[
          { key: 'total', label: 'Total', value: articles.length, icon: FileText, color: 'stat-green' },
          { key: 'published', label: 'Publicados', value: publicados, icon: CheckCircle2, color: 'stat-blue' },
          { key: 'draft', label: 'Rascunhos', value: rascunhos, icon: PenLine, color: 'stat-orange' },
          { key: 'archived', label: 'Arquivados', value: arquivados, icon: Archive, color: 'stat-purple', hidden: arquivados === 0 },
        ]}
      />

      <Sheet>
        <SheetHead title="Artigos científicos" subtitle="Com DOI, autores e categoria">
          <SheetSearch
            value={searchQuery}
            onChange={(value) => { setSearchQuery(value); setPage(1) }}
            placeholder="Título, autor ou DOI"
            label="Pesquisar artigos científicos"
          />
        </SheetHead>

        <SheetTabs
          label="Filtrar artigos científicos por estado"
          value={statusFilter}
          onChange={(value) => { setStatusFilter(value); setPage(1) }}
          items={[
            { value: 'all', label: 'Todos', count: articles.length },
            { value: 'published', label: 'Publicados', count: publicados },
            { value: 'draft', label: 'Rascunhos', count: rascunhos },
            { value: 'archived', label: 'Arquivados', count: arquivados },
          ]}
        />

        <SheetBar count={`${filteredArticles.length} de ${articles.length}`}>
          <SheetSort
            label="Categoria"
            value={categoryFilter}
            onChange={(value) => { setCategoryFilter(value); setPage(1) }}
            options={[
              { value: 'all', label: 'Todas' },
              ...categories.map((c) => ({ value: c.id, label: c.name })),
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
            ]}
          />
        </SheetBar>

        {pageArticles.length === 0 ? (
          <SheetEmpty>Nenhum artigo científico encontrado.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.8fr 1fr 1fr 1fr 54px' }}>
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Categoria</th>
                  <th>Data</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {pageArticles.map((article) => {
                  const cat = article.categoryId ? catById.get(article.categoryId) : null
                  const estado = estadoDoArtigo(article)
                  return (
                    <tr key={article.id}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{escapeHtml(article.title)}</span>
                        <span className="admin-dt-meta">{escapeHtml(article.doi || 'sem DOI')}</span>
                      </td>
                      <td className="admin-dt-cell" data-label="Categoria">
                        {cat ? (
                          <>
                            <span
                              aria-hidden="true"
                              style={{
                                display: 'inline-block',
                                width: 6,
                                height: 6,
                                borderRadius: '50%',
                                background: cat.color,
                                marginRight: 6,
                              }}
                            />
                            {escapeHtml(cat.name)}
                          </>
                        ) : (
                          <span className="admin-dt-muted">—</span>
                        )}
                      </td>
                      <td className="admin-dt-cell admin-dt-muted" data-label="Data">
                        {formatDate(article.publishedAt)}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                      </td>
                      <td className="admin-dt-actions">
                        <Link
                          href={`/${lang}/admin/cientificos/${article.id}`}
                          className="admin-act admin-act-primary"
                        >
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
              ? await archiveScientificArticle(confirmAction.id)
              : await deleteScientificArticle(confirmAction.id)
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
            ? `"${confirmAction?.title}" será removido permanentemente (incluindo a tradução EN). Esta ação não pode ser revertida.`
            : `"${confirmAction?.title}" ficará oculto do público mas pode ser restaurado depois.`
        }
        confirmLabel={confirmAction?.type === 'delete' ? 'Eliminar' : 'Arquivar'}
        variant={confirmAction?.type === 'delete' ? 'danger' : 'warning'}
        loading={!!actionLoading && actionLoading.startsWith(confirmAction?.type ?? '')}
      />
    </>
  )
}
