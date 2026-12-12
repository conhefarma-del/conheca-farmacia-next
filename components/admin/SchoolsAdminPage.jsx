'use client'

import { useMemo, useState, useCallback } from 'react'
import { Pencil, Trash2, Plus, Archive, ArchiveRestore } from 'lucide-react'
import { escapeHtml } from '@/lib/security'
import { getAllSchoolsAdmin, createSchool, updateSchool, archiveSchool, restoreSchool, deleteSchool } from '@/lib/actions/competition'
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

function estadoDaEscola(s) {
  if (s.is_archived) return { tone: 'off', label: 'Arquivada' }
  if (s.status === 'published') return { tone: 'ok', label: 'Publicada' }
  return { tone: 'draft', label: 'Rascunho' }
}

export default function SchoolsAdminPage({ initialSchools = [], currentUserRole }) {
  const [schools, setSchools] = useState(initialSchools)
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const isSuper = currentUserRole === 'superadmin'

  const refresh = useCallback(async () => {
    const list = await getAllSchoolsAdmin()
    setSchools(list || [])
  }, [])

  const showMessage = (ok, text) => {
    if (ok) { setMessage(text); setError(null) } else { setError(text); setMessage(null) }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const form = new FormData(e.target)
    const data = {
      name: form.get('name'),
      slug: form.get('slug') || form.get('name').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-'),
      location: form.get('location') || '',
      status: form.get('status') || 'published',
    }
    const res = editing ? await updateSchool(editing.id, data) : await createSchool(data)
    if (res.success) { showMessage(true, editing ? 'Escola atualizada.' : 'Escola criada.'); setShowForm(false); setEditing(null); refresh() }
    else showMessage(false, res.error)
  }

  const handleArchive = async (id) => {
    const res = await archiveSchool(id)
    if (res.success) { showMessage(true, 'Arquivada.'); refresh() } else showMessage(false, res.error)
  }

  const handleRestore = async (id) => {
    const res = await restoreSchool(id)
    if (res.success) { showMessage(true, 'Restaurada.'); refresh() } else showMessage(false, res.error)
  }

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Eliminar "${name}"? As turmas associadas serão removidas.`)) return
    const res = await deleteSchool(id)
    if (res.success) { showMessage(true, 'Eliminada.'); refresh() } else showMessage(false, res.error)
  }

  const filtered = useMemo(() => {
    const termo = search.trim().toLowerCase()
    return (schools || []).filter((s) => {
      if (statusFilter === 'arquivadas' && !s.is_archived) return false
      if (statusFilter === 'publicadas' && (s.is_archived || s.status !== 'published')) return false
      if (statusFilter === 'rascunhos' && (s.is_archived || s.status === 'published')) return false
      if (statusFilter === 'todas' && s.is_archived) return false
      if (!termo) return true
      return (
        (s.name || '').toLowerCase().includes(termo) ||
        (s.slug || '').toLowerCase().includes(termo) ||
        (s.location || '').toLowerCase().includes(termo)
      )
    })
  }, [schools, search, statusFilter])

  const publicadas = (schools || []).filter((s) => s.status === 'published' && !s.is_archived).length
  const rascunhos = (schools || []).filter((s) => s.status !== 'published' && !s.is_archived).length
  const arquivadas = (schools || []).filter((s) => s.is_archived).length

  return (
    <div>
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Competições</span>
          <h1 className="admin-page-title">Escolas</h1>
          <p className="admin-page-subtitle">Escolas que participam nas competições.</p>
          <p className="admin-page-facts">
            <b>{schools.length}</b> escolas · {publicadas} publicadas · {rascunhos} rascunhos ·{' '}
            {arquivadas} arquivadas
          </p>
        </div>
        <div className="admin-page-actions">
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={() => { setEditing(null); setShowForm(true) }}
          >
            <Plus size={16} />
            Nova escola
          </button>
        </div>
      </div>

      {message && <div className="admin-message admin-success-message">{message}</div>}
      {error && <div className="admin-message admin-error-message">{error}</div>}

      <Sheet>
        <SheetHead title="Escolas" subtitle="Nome, localização e estado">
          <SheetSearch
            value={search}
            onChange={setSearch}
            placeholder="Nome, slug ou localização"
            label="Pesquisar escolas"
          />
        </SheetHead>

        <SheetTabs
          label="Filtrar escolas por estado"
          value={statusFilter}
          onChange={setStatusFilter}
          items={[
            { value: 'todas', label: 'Todas', count: schools.length },
            { value: 'publicadas', label: 'Publicadas', count: publicadas },
            { value: 'rascunhos', label: 'Rascunhos', count: rascunhos },
            { value: 'arquivadas', label: 'Arquivadas', count: arquivadas },
          ]}
        />

        {showForm && (
          <form
            onSubmit={handleSave}
            style={{ display: 'grid', gridTemplateColumns: '1.4fr 1.4fr 1.4fr 1fr auto', gap: 10, alignItems: 'end', padding: '14px 0', borderBottom: '1px solid var(--admin-divider)' }}
          >
            <label className="admin-form-group">
              <span>Nome</span>
              <input name="name" className="admin-input" defaultValue={editing?.name || ''} required />
            </label>
            <label className="admin-form-group">
              <span>Slug</span>
              <input name="slug" className="admin-input" defaultValue={editing?.slug || ''} />
            </label>
            <label className="admin-form-group">
              <span>Localização</span>
              <input name="location" className="admin-input" defaultValue={editing?.location || ''} />
            </label>
            <label className="admin-form-group">
              <span>Estado</span>
              <select name="status" className="admin-input" defaultValue={editing?.status || 'published'}>
                <option value="published">Publicado</option>
                <option value="draft">Rascunho</option>
              </select>
            </label>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="submit" className="admin-btn admin-btn-primary">Guardar</button>
              <button type="button" className="admin-btn" onClick={() => { setShowForm(false); setEditing(null) }}>Cancelar</button>
            </div>
          </form>
        )}

        <SheetBar count={`${filtered.length} de ${schools.length}`} />

        {filtered.length === 0 ? (
          <SheetEmpty>Nenhuma escola encontrada.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.4fr 1.4fr 1fr 54px' }}>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Localização</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
                  const estado = estadoDaEscola(s)
                  return (
                    <tr key={s.id}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{escapeHtml(s.name)}</span>
                        <span className="admin-dt-meta">{s.slug}</span>
                      </td>
                      <td className="admin-dt-cell admin-dt-muted" data-label="Localização">
                        {escapeHtml(s.location || '—')}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                      </td>
                      <td className="admin-dt-actions">
                        <button
                          type="button"
                          className="admin-act admin-act-primary"
                          onClick={() => { setEditing(s); setShowForm(true) }}
                        >
                          <Pencil />
                          Editar
                        </button>
                        <RowMenu>
                          {!s.is_archived ? (
                            <button type="button" onClick={() => handleArchive(s.id)}>
                              <Archive />
                              Arquivar
                            </button>
                          ) : (
                            isSuper && (
                              <button type="button" onClick={() => handleRestore(s.id)}>
                                <ArchiveRestore />
                                Restaurar
                              </button>
                            )
                          )}
                          {isSuper && (
                            <button type="button" className="is-danger" onClick={() => handleDelete(s.id, s.name)}>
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

        <SheetFoot count={`${filtered.length} ${filtered.length === 1 ? 'escola' : 'escolas'}`} />
      </Sheet>
    </div>
  )
}
