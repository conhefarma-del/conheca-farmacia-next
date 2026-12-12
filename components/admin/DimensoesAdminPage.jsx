'use client'

import { useMemo, useState, useCallback } from 'react'
import { Plus, Pencil, Archive, ArchiveRestore, Trash2 } from 'lucide-react'
import {
  archiveDrugDimension, restoreDrugDimension, deleteDrugDimension,
  getAllFoodDimensions, getAllDiseaseDimensions, getAllPregnancyDimensions,
} from '@/lib/actions/interacoes'
import AdminPagination from './AdminPagination'
import DimensionForm from './DimensionForm'
import RowMenu from '@/components/admin/RowMenu'
import {
  Sheet,
  SheetHead,
  SheetSearch,
  SheetTabs,
  SheetBar,
  SheetEmpty,
  SheetFoot,
  StatusDot,
} from '@/components/admin/AdminTable'

const SEVERITY_LABELS = {
  critical: 'Grave', moderate: 'Moderada', minor: 'Menor', none: 'Sem relevância',
}

const SEVERITY_TONE = {
  critical: 'danger', moderate: 'warning', minor: 'warning', none: 'ok',
}

const TABS = [
  { key: 'food', label: 'Alimentos & bebidas', coluna: 'Alimento' },
  { key: 'disease', label: 'Doenças', coluna: 'Condição' },
  { key: 'pregnancy', label: 'Gestação', coluna: 'Categoria' },
]

const PAGE_SIZE = 25

function estadoDaLinha(r) {
  if (r.isArchived) return { tone: 'off', label: 'Arquivado' }
  if (r.status === 'published') return { tone: 'ok', label: 'Publicado' }
  if (r.status === 'draft') return { tone: 'draft', label: 'Rascunho' }
  return { tone: 'off', label: 'Sem estado' }
}

export default function DimensoesAdminPage({ lang, initialDrugs, initialFood, initialDisease, initialPregnancy, currentUserRole }) {
  const [food, setFood] = useState(initialFood || [])
  const [disease, setDisease] = useState(initialDisease || [])
  const [pregnancy, setPregnancy] = useState(initialPregnancy || [])
  const drugs = initialDrugs || []
  const [activeTab, setActiveTab] = useState('food')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)

  const [dimPanelOpen, setDimPanelOpen] = useState(false)
  const [dimPanelRendered, setDimPanelRendered] = useState(false)
  const [editingDim, setEditingDim] = useState(null)

  const isSuper = currentUserRole === 'superadmin'

  const openDimPanel = (type, data) => {
    setEditingDim({ type, data })
    setDimPanelRendered(true)
    requestAnimationFrame(() => setDimPanelOpen(true))
  }
  const closeDimPanel = () => {
    setDimPanelOpen(false)
    setTimeout(() => setDimPanelRendered(false), 250)
  }

  const refreshAll = useCallback(async () => {
    const [f, d, p] = await Promise.all([
      getAllFoodDimensions(),
      getAllDiseaseDimensions(),
      getAllPregnancyDimensions(),
    ])
    setFood(f)
    setDisease(d)
    setPregnancy(p)
  }, [])

  const showMessage = (ok, text) => {
    if (ok) { setMessage(text); setError(null) } else { setError(text); setMessage(null) }
  }

  const rows = activeTab === 'food' ? food : activeTab === 'disease' ? disease : pregnancy
  const tabAtual = TABS.find((t) => t.key === activeTab) || TABS[0]
  const tabela = activeTab === 'food'
    ? 'drug_food_interactions'
    : activeTab === 'disease'
      ? 'drug_disease_interactions'
      : 'drug_pregnancy_info'

  const filtered = useMemo(() => {
    const termo = search.trim().toLowerCase()
    if (!termo) return rows
    return rows.filter((r) =>
      (r.drugName && r.drugName.toLowerCase().includes(termo)) ||
      (r.entity || r.condition || r.pregnancyCategory || '').toLowerCase().includes(termo)
    )
  }, [rows, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * PAGE_SIZE
  const visible = filtered.slice(start, start + PAGE_SIZE)
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filtered.length)

  const run = async (fn) => {
    const res = await fn()
    if (res.success) { await refreshAll(); setPage(1) }
    else showMessage(false, res.error || 'Erro.')
  }

  return (
    <div className="admin-dimensoes">
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Catálogo clínico</span>
          <h1 className="admin-page-title">Dimensões de interações</h1>
          <p className="admin-page-subtitle">Alimentos, doenças e gestação associados a cada fármaco.</p>
          <p className="admin-page-facts">
            <b>{food.length + disease.length + pregnancy.length}</b> registos · {food.length} alimentos ·{' '}
            {disease.length} doenças · {pregnancy.length} gestação
          </p>
        </div>
        <div className="admin-page-actions">
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={() => openDimPanel(activeTab, null)}
          >
            <Plus size={16} />
            Novo registo
          </button>
        </div>
      </div>

      {message && <div className="admin-message admin-success-message">{message}</div>}
      {error && <div className="admin-message admin-error-message">{error}</div>}

      <Sheet>
        <SheetHead title="Dimensões" subtitle={`Alimento, doença ou gestação — ${tabAtual.label.toLowerCase()}`}>
          <SheetSearch
            value={search}
            onChange={(value) => { setSearch(value); setPage(1) }}
            placeholder="Fármaco ou entidade"
            label="Pesquisar dimensões"
          />
        </SheetHead>

        <SheetTabs
          label="Escolher a dimensão"
          value={activeTab}
          onChange={(value) => { setActiveTab(value); setSearch(''); setPage(1) }}
          items={TABS.map((t) => ({
            value: t.key,
            label: t.label,
            count: t.key === 'food' ? food.length : t.key === 'disease' ? disease.length : pregnancy.length,
          }))}
        />

        <SheetBar count={`${visible.length} de ${filtered.length}`} />

        {visible.length === 0 ? (
          <SheetEmpty>Sem registos com os filtros atuais.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2fr 1.6fr 1fr 1fr 54px' }}>
              <thead>
                <tr>
                  <th>Fármaco</th>
                  <th>{tabAtual.coluna}</th>
                  <th>{activeTab === 'pregnancy' ? 'Risco' : 'Severidade'}</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const estado = estadoDaLinha(r)
                  return (
                    <tr key={r.id}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{r.drugName}</span>
                      </td>
                      <td className="admin-dt-cell" data-label={tabAtual.coluna}>
                        {activeTab === 'pregnancy'
                          ? (r.pregnancyCategory || '—')
                          : (r.entity || r.condition || '—')}
                      </td>
                      <td className="admin-dt-cell" data-label={activeTab === 'pregnancy' ? 'Risco' : 'Severidade'}>
                        {activeTab === 'pregnancy' ? (
                          r.risk || '—'
                        ) : (
                          <StatusDot tone={SEVERITY_TONE[r.severity] || 'off'}>
                            {SEVERITY_LABELS[r.severity] || r.severity || '—'}
                          </StatusDot>
                        )}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                      </td>
                      <td className="admin-dt-actions">
                        <button
                          type="button"
                          className="admin-act admin-act-primary"
                          onClick={() => openDimPanel(activeTab, { ...r, drugId: r.drugId })}
                        >
                          <Pencil />
                          Editar
                        </button>
                        <RowMenu>
                          {!r.isArchived ? (
                            <button type="button" onClick={() => run(() => archiveDrugDimension(tabela, r.id))}>
                              <Archive />
                              Arquivar
                            </button>
                          ) : (
                            isSuper && (
                              <button type="button" onClick={() => run(() => restoreDrugDimension(tabela, r.id))}>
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
                                if (window.confirm('Eliminar?')) run(() => deleteDrugDimension(tabela, r.id))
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

        <SheetFoot count={`A mostrar ${filtered.length === 0 ? 0 : start + 1}–${rangeEnd} de ${filtered.length} registos`}>
          <AdminPagination page={safePage} totalPages={totalPages} onPageChange={setPage} />
        </SheetFoot>
      </Sheet>

      {dimPanelRendered && (
        <DimensionForm
          type={editingDim.type}
          initialData={editingDim.data}
          drugs={drugs}
          panelOpen={dimPanelOpen}
          onClose={closeDimPanel}
          onSaved={(ok, text) => { showMessage(ok, text); if (ok) { refreshAll(); closeDimPanel() } }}
        />
      )}
    </div>
  )
}
