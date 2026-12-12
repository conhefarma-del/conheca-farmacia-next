'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Save, X, Pencil, Trash2 } from 'lucide-react'
import { escapeHtml } from '@/lib/security'
import {
  createInterviewCategory,
  updateInterviewCategory,
  deleteInterviewCategory,
} from '@/lib/actions/content'
import ConfirmModal from '@/components/admin/ConfirmModal'
import RowMenu from '@/components/admin/RowMenu'
import {
  Sheet,
  SheetHead,
  SheetBar,
  SheetEmpty,
  SheetFoot,
} from '@/components/admin/AdminTable'

function generateSlug(name) {
  return (name || '')
    .toLowerCase()
    .replace(/[àáâäãå]/g, 'a').replace(/[èéêë]/g, 'e')
    .replace(/[ìíîï]/g, 'i').replace(/[òóôöõ]/g, 'o')
    .replace(/[ùúûü]/g, 'u').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

const EMPTY = { name: '', slug: '', color: '#0a844f', sort_order: 0 }

/**
 * InterviewCategoriesAdminPage — CRUD das categorias de entrevistas.
 * Uma caixa: formulário de adição em cima, tabela em baixo, edição na linha.
 * Eliminar só para superadmin e bloqueado quando a categoria tem entrevistas.
 */
export default function InterviewCategoriesAdminPage({ categories = [], currentUserRole }) {
  const router = useRouter()
  const [newCat, setNewCat] = useState({ ...EMPTY })
  const [editId, setEditId] = useState(null)
  const [editCat, setEditCat] = useState({ ...EMPTY })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [slugEdited, setSlugEdited] = useState(false)

  const handleNewName = (value) => {
    setNewCat((prev) => ({ ...prev, name: value, slug: slugEdited ? prev.slug : generateSlug(value) }))
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const result = await createInterviewCategory(newCat)
      if (result.success) {
        setNewCat({ ...EMPTY })
        setSlugEdited(false)
        router.refresh()
      } else {
        setError(result.error)
      }
    } catch {
      setError('Erro ao criar categoria.')
    } finally {
      setSaving(false)
    }
  }

  const startEdit = (cat) => {
    setEditId(cat.id)
    setEditCat({ name: cat.name, slug: cat.slug, color: cat.color, sort_order: cat.sort_order })
    setError('')
  }

  const handleUpdate = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const result = await updateInterviewCategory(editId, editCat)
      if (result.success) {
        setEditId(null)
        router.refresh()
      } else {
        setError(result.error)
      }
    } catch {
      setError('Erro ao atualizar categoria.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Taxonomias</span>
          <h1 className="admin-page-title">Categorias de Entrevistas</h1>
          <p className="admin-page-subtitle">Nome, cor e ordem das categorias das entrevistas.</p>
          <p className="admin-page-facts"><b>{categories.length}</b> categorias</p>
        </div>
      </div>

      <Sheet>
        <SheetHead title="Categorias" subtitle="A cor aparece nas fichas do site" />

        {/* Formulário de adição, dentro da mesma caixa */}
        <form
          onSubmit={handleCreate}
          style={{ display: 'grid', gridTemplateColumns: '1.4fr 1.4fr 110px 90px auto', gap: 10, alignItems: 'end', padding: '14px 0', borderBottom: '1px solid var(--admin-divider)' }}
        >
          <label className="admin-form-group">
            <span>Nome</span>
            <input type="text" value={newCat.name} required onChange={(e) => handleNewName(e.target.value)} className="admin-input" placeholder="Farmacologia Clínica" />
          </label>
          <label className="admin-form-group">
            <span>Slug</span>
            <input
              type="text"
              value={newCat.slug}
              required
              onChange={(e) => { setNewCat((prev) => ({ ...prev, slug: e.target.value })); setSlugEdited(true) }}
              className="admin-input"
              placeholder="farmacologia-clinica"
            />
          </label>
          <label className="admin-form-group">
            <span>Cor</span>
            <input type="text" value={newCat.color} required onChange={(e) => setNewCat((prev) => ({ ...prev, color: e.target.value }))} className="admin-input" placeholder="#0a844f" />
          </label>
          <label className="admin-form-group">
            <span>Ordem</span>
            <input
              type="number"
              value={newCat.sort_order}
              onChange={(e) => setNewCat((prev) => ({ ...prev, sort_order: parseInt(e.target.value, 10) || 0 }))}
              className="admin-input"
            />
          </label>
          <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
            <Plus size={16} />
            {saving ? 'A guardar…' : 'Adicionar'}
          </button>
        </form>

        {error && <div className="admin-form-error">{error}</div>}

        <SheetBar count={`${categories.length} ${categories.length === 1 ? 'categoria' : 'categorias'}`} />

        {categories.length === 0 ? (
          <SheetEmpty>Nenhuma categoria criada.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.4fr 1fr .7fr 54px' }}>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Cor</th>
                  <th>Ordem</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) =>
                  editId === cat.id ? (
                    <tr key={cat.id}>
                      <td colSpan={4} style={{ gridColumn: '1 / -1' }}>
                        <form
                          onSubmit={handleUpdate}
                          style={{ display: 'grid', gridTemplateColumns: '1.4fr 1.4fr 110px 90px auto', gap: 10, alignItems: 'end' }}
                        >
                          <label className="admin-form-group">
                            <span>Nome</span>
                            <input type="text" value={editCat.name} required onChange={(e) => setEditCat((prev) => ({ ...prev, name: e.target.value }))} className="admin-input" />
                          </label>
                          <label className="admin-form-group">
                            <span>Slug</span>
                            <input type="text" value={editCat.slug} onChange={(e) => setEditCat((prev) => ({ ...prev, slug: e.target.value }))} className="admin-input" />
                          </label>
                          <label className="admin-form-group">
                            <span>Cor</span>
                            <input type="text" value={editCat.color} onChange={(e) => setEditCat((prev) => ({ ...prev, color: e.target.value }))} className="admin-input" />
                          </label>
                          <label className="admin-form-group">
                            <span>Ordem</span>
                            <input
                              type="number"
                              value={editCat.sort_order}
                              onChange={(e) => setEditCat((prev) => ({ ...prev, sort_order: parseInt(e.target.value, 10) || 0 }))}
                              className="admin-input"
                            />
                          </label>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="submit" className="admin-btn admin-btn-primary" disabled={saving} aria-label="Guardar">
                              <Save size={14} />
                            </button>
                            <button type="button" className="admin-btn" onClick={() => setEditId(null)} aria-label="Cancelar">
                              <X size={14} />
                            </button>
                          </div>
                        </form>
                      </td>
                    </tr>
                  ) : (
                    <tr key={cat.id}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{escapeHtml(cat.name)}</span>
                        <span className="admin-dt-meta">{escapeHtml(cat.slug)}</span>
                      </td>
                      <td className="admin-dt-cell" data-label="Cor">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ width: 14, height: 14, borderRadius: 4, background: cat.color, display: 'inline-block' }} />
                          {escapeHtml(cat.color)}
                        </span>
                      </td>
                      <td className="admin-dt-cell admin-dt-num" data-label="Ordem">
                        {cat.sort_order}
                      </td>
                      <td className="admin-dt-actions">
                        <button type="button" className="admin-act admin-act-primary" onClick={() => startEdit(cat)}>
                          <Pencil />
                          Editar
                        </button>
                        {currentUserRole === 'superadmin' && (
                          <RowMenu>
                            <button type="button" className="is-danger" onClick={() => setConfirmDelete(cat)}>
                              <Trash2 />
                              Eliminar
                            </button>
                          </RowMenu>
                        )}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}

        <SheetFoot count={`${categories.length} ${categories.length === 1 ? 'categoria' : 'categorias'}`} />
      </Sheet>

      <ConfirmModal
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (!confirmDelete) return
          setSaving(true)
          try {
            const result = await deleteInterviewCategory(confirmDelete.id)
            if (!result.success) alert(result.error)
            else router.refresh()
          } catch {
            alert('Erro ao eliminar categoria.')
          } finally {
            setSaving(false)
            setConfirmDelete(null)
          }
        }}
        title="Eliminar categoria?"
        message={`"${confirmDelete?.name}" será removida. Categorias com entrevistas associadas não podem ser eliminadas.`}
        confirmLabel="Eliminar"
        variant="danger"
        loading={saving}
      />
    </>
  )
}
