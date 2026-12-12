'use client'

import { useMemo, useState, useCallback } from 'react'
import { Plus, Pencil, Archive, ArchiveRestore, Trash2 } from 'lucide-react'
import {
  getAllTargetsAdmin,
  archiveTarget,
  restoreTarget,
  deleteTarget,
} from '@/lib/actions/alvos'
import AdminPagination from './AdminPagination'
import AlvoForm from './AlvoForm'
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

const TYPE_LABELS = {
  cyp450: 'CYP450',
  cox: 'COX',
  transporter: 'Transportadores',
  mao: 'MAO',
  enzyme: 'Enzimas',
  receptor: 'Recetores',
  other: 'Outros',
}

const PAGE_SIZE = 25

function estadoDoAlvo(t) {
  if (t.is_archived) return { tone: 'off', label: 'Arquivado' }
  if (t.status === 'published') return { tone: 'ok', label: 'Publicado' }
  if (t.status === 'draft') return { tone: 'draft', label: 'Rascunho' }
  return { tone: 'off', label: 'Sem estado' }
}

export default function AlvosAdminPage({ lang, initialTargets, currentUserRole }) {
  const [targets, setTargets] = useState(initialTargets || [])
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('todos')
  const [statusFilter, setStatusFilter] = useState('todos')
  const [page, setPage] = useState(1)
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)
  const isSuper = currentUserRole === 'superadmin'

  const [panelOpen, setPanelOpen] = useState(false)
  const [panelRendered, setPanelRendered] = useState(false)
  const [editing, setEditing] = useState(null)

  const openPanel = (data) => {
    setEditing(data)
    setPanelRendered(true)
    requestAnimationFrame(() => setPanelOpen(true))
  }
  const closePanel = () => {
    setPanelOpen(false)
    setTimeout(() => setPanelRendered(false), 250)
  }

  const refreshAll = useCallback(async () => {
    const list = await getAllTargetsAdmin()
    setTargets(list || [])
  }, [])

  const showMessage = (ok, text) => {
    if (ok) { setMessage(text); setError(null) } else { setError(text); setMessage(null) }
  }

  const filtered = useMemo(() => {
    const termo = search.trim().toLowerCase()
    return (targets || []).filter((t) => {
      if (typeFilter !== 'todos' && t.target_type !== typeFilter) return false
      if (statusFilter === 'archived') {
        if (!t.is_archived) return false
      } else if (statusFilter !== 'todos' && (t.is_archived || t.status !== statusFilter)) {
        return false
      } else if (statusFilter === 'todos' && t.is_archived) {
        return false
      }
      if (!termo) return true
      return (
        t.name_pt.toLowerCase().includes(termo) ||
        t.name_en.toLowerCase().includes(termo) ||
        t.slug.toLowerCase().includes(termo) ||
        (t.full_name_pt || '').toLowerCase().includes(termo) ||
        (t.aliases || []).some((a) => a.toLowerCase().includes(termo))
      )
    })
  }, [targets, search, typeFilter, statusFilter])

  const totalShown = filtered.length
  const totalPages = Math.max(1, Math.ceil(totalShown / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * PAGE_SIZE
  const visible = filtered.slice(start, start + PAGE_SIZE)
  const rangeEnd = Math.min(safePage * PAGE_SIZE, totalShown)

  const publicados = (targets || []).filter((t) => t.status === 'published' && !t.is_archived).length
  const rascunhos = (targets || []).filter((t) => t.status !== 'published' && !t.is_archived).length
  const arquivados = (targets || []).filter((t) => t.is_archived).length

  const run = async (fn, okText) => {
    const res = await fn()
    if (res.success) { showMessage(true, okText); refreshAll(); setPage(1) }
    else showMessage(false, res.error || 'Erro.')
  }

  return (
    <div className="admin-alvos">
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Catálogo clínico</span>
          <h1 className="admin-page-title">Alvos Moleculares</h1>
          <p className="admin-page-subtitle">
            CYP450, COX, transportadores e enzimas — o que são e como explicam as interações.
          </p>
          <p className="admin-page-facts">
            <b>{targets.length}</b> alvos · {publicados} publicados · {rascunhos} rascunhos ·{' '}
            {arquivados} arquivados
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => openPanel(null)}>
            <Plus size={16} />
            Novo alvo
          </button>
        </div>
      </div>

      {message && <div className="admin-message admin-success-message">{message}</div>}
      {error && <div className="admin-message admin-error-message">{error}</div>}

      <Sheet>
        <SheetHead title="Alvos" subtitle="Nome, tipo e aliases">
          <SheetSearch
            value={search}
            onChange={(value) => { setSearch(value); setPage(1) }}
            placeholder="Nome, slug ou alias"
            label="Pesquisar alvos moleculares"
          />
        </SheetHead>

        <SheetTabs
          label="Filtrar alvos por estado"
          value={statusFilter}
          onChange={(value) => { setStatusFilter(value); setPage(1) }}
          items={[
            { value: 'todos', label: 'Todos', count: targets.length },
            { value: 'published', label: 'Publicados', count: publicados },
            { value: 'draft', label: 'Rascunhos', count: rascunhos },
            { value: 'archived', label: 'Arquivados', count: arquivados },
          ]}
        />

        <SheetBar count={`${visible.length} de ${totalShown}`}>
          <SheetSort
            label="Tipo"
            value={typeFilter}
            onChange={(value) => { setTypeFilter(value); setPage(1) }}
            options={[
              { value: 'todos', label: 'Todos' },
              ...Object.entries(TYPE_LABELS).map(([k, v]) => ({ value: k, label: v })),
            ]}
          />
        </SheetBar>

        {visible.length === 0 ? (
          <SheetEmpty>Sem alvos com os filtros atuais.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.8fr 1fr 1fr 54px' }}>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Tipo</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((t) => {
                  const estado = estadoDoAlvo(t)
                  return (
                    <tr key={t.id}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{t.name_pt}</span>
                        <span className="admin-dt-meta">
                          {[t.full_name_pt || t.slug, (t.aliases || []).join(', ')].filter(Boolean).join(' · ')}
                        </span>
                      </td>
                      <td className="admin-dt-cell admin-dt-muted" data-label="Tipo">
                        {TYPE_LABELS[t.target_type] || t.target_type}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                      </td>
                      <td className="admin-dt-actions">
                        <button type="button" className="admin-act admin-act-primary" onClick={() => openPanel(t)}>
                          <Pencil />
                          Editar
                        </button>
                        <RowMenu>
                          {!t.is_archived ? (
                            <button type="button" onClick={() => run(() => archiveTarget(t.id), 'Arquivado.')}>
                              <Archive />
                              Arquivar
                            </button>
                          ) : (
                            isSuper && (
                              <button type="button" onClick={() => run(() => restoreTarget(t.id), 'Restaurado.')}>
                                <ArchiveRestore />
                                Restaurar
                              </button>
                            )
                          )}
                          {isSuper && (
                            <button
                              type="button"
                              className="is-danger"
                              onClick={() => {
                                if (window.confirm(`Eliminar "${t.name_pt}"?`)) run(() => deleteTarget(t.id), 'Eliminado.')
                              }}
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

        <SheetFoot count={`A mostrar ${totalShown === 0 ? 0 : start + 1}–${rangeEnd} de ${totalShown} alvos`}>
          <AdminPagination page={safePage} totalPages={totalPages} onPageChange={setPage} />
        </SheetFoot>
      </Sheet>

      {panelRendered && (
        <AlvoForm
          initialData={editing}
          panelOpen={panelOpen}
          onClose={closePanel}
          onSaved={(ok, text) => { showMessage(ok, text); if (ok) { refreshAll(); closePanel() } }}
        />
      )}
    </div>
  )
}
