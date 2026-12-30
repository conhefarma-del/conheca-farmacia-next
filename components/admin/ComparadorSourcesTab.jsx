'use client'

import { useMemo, useState } from 'react'
import { Plus, Pencil, Archive, ArchiveRestore, Trash2, X, Save } from 'lucide-react'
import {
  createComparisonSource,
  updateComparisonSource,
  archiveComparisonSource,
  restoreComparisonSource,
  deleteComparisonSource,
} from '@/lib/actions/comparador'

const TYPE_LABELS = {
  label: 'Rótulo (FDA/DailyMed)',
  smpc: 'RCM/SmPC',
  breakpoint: 'Breakpoint (EUCAST)',
  guideline: 'Guideline',
  review: 'Revisão/artigo',
  armac: 'ARMED (Angola)',
  other: 'Outro',
}
const STATUS_LABELS = { draft: 'Rascunho', published: 'Publicado' }

function slugify(str) {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function SourceForm({ initial, onClose, onDone }) {
  const isNew = !initial?.id
  const [name, setName] = useState(initial?.name || '')
  const [slug, setSlug] = useState(initial?.slug || '')
  const [sourceType, setSourceType] = useState(initial?.source_type || 'label')
  const [url, setUrl] = useState(initial?.url || '')
  const [jurisdiction, setJurisdiction] = useState(initial?.jurisdiction || '')
  const [sourceDate, setSourceDate] = useState(initial?.source_date || '')
  const [accessedAt, setAccessedAt] = useState(initial?.accessed_at || '')
  const [snapshot, setSnapshot] = useState(initial?.snapshot || '')
  const [isPublic, setIsPublic] = useState(initial ? Boolean(initial.is_public) : true)
  const [status, setStatus] = useState(initial?.status || 'draft')
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!name.trim()) return setError('Nome da fonte é obrigatório.')
    if (!slug.trim()) return setError('Slug é obrigatório.')
    setSaving(true)
    setError(null)
    const payload = {
      slug: slug.trim(),
      name: name.trim(),
      source_type: sourceType,
      url: url.trim(),
      jurisdiction: jurisdiction.trim(),
      source_date: sourceDate || '',
      accessed_at: accessedAt || '',
      snapshot,
      is_public: isPublic,
      status,
    }
    const res = isNew ? await createComparisonSource(payload) : await updateComparisonSource(initial.id, payload)
    setSaving(false)
    if (res.success) onDone(isNew ? 'Fonte criada.' : 'Fonte atualizada.')
    else setError(res.error || 'Erro ao guardar.')
  }

  return (
    <div className="cmp-drawer">
      <div className="cmp-drawer-head">
        <h3>{isNew ? 'Nova fonte' : 'Editar fonte'}</h3>
        <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose} aria-label="Fechar">
          <X size={16} />
        </button>
      </div>
      <div className="cmp-drawer-body">
        {error && <div className="cmp-error">{error}</div>}
        <label>Nome</label>
        <input
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            if (isNew) setSlug(slugify(e.target.value))
          }}
          placeholder="ex: DailyMed/FDA — rótulo aprovado Amoxicilina"
        />
        <label>Slug</label>
        <input type="text" value={slug} onChange={(e) => setSlug(e.target.value)} />
        <label>Tipo</label>
        <select value={sourceType} onChange={(e) => setSourceType(e.target.value)}>
          {Object.entries(TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <label>URL (https://)</label>
        <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} />
        <label>Jurisdição</label>
        <input type="text" value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} placeholder="AO, PT, EU, US, CA, IN, INT" />
        <label>Data da fonte</label>
        <input type="date" value={sourceDate || ''} onChange={(e) => setSourceDate(e.target.value)} />
        <label>Consultada em</label>
        <input type="date" value={accessedAt || ''} onChange={(e) => setAccessedAt(e.target.value)} />
        <label>Snapshot (texto relevante)</label>
        <textarea rows={4} value={snapshot} onChange={(e) => setSnapshot(e.target.value)} />
        <label>Estado</label>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="draft">Rascunho</option>
          <option value="published">Publicado</option>
        </select>
        <label className="cmp-check">
          <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
          Mostrar na secção «Fontes e referências»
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

export default function ComparadorSourcesTab({ data, refresh, notify, isSuper }) {
  const [showArchived, setShowArchived] = useState(false)
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(undefined) // undefined = fechado; null = novo; objeto = editar

  const sources = data.sources || []

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return sources
      .filter((s) => (showArchived ? true : !s.is_archived))
      .filter((s) => !term || s.name.toLowerCase().includes(term) || s.slug.toLowerCase().includes(term))
  }, [sources, showArchived, search])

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
    setForm(undefined)
    notify(true, text)
    await refresh()
  }

  return (
    <div>
      <div className="cmp-row-between" style={{ marginBottom: 12 }}>
        <div className="cmp-row">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar fonte…"
            aria-label="Pesquisar fontes"
            style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 10px', fontSize: 13, minWidth: 220 }}
          />
          <label className="cmp-check" style={{ marginTop: 0 }}>
            <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
            Mostrar arquivadas
          </label>
        </div>
        <button type="button" className="admin-btn admin-btn-primary" onClick={() => setForm(null)}>
          <Plus size={16} /> Nova fonte
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="cmp-card cmp-muted">Sem fontes. Crie a primeira fonte antes de gravar células.</div>
      ) : (
        <div className="cmp-scroll">
          <table className="cmp-table">
            <thead>
              <tr>
                <th>Fonte</th>
                <th>Tipo</th>
                <th>Jurisdição</th>
                <th>Data</th>
                <th>Estado</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.name}</strong>
                    <div className="cmp-muted">{s.slug}{s.url ? ` · ${s.url}` : ''}</div>
                  </td>
                  <td>{TYPE_LABELS[s.source_type] || s.source_type}</td>
                  <td>{s.jurisdiction || '—'}</td>
                  <td>{s.source_date || '—'}</td>
                  <td>
                    <span className={`cmp-badge ${s.is_archived ? 'archived' : s.status}`}>
                      {s.is_archived ? 'Arquivada' : STATUS_LABELS[s.status]}
                    </span>
                    {!s.is_public && <span className="cmp-muted"> · interna</span>}
                  </td>
                  <td>
                    <div className="cmp-row">
                      <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setForm(s)}>
                        <Pencil size={14} /> Editar
                      </button>
                      {!s.is_archived ? (
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary"
                          onClick={() => run(() => archiveComparisonSource(s.id), 'Fonte arquivada.')}
                        >
                          <Archive size={14} />
                        </button>
                      ) : (
                        isSuper && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary"
                            onClick={() => run(() => restoreComparisonSource(s.id), 'Fonte restaurada.')}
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
                            if (window.confirm(`Eliminar a fonte "${s.name}"?`)) {
                              run(() => deleteComparisonSource(s.id), 'Fonte eliminada.')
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

      {form !== undefined && (
        <SourceForm initial={form} onClose={() => setForm(undefined)} onDone={doneForm} />
      )}
    </div>
  )
}
