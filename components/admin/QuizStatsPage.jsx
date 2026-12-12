'use client'

import { AlertTriangle, Target, Percent, Trophy } from 'lucide-react'
import KpiCards from '@/components/admin/KpiCards'
import {
  Sheet,
  SheetHead,
  SheetBar,
  SheetEmpty,
  SheetFoot,
  StatusDot,
} from '@/components/admin/AdminTable'

const MODE_LABELS = { deck: 'Por deck', tipo: 'Por tipo', rapido: 'Modo rápido', nivel: 'Por nível' }
const SOURCE_LABELS = {
  flashcard: 'Flashcards',
  pharmacology: 'Farmacologia',
  interaction: 'Interações',
  protocol: 'Protocolos',
  mixed: 'Misto',
}

function sourceLabel(key) {
  if (!key) return '—'
  if (key.startsWith('nivel:')) {
    const level = key.slice(6)
    const names = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' }
    return `Nível: ${names[level] || level}`
  }
  return SOURCE_LABELS[key] || key
}

// Pools que alimentam as perguntas + mínimo saudável para avisar escassez
const POOL_CONFIG = [
  { key: 'cards', label: 'Cartões de flashcards', hint: 'perguntas de memória', min: 30 },
  { key: 'drugs', label: 'Fármacos (farmacologia)', hint: 'classe, mecanismo, meia-vida', min: 10 },
  { key: 'interactions', label: 'Interações fármaco-fármaco', hint: 'nível difícil', min: 10 },
  { key: 'food', label: 'Interações alimento/bebida', hint: 'níveis médio e difícil', min: 10 },
  { key: 'disease', label: 'Interações doença/condição', hint: 'níveis médio e difícil', min: 10 },
  { key: 'protocols', label: 'Quizzes de protocolo', hint: 'perguntas curadas, nível difícil', min: 5 },
]

function formatDate(dateStr) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/**
 * QuizStatsPage — tentativas de quiz (admin) e contagens dos pools que geram
 * as perguntas. Duas caixas: pools e tentativas recentes.
 */
export default function QuizStatsPage({ stats, poolCounts }) {
  const total = stats?.attempts || 0
  const avg = stats?.avgAccuracy ?? 0
  const byMode = stats?.byMode || []
  const bySource = stats?.bySource || []
  const recent = stats?.recent || []
  const pools = poolCounts || {}
  const lowPools = POOL_CONFIG.filter((p) => (pools[p.key] ?? 0) < p.min)
  const modoMaisUsado = byMode.length
    ? MODE_LABELS[[...byMode].sort((a, b) => b.count - a.count)[0].key] || '—'
    : '—'

  return (
    <div>
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Quiz</span>
          <h1 className="admin-page-title">Quiz — Estatísticas</h1>
          <p className="admin-page-subtitle">
            Tentativas guardadas (só com sessão; o modo «sem registo» não guarda).
          </p>
          <p className="admin-page-facts">
            <b>{total}</b> tentativas · {avg}% de acerto médio · modo mais usado: {modoMaisUsado}
          </p>
        </div>
      </div>

      <KpiCards
        items={[
          { key: 'attempts', label: 'Tentativas', value: total, icon: Target, color: 'stat-blue' },
          { key: 'avg', label: 'Média de acerto', value: `${avg}%`, icon: Percent, color: 'stat-green' },
          { key: 'mode', label: 'Modo mais usado', value: modoMaisUsado, icon: Trophy, color: 'stat-orange' },
        ]}
      />

      {/* Pools de perguntas */}
      <Sheet>
        <SheetHead
          title="Pools de perguntas"
          subtitle="Registos publicados que alimentam o Quiz. Abaixo do mínimo, o nível perde variedade."
        />
        <SheetBar count={`${POOL_CONFIG.length} pools${lowPools.length > 0 ? ` · ${lowPools.length} abaixo do mínimo` : ''}`} />

        {!poolCounts ? (
          <SheetEmpty>Sem acesso aos pools.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2fr 1fr .7fr 1fr' }}>
              <thead>
                <tr>
                  <th>Pool</th>
                  <th>Registos</th>
                  <th>Mínimo</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {POOL_CONFIG.map((p) => {
                  const val = pools[p.key]
                  const baixo = (val ?? 0) < p.min
                  return (
                    <tr key={p.key}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{p.label}</span>
                        <span className="admin-dt-meta">{p.hint}</span>
                      </td>
                      <td className="admin-dt-cell admin-dt-num" data-label="Registos">
                        {val ?? '—'}
                      </td>
                      <td className="admin-dt-cell admin-dt-num admin-dt-muted" data-label="Mínimo">
                        {p.min}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        {baixo ? (
                          <StatusDot tone="warning">
                            <AlertTriangle size={11} style={{ marginRight: 3 }} />
                            Baixo
                          </StatusDot>
                        ) : (
                          <StatusDot tone="ok">Suficiente</StatusDot>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <SheetFoot count={lowPools.length > 0 ? `${lowPools.map((p) => p.label).join(' · ')} abaixo do mínimo.` : 'Todos os pools acima do mínimo.'} />
      </Sheet>

      {/* Tentativas recentes */}
      <Sheet>
        <SheetHead title="Tentativas recentes" subtitle="Quem fez, em que modo e com que acerto" />
        <SheetBar count={`${recent.length} ${recent.length === 1 ? 'tentativa' : 'tentativas'}`} />

        {recent.length === 0 ? (
          <SheetEmpty>Sem tentativas ainda.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '1.4fr 1fr 1.4fr 1fr' }}>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Modo</th>
                  <th>Fonte</th>
                  <th>Acerto</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r) => (
                  <tr key={r.id}>
                    <td className="admin-dt-cell admin-dt-muted" data-label="Data">
                      {formatDate(r.finishedAt)}
                    </td>
                    <td className="admin-dt-cell" data-label="Modo">
                      {MODE_LABELS[r.mode] || r.mode}
                    </td>
                    <td className="admin-dt-cell admin-dt-muted" data-label="Fonte">
                      {sourceLabel(r.source)}
                    </td>
                    <td className="admin-dt-cell admin-dt-num" data-label="Acerto">
                      {r.correct}/{r.total}
                      {r.total > 0 ? ` (${Math.round((r.correct / r.total) * 100)}%)` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <SheetFoot count={`${recent.length} ${recent.length === 1 ? 'tentativa' : 'tentativas'}`} />
      </Sheet>
    </div>
  )
}
