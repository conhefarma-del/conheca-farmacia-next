'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Plus, Pencil, Trash2, Archive, ArchiveRestore, Layers } from 'lucide-react'
import {
  deleteFlashcardDeck,
  archiveFlashcardDeck,
} from '@/lib/actions/flashcards'
import ConfirmModal from '@/components/admin/ConfirmModal'
import RowMenu from '@/components/admin/RowMenu'
import KpiCards, { KPI_ICONS } from '@/components/admin/KpiCards'
import {
  Sheet,
  SheetHead,
  SheetBar,
  SheetEmpty,
  SheetFoot,
  StatusDot,
} from '@/components/admin/AdminTable'

/**
 * FlashcardsListPage — listagem admin dos decks de flashcards.
 * Uma caixa com os decks, os cartões publicados e o estado.
 */

function estadoDoDeck(deck) {
  if (deck.is_archived) return { tone: 'off', label: 'Arquivado' }
  if (deck.status === 'published') return { tone: 'ok', label: 'Publicado' }
  return { tone: 'draft', label: 'Rascunho' }
}

export default function FlashcardsListPage({ decks = [], stats, currentUserRole }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)

  const isSuper = currentUserRole === 'superadmin'

  const handleArchive = async (id) => {
    setBusy(true)
    setError('')
    try {
      const res = await archiveFlashcardDeck(id)
      if (!res.ok) setError(res.error)
      router.refresh()
    } catch {
      setError('Erro ao arquivar deck.')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) return
    setBusy(true)
    setError('')
    try {
      const res = await deleteFlashcardDeck(confirmDelete.id)
      if (!res.ok) setError(res.error)
      setConfirmDelete(null)
      router.refresh()
    } catch {
      setError('Erro ao eliminar deck.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Estudo</span>
          <h1 className="admin-page-title">Flashcards</h1>
          <p className="admin-page-subtitle">Decks de repetição espaçada ligados ao banco de Medicamentos.</p>
        </div>
        <Link href="/pt/admin/flashcards/decks/new" className="admin-btn admin-btn-primary">
          <Plus size={16} />
          Novo deck
        </Link>
      </div>

      <KpiCards
        items={[
          { key: 'decks', label: 'Decks', value: stats?.decks ?? 0, icon: KPI_ICONS.decks, color: 'stat-blue' },
          { key: 'publishedDecks', label: 'Decks publicados', value: stats?.publishedDecks ?? 0, icon: KPI_ICONS.published, color: 'stat-green' },
          { key: 'cards', label: 'Cartões', value: stats?.cards ?? 0, icon: KPI_ICONS.total, color: 'stat-orange' },
          { key: 'publishedCards', label: 'Cartões publicados', value: stats?.publishedCards ?? 0, icon: KPI_ICONS.published, color: 'stat-cyan' },
        ]}
      />

      {error && <div className="admin-form-error">{error}</div>}

      <Sheet>
        <SheetHead title="Decks" subtitle="Cada deck segue um prefixo ATC" />
        <SheetBar count={`${decks.length} ${decks.length === 1 ? 'deck' : 'decks'}`} />

        {decks.length === 0 ? (
          <SheetEmpty>Sem decks ainda. Cria o primeiro deck de flashcards.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.8fr 1fr 1fr 54px' }}>
              <thead>
                <tr>
                  <th>Deck</th>
                  <th>Cartões</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {decks.map((deck) => {
                  const estado = estadoDoDeck(deck)
                  return (
                    <tr key={deck.id}>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">
                          <span
                            className="deck-color-dot"
                            style={{ background: deck.color }}
                            aria-hidden="true"
                          />{' '}
                          {deck.name_pt}
                        </span>
                        <span className="admin-dt-meta">
                          {[deck.atc_prefix, deck.name_en].filter(Boolean).join(' · ') || 'Sem ATC'}
                        </span>
                      </td>
                      <td className="admin-dt-cell admin-dt-num" data-label="Cartões">
                        {deck.publishedCount}/{deck.cardCount}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                      </td>
                      <td className="admin-dt-actions">
                        <Link
                          href={`/pt/admin/flashcards/decks/${deck.id}`}
                          className="admin-act admin-act-primary"
                        >
                          <Pencil />
                          Editar
                        </Link>
                        <RowMenu>
                          <button type="button" disabled={busy} onClick={() => handleArchive(deck.id)}>
                            {deck.is_archived ? <ArchiveRestore /> : <Archive />}
                            {deck.is_archived ? 'Restaurar' : 'Arquivar'}
                          </button>
                          {isSuper && (
                            <button
                              type="button"
                              className="is-danger"
                              disabled={busy}
                              onClick={() => setConfirmDelete(deck)}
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

        <SheetFoot count={`${decks.length} ${decks.length === 1 ? 'deck' : 'decks'}`} />
      </Sheet>

      {!isSuper && (
        <p className="admin-note" style={{ marginTop: 14, fontSize: 12, opacity: 0.6 }}>
          <Layers size={13} /> Eliminar decks é exclusivo de superadmin — usa arquivar.
        </p>
      )}

      <ConfirmModal
        open={!!confirmDelete}
        title="Eliminar deck"
        message={`Eliminar o deck "${confirmDelete?.name_pt}"? Esta ação não pode ser revertida.`}
        confirmLabel="Eliminar"
        danger
        onConfirm={handleDelete}
        onClose={() => setConfirmDelete(null)}
      />
    </div>
  )
}
