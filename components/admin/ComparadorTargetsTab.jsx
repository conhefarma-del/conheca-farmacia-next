'use client'

import { useMemo, useState } from 'react'
import { Plus, Pencil, Archive, ArchiveRestore, Trash2, X, Save } from 'lucide-react'
import {
  createComparisonGroup,
  updateComparisonGroup,
  archiveComparisonGroup,
  restoreComparisonGroup,
  deleteComparisonGroup,
  createComparisonTarget,
  updateComparisonTarget,
  archiveComparisonTarget,
  restoreComparisonTarget,
  deleteComparisonTarget,
} from '@/lib/actions/comparador'

const KIND_LABELS = { bacteria: 'Bactérias', chronic: 'Crónicas', class: 'Classe terapêutica' }
const STATUS_LABELS = { draft: 'Rascunho', published: 'Publicado' }

function slugify(str) {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function GroupForm({ initial, onClose, onDone }) {
  const isNew = !initial?.id
  const [namePt, setNamePt] = useState(initial?.name_pt || '')
  const [nameEn, setNameEn] = useState(initial?.name_en || '')
  const [slug, setSlug] = useState(initial?.slug || '')
  const [kind, setKind] = useState(initial?.kind || 'bacteria')
  const [scopeClass, setScopeClass] = useState(initial?.scope_class || '')
  const [sortOrder, setSortOrder] = useState(initial?.sort_order ?? 0)
  const [status, setStatus] = useState(initial?.status || 'draft')
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!namePt.trim() || !nameEn.trim()) return setError('Nome PT e EN são obrigatórios.')
    if (!slug.trim()) return setError('Slug é obrigatório.')
    setSaving(true)
    setError(null)
    const payload = {
      slug: slug.trim(),
      name_pt: namePt.trim(),
      name_en: nameEn.trim(),
      kind,
      scope_class: scopeClass.trim(),
      sort_order: parseInt(sortOrder, 10) || 0,
      status,
    }
    const res = isNew ? await createComparisonGroup(payload) : await updateComparisonGroup(initial.id, payload)
    setSaving(false)
    if (res.success) onDone(isNew ? 'Grupo criado.' : 'Grupo atualizado.')
    else setError(res.error || 'Erro ao guardar.')
  }

  return (
    <div className="cmp-drawer">
      <div className="cmp-drawer-head">
        <h3>{isNew ? 'Novo grupo' : 'Editar grupo'}</h3>
        <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose} aria-label="Fechar">
          <X size={16} />
        </button>
      </div>
      <div className="cmp-drawer-body">
        {error && <div className="cmp-error">{error}</div>}
        <label>Nome (PT)</label>
        <input
          type="text"
          value={namePt}
          onChange={(e) => {
            setNamePt(e.target.value)
            if (isNew) setSlug(slugify(e.target.value))
          }}
        />
        <label>Nome (EN)</label>
        <input type="text" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        <label>Slug</label>
        <input type="text" value={slug} onChange={(e) => setSlug(e.target.value)} />
        <label>Tipo</label>
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.entries(KIND_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <label>Classe terapêutica sugerida (opcional)</label>
        <input type="text" value={scopeClass} onChange={(e) => setScopeClass(e.target.value)} placeholder="ex: Antibacterianos" />
        <label>Ordem</label>
        <input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
        <label>Estado</label>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="draft">Rascunho</option>
          <option value="published">Publicado</option>
        </select>
      </div>
      <div className="cmp-drawer-foot">
        <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose}>Cancelar</button>
        <button type="button" className="admin-btn admin-btn-primary" onClick={save} disabled={saving}>
          <Save size={14} /> {saving ? 'A guardar…' : 'Guardar'}
        </button>
      </div>
    </div>
  )
}

function TargetForm({ initial, groups, defaultGroupId, onClose, onDone }) {
  const isNew = !initial?.id
  const [groupId, setGroupId] = useState(initial?.group_id || defaultGroupId || groups[0]?.id || '')
  const [namePt, setNamePt] = useState(initial?.name_pt || '')
  const [nameEn, setNameEn] = useState(initial?.name_en || '')
  const [slug, setSlug] = useState(initial?.slug || '')
  const [notePt, setNotePt] = useState(initial?.note_pt || '')
  const [noteEn, setNoteEn] = useState(initial?.note_en || '')
  const [sortOrder, setSortOrder] = useState(initial?.sort_order ?? 0)
  const [secondReview, setSecondReview] = useState(initial ? Boolean(initial.requires_second_review) : true)
  const [status, setStatus] = useState(initial?.status || 'draft')
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!groupId) return setError('Escolha um grupo.')
    if (!namePt.trim() || !nameEn.trim()) return setError('Nome PT e EN são obrigatórios.')
    if (!slug.trim()) return setError('Slug é obrigatório.')
    setSaving(true)
    setError(null)
    const payload = {
      group_id: groupId,
      slug: slug.trim(),
      name_pt: namePt.trim(),
      name_en: nameEn.trim(),
      note_pt: notePt.trim(),
      note_en: noteEn.trim(),
      sort_order: parseInt(sortOrder, 10) || 0,
      requires_second_review: secondReview,
      status,
    }
    const res = isNew ? await createComparisonTarget(payload) : await updateComparisonTarget(initial.id, payload)
    setSaving(false)
    if (res.success) onDone(isNew ? 'Alvo criado.' : 'Alvo atualizado.')
    else setError(res.error || 'Erro ao guardar.')
  }

  return (
    <div className="cmp-drawer">
      <div className="cmp-drawer-head">
        <h3>{isNew ? 'Novo alvo' : 'Editar alvo'}</h3>
        <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose} aria-label="Fechar">
          <X size={16} />
        </button>
      </div>
      <div className="cmp-drawer-body">
        {error && <div className="cmp-error">{error}</div>}
        <label>Grupo</label>
        <select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          {groups.filter((g) => !g.is_archived).map((g) => (
            <option key={g.id} value={g.id}>{g.name_pt}</option>
          ))}
        </select>
        <label>Nome (PT)</label>
        <input
          type="text"
          value={namePt}
          onChange={(e) => {
            setNamePt(e.target.value)
            if (isNew) setSlug(slugify(e.target.value))
          }}
        />
        <label>Nome (EN)</label>
        <input type="text" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        <label>Slug</label>
        <input type="text" value={slug} onChange={(e) => setSlug(e.target.value)} />
        <label>Nota (PT)</label>
        <input type="text" value={notePt} onChange={(e) => setNotePt(e.target.value)} />
        <label>Nota (EN)</label>
        <input type="text" value={noteEn} onChange={(e) => setNoteEn(e.target.value)} />
        <label>Ordem</label>
        <input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
        <label>Estado</label>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="draft">Rascunho</option>
          <option value="published">Publicado</option>
        </select>
        <label className="cmp-check">
          <input type="checkbox" checked={secondReview} onChange={(e) => setSecondReview(e.target.checked)} />
          Exige revisão por pessoa diferente do autor
        </label>
      </div>
      <div className="cmp-drawer-foot">
        <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose}>Cancelar</button>
        <button type="button" className="admin-btn admin-btn-primary" onClick={save} disabled={saving}>
          <Save size={14} /> {saving ? 'A guardar…' : 'Guardar'}
        </button>
      </div>
    </div>
  )
}

export default function ComparadorTargetsTab({ data, refresh, notify, isSuper }) {
  const [showArchived, setShowArchived] = useState(false)
  const [groupForm, setGroupForm] = useState(undefined) // undefined = fechado; null = novo; objeto = editar
  const [targetForm, setTargetForm] = useState(undefined)

  const groups = data.groups || []
  const targets = data.targets || []

  const visibleGroups = useMemo(
    () => groups.filter((g) => (showArchived ? true : !g.is_archived)).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
    [groups, showArchived]
  )

  const run = async (fn, okText) => {
    const res = await fn()
    if (res?.success) {
      notify(true, okText)
      await refresh()
    } else {
      notify(false, res?.error || 'Erro.')
    }
  }

  const doneForm = async (text) => {
    setGroupForm(undefined)
    setTargetForm(undefined)
    notify(true, text)
    await refresh()
  }

  return (
    <div>
      <div className="cmp-row-between" style={{ marginBottom: 12 }}>
        <label className="cmp-check" style={{ marginTop: 0 }}>
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Mostrar arquivados
        </label>
        <button type="button" className="admin-btn admin-btn-primary" onClick={() => setGroupForm(null)}>
          <Plus size={16} /> Novo grupo
        </button>
      </div>

      {visibleGroups.length === 0 && (
        <div className="cmp-card cmp-muted">Sem grupos. Crie o primeiro grupo.</div>
      )}

      {visibleGroups.map((g) => {
        const groupTargets = targets
          .filter((t) => t.group_id === g.id && (showArchived ? true : !t.is_archived))
          .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
        return (
          <div className="cmp-card" key={g.id}>
            <div className="cmp-row-between">
              <div>
                <strong>{g.name_pt}</strong>{' '}
                <span className="cmp-muted">· {g.name_en} · {KIND_LABELS[g.kind] || g.kind}{g.scope_class ? ` · ${g.scope_class}` : ''}</span>{' '}
                <span className={`cmp-badge ${g.is_archived ? 'archived' : g.status}`}>
                  {g.is_archived ? 'Arquivado' : STATUS_LABELS[g.status]}
                </span>
              </div>
              <div className="cmp-row">
                <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setTargetForm({ groupId: g.id })}>
                  <Plus size={14} /> Alvo
                </button>
                <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setGroupForm(g)}>
                  <Pencil size={14} /> Editar
                </button>
                {!g.is_archived ? (
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    onClick={() => run(() => archiveComparisonGroup(g.id), 'Grupo arquivado.')}
                  >
                    <Archive size={14} /> Arquivar
                  </button>
                ) : (
                  isSuper && (
                    <button
                      type="button"
                      className="admin-btn admin-btn-secondary"
                      onClick={() => run(() => restoreComparisonGroup(g.id), 'Grupo restaurado.')}
                    >
                      <ArchiveRestore size={14} /> Restaurar
                    </button>
                  )
                )}
                {isSuper && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    onClick={() => {
                      if (window.confirm(`Eliminar o grupo "${g.name_pt}"? Só é possível sem alvos associados.`)) {
                        run(() => deleteComparisonGroup(g.id), 'Grupo eliminado.')
                      }
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>

            {groupTargets.length === 0 ? (
              <p className="cmp-muted" style={{ margin: '10px 0 0' }}>Sem alvos neste grupo.</p>
            ) : (
              <div className="cmp-scroll" style={{ marginTop: 10, maxHeight: 'none' }}>
                <table className="cmp-table">
                  <thead>
                    <tr>
                      <th>Alvo</th>
                      <th>Nota</th>
                      <th>Revisão</th>
                      <th>Estado</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupTargets.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <strong>{t.name_pt}</strong>
                          <div className="cmp-muted">{t.slug}</div>
                        </td>
                        <td>{t.note_pt || '—'}</td>
                        <td className="cmp-muted">{t.requires_second_review ? '2.ª pessoa' : 'Autor'}</td>
                        <td>
                          <span className={`cmp-badge ${t.is_archived ? 'archived' : t.status}`}>
                            {t.is_archived ? 'Arquivado' : STATUS_LABELS[t.status]}
                          </span>
                        </td>
                        <td>
                          <div className="cmp-row">
                            <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setTargetForm(t)}>
                              <Pencil size={14} /> Editar
                            </button>
                            {!t.is_archived ? (
                              <button
                                type="button"
                                className="admin-btn admin-btn-secondary"
                                onClick={() => run(() => archiveComparisonTarget(t.id), 'Alvo arquivado.')}
                              >
                                <Archive size={14} />
                              </button>
                            ) : (
                              isSuper && (
                                <button
                                  type="button"
                                  className="admin-btn admin-btn-secondary"
                                  onClick={() => run(() => restoreComparisonTarget(t.id), 'Alvo restaurado.')}
                                >
                                  <ArchiveRestore size={14} />
                                </button>
                              )
                            )}
                            {isSuper && (
                              <button
                                type="button"
                                className="admin-btn admin-btn-secondary"
                                onClick={() => {
                                  if (window.confirm(`Eliminar o alvo "${t.name_pt}"?`)) {
                                    run(() => deleteComparisonTarget(t.id), 'Alvo eliminado.')
                                  }
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      })}

      {groupForm !== undefined && (
        <GroupForm
          initial={groupForm}
          onClose={() => setGroupForm(undefined)}
          onDone={doneForm}
        />
      )}
      {targetForm !== undefined && (
        <TargetForm
          initial={targetForm?.id ? targetForm : null}
          defaultGroupId={targetForm?.groupId}
          groups={groups}
          onClose={() => setTargetForm(undefined)}
          onDone={doneForm}
        />
      )}
    </div>
  )
}
