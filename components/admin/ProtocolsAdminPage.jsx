'use client'

import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Pencil, Trash2, Archive, ArchiveRestore, ListChecks } from 'lucide-react'
import {
  archiveProtocol, archiveProtocolCategory, deleteProtocol,
  deleteProtocolCategory, getAllProtocolCategories, getAllClinicalProtocols, getProtocolDetail,
  restoreProtocol, restoreProtocolCategory,
} from '@/lib/actions/protocolos'
import ProtocolCategoryForm from './ProtocolCategoryForm'
import ProtocolForm from './ProtocolForm'
import ProtocolContentForm from './ProtocolContentForm'
import RowMenu from '@/components/admin/RowMenu'
import {
  Sheet,
  SheetHead,
  SheetTabs,
  SheetBar,
  SheetEmpty,
  SheetFoot,
  StatusDot,
} from '@/components/admin/AdminTable'

function estadoDe(status, isArchived) {
  if (isArchived) return { tone: 'off', label: 'Arquivado' }
  if (status === 'published') return { tone: 'ok', label: 'Publicado' }
  return { tone: 'draft', label: 'Rascunho' }
}

export default function ProtocolsAdminPage({ lang, initialCategories, initialProtocols, currentUserRole }) {
  const router = useRouter()
  const [categories, setCategories] = useState(initialCategories)
  const [protocols, setProtocols] = useState(initialProtocols)
  const [tab, setTab] = useState('protocolos')
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)

  // Painel: Categoria
  const [catPanelOpen, setCatPanelOpen] = useState(false)
  const [catPanelRendered, setCatPanelRendered] = useState(false)
  const [editingCategory, setEditingCategory] = useState(null)

  // Painel: Protocolo (base)
  const [protoPanelOpen, setProtoPanelOpen] = useState(false)
  const [protoPanelRendered, setProtoPanelRendered] = useState(false)
  const [editingProtocol, setEditingProtocol] = useState(null)

  // Painel: Conteúdo (passos + referências + quiz)
  const [contentPanelOpen, setContentPanelOpen] = useState(false)
  const [contentPanelRendered, setContentPanelRendered] = useState(false)
  const [contentProtocolId, setContentProtocolId] = useState(null)
  const [contentProtocolTitle, setContentProtocolTitle] = useState('')
  const [contentDetail, setContentDetail] = useState(null)

  const openPanel = (renderedSetter, openSetter) => {
    renderedSetter(true)
    requestAnimationFrame(() => openSetter(true))
  }
  const closePanel = (openSetter, renderedSetter) => {
    openSetter(false)
    setTimeout(() => renderedSetter(false), 250)
  }

  const showMessage = (ok, text) => {
    if (ok) { setMessage(text); setError(null) }
    else { setError(text); setMessage(null) }
  }

  const reload = useCallback(async () => {
    const [cats, protos] = await Promise.all([getAllProtocolCategories(), getAllClinicalProtocols()])
    setCategories(cats)
    setProtocols(protos)
    router.refresh()
  }, [router])

  const run = async (fn, okText) => {
    const res = await fn()
    showMessage(res.success, res.success ? okText : res.error)
    if (res.success) reload()
  }

  const openCategoryForm = (cat) => {
    setEditingCategory(cat)
    openPanel(setCatPanelRendered, setCatPanelOpen)
  }
  const openProtocolForm = (proto) => {
    setEditingProtocol(proto)
    openPanel(setProtoPanelRendered, setProtoPanelOpen)
  }
  const openContent = async (proto) => {
    const detail = await getProtocolDetail(proto.id)
    if (!detail) { showMessage(false, 'Não foi possível carregar o conteúdo.'); return }
    setContentProtocolId(detail.id)
    setContentProtocolTitle(detail.title_pt)
    setContentDetail(detail)
    openPanel(setContentPanelRendered, setContentPanelOpen)
  }

  const isSuper = currentUserRole === 'superadmin'
  const ondeArquivar = tab === 'categorias' ? 'Categoria arquivada.' : 'Protocolo arquivado.'
  const ondeRestaurar = tab === 'categorias' ? 'Categoria restaurada.' : 'Protocolo restaurado.'
  const publicado = protocols.filter((p) => p.status === 'published' && !p.is_archived).length

  return (
    <div className="admin-protocols">
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Conteúdo</span>
          <h1 className="admin-page-title">Protocolos Clínicos</h1>
          <p className="admin-page-subtitle">Categorias, protocolos e conteúdo (passos, referências e quiz).</p>
          <p className="admin-page-facts">
            <b>{protocols.length}</b> protocolos · {publicado} publicados · {categories.length} categorias
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn" onClick={() => openCategoryForm(null)}>
            <Plus size={16} />
            Nova categoria
          </button>
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => openProtocolForm(null)}>
            <Plus size={16} />
            Novo protocolo
          </button>
        </div>
      </div>

      {message && <div className="admin-message admin-success-message">{message}</div>}
      {error && <div className="admin-message admin-error-message">{error}</div>}

      <Sheet>
        <SheetHead
          title="Protocolos"
          subtitle="Cada protocolo tem passos, referências e quiz."
        />

        <SheetTabs
          label="Escolher a tabela dos protocolos"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'protocolos', label: 'Protocolos', count: protocols.length },
            { value: 'categorias', label: 'Categorias', count: categories.length },
          ]}
        />

        {/* ===== Protocolos ===== */}
        {tab === 'protocolos' && (
          <>
            <SheetBar count={`${protocols.length} ${protocols.length === 1 ? 'protocolo' : 'protocolos'}`} />
            {protocols.length === 0 ? (
              <SheetEmpty>Sem protocolos.</SheetEmpty>
            ) : (
              <div className="admin-sheet-scroll">
                <table className="admin-dt" style={{ '--dt-cols': '2.6fr 1fr .7fr .7fr 1fr 110px' }}>
                  <thead>
                    <tr>
                      <th>Título</th>
                      <th>Categoria</th>
                      <th>Passos</th>
                      <th>Ordem</th>
                      <th>Estado</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {protocols.map((p) => {
                      const estado = estadoDe(p.status, p.is_archived)
                      return (
                        <tr key={p.id}>
                          <td className="admin-dt-main">
                            <span className="admin-dt-title">{p.title_pt}</span>
                            <span className="admin-dt-meta">{p.title_en}</span>
                          </td>
                          <td className="admin-dt-cell admin-dt-muted" data-label="Categoria">
                            {p.categoryName || '—'}
                          </td>
                          <td className="admin-dt-cell admin-dt-num" data-label="Passos">
                            {p.stepCount}
                          </td>
                          <td className="admin-dt-cell admin-dt-num" data-label="Ordem">
                            {p.sort_order}
                          </td>
                          <td className="admin-dt-cell" data-label="Estado">
                            <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                          </td>
                          <td className="admin-dt-actions">
                            <button
                              type="button"
                              className="admin-act admin-act-primary"
                              onClick={() => openProtocolForm(p)}
                            >
                              <Pencil />
                              Editar
                            </button>
                            <RowMenu>
                              <button type="button" onClick={() => openContent(p)}>
                                <ListChecks />
                                Gerir conteúdo
                              </button>
                              {!p.is_archived ? (
                                <button
                                  type="button"
                                  onClick={() => run(() => archiveProtocol(p.id), ondeArquivar)}
                                >
                                  <Archive />
                                  Arquivar
                                </button>
                              ) : (
                                isSuper && (
                                  <button
                                    type="button"
                                    onClick={() => run(() => restoreProtocol(p.id), ondeRestaurar)}
                                  >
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
                                    if (window.confirm('Eliminar protocolo? (elimina passos, referências e quiz)')) run(() => deleteProtocol(p.id), 'Protocolo eliminado.')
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
          </>
        )}

        {/* ===== Categorias ===== */}
        {tab === 'categorias' && (
          <>
            <SheetBar count={`${categories.length} ${categories.length === 1 ? 'categoria' : 'categorias'}`} />
            {categories.length === 0 ? (
              <SheetEmpty>Sem categorias.</SheetEmpty>
            ) : (
              <div className="admin-sheet-scroll">
                <table className="admin-dt" style={{ '--dt-cols': '2.4fr .7fr .9fr 1fr 110px' }}>
                  <thead>
                    <tr>
                      <th>Nome</th>
                      <th>Cor</th>
                      <th>Protocolos</th>
                      <th>Estado</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((c) => {
                      const estado = estadoDe(c.status, c.is_archived)
                      return (
                        <tr key={c.id}>
                          <td className="admin-dt-main">
                            <span className="admin-dt-title">{c.name_pt}</span>
                            <span className="admin-dt-meta">{c.slug} · {c.name_en}</span>
                          </td>
                          <td className="admin-dt-cell" data-label="Cor">
                            <span
                              aria-hidden="true"
                              style={{
                                display: 'inline-block',
                                width: 14,
                                height: 14,
                                borderRadius: 4,
                                background: c.color,
                              }}
                            />
                          </td>
                          <td className="admin-dt-cell admin-dt-num" data-label="Protocolos">
                            {c.protocolCount}
                          </td>
                          <td className="admin-dt-cell" data-label="Estado">
                            <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                          </td>
                          <td className="admin-dt-actions">
                            <button
                              type="button"
                              className="admin-act admin-act-primary"
                              onClick={() => openCategoryForm(c)}
                            >
                              <Pencil />
                              Editar
                            </button>
                            <RowMenu>
                              {!c.is_archived ? (
                                <button
                                  type="button"
                                  onClick={() => run(() => archiveProtocolCategory(c.id), ondeArquivar)}
                                >
                                  <Archive />
                                  Arquivar
                                </button>
                              ) : (
                                isSuper && (
                                  <button
                                    type="button"
                                    onClick={() => run(() => restoreProtocolCategory(c.id), ondeRestaurar)}
                                  >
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
                                    if (window.confirm('Eliminar categoria? (bloqueado se tiver protocolos)')) run(() => deleteProtocolCategory(c.id), 'Categoria eliminada.')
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
          </>
        )}

        <SheetFoot
          count={
            tab === 'protocolos'
              ? `${protocols.length} ${protocols.length === 1 ? 'protocolo' : 'protocolos'}`
              : `${categories.length} ${categories.length === 1 ? 'categoria' : 'categorias'}`
          }
        />
      </Sheet>

      {catPanelRendered && (
        <ProtocolCategoryForm
          category={editingCategory}
          panelOpen={catPanelOpen}
          onClose={() => closePanel(setCatPanelOpen, setCatPanelRendered)}
          onSaved={(ok, text) => { showMessage(ok, text); if (ok) reload(); closePanel(setCatPanelOpen, setCatPanelRendered) }}
        />
      )}

      {protoPanelRendered && (
        <ProtocolForm
          protocol={editingProtocol}
          categories={categories}
          panelOpen={protoPanelOpen}
          onClose={() => closePanel(setProtoPanelOpen, setProtoPanelRendered)}
          onSaved={(ok, text) => { showMessage(ok, text); if (ok) reload(); closePanel(setProtoPanelOpen, setProtoPanelRendered) }}
        />
      )}

      {contentPanelRendered && (
        <ProtocolContentForm
          protocolId={contentProtocolId}
          protocolTitle={contentProtocolTitle}
          initialContent={contentDetail}
          panelOpen={contentPanelOpen}
          onClose={() => closePanel(setContentPanelOpen, setContentPanelRendered)}
          onSaved={(ok, text) => { showMessage(ok, text); if (ok) reload(); closePanel(setContentPanelOpen, setContentPanelRendered) }}
        />
      )}
    </div>
  )
}
