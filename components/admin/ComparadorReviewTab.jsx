'use client'

import { useState } from 'react'
import { Check, Undo2 } from 'lucide-react'
import { approveCoverage, rejectCoverage, resolveReviewItem } from '@/lib/actions/comparador'

const LEVELS = {
  recommended: { label: 'Recomendado', cls: 'rec' },
  active: { label: 'Ativo', cls: 'act' },
  variable: { label: 'Variável', cls: 'var' },
  ineffective: { label: 'Ineficaz', cls: 'no' },
}

const QUEUE_KIND = {
  stale: 'Revisão a expirar',
  source_changed: 'Fonte mudou',
  user_report: 'Erro comunicado',
  new_guideline: 'Nova guideline',
}

export default function ComparadorReviewTab({ data, refresh, notify, userId }) {
  const [busyId, setBusyId] = useState(null)

  const inReview = (data.coverage || []).filter((c) => c.status === 'in_review' && !c.is_archived)
  const queue = data.queue || []

  const approve = async (c) => {
    setBusyId(c.id)
    const res = await approveCoverage(c.id)
    setBusyId(null)
    if (res?.success) {
      notify(true, 'Célula publicada.')
      await refresh()
    } else {
      notify(false, res?.error || 'Erro ao aprovar.')
    }
  }

  const reject = async (c) => {
    const reason = window.prompt('Motivo da devolução (obrigatório):')
    if (!reason || !reason.trim()) return
    setBusyId(c.id)
    const res = await rejectCoverage(c.id, reason)
    setBusyId(null)
    if (res?.success) {
      notify(true, 'Célula devolvida ao curador.')
      await refresh()
    } else {
      notify(false, res?.error || 'Erro ao devolver.')
    }
  }

  const resolveItem = async (item, resolution) => {
    setBusyId(item.id)
    const res = await resolveReviewItem(item.id, resolution)
    setBusyId(null)
    if (res?.success) {
      notify(true, resolution === 'resolved' ? 'Item marcado como resolvido.' : 'Item ignorado.')
      await refresh()
    } else {
      notify(false, res?.error || 'Erro.')
    }
  }

  return (
    <div>
      <div className="cmp-card">
        <div className="cmp-row-between" style={{ marginBottom: 10 }}>
          <strong>Células em revisão ({inReview.length})</strong>
          <span className="cmp-muted">Aprovar exige pessoa diferente do autor quando o alvo é «2.ª pessoa».</span>
        </div>

        {inReview.length === 0 ? (
          <p className="cmp-muted" style={{ margin: 0 }}>Não há células à espera de aprovação.</p>
        ) : (
          <div className="cmp-scroll" style={{ maxHeight: 'none' }}>
            <table className="cmp-table">
              <thead>
                <tr>
                  <th>Fármaco × alvo</th>
                  <th>Nível</th>
                  <th>Notas (PT / EN)</th>
                  <th>Fonte</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {inReview.map((c) => {
                  const L = LEVELS[c.level] || { label: c.level, cls: 'draft' }
                  const sameAuthor = c.created_by && c.created_by === userId
                  const blocked = c.requiresSecondReview && sameAuthor
                  return (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.drugName}</strong>
                        <div className="cmp-muted">{c.targetName}</div>
                        {sameAuthor && <div className="cmp-muted">Redigida por si</div>}
                      </td>
                      <td>
                        <span className={`cmp-badge ${L.cls}`}>{L.label}</span>
                      </td>
                      <td style={{ maxWidth: 340 }}>
                        <div>{c.note_pt || <span className="cmp-muted">— PT em falta</span>}</div>
                        <div className="cmp-muted">{c.note_en || '— EN em falta'}</div>
                      </td>
                      <td>
                        {c.sourceName || <span className="cmp-muted">— sem fonte</span>}
                        {c.source_locator ? <div className="cmp-muted">{c.source_locator}</div> : null}
                      </td>
                      <td>
                        <div className="cmp-row">
                          <button
                            type="button"
                            className="admin-btn admin-btn-primary"
                            onClick={() => approve(c)}
                            disabled={busyId === c.id || blocked}
                            title={blocked ? 'Esta célula exige revisão por outra pessoa.' : 'Publicar'}
                          >
                            <Check size={14} /> Aprovar
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary"
                            onClick={() => reject(c)}
                            disabled={busyId === c.id}
                          >
                            <Undo2 size={14} /> Devolver
                          </button>
                        </div>
                        {blocked && (
                          <div className="cmp-muted" style={{ marginTop: 4 }}>Exige outro revisor</div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="cmp-card">
        <div className="cmp-row-between" style={{ marginBottom: 10 }}>
          <strong>Fila de revisão ({queue.filter((q) => q.status === 'open').length})</strong>
          <span className="cmp-muted">Alertas de mudança de fonte, revisões a expirar e erros comunicados.</span>
        </div>

        {queue.length === 0 ? (
          <p className="cmp-muted" style={{ margin: 0 }}>A fila está vazia.</p>
        ) : (
          <div className="cmp-scroll" style={{ maxHeight: 'none' }}>
            <table className="cmp-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Detalhes</th>
                  <th>Data</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((q) => (
                  <tr key={q.id}>
                    <td><strong>{QUEUE_KIND[q.kind] || q.kind}</strong></td>
                    <td>{q.details || '—'}</td>
                    <td className="cmp-muted">{q.created_at ? new Date(q.created_at).toLocaleDateString('pt-PT') : '—'}</td>
                    <td>
                      <span className={`cmp-badge ${q.status === 'open' ? 'in_review' : 'published'}`}>
                        {q.status === 'open' ? 'Aberta' : q.status === 'resolved' ? 'Resolvida' : 'Ignorada'}
                      </span>
                    </td>
                    <td>
                      {q.status === 'open' && (
                        <div className="cmp-row">
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary"
                            onClick={() => resolveItem(q, 'resolved')}
                            disabled={busyId === q.id}
                          >
                            Resolver
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary"
                            onClick={() => resolveItem(q, 'dismissed')}
                            disabled={busyId === q.id}
                          >
                            Ignorar
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
