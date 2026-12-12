'use client'

import { useState, useCallback, useMemo } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'
import { escapeHtml } from '@/lib/security'
import { reactivateSubscriber } from '@/lib/actions/newsletter'
import RemoveSubscriberModal from '@/components/admin/RemoveSubscriberModal'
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

/**
 * SubscribersTable — Client Component
 *
 * Caixa única dos subscritores: pesquisa, separadores de estado, seleção
 * (só no modo «manual») e as ações por linha.
 *
 * Props:
 *   - subscribers: Array
 *   - sendMode: 'all' | 'manual' | 'random'
 *   - selectedEmails: Set
 *   - onSelectionChange: (emails: Set) => void
 *   - onRefresh: () => void — chamado após ações para re-buscar dados
 */

function formatDate(dateStr) {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleDateString('pt-PT', {
    day: '2-digit', month: 'short', year: 'numeric',
  })
}

export default function SubscribersTable({
  subscribers = [],
  sendMode = 'all',
  selectedEmails = new Set(),
  onSelectionChange,
  onRefresh,
}) {
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [actionLoading, setActionLoading] = useState(null)
  const [removeTarget, setRemoveTarget] = useState(null)

  const filteredSubscribers = useMemo(() => {
    return subscribers.filter((sub) => {
      if (statusFilter !== 'all' && sub.status !== statusFilter) return false
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        if (!sub.email.toLowerCase().includes(q)) return false
      }
      return true
    })
  }, [subscribers, statusFilter, searchQuery])

  const handleCheckboxChange = useCallback((email, checked) => {
    const next = new Set(selectedEmails)
    if (checked) next.add(email)
    else next.delete(email)
    onSelectionChange?.(next)
  }, [selectedEmails, onSelectionChange])

  const ativosFiltrados = filteredSubscribers.filter((s) => s.status === 'active')

  const handleSelectAll = useCallback((checked) => {
    if (checked) {
      onSelectionChange?.(new Set(ativosFiltrados.map((s) => s.email)))
    } else {
      onSelectionChange?.(new Set())
    }
  }, [ativosFiltrados, onSelectionChange])

  const handleReactivate = useCallback(async (id) => {
    setActionLoading(`reactivate-${id}`)
    try {
      const result = await reactivateSubscriber(id)
      if (!result.success) alert(result.error)
      else onRefresh?.()
    } catch {
      alert('Erro ao reativar subscritor.')
    } finally {
      setActionLoading(null)
    }
  }, [onRefresh])

  const showCheckbox = sendMode === 'manual'
  const ativos = subscribers.filter((s) => s.status === 'active').length
  const cancelados = subscribers.filter((s) => s.status !== 'active').length
  const todasMarcadas = ativosFiltrados.length > 0 && ativosFiltrados.every((s) => selectedEmails.has(s.email))
  const colunas = showCheckbox ? '34px 2.4fr 1fr 1fr 54px' : '2.4fr 1fr 1fr 54px'

  return (
    <>
      <Sheet>
        <SheetHead title="Subscritores" subtitle="Quem recebe a newsletter">
          <SheetSearch
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Pesquisar por email"
            label="Pesquisar subscritores"
          />
        </SheetHead>

        <SheetTabs
          label="Filtrar subscritores por estado"
          value={statusFilter}
          onChange={setStatusFilter}
          items={[
            { value: 'all', label: 'Todos', count: subscribers.length },
            { value: 'active', label: 'Ativos', count: ativos },
            { value: 'unsubscribed', label: 'Cancelados', count: cancelados },
          ]}
        />

        <SheetBar
          count={`${filteredSubscribers.length} de ${subscribers.length}${
            showCheckbox ? ` · ${selectedEmails.size} no envio` : ''
          }`}
        >
          {showCheckbox && ativosFiltrados.length > 0 && (
            <label className="admin-sheet-sort" style={{ cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={todasMarcadas}
                onChange={(e) => handleSelectAll(e.target.checked)}
              />
              Selecionar todos
            </label>
          )}
        </SheetBar>

        {filteredSubscribers.length === 0 ? (
          <SheetEmpty>Nenhum subscritor encontrado.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': colunas }}>
              <thead>
                <tr>
                  {showCheckbox && <th aria-label="Selecionar" />}
                  <th>Email</th>
                  <th>Desde</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubscribers.map((sub) => {
                  const ativo = sub.status === 'active'
                  return (
                    <tr key={sub.id}>
                      {showCheckbox && (
                        <td className="admin-ins-check" data-label="Selecionar">
                          {ativo ? (
                            <input
                              type="checkbox"
                              checked={selectedEmails.has(sub.email)}
                              onChange={(e) => handleCheckboxChange(sub.email, e.target.checked)}
                              aria-label={`Incluir ${sub.email} no envio`}
                            />
                          ) : null}
                        </td>
                      )}
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{escapeHtml(sub.email)}</span>
                      </td>
                      <td className="admin-dt-cell admin-dt-muted" data-label="Desde">
                        {formatDate(sub.created_at)}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={ativo ? 'ok' : 'off'}>
                          {ativo ? 'Ativo' : 'Cancelado'}
                        </StatusDot>
                      </td>
                      <td className="admin-dt-actions">
                        {!ativo && (
                          <button
                            type="button"
                            className="admin-act admin-act-primary"
                            disabled={actionLoading === `reactivate-${sub.id}`}
                            onClick={() => handleReactivate(sub.id)}
                          >
                            <RotateCcw />
                            Reativar
                          </button>
                        )}
                        <RowMenu>
                          <button
                            type="button"
                            className="is-danger"
                            onClick={() => setRemoveTarget(sub)}
                          >
                            <Trash2 />
                            {ativo ? 'Remover' : 'Eliminar'}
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

        <SheetFoot
          count={`${filteredSubscribers.length} ${
            filteredSubscribers.length === 1 ? 'subscritor' : 'subscritores'
          }`}
        />
      </Sheet>

      <RemoveSubscriberModal
        isOpen={!!removeTarget}
        subscriber={removeTarget}
        onClose={() => setRemoveTarget(null)}
        onComplete={() => onRefresh?.()}
      />
    </>
  )
}
