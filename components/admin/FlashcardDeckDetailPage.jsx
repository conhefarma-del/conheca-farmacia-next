'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Plus, Pencil, Trash2, Archive, ArchiveRestore } from 'lucide-react'
import FlashcardDeckForm from '@/components/admin/FlashcardDeckForm'
import { archiveFlashcard, deleteFlashcard } from '@/lib/actions/flashcards'
import ConfirmModal from '@/components/admin/ConfirmModal'
import RowMenu from '@/components/admin/RowMenu'
import {
  Sheet,
  SheetHead,
  SheetBar,
  SheetEmpty,
  SheetFoot,
  StatusDot,
} from '@/components/admin/AdminTable'

const TYPE_LABELS = {
  mecanismo: 'Mecanismo',
  classe: 'Classe',
  perfil: 'Perfil',
  interacao: 'Interação',
  manual: 'Manual',
}

/**
 * FlashcardDeckDetailPage — form do deck + os cartões numa caixa única,
 * com editar/arquivar/eliminar por cartão.
 */
export default function FlashcardDeckDetailPage({ deck, cards = [] }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)

  const handleArchive = async (id) => {
    setBusy(true)
    setError('')
    try {
      const res = await archiveFlashcard(id)
      if (!res.ok) setError(res.error)
      router.refresh()
    } catch {
      setError('Erro ao arquivar cartão.')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) return
    setBusy(true)
    setError('')
    try {
      const res = await deleteFlashcard(confirmDelete.id)
      if (!res.ok) setError(res.error)
      setConfirmDelete(null)
      router.refresh()
    } catch {
      setError('Erro ao eliminar cartão.')
    } finally {
      setBusy(false)
    }
  }

  const publicados = cards.filter((c) => c.status === 'published' && !c.is_archived).length

  return (
    <div>
      <FlashcardDeckForm mode="edit" initialData={deck} />

      <div className="admin-section-divider" />

      <Sheet>
        <SheetHead
          title="Cartões do deck"
          subtitle={`${publicados} publicados · ${cards.length} no total`}
        >
          <Link
            href={`/pt/admin/flashcards/cards/new?deck=${deck.id}`}
            className="admin-btn admin-btn-primary"
          >
            <Plus size={16} />
            Adicionar cartão
          </Link>
        </SheetHead>

        {error && <div className="admin-form-error">{error}</div>}

        {cards.length === 0 ? (
          <SheetEmpty>
            Sem cartões neste deck ainda. Usa «Adicionar cartão» e a geração a partir de um fármaco.
          </SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '3fr 1fr 54px' }}>
              <thead>
                <tr>
                  <th>Frente</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {cards.map((card) => {
                  const estado = card.is_archived
                    ? { tone: 'off', label: 'Arquivado' }
                    : card.status === 'published'
                      ? { tone: 'ok', label: 'Publicado' }
                      : { tone: 'draft', label: 'Rascunho' }
                  return (
                    <tr key={card.id}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">
                          {card.front_pt.length > 90 ? `${card.front_pt.slice(0, 90)}…` : card.front_pt}
                        </span>
                        <span className="admin-dt-meta">
                          {TYPE_LABELS[card.card_type] || card.card_type}
                        </span>
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                      </td>
                      <td className="admin-dt-actions">
                        <Link
                          href={`/pt/admin/flashcards/cards/${card.id}`}
                          className="admin-act admin-act-primary"
                        >
                          <Pencil />
                          Editar
                        </Link>
                        <RowMenu>
                          <button type="button" disabled={busy} onClick={() => handleArchive(card.id)}>
                            {card.is_archived ? <ArchiveRestore /> : <Archive />}
                            {card.is_archived ? 'Restaurar' : 'Arquivar'}
                          </button>
                          <button
                            type="button"
                            className="is-danger"
                            disabled={busy}
                            onClick={() => setConfirmDelete(card)}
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

        <SheetFoot count={`${cards.length} ${cards.length === 1 ? 'cartão' : 'cartões'}`} />
      </Sheet>

      <ConfirmModal
        open={!!confirmDelete}
        title="Eliminar cartão"
        message="Eliminar este cartão? Esta ação não pode ser revertida (os progressos associados são apagados)."
        confirmLabel="Eliminar"
        danger
        onConfirm={handleDelete}
        onClose={() => setConfirmDelete(null)}
      />
    </div>
  )
}
