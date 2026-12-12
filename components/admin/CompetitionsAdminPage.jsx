'use client'

import { useState, useCallback } from 'react'
import Link from 'next/link'
import { Plus, Play, Square, Trash2, Eye } from 'lucide-react'
import { getAllCompetitionsAdmin, startCompetition, endCompetition, cancelCompetition, deleteCompetition } from '@/lib/actions/competition'
import RowMenu from '@/components/admin/RowMenu'
import {
  Sheet,
  SheetHead,
  SheetBar,
  SheetEmpty,
  SheetFoot,
  StatusDot,
} from '@/components/admin/AdminTable'

const STATUS_LABELS = {
  draft: { label: 'Rascunho', tone: 'draft' },
  lobby: { label: 'Lobby', tone: 'warning' },
  active: { label: 'Ativa', tone: 'ok' },
  ended: { label: 'Terminada', tone: 'off' },
  cancelled: { label: 'Cancelada', tone: 'danger' },
}

function formatDate(dateStr) {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function CompetitionsAdminPage({ lang, initialCompetitions = [], currentUserRole }) {
  const [competitions, setCompetitions] = useState(initialCompetitions)
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)
  const isSuper = currentUserRole === 'superadmin'

  const refresh = useCallback(async () => {
    const list = await getAllCompetitionsAdmin()
    setCompetitions(list || [])
  }, [])

  const showMessage = (ok, text) => {
    if (ok) { setMessage(text); setError(null) } else { setError(text); setMessage(null) }
  }

  const handleAction = async (fn, okText) => {
    const res = await fn()
    if (res.success) { showMessage(true, okText); refresh() } else showMessage(false, res.error)
  }

  return (
    <div>
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Competições</span>
          <h1 className="admin-page-title">Competições</h1>
          <p className="admin-page-subtitle">Competições de quiz entre escolas.</p>
          <p className="admin-page-facts">
            <b>{competitions.length}</b>{' '}
            {competitions.length === 1 ? 'competição' : 'competições'}
          </p>
        </div>
        <Link href={`/${lang}/admin/competicoes/new`} className="admin-btn admin-btn-primary">
          <Plus size={16} />
          Nova competição
        </Link>
      </div>

      {message && <div className="admin-message admin-success-message">{message}</div>}
      {error && <div className="admin-message admin-error-message">{error}</div>}

      <Sheet>
        <SheetHead title="Competições" subtitle="Código de acesso, participantes e estado" />
        <SheetBar count={`${competitions.length} ${competitions.length === 1 ? 'competição' : 'competições'}`} />

        {competitions.length === 0 ? (
          <SheetEmpty>Nenhuma competição criada.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.4fr .8fr 1fr .8fr 1fr 54px' }}>
              <thead>
                <tr>
                  <th>Competição</th>
                  <th>Código</th>
                  <th>Estado</th>
                  <th>Participantes</th>
                  <th>Criada</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {competitions.map((c) => {
                  const status = STATUS_LABELS[c.status] || STATUS_LABELS.draft
                  return (
                    <tr key={c.id}>
                      <td className="admin-dt-main">
                        <Link href={`/${lang}/admin/competicoes/${c.id}`} className="admin-dt-title">
                          {c.name}
                        </Link>
                        <span className="admin-dt-meta">
                          {c.questions_count} perguntas · {c.time_per_question}s por pergunta
                        </span>
                      </td>
                      <td className="admin-dt-cell admin-dt-num" data-label="Código">
                        {c.access_code}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={status.tone}>{status.label}</StatusDot>
                      </td>
                      <td className="admin-dt-cell admin-dt-num" data-label="Participantes">
                        {c.participantCount}
                      </td>
                      <td className="admin-dt-cell admin-dt-muted" data-label="Criada">
                        {formatDate(c.created_at)}
                      </td>
                      <td className="admin-dt-actions">
                        <Link href={`/${lang}/admin/competicoes/${c.id}`} className="admin-act admin-act-primary">
                          <Eye />
                          Detalhe
                        </Link>
                        <RowMenu>
                          {c.status === 'draft' && (
                            <button type="button" onClick={() => handleAction(() => startCompetition(c.id), 'Lobby aberto!')}>
                              <Play />
                              Iniciar
                            </button>
                          )}
                          {(c.status === 'lobby' || c.status === 'active') && (
                            <button type="button" onClick={() => handleAction(() => endCompetition(c.id), 'Competição terminada.')}>
                              <Square />
                              Terminar
                            </button>
                          )}
                          {c.status === 'lobby' && (
                            <button type="button" onClick={() => handleAction(() => cancelCompetition(c.id), 'Cancelada.')}>
                              Cancelar
                            </button>
                          )}
                          {isSuper && c.status === 'ended' && (
                            <button
                              type="button"
                              className="is-danger"
                              onClick={() => {
                                if (window.confirm(`Eliminar "${c.name}"?`)) {
                                  handleAction(() => deleteCompetition(c.id), 'Eliminada.')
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

        <SheetFoot count={`${competitions.length} ${competitions.length === 1 ? 'competição' : 'competições'}`} />
      </Sheet>
    </div>
  )
}
