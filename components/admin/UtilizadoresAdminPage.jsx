'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MailCheck, KeyRound, Globe } from 'lucide-react'
import KpiCards, { KPI_ICONS } from '@/components/admin/KpiCards'
import {
  reenviarConfirmacaoUtilizador,
  enviarReposicaoUtilizador,
} from '@/lib/actions/utilizadores'
import AdminPagination from '@/components/admin/AdminPagination'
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

/**
 * UtilizadoresAdminPage — Client Component
 *
 * Contas da área de conta (conta.conhecafarmacia.com). Mostra só o estado
 * (email confirmado, método de entrada, último login) e permite disparar o
 * email de confirmação ou de reposição de palavra-passe. Nunca mostra nem
 * copia links nem passwords.
 */

function formatDateTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })
}

export default function UtilizadoresAdminPage({
  lang,
  utilizadores = [],
  total = 0,
  page = 1,
  pageSize = 25,
  busca = '',
  filtroEstado = '',
  resumo = null,
}) {
  const router = useRouter()

  const [termo, setTermo] = useState(busca)
  const [erro, setErro] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [acaoId, setAcaoId] = useState(null)

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const inicio = total === 0 ? 0 : (page - 1) * pageSize + 1
  const fim = Math.min(page * pageSize, total)

  function navegar(next = {}) {
    const params = new URLSearchParams()
    const q = next.q !== undefined ? next.q : termo
    const estado = next.estado !== undefined ? next.estado : filtroEstado
    const p = next.page !== undefined ? next.page : 1
    if (q) params.set('q', q)
    if (estado) params.set('estado', estado)
    if (p > 1) params.set('page', String(p))
    const qs = params.toString()
    router.push(`/${lang}/admin/utilizadores${qs ? `?${qs}` : ''}`)
  }

  async function reenviarConfirmacao(u) {
    const ok = window.confirm(
      `Reenviar o email de confirmação para ${u.email}?\n\nO link é enviado pelo sistema para a caixa de correio da pessoa. Não é mostrado aqui.`,
    )
    if (!ok) return
    setErro(null)
    setAviso(null)
    setAcaoId(u.id)
    try {
      const res = await reenviarConfirmacaoUtilizador(u.id)
      if (!res?.success) setErro(res?.error || 'Não foi possível enviar o email de confirmação.')
      else setAviso(`Email de confirmação enviado para ${u.email}.`)
    } catch {
      setErro('Não foi possível enviar o email de confirmação.')
    }
    setAcaoId(null)
    router.refresh()
  }

  async function enviarReposicao(u) {
    const ok = window.confirm(
      `Enviar o link de reposição de palavra-passe para ${u.email}?\n\nSó enviar a pedido da pessoa. O link dá acesso à conta a quem o usar.`,
    )
    if (!ok) return
    setErro(null)
    setAviso(null)
    setAcaoId(u.id)
    try {
      const res = await enviarReposicaoUtilizador(u.id)
      if (!res?.success) setErro(res?.error || 'Não foi possível enviar o link de reposição.')
      else setAviso(`Link de reposição enviado para ${u.email}.`)
    } catch {
      setErro('Não foi possível enviar o link de reposição.')
    }
    setAcaoId(null)
    router.refresh()
  }

  const tabs = [
    { value: '', label: 'Todas', count: resumo?.total ?? total },
    { value: 'pendentes', label: 'Por confirmar', count: resumo?.pendentes ?? null },
    { value: 'confirmados', label: 'Confirmadas', count: resumo?.confirmados ?? null },
    { value: 'comPassword', label: 'Com palavra-passe', count: resumo?.comPassword ?? null },
    { value: 'google', label: 'Google', count: resumo?.google ?? null },
  ]

  return (
    <div className="admin-utilizadores">
      <div className="admin-page-header">
        <div>
          <span className="admin-page-kicker">Contas</span>
          <h1 className="admin-page-title">Utilizadores</h1>
          <p className="admin-page-subtitle">Contas criadas em conta.conhecafarmacia.com.</p>
        </div>
      </div>

      <KpiCards
        items={[
          { key: 'total', label: 'Total', value: resumo?.total ?? 0, icon: KPI_ICONS.people, color: 'stat-blue' },
          { key: 'confirmados', label: 'Confirmadas', value: resumo?.confirmados ?? 0, icon: KPI_ICONS.confirmed, color: 'stat-green' },
          { key: 'pendentes', label: 'Por confirmar', value: resumo?.pendentes ?? 0, icon: KPI_ICONS.waiting, color: 'stat-orange' },
          { key: 'comPassword', label: 'Com palavra-passe', value: resumo?.comPassword ?? 0, icon: KeyRound, color: 'stat-cyan' },
          { key: 'google', label: 'Google', value: resumo?.google ?? 0, icon: Globe, color: 'stat-purple', hidden: !resumo?.google },
        ]}
      />

      {erro && <div className="admin-error-message" style={{ display: 'block', marginBottom: 16 }}>{erro}</div>}
      {aviso && <div className="admin-success-message" style={{ display: 'block', marginBottom: 16 }}>{aviso}</div>}

      <Sheet>
        <SheetHead title="Contas" subtitle="Pesquise pelo email da pessoa para ver o estado da conta.">
          <SheetSearch
            value={termo}
            onChange={setTermo}
            onEnter={() => navegar({ q: termo, page: 1 })}
            placeholder="Email da pessoa"
            label="Pesquisar utilizadores por email"
          />
        </SheetHead>

        <SheetTabs
          label="Filtrar utilizadores por estado"
          items={tabs}
          value={filtroEstado}
          onChange={(value) => navegar({ estado: value, page: 1 })}
        />

        <SheetBar count={`${utilizadores.length} de ${total}`} />

        {utilizadores.length === 0 ? (
          <SheetEmpty>Nenhuma conta encontrada com estes filtros.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.2fr 1fr .8fr 1fr 210px' }}>
              <thead>
                <tr>
                  <th>Utilizador</th>
                  <th>Email</th>
                  <th>Entrada</th>
                  <th>Último login</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {utilizadores.map((u) => {
                  const ocupado = acaoId === u.id
                  return (
                    <tr key={u.id}>
                      <td className="admin-dt-main" data-label="Utilizador">
                        {u.email ? (
                          <span className="admin-dt-title">{u.email}</span>
                        ) : (
                          <span className="admin-dt-title admin-dt-muted">Sem email</span>
                        )}
                        <span className="admin-dt-meta">
                          {[
                            u.phone,
                            u.isAnonymous ? 'Conta anónima' : null,
                            !u.email && !u.phone && !u.isAnonymous ? 'Conta sem email' : null,
                            `Criada a ${formatDateTime(u.createdAt)}`,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </td>

                      <td className="admin-dt-cell" data-label="Email">
                        {u.confirmed ? (
                          <StatusDot tone="ok">Confirmado</StatusDot>
                        ) : (
                          <StatusDot tone="warning">Por confirmar</StatusDot>
                        )}
                        {u.confirmed && (
                          <span className="admin-dt-meta">{formatDateTime(u.confirmedAt)}</span>
                        )}
                      </td>

                      <td className="admin-dt-cell" data-label="Entrada">
                        {u.hasPassword && u.google
                          ? 'Email + Google'
                          : u.hasPassword
                            ? 'Email e palavra-passe'
                            : u.google
                              ? 'Google (sem palavra-passe)'
                              : '—'}
                      </td>

                      <td className="admin-dt-cell" data-label="Último login">
                        {u.lastSignInAt ? formatDateTime(u.lastSignInAt) : <span className="admin-dt-muted">Nunca entrou</span>}
                      </td>

                      <td className="admin-dt-actions">
                        {!u.confirmed && (
                          <button
                            type="button"
                            className="admin-act admin-act-primary"
                            disabled={ocupado}
                            onClick={() => reenviarConfirmacao(u)}
                          >
                            <MailCheck />
                            {ocupado ? 'A enviar…' : 'Reenviar confirmação'}
                          </button>
                        )}
                        {u.hasPassword && (
                          <button
                            type="button"
                            className="admin-act"
                            disabled={ocupado}
                            onClick={() => enviarReposicao(u)}
                          >
                            <KeyRound />
                            Repor palavra-passe
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <SheetFoot count={`${inicio}–${fim} de ${total}`}>
          <AdminPagination page={page} totalPages={totalPages} onPageChange={(p) => navegar({ page: p })} />
        </SheetFoot>
      </Sheet>
    </div>
  )
}
