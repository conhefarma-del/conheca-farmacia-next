'use client'

import { useMemo, useState } from 'react'
import { X, Save, Send } from 'lucide-react'
import {
  upsertCoverageDraft,
  submitCoverageForReview,
  archiveCoverage,
  restoreCoverage,
  deleteCoverage,
} from '@/lib/actions/comparador'

const LEVELS = {
  recommended: { label: 'Recomendado', short: 'Rec', cls: 'rec' },
  active: { label: 'Ativo', short: 'Ativo', cls: 'act' },
  variable: { label: 'Variável', short: 'Var', cls: 'var' },
  ineffective: { label: 'Ineficaz', short: 'Não', cls: 'no' },
}
const STATUS_LABELS = { draft: 'Rascunho', in_review: 'Em revisão', published: 'Publicado' }

function keyOf(targetId, drugId) {
  return `${targetId}|${drugId}`
}

function CoverageForm({ target, drug, cell, sources, onClose, onChanged, notify }) {
  const [level, setLevel] = useState(cell?.level || 'variable')
  const [notePt, setNotePt] = useState(cell?.note_pt || '')
  const [noteEn, setNoteEn] = useState(cell?.note_en || '')
  const [sourceId, setSourceId] = useState(cell?.source_id || '')
  const [sourceLocator, setSourceLocator] = useState(cell?.source_locator || '')
  const [offLabel, setOffLabel] = useState(Boolean(cell?.off_label))
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const activeSources = (sources || []).filter((s) => !s.is_archived)

  const save = async () => {
    if (!notePt.trim() || !noteEn.trim()) {
      return setError('As notas em PT e EN são obrigatórias (mesmo em rascunho).')
    }
    if (!sourceId) return setError('Escolha a fonte.')
    setSaving(true)
    setError(null)
    const res = await upsertCoverageDraft({
      target_id: target.id,
      drug_id: drug.id,
      level,
      note_pt: notePt,
      note_en: noteEn,
      source_id: sourceId,
      source_locator: sourceLocator,
      off_label: offLabel,
    })
    setSaving(false)
    if (res.success) {
      notify(true, 'Rascunho guardado.')
      await onChanged()
    } else {
      setError(res.error || 'Erro ao guardar.')
    }
  }

  const submit = async () => {
    if (!cell?.id) return setError('Guarde o rascunho primeiro.')
    setSaving(true)
    setError(null)
    const res = await submitCoverageForReview(cell.id)
    setSaving(false)
    if (res.success) {
      notify(true, 'Enviado para revisão.')
      await onChanged()
    } else {
      setError(res.error || 'Erro ao enviar.')
    }
  }

  const runCell = async (fn, okText) => {
    if (!cell?.id) return
    setSaving(true)
    const res = await fn()
    setSaving(false)
    if (res?.success) {
      notify(true, okText)
      await onChanged()
      onClose()
    } else {
      setError(res?.error || 'Erro.')
    }
  }

  return (
    <div className="cmp-drawer">
      <div className="cmp-drawer-head">
        <h3>Célula · {drug.name_pt}</h3>
        <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose} aria-label="Fechar">
          <X size={16} />
        </button>
      </div>
      <div className="cmp-drawer-body">
        {error && <div className="cmp-error">{error}</div>}
        <p className="cmp-muted" style={{ marginTop: 0 }}>
          Alvo: <strong>{target.name_pt}</strong>
          {target.note_pt ? ` — ${target.note_pt}` : ''}
          {cell?.id ? (
            <>
              {' · '}
              <span className={`cmp-badge ${cell.is_archived ? 'archived' : cell.status}`}>
                {cell.is_archived ? 'Arquivada' : STATUS_LABELS[cell.status]}
              </span>
            </>
          ) : (
            ' · sem célula'
          )}
        </p>

        <label>Nível</label>
        <select value={level} onChange={(e) => setLevel(e.target.value)}>
          {Object.entries(LEVELS).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>

        <label>Nota (PT)</label>
        <textarea rows={3} value={notePt} onChange={(e) => setNotePt(e.target.value)} />
        <label>Nota (EN)</label>
        <textarea rows={3} value={noteEn} onChange={(e) => setNoteEn(e.target.value)} />

        <label>Fonte</label>
        <select value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
          <option value="">— escolher fonte —</option>
          {activeSources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}{s.jurisdiction ? ` (${s.jurisdiction})` : ''}{s.status !== 'published' ? ' [rascunho]' : ''}
            </option>
          ))}
        </select>
        {activeSources.length === 0 && (
          <p className="cmp-muted">Não há fontes. Crie uma na aba «Fontes» antes de gravar células.</p>
        )}

        <label>Localização na fonte (opcional)</label>
        <input type="text" value={sourceLocator} onChange={(e) => setSourceLocator(e.target.value)} placeholder="ex: secção 4.2 / página 12" />

        <label className="cmp-check">
          <input type="checkbox" checked={offLabel} onChange={(e) => setOffLabel(e.target.checked)} />
          Uso off-label
        </label>

        {cell?.status === 'published' && (
          <div className="cmp-note">
            Esta célula está publicada. Ao guardar, volta a rascunho e sai do site até nova aprovação.
          </div>
        )}
        {cell?.status === 'in_review' && (
          <div className="cmp-note">Aguarda aprovação na aba «Revisão».</div>
        )}
        {cell?.is_archived && (
          <div className="cmp-note">Célula arquivada. Guardar reativa-a como rascunho.</div>
        )}
      </div>
      <div className="cmp-drawer-foot">
        {cell?.id && cell.status === 'draft' && !cell.is_archived && (
          <button type="button" className="admin-btn admin-btn-secondary" onClick={submit} disabled={saving}>
            <Send size={14} /> Enviar para revisão
          </button>
        )}
        <button type="button" className="admin-btn admin-btn-primary" onClick={save} disabled={saving}>
          <Save size={14} /> {saving ? 'A guardar…' : 'Guardar rascunho'}
        </button>
        {cell?.id && !cell.is_archived && (
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={() => runCell(() => archiveCoverage(cell.id), 'Célula arquivada.')}
            disabled={saving}
          >
            Arquivar
          </button>
        )}
        {cell?.id && cell.is_archived && (
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={() => runCell(() => restoreCoverage(cell.id), 'Célula restaurada.')}
            disabled={saving}
          >
            Restaurar
          </button>
        )}
        {cell?.id && (
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={() => {
              if (window.confirm('Eliminar esta célula definitivamente?')) {
                runCell(() => deleteCoverage(cell.id), 'Célula eliminada.')
              }
            }}
            disabled={saving}
          >
            Eliminar
          </button>
        )}
      </div>
    </div>
  )
}

export default function ComparadorCoverageTab({ data, refresh, notify }) {
  const groups = (data.groups || []).filter((g) => !g.is_archived)
  const targets = data.targets || []
  const coverage = data.coverage || []
  const drugs = data.drugs || []
  const sources = data.sources || []

  const [groupId, setGroupId] = useState(groups[0]?.id || '')
  const [search, setSearch] = useState('')
  const [addSearch, setAddSearch] = useState('')
  const [extraDrugIds, setExtraDrugIds] = useState([])
  const [editing, setEditing] = useState(null) // { targetId, drugId }
  const [showArchived, setShowArchived] = useState(false)

  const group = groups.find((g) => g.id === groupId) || groups[0] || null

  const groupTargets = useMemo(
    () =>
      targets
        .filter((t) => t.group_id === (group?.id || '') && (showArchived ? true : !t.is_archived))
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
    [targets, group, showArchived]
  )

  const targetIds = useMemo(() => new Set(groupTargets.map((t) => t.id)), [groupTargets])

  const cellMap = useMemo(() => {
    const map = new Map()
    coverage
      .filter((c) => targetIds.has(c.target_id) && (showArchived ? true : !c.is_archived))
      .forEach((c) => map.set(keyOf(c.target_id, c.drug_id), c))
    return map
  }, [coverage, targetIds, showArchived])

  const drugById = useMemo(() => new Map(drugs.map((d) => [d.id, d])), [drugs])

  const rows = useMemo(() => {
    const ids = new Set(extraDrugIds)
    coverage.forEach((c) => {
      if (targetIds.has(c.target_id) && !c.is_archived) ids.add(c.drug_id)
    })
    const term = search.trim().toLowerCase()
    return Array.from(ids)
      .map((id) => drugById.get(id))
      .filter(Boolean)
      .filter((d) => {
        if (!term) return true
        return (
          (d.name_pt || '').toLowerCase().includes(term) ||
          (d.name_en || '').toLowerCase().includes(term) ||
          (d.class_pt || '').toLowerCase().includes(term) ||
          (d.slug || '').toLowerCase().includes(term)
        )
      })
      .sort((a, b) => (a.name_pt || '').localeCompare(b.name_pt || ''))
  }, [extraDrugIds, coverage, targetIds, drugById, search])

  const addOptions = useMemo(() => {
    const existing = new Set(rows.map((d) => d.id))
    const term = addSearch.trim().toLowerCase()
    return drugs
      .filter((d) => !d.is_archived && !existing.has(d.id))
      .filter((d) => {
        if (!term) return true
        return (
          (d.name_pt || '').toLowerCase().includes(term) ||
          (d.name_en || '').toLowerCase().includes(term) ||
          (d.class_pt || '').toLowerCase().includes(term) ||
          (d.slug || '').toLowerCase().includes(term)
        )
      })
      .slice(0, 60)
  }, [drugs, rows, addSearch])

  const addDrug = (id) => {
    if (!id) return
    setExtraDrugIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
    setAddSearch('')
  }

  const currentTarget = editing ? targets.find((t) => t.id === editing.targetId) : null
  const currentDrug = editing ? drugById.get(editing.drugId) : null
  const currentCell = editing ? cellMap.get(keyOf(editing.targetId, editing.drugId)) || null : null

  const refreshAndKeep = async () => {
    await refresh()
  }

  return (
    <div>
      <div className="cmp-row-between" style={{ marginBottom: 12 }}>
        <div className="cmp-row">
          <label className="cmp-muted" htmlFor="cmp-group-select">Grupo</label>
          <select
            id="cmp-group-select"
            value={group?.id || ''}
            onChange={(e) => {
              setGroupId(e.target.value)
              setExtraDrugIds([])
              setEditing(null)
            }}
            style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 10px', fontSize: 13 }}
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>{g.name_pt}</option>
            ))}
          </select>
          <label className="cmp-check" style={{ marginTop: 0 }}>
            <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
            Mostrar arquivados
          </label>
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Pesquisar fármaco na matriz…"
          aria-label="Pesquisar fármaco"
          style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 10px', fontSize: 13, minWidth: 240 }}
        />
      </div>

      {groups.length === 0 && (
        <div className="cmp-card cmp-muted">Sem grupos. Crie um grupo e alvos na aba «Alvos».</div>
      )}

      {group && (
        <>
          <div className="cmp-card">
            <div className="cmp-row">
              <strong>Adicionar fármaco à matriz</strong>
              <input
                type="text"
                value={addSearch}
                onChange={(e) => setAddSearch(e.target.value)}
                placeholder="Nome, classe ou slug…"
                aria-label="Pesquisar fármaco para adicionar"
                style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 10px', fontSize: 13, minWidth: 220 }}
              />
              <select
                value=""
                onChange={(e) => addDrug(e.target.value)}
                aria-label="Escolher fármaco"
                style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 10px', fontSize: 13, maxWidth: 320 }}
              >
                <option value="">— escolher ({drugs.filter((d) => !d.is_archived).length} fármacos) —</option>
                {addOptions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name_pt}{d.class_pt ? ` · ${d.class_pt}` : ''}{d.status !== 'published' ? ' [rascunho]' : ''}
                  </option>
                ))}
              </select>
              <span className="cmp-muted">
                {group.scope_class ? `Classe sugerida: ${group.scope_class}. ` : ''}
                As linhas mostram os fármacos com células neste grupo; use a pesquisa para adicionar outros.
              </span>
            </div>
          </div>

          {groupTargets.length === 0 ? (
            <div className="cmp-card cmp-muted">Este grupo não tem alvos visíveis.</div>
          ) : rows.length === 0 ? (
            <div className="cmp-card cmp-muted">
              Sem fármacos nesta matriz. Adicione um fármaco acima para começar a curadoria.
            </div>
          ) : (
            <div className="cmp-scroll">
              <table className="cmp-matrix">
                <thead>
                  <tr>
                    <th>Fármaco</th>
                    {groupTargets.map((t) => (
                      <th key={t.id} title={t.note_pt || ''}>{t.name_pt}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((d) => (
                    <tr key={d.id}>
                      <th>
                        {d.name_pt}
                        <div className="cmp-muted">{d.class_pt || d.slug}{d.status !== 'published' ? ' · rascunho' : ''}</div>
                      </th>
                      {groupTargets.map((t) => {
                        const cell = cellMap.get(keyOf(t.id, d.id))
                        const L = cell ? LEVELS[cell.level] : null
                        return (
                          <td key={t.id}>
                            <button
                              type="button"
                              className="cmp-cell-btn"
                              onClick={() => setEditing({ targetId: t.id, drugId: d.id })}
                              aria-label={`Editar ${d.name_pt} × ${t.name_pt}`}
                            >
                              {cell ? (
                                <span>
                                  <span className={`cmp-badge ${L?.cls || 'draft'}`}>{L?.short || cell.level}</span>
                                  {cell.status !== 'published' && (
                                    <span className={`cmp-badge ${cell.is_archived ? 'archived' : cell.status}`} style={{ marginLeft: 4 }}>
                                      {cell.is_archived ? 'Arq.' : cell.status === 'in_review' ? 'Rev.' : 'Rasc.'}
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="cmp-muted">+ definir</span>
                              )}
                            </button>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="cmp-muted" style={{ marginTop: 10 }}>
            Legenda: {Object.values(LEVELS).map((l) => l.label).join(' · ')}. Células publicadas exigem
            aprovação de outra pessoa quando o alvo tem «2.ª pessoa».
          </p>
        </>
      )}

      {editing && currentTarget && currentDrug && (
        <CoverageForm
          key={`${editing.targetId}|${editing.drugId}|${currentCell?.updated_at || 'new'}`}
          target={currentTarget}
          drug={currentDrug}
          cell={currentCell}
          sources={sources}
          onClose={() => setEditing(null)}
          onChanged={refreshAndKeep}
          notify={notify}
        />
      )}
    </div>
  )
}
