'use client'

import { useMemo, useState, useCallback } from 'react'
import { Plus, Pencil, Archive, ArchiveRestore, Trash2 } from 'lucide-react'
import {
  getAllClassesAdmin,
  archiveClass,
  restoreClass,
  deleteClass,
} from '@/lib/actions/classes'
import AdminPagination from './AdminPagination'
import ClassForm from './ClassForm'
import RowMenu from './RowMenu'
import {
  Sheet,
  SheetHead,
  SheetSearch,
  SheetBar,
  SheetEmpty,
  SheetFoot,
  StatusDot,
} from './AdminTable'

const PAGE_SIZE = 25

function estadoDaClasse(c) {
  if (c.is_archived) return { tone: 'off', label: 'Arquivado' }
  if (c.status === 'published') return { tone: 'ok', label: 'Publicado' }
  if (c.status === 'draft') return { tone: 'draft', label: 'Rascunho' }
  return { tone: 'off', label: 'Sem estado' }
}

export default function ClassesAdminPage({ lang, initialClasses, currentUserRole }) {
  const [classes, setClasses] = useState(initialClasses || [])
  const [search, setSearch] = useState('')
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
    const list = await getAllClassesAdmin()
    setClasses(list || [])
  }, [])

  const showMessage = (ok, text) => {
    if (ok) { setMessage(text); setError(null) } else { setError(text); setMessage(null) }
  }

  const filtered = useMemo(() => {
    const termo = search.trim().toLowerCase()
    return (classes || []).filter((c) => {
      if (!termo) return true
      return (
        c.name_pt.toLowerCase().includes(termo) ||
        c.name_en.toLowerCase().includes(termo) ||
        c.slug.toLowerCase().includes(termo) ||
        (c.atc_prefix || '').toLowerCase().includes(termo)
      )
    })
  }, [classes, search])

  const totalShown = filtered.length
  const totalPages = Math.max(1, Math.ceil(totalShown / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * PAGE_SIZE
  const visible = filtered.slice(start, start + PAGE_SIZE)
  const rangeEnd = Math.min(safePage * PAGE_SIZE, totalShown)

  const run = async (fn, okText) => {
    const res = await fn()
    if (res.success) { showMessage(true, okText); refreshAll(); setPage(1) }
    else showMessage(false, res.error || 'Erro.')
  }

  const publicadas = (classes || []).filter((c) => c.status === 'published' && !c.is_archived).length

  return (
    <div className="admin-alvos">
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Catálogo</span>
          <h1 className="admin-page-title">Classes Terapêuticas</h1>
          <p className="admin-page-subtitle">Gerir classes de fármacos, descrições e códigos ATC.</p>
          <p className="admin-page-facts">
            <b>{classes.length}</b> classes · {publicadas} publicadas
          </p>
        </div>
        <button className="admin-btn admin-btn-primary" onClick={() => openPanel(null)}>
          <Plus size={16} />
          Nova classe
        </button>
      </div>

      {message && <div className="admin-message admin-success-message">{message}</div>}
      {error && <div className="admin-message admin-error-message">{error}</div>}

      <Sheet>
        <SheetHead title="Classes" subtitle="Agrupam os fármacos por ação terapêutica">
          <SheetSearch
            value={search}
            onChange={(value) => { setSearch(value); setPage(1) }}
            placeholder="Nome, slug ou ATC"
            label="Pesquisar classes"
          />
        </SheetHead>

        <SheetBar count={`${totalShown} ${totalShown === 1 ? 'classe' : 'classes'}`} />

        {visible.length === 0 ? (
          <SheetEmpty>Sem classes com os filtros atuais.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.6fr .9fr .9fr 1fr 54px' }}>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>ATC</th>
                  <th>Fármacos</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((c) => {
                  const estado = estadoDaClasse(c)
                  return (
                    <tr key={c.id}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{c.name_pt}</span>
                        <span className="admin-dt-meta">{c.name_en || c.slug}</span>
                      </td>
                      <td className="admin-dt-cell admin-dt-num" data-label="ATC">
                        {c.atc_prefix || '—'}
                      </td>
                      <td className="admin-dt-cell admin-dt-num" data-label="Fármacos">
                        {c.drugCount ?? 0}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                      </td>
                      <td className="admin-dt-actions">
                        <button type="button" className="admin-act admin-act-primary" onClick={() => openPanel(c)}>
                          <Pencil />
                          Editar
                        </button>
                        <RowMenu>
                          {!c.is_archived ? (
                            <button type="button" onClick={() => run(() => archiveClass(c.id), 'Arquivada.')}>
                              <Archive />
                              Arquivar
                            </button>
                          ) : (
                            isSuper && (
                              <button type="button" onClick={() => run(() => restoreClass(c.id), 'Restaurada.')}>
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
                                if (window.confirm(`Eliminar "${c.name_pt}"? Os fármacos ficarão sem classe.`)) {
                                  run(() => deleteClass(c.id), 'Eliminada.')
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

        <SheetFoot count={`A mostrar ${totalShown === 0 ? 0 : start + 1}–${rangeEnd} de ${totalShown}`}>
          <AdminPagination page={safePage} totalPages={totalPages} onPageChange={setPage} />
        </SheetFoot>
      </Sheet>

      {panelRendered && (
        <ClassForm
          initialData={editing}
          panelOpen={panelOpen}
          onClose={closePanel}
          onSaved={(ok, text) => { showMessage(ok, text); if (ok) { refreshAll(); closePanel() } }}
        />
      )}
    </div>
  )
}
