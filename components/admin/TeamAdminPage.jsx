'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, ShieldCheck, UserCog, Users } from 'lucide-react'
import { createAdminAccount, updateAdminRole, deleteAdminAccount } from '@/lib/actions/equipa'
import ConfirmModal from '@/components/admin/ConfirmModal'
import RowMenu from '@/components/admin/RowMenu'
import KpiCards, { KPI_ICONS } from '@/components/admin/KpiCards'
import {
  Sheet,
  SheetHead,
  SheetSearch,
  SheetBar,
  SheetEmpty,
  SheetFoot,
  StatusDot,
} from '@/components/admin/AdminTable'

/**
 * TeamAdminPage — quem administra o painel.
 * Só o superadmin chega aqui: a página de servidor já verifica o nível.
 */

const NIVEIS = [
  { value: 'admin', label: 'Admin · redacção' },
  { value: 'superadmin', label: 'Superadmin · tudo' },
]

function formatDate(value) {
  if (!value) return 'Nunca'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return 'Nunca'
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function TeamAdminPage({ users = [], currentUserId }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [confirmar, setConfirmar] = useState(null)
  const [procura, setProcura] = useState('')
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'admin' })

  const visiveis = users.filter((u) => {
    const t = procura.trim().toLowerCase()
    if (!t) return true
    return (u.name || '').toLowerCase().includes(t) || (u.email || '').toLowerCase().includes(t)
  })

  const superadmins = users.filter((u) => u.role === 'superadmin').length
  const nuncaEntraram = users.filter((u) => !u.lastSignInAt).length

  const criar = async (e) => {
    e.preventDefault()
    setErro('')
    setAviso('')
    setBusy(true)
    try {
      const res = await createAdminAccount(form)
      if (!res.success) {
        setErro(res.error)
        return
      }
      setAviso(`Conta criada para ${form.email}. Entrega a palavra-passe provisória e a pessoa muda-a no primeiro login.`)
      setForm({ name: '', email: '', password: '', role: 'admin' })
      setAberto(false)
      router.refresh()
    } catch {
      setErro('Erro ao criar o administrador.')
    } finally {
      setBusy(false)
    }
  }

  const mudarNivel = async (user, role) => {
    setErro('')
    setAviso('')
    setBusy(true)
    try {
      const res = await updateAdminRole({ userId: user.userId, role })
      if (!res.success) setErro(res.error)
      else {
        setAviso(`Nível de ${user.name || user.email} passou a ${role}.`)
        router.refresh()
      }
    } catch {
      setErro('Erro ao mudar o nível.')
    } finally {
      setBusy(false)
    }
  }

  const eliminar = async () => {
    if (!confirmar) return
    setErro('')
    setAviso('')
    setBusy(true)
    try {
      const res = await deleteAdminAccount(confirmar.userId)
      if (!res.success) setErro(res.error)
      else {
        setAviso(`Conta de ${confirmar.email} eliminada.`)
        router.refresh()
      }
    } catch {
      setErro('Erro ao eliminar o administrador.')
    } finally {
      setBusy(false)
      setConfirmar(null)
    }
  }

  return (
    <>
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Equipa</span>
          <h1 className="admin-page-title">Administradores</h1>
          <p className="admin-page-subtitle">Quem entra no painel, com que nível e quando entrou pela última vez.</p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => setAberto((v) => !v)}>
            <Plus size={16} />
            Novo administrador
          </button>
        </div>
      </div>

      <KpiCards
        items={[
          { key: 'total', label: 'Administradores', value: users.length, icon: Users, color: 'stat-blue' },
          { key: 'super', label: 'Superadmins', value: superadmins, icon: ShieldCheck, color: 'stat-green' },
          { key: 'nunca', label: 'Ainda sem login', value: nuncaEntraram, icon: KPI_ICONS.waiting, color: 'stat-orange' },
        ]}
      />

      {erro && <div className="admin-message admin-error-message">{erro}</div>}
      {aviso && <div className="admin-message admin-success-message">{aviso}</div>}

      <Sheet>
        <SheetHead title="Administradores" subtitle="O segundo fator é pedido no primeiro login">
          <SheetSearch
            value={procura}
            onChange={setProcura}
            placeholder="Nome ou email"
            label="Pesquisar administradores"
          />
        </SheetHead>

        {aberto && (
          <form onSubmit={criar} className="admin-equipa-form">
            <div className="admin-form-group">
              <label htmlFor="equipa-nome">Nome</label>
              <input
                id="equipa-nome"
                type="text"
                className="admin-input"
                value={form.name}
                required
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="admin-form-group">
              <label htmlFor="equipa-email">Email</label>
              <input
                id="equipa-email"
                type="email"
                className="admin-input"
                value={form.email}
                required
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div className="admin-form-group">
              <label htmlFor="equipa-pass">Palavra-passe provisória</label>
              <input
                id="equipa-pass"
                type="text"
                className="admin-input"
                value={form.password}
                required
                minLength={10}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="mínimo 10, com letras e números"
              />
            </div>
            <div className="admin-form-group">
              <label htmlFor="equipa-nivel">Nível</label>
              <select
                id="equipa-nivel"
                className="admin-input"
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              >
                {NIVEIS.map((n) => (
                  <option key={n.value} value={n.value}>{n.label}</option>
                ))}
              </select>
            </div>
            <div className="admin-equipa-form-actions">
              <button type="submit" className="admin-btn admin-btn-primary" disabled={busy}>
                {busy ? 'A criar…' : 'Criar conta'}
              </button>
              <button type="button" className="admin-btn" onClick={() => setAberto(false)}>
                Cancelar
              </button>
            </div>
          </form>
        )}

        <SheetBar count={`${visiveis.length} de ${users.length}`} />

        {visiveis.length === 0 ? (
          <SheetEmpty>Nenhum administrador encontrado.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.4fr 1fr 1fr 54px' }}>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Nível</th>
                  <th>Último acesso</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((u) => {
                  const souEu = u.userId === currentUserId
                  return (
                    <tr key={u.userId}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">
                          {u.name || 'Sem nome'}
                          {souEu ? ' (você)' : ''}
                        </span>
                        <span className="admin-dt-meta">{u.email}</span>
                      </td>
                      <td className="admin-dt-cell" data-label="Nível">
                        <StatusDot tone={u.role === 'superadmin' ? 'ok' : 'draft'}>
                          {u.role === 'superadmin' ? 'Superadmin' : 'Admin'}
                        </StatusDot>
                      </td>
                      <td className="admin-dt-cell admin-dt-muted" data-label="Último acesso">
                        {formatDate(u.lastSignInAt)}
                      </td>
                      <td className="admin-dt-actions">
                        <RowMenu>
                          <button
                            type="button"
                            disabled={busy || souEu || u.role === 'superadmin'}
                            onClick={() => mudarNivel(u, 'superadmin')}
                          >
                            <ShieldCheck />
                            Passar a superadmin
                          </button>
                          <button
                            type="button"
                            disabled={busy || souEu || u.role === 'admin'}
                            onClick={() => mudarNivel(u, 'admin')}
                          >
                            <UserCog />
                            Passar a admin
                          </button>
                          <button
                            type="button"
                            className="is-danger"
                            disabled={busy || souEu}
                            onClick={() => setConfirmar(u)}
                          >
                            <Trash2 />
                            Eliminar
                          </button>
                        </RowMenu>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <SheetFoot count={`${users.length} ${users.length === 1 ? 'administrador' : 'administradores'}`} />
      </Sheet>

      <ConfirmModal
        isOpen={!!confirmar}
        onClose={() => setConfirmar(null)}
        onConfirm={eliminar}
        title="Eliminar administrador?"
        message={`A conta de ${confirmar?.email || ''} perde o acesso ao painel. Esta ação não pode ser revertida.`}
        confirmLabel="Eliminar"
        variant="danger"
        loading={busy}
      />
    </>
  )
}
