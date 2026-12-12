'use client'

import { useState, useEffect, useCallback } from 'react'
import { ArrowLeft, Play, Square } from 'lucide-react'
import Link from 'next/link'
import { getCompetitionById, getCompetitionLeaderboardAdmin, activateCompetition, endCompetition } from '@/lib/actions/competition'
import { Sheet, SheetHead, SheetBar, SheetEmpty, SheetFoot } from '@/components/admin/AdminTable'

export default function CompetitionDetailPage({ lang, competitionId }) {
  const [comp, setComp] = useState(null)
  const [leaderboard, setLeaderboard] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState(null)

  const refresh = useCallback(async () => {
    const [c, lb] = await Promise.all([
      getCompetitionById(competitionId),
      getCompetitionLeaderboardAdmin(competitionId),
    ])
    setComp(c)
    setLeaderboard(lb || [])
    setLoading(false)
  }, [competitionId])

  // Em microtask, para o effect não disparar renders em cascata
  // (react-hooks/set-state-in-effect).
  useEffect(() => { queueMicrotask(refresh) }, [refresh])

  // Polling a cada 5s se competição estiver ativa
  useEffect(() => {
    if (!comp || (comp.status !== 'lobby' && comp.status !== 'active')) return
    const interval = setInterval(refresh, 5000)
    return () => clearInterval(interval)
  }, [comp, refresh])

  const handleAction = async (fn, okText) => {
    const res = await fn()
    if (res.success) { setMessage(okText); refresh() } else alert(res.error)
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>A carregar...</div>
  if (!comp) return <div style={{ padding: 40, textAlign: 'center' }}>Competição não encontrada</div>

  const statusColors = { draft: '#d97706', lobby: '#2563eb', active: '#059669', ended: '#6b7280', cancelled: '#dc2626' }
  const precisao = (r) => (r.total_answered > 0 ? Math.round((r.correct_count / r.total_answered) * 100) : 0)
  const melhorStreak = leaderboard.reduce((max, r) => Math.max(max, r.max_streak || 0), 0)
  const mediaPrecisao = leaderboard.length > 0
    ? Math.round(leaderboard.reduce((s, r) => s + (r.correct_count / Math.max(r.total_answered, 1)), 0) / leaderboard.length * 100)
    : 0

  return (
    <div>
      <Link href={`/${lang}/admin/competicoes`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--admin-accent)', fontSize: 14, marginBottom: 16 }}>
        <ArrowLeft size={16} /> Voltar
      </Link>

      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Competição</span>
          <h1 className="admin-page-title">{comp.name}</h1>
          <p className="admin-page-subtitle">
            <span style={{ color: statusColors[comp.status], fontWeight: 700 }}>{comp.status.toUpperCase()}</span>
            {' · '}{comp.questions_count} perguntas · {comp.time_per_question}s por pergunta · código {comp.access_code}
          </p>
          <p className="admin-page-facts">
            <b>{leaderboard.length}</b> participantes · melhor {leaderboard[0]?.total_score || 0} pontos · streak{' '}
            {melhorStreak} · precisão média {mediaPrecisao}%
          </p>
        </div>
        <div className="admin-page-actions">
          {comp.status === 'lobby' && (
            <button type="button" className="admin-btn admin-btn-primary" onClick={() => handleAction(() => activateCompetition(comp.id), 'Competição iniciada!')}>
              <Play size={16} /> Iniciar quiz
            </button>
          )}
          {(comp.status === 'lobby' || comp.status === 'active') && (
            <button type="button" className="admin-btn" onClick={() => handleAction(() => endCompetition(comp.id), 'Competição terminada.')}>
              <Square size={16} /> Terminar
            </button>
          )}
        </div>
      </div>

      {message && <div className="admin-message admin-success-message">{message}</div>}

      <Sheet>
        <SheetHead
          title="Ranking"
          subtitle={comp.status === 'lobby' || comp.status === 'active' ? 'Atualiza sozinho a cada 5 segundos.' : undefined}
        />

        <SheetBar count={`${leaderboard.length} ${leaderboard.length === 1 ? 'participante' : 'participantes'}`} />

        {leaderboard.length === 0 ? (
          <SheetEmpty>Ainda sem resultados.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '46px 2fr 1.6fr .8fr .8fr .8fr' }}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Aluno</th>
                  <th>Turma</th>
                  <th>Pontos</th>
                  <th>Precisão</th>
                  <th>Streak</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((r) => (
                  <tr key={r.id}>
                    <td className="admin-dt-cell admin-dt-num" data-label="Posição">
                      {r.position <= 3 ? ['🥇', '🥈', '🥉'][r.position - 1] : r.position}
                    </td>
                    <td className="admin-dt-main">
                      <span className="admin-dt-title">{r.student_name}</span>
                    </td>
                    <td className="admin-dt-cell admin-dt-muted" data-label="Turma">
                      {r.class_name || '—'}
                      {r.school_name ? ` · ${r.school_name}` : ''}
                    </td>
                    <td className="admin-dt-cell admin-dt-num" data-label="Pontos">
                      {r.total_score}
                    </td>
                    <td className="admin-dt-cell admin-dt-num" data-label="Precisão">
                      {precisao(r)}%
                    </td>
                    <td className="admin-dt-cell admin-dt-num" data-label="Streak">
                      {r.max_streak}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <SheetFoot count={`${leaderboard.length} ${leaderboard.length === 1 ? 'aluno classificado' : 'alunos classificados'}`} />
      </Sheet>
    </div>
  )
}
