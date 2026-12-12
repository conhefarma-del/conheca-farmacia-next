'use client'

import { useMemo, useState, useCallback } from 'react'
import { RefreshCw, Pencil, Archive, ArchiveRestore, Trash2, CheckCircle2, PenLine } from 'lucide-react'
import {
  getAllDrugTargetRolesAdmin,
  updateDrugTargetRole,
  archiveDrugTargetRole,
  restoreDrugTargetRole,
  deleteDrugTargetRole,
  rederiveDrugTargetRoles,
} from '@/lib/actions/alvos'
import AdminPagination from './AdminPagination'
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

const ROLE_LABELS = {
  substrate: 'Substrato',
  inhibitor: 'Inibidor',
  inducer: 'Indutor',
}

const ROLE_TONE = {
  substrate: 'ok',
  inhibitor: 'warning',
  inducer: 'draft',
}

const PAGE_SIZE = 25

function estadoDaLigacao(r) {
  if (r.is_archived) return { tone: 'off', label: 'Arquivada' }
  if (r.status === 'published') return { tone: 'ok', label: 'Publicada' }
  return { tone: 'draft', label: 'Rascunho' }
}

/**
 * Ligações Fármaco ↔ Alvo.
 * A tabela segue o padrão único; a re-derivação do parse fica num bloco
 * próprio por baixo, porque é uma ferramenta e não uma linha.
 */
export default function DrugTargetRolesAdminPage({
  lang,
  initialRoles,
  initialDrugs,
  currentUserRole,
  initialCounts,
}) {
  const [roles, setRoles] = useState(initialRoles || [])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('todos')
  const [statusFilter, setStatusFilter] = useState('todos')
  const [page, setPage] = useState(1)
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)
  const isSuper = currentUserRole === 'superadmin'

  const [editingId, setEditingId] = useState(null)
  const [sourceDraft, setSourceDraft] = useState('')
  const [rederiveBusy, setRederiveBusy] = useState(false)
  const [rederiveResult, setRederiveResult] = useState(null)

  const refreshAll = useCallback(async () => {
    const list = await getAllDrugTargetRolesAdmin()
    setRoles(list || [])
  }, [])

  const showMessage = (ok, text) => {
    if (ok) { setMessage(text); setError(null) } else { setError(text); setMessage(null) }
  }

  const run = async (fn, okText) => {
    const res = await fn()
    if (res.success) { showMessage(true, okText); refreshAll(); setPage(1) }
    else showMessage(false, res.error || 'Erro.')
  }

  const filtered = useMemo(() => {
    const termo = search.trim().toLowerCase()
    return (roles || []).filter((r) => {
      if (roleFilter !== 'todos' && r.role !== roleFilter) return false
      if (statusFilter === 'arquivadas' && !r.is_archived) return false
      if (statusFilter === 'ativas' && r.is_archived) return false
      if (!termo) return true
      return (
        (r.drug?.name || '').toLowerCase().includes(termo) ||
        (r.drug?.slug || '').toLowerCase().includes(termo) ||
        (r.target?.name || '').toLowerCase().includes(termo) ||
        (r.target?.slug || '').toLowerCase().includes(termo)
      )
    })
  }, [roles, search, roleFilter, statusFilter])

  const totalShown = filtered.length
  const totalPages = Math.max(1, Math.ceil(totalShown / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * PAGE_SIZE
  const visible = filtered.slice(start, start + PAGE_SIZE)
  const rangeEnd = Math.min(safePage * PAGE_SIZE, totalShown)

  const startEdit = (r) => {
    setEditingId(r.id)
    setSourceDraft(r.source_pt || '')
  }
  const saveSource = async (r) => {
    const res = await updateDrugTargetRole(r.id, { source_pt: sourceDraft })
    if (res.success) showMessage(true, 'Fonte atualizada.')
    else showMessage(false, res.error || 'Erro.')
    setEditingId(null)
    refreshAll()
  }

  const counts = initialCounts || {}
  const ativas = (roles || []).filter((r) => !r.is_archived).length
  const arquivadasCount = (roles || []).filter((r) => r.is_archived).length

  const runRederive = async () => {
    setRederiveBusy(true)
    setRederiveResult(null)
    const res = await rederiveDrugTargetRoles()
    setRederiveBusy(false)
    if (res.success) {
      setRederiveResult(res)
      showMessage(true, `Re-derivação concluída: ${res.total} linhas derivadas, ${res.novos.length} novas.`)
    } else {
      showMessage(false, res.error || 'Erro ao re-derivar.')
    }
  }

  return (
    <div className="admin-alvos">
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Catálogo clínico</span>
          <h1 className="admin-page-title">Ligações Fármaco ↔ Alvo</h1>
          <p className="admin-page-subtitle">
            Papéis (substrato, inibidor, indutor) de cada fármaco nos alvos moleculares.
          </p>
          <p className="admin-page-facts">
            <b>{roles.length}</b> ligações · {ativas} ativas · {arquivadasCount} arquivadas
          </p>
        </div>
      </div>

      {message && <div className="admin-message admin-success-message">{message}</div>}
      {error && <div className="admin-message admin-error-message">{error}</div>}

      <Sheet>
        <SheetHead title="Ligações" subtitle="Fármaco, alvo e fonte">
          <SheetSearch
            value={search}
            onChange={(value) => { setSearch(value); setPage(1) }}
            placeholder="Fármaco ou alvo"
            label="Pesquisar ligações fármaco-alvo"
          />
        </SheetHead>

        <SheetTabs
          label="Filtrar ligações por estado"
          value={statusFilter}
          onChange={(value) => { setStatusFilter(value); setPage(1) }}
          items={[
            { value: 'todos', label: 'Todas', count: roles.length },
            { value: 'ativas', label: 'Ativas', count: ativas },
            { value: 'arquivadas', label: 'Arquivadas', count: arquivadasCount },
          ]}
        />

        <SheetBar count={`${visible.length} de ${totalShown}`}>
          <SheetSort
            label="Papel"
            value={roleFilter}
            onChange={(value) => { setRoleFilter(value); setPage(1) }}
            options={[
              { value: 'todos', label: 'Todos' },
              ...Object.entries(ROLE_LABELS).map(([k, v]) => ({ value: k, label: v })),
            ]}
          />
        </SheetBar>

        {visible.length === 0 ? (
          <SheetEmpty>Sem ligações com os filtros atuais.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '1.9fr 1fr 1.7fr 1fr 118px' }}>
              <thead>
                <tr>
                  <th>Ligação</th>
                  <th>Papel</th>
                  <th>Fonte</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const estado = estadoDaLigacao(r)
                  return (
                    <tr key={r.id}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{r.drug?.name || '—'}</span>
                        <span className="admin-dt-meta">{r.target?.name || '—'}</span>
                      </td>
                      <td className="admin-dt-cell" data-label="Papel">
                        <StatusDot tone={ROLE_TONE[r.role] || 'off'}>
                          {ROLE_LABELS[r.role] || r.role}
                        </StatusDot>
                      </td>
                      <td className="admin-dt-cell" data-label="Fonte">
                        {editingId === r.id ? (
                          <div style={{ display: 'grid', gap: 6 }}>
                            <input
                              className="admin-dim-input"
                              value={sourceDraft}
                              onChange={(e) => setSourceDraft(e.target.value)}
                              aria-label="Fonte"
                            />
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button type="button" className="admin-act admin-act-primary" onClick={() => saveSource(r)}>
                                Guardar
                              </button>
                              <button type="button" className="admin-act" onClick={() => setEditingId(null)}>
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <span className="admin-dt-muted" style={{ display: 'block', maxWidth: 320 }}>
                            {r.source_pt || '—'}
                          </span>
                        )}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                      </td>
                      <td className="admin-dt-actions">
                        <button type="button" className="admin-act admin-act-primary" onClick={() => startEdit(r)}>
                          <Pencil />
                          Fonte
                        </button>
                        <RowMenu>
                          {!r.is_archived ? (
                            <>
                              <button
                                type="button"
                                onClick={() => run(
                                  () => updateDrugTargetRole(r.id, { status: r.status === 'published' ? 'draft' : 'published' }),
                                  'Estado alternado.'
                                )}
                              >
                                {r.status === 'published' ? <PenLine /> : <CheckCircle2 />}
                                {r.status === 'published' ? 'Pôr em rascunho' : 'Publicar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => run(() => archiveDrugTargetRole(r.id), 'Ligação removida da página.')}
                              >
                                <Archive />
                                Remover
                              </button>
                            </>
                          ) : (
                            <button type="button" onClick={() => run(() => restoreDrugTargetRole(r.id), 'Restaurada.')}>
                              <ArchiveRestore />
                              Restaurar
                            </button>
                          )}
                          {isSuper && (
                            <button
                              type="button"
                              className="is-danger"
                              onClick={() => {
                                if (window.confirm(`Eliminar esta ligação (${r.drug?.name} × ${r.target?.name})?`)) {
                                  run(() => deleteDrugTargetRole(r.id), 'Eliminada.')
                                }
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

        <SheetFoot count={`A mostrar ${totalShown === 0 ? 0 : start + 1}–${rangeEnd} de ${totalShown} ligações`}>
          <AdminPagination page={safePage} totalPages={totalPages} onPageChange={setPage} />
        </SheetFoot>
      </Sheet>

      {/* Ferramenta: voltar a correr o parse dos textos dos alvos */}
      <div className="admin-dashboard-card" style={{ marginTop: 24 }}>
        <h3 style={{ marginBottom: 6 }}>Re-derivar do parse</h3>
        <p style={{ fontSize: 13, color: 'var(--admin-text-muted)', marginBottom: 12 }}>
          Volta a correr o motor de derivação contra os textos atuais dos alvos e mostra os candidatos
          <strong> novos</strong>. Não grava nada.
          {counts?.total ? ` ${counts.total} ligações na tabela.` : ''}
        </p>
        <button type="button" className="admin-btn admin-btn-primary" onClick={runRederive} disabled={rederiveBusy}>
          <RefreshCw size={14} />
          {rederiveBusy ? 'A derivar…' : 'Re-derivar do parse'}
        </button>
        {rederiveResult?.novos?.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <p className="admin-sheet-count">{rederiveResult.novos.length} candidato(s) novo(s):</p>
            <ul style={{ margin: '8px 0 0 18px', fontSize: 13 }}>
              {rederiveResult.novos.slice(0, 25).map((n, i) => (
                <li key={i}>
                  {n.drug} × {n.target} — <strong>{ROLE_LABELS[n.role] || n.role}</strong>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
