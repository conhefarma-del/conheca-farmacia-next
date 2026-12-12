'use client'

import { useState, useCallback, useEffect } from 'react'
import { Pencil, Trash2, Plus, Archive, ArchiveRestore } from 'lucide-react'
import { escapeHtml } from '@/lib/security'
import { getAllSchoolsAdmin, getAllClassesAdmin, createClass, updateClass, archiveClass, restoreClass, deleteClass } from '@/lib/actions/competition'
import RowMenu from '@/components/admin/RowMenu'
import {
  Sheet,
  SheetHead,
  SheetBar,
  SheetEmpty,
  SheetFoot,
  StatusDot,
} from '@/components/admin/AdminTable'

function estadoDaTurma(c) {
  if (c.is_archived) return { tone: 'off', label: 'Arquivado' }
  if (c.status === 'published') return { tone: 'ok', label: 'Publicado' }
  return { tone: 'draft', label: 'Rascunho' }
}

export default function CompetitionClassesAdminPage({ initialClasses = [], initialSchools = [], currentUserRole }) {
  const [classes, setClasses] = useState(initialClasses)
  const [schools] = useState(initialSchools)
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [schoolFilter, setSchoolFilter] = useState('')
  const isSuper = currentUserRole === 'superadmin'

  const refresh = useCallback(async () => {
    const list = await getAllClassesAdmin(schoolFilter || undefined)
    setClasses(list || [])
  }, [schoolFilter])

  // O refresh faz setState: em microtask, para o effect não disparar
  // renders em cascata (react-hooks/set-state-in-effect).
  useEffect(() => { queueMicrotask(refresh) }, [refresh])

  const showMessage = (ok, text) => {
    if (ok) { setMessage(text); setError(null) } else { setError(text); setMessage(null) }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const form = new FormData(e.target)
    const data = {
      name: form.get('name'),
      slug: form.get('slug') || form.get('name').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-'),
      school_id: form.get('school_id'),
      grade: form.get('grade') || '',
      status: form.get('status') || 'published',
    }
    if (!data.school_id) { showMessage(false, 'Seleciona uma escola'); return }
    const res = editing ? await updateClass(editing.id, data) : await createClass(data)
    if (res.success) { showMessage(true, editing ? 'Atualizada.' : 'Criada.'); setShowForm(false); setEditing(null); refresh() }
    else showMessage(false, res.error)
  }

  const arquivar = async (c) => {
    const r = await archiveClass(c.id)
    if (r.success) { showMessage(true, 'Arquivada.'); refresh() }
  }

  const restaurar = async (c) => {
    const r = await restoreClass(c.id)
    if (r.success) { showMessage(true, 'Restaurada.'); refresh() }
  }

  const eliminar = async (c) => {
    if (!window.confirm(`Eliminar "${c.name}"?`)) return
    const r = await deleteClass(c.id)
    if (r.success) { showMessage(true, 'Eliminada.'); refresh() }
  }

  return (
    <div>
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Competições</span>
          <h1 className="admin-page-title">Turmas</h1>
          <p className="admin-page-subtitle">Gerir turmas por escola.</p>
          <p className="admin-page-facts">
            <b>{classes.length}</b> {classes.length === 1 ? 'turma' : 'turmas'}
            {schoolFilter ? ' nesta escola' : ' em todas as escolas'}
          </p>
        </div>
        <button
          className="admin-btn admin-btn-primary"
          onClick={() => { setEditing(null); setShowForm(true) }}
        >
          <Plus size={16} />
          Nova turma
        </button>
      </div>

      {message && <div className="admin-message admin-success-message">{message}</div>}
      {error && <div className="admin-message admin-error-message">{error}</div>}

      {showForm && (
        <form onSubmit={handleSave} className="admin-card" style={{ padding: 20, marginBottom: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <div>
              <label className="admin-dim-label">Escola</label>
              <select name="school_id" className="admin-dim-input" defaultValue={editing?.school_id || ''} required>
                <option value="">Selecionar…</option>
                {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="admin-dim-label">Nome</label>
              <input name="name" className="admin-dim-input" defaultValue={editing?.name || ''} placeholder="ex: 10.ª A" required />
            </div>
            <div>
              <label className="admin-dim-label">Ano</label>
              <input name="grade" className="admin-dim-input" defaultValue={editing?.grade || ''} placeholder="ex: 10" />
            </div>
            <div>
              <label className="admin-dim-label">Slug</label>
              <input name="slug" className="admin-dim-input" defaultValue={editing?.slug || ''} />
            </div>
            <div>
              <label className="admin-dim-label">Estado</label>
              <select name="status" className="admin-dim-input" defaultValue={editing?.status || 'published'}>
                <option value="published">Publicado</option>
                <option value="draft">Rascunho</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button type="submit" className="admin-btn admin-btn-primary">Guardar</button>
            <button type="button" className="admin-btn" onClick={() => { setShowForm(false); setEditing(null) }}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      <Sheet>
        <SheetHead title="Turmas" subtitle="Cada turma pertence a uma escola" />
        <SheetBar count={`${classes.length} ${classes.length === 1 ? 'turma' : 'turmas'}`}>
          <label className="admin-sheet-sort">Escola
            <select value={schoolFilter} onChange={(e) => setSchoolFilter(e.target.value)} aria-label="Filtrar por escola">
              <option value="">Todas as escolas</option>
              {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </SheetBar>

        {classes.length === 0 ? (
          <SheetEmpty>Nenhuma turma registada.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '1.8fr 2fr .7fr 1fr 54px' }}>
              <thead>
                <tr>
                  <th>Turma</th>
                  <th>Escola</th>
                  <th>Ano</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {classes.map((c) => {
                  const estado = estadoDaTurma(c)
                  return (
                    <tr key={c.id}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{escapeHtml(c.name)}</span>
                        <span className="admin-dt-meta">{c.slug || '—'}</span>
                      </td>
                      <td className="admin-dt-cell" data-label="Escola">
                        {escapeHtml(c.school?.name || '—')}
                      </td>
                      <td className="admin-dt-cell admin-dt-num" data-label="Ano">
                        {escapeHtml(c.grade || '—')}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                      </td>
                      <td className="admin-dt-actions">
                        <button
                          type="button"
                          className="admin-act admin-act-primary"
                          onClick={() => { setEditing(c); setShowForm(true) }}
                        >
                          <Pencil />
                          Editar
                        </button>
                        <RowMenu>
                          {!c.is_archived ? (
                            <button type="button" onClick={() => arquivar(c)}>
                              <Archive />
                              Arquivar
                            </button>
                          ) : (
                            isSuper && (
                              <button type="button" onClick={() => restaurar(c)}>
                                <ArchiveRestore />
                                Restaurar
                              </button>
                            )
                          )}
                          {isSuper && (
                            <button type="button" className="is-danger" onClick={() => eliminar(c)}>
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

        <SheetFoot count={`${classes.length} ${classes.length === 1 ? 'turma' : 'turmas'}`} />
      </Sheet>
    </div>
  )
}
