'use client'

import { useState, useMemo, useCallback, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Pencil, Archive, ArchiveRestore, Trash2, Save, X, ChevronUp, ChevronDown, Copy, Download, Upload, CalendarDays } from 'lucide-react'
import { escapeHtml } from '@/lib/security'
import { buildCsv, downloadCsv, parseCsv } from '@/lib/csv'
import {
  archiveOrganization,
  restoreOrganization,
  deleteOrganization,
  duplicateOrganization,
  importOrganizationsCsv,
  saveOrganizationTier,
  deleteOrganizationTier,
  reorderOrganizationTier,
} from '@/lib/actions/organizations'
import ConfirmModal from '@/components/admin/ConfirmModal'
import {
  Sheet, SheetHead, SheetSearch, SheetTabs, SheetBar, SheetEmpty,
} from '@/components/admin/AdminTable'

const KIND_LABELS = {
  patrocinador: 'Patrocinador',
  parceiro: 'Parceiro',
  apoio_institucional: 'Apoio Institucional',
}

const KIND_TABS = [
  { value: 'all', label: 'Todos' },
  { value: 'patrocinador', label: 'Patrocinadores' },
  { value: 'parceiro', label: 'Parceiros' },
  { value: 'apoio_institucional', label: 'Apoios Institucionais' },
]

const EMPTY_TIER = { kind: 'patrocinador', name_pt: '', name_en: '', position: '' }

export default function OrganizacoesAdminPage({ organizations = [], tiers = [], lang = 'pt', currentUserRole }) {
  const router = useRouter()
  const [kindFilter, setKindFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [confirmAction, setConfirmAction] = useState(null)
  const [actionLoading, setActionLoading] = useState(null)
  const [tierForm, setTierForm] = useState(EMPTY_TIER)
  const [tierEditingId, setTierEditingId] = useState(null)
  const [tierSaving, setTierSaving] = useState(false)
  const [tierError, setTierError] = useState('')
  const [tierMovingId, setTierMovingId] = useState(null)
  const [duplicatingId, setDuplicatingId] = useState(null)
  const [importing, setImporting] = useState(false)
  const [importMessage, setImportMessage] = useState('')
  const fileInputRef = useRef(null)

  const ehSuper = currentUserRole === 'superadmin'

  const handleExportCsv = useCallback(() => {
    const headers = ['name', 'kind', 'tier', 'logo_url', 'description_pt', 'description_en', 'website_url', 'instagram_url', 'linkedin_url', 'facebook_url']
    const rows = organizations.map((org) => [
      org.name || '',
      org.kind || '',
      org.tier?.name_pt || '',
      org.logo_url || '',
      org.description_pt || '',
      org.description_en || '',
      org.website_url || '',
      org.instagram_url || '',
      org.linkedin_url || '',
      org.facebook_url || '',
    ])
    downloadCsv(`organizacoes-${new Date().toISOString().slice(0, 10)}.csv`, buildCsv(headers, rows))
  }, [organizations])

  const handleImportFile = useCallback(async (file) => {
    if (!file) return
    setImportMessage('')
    setImporting(true)
    try {
      const text = await file.text()
      const rows = parseCsv(text)
      if (rows.length === 0) {
        setImportMessage('O ficheiro CSV não tem linhas para importar.')
        return
      }
      const result = await importOrganizationsCsv(rows)
      if (!result.success) {
        setImportMessage(result.error || 'Erro ao importar CSV.')
      } else {
        setImportMessage(`Importadas ${result.imported} organizações${result.skipped ? ` (${result.skipped} ignoradas)` : ''}.`)
        router.refresh()
      }
    } catch {
      setImportMessage('Não foi possível ler o ficheiro CSV.')
    } finally {
      setImporting(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }, [router])

  const handleDuplicate = useCallback(async (id) => {
    setDuplicatingId(id)
    try {
      const result = await duplicateOrganization(id)
      if (!result.success) alert(result.error)
      else router.refresh()
    } finally {
      setDuplicatingId(null)
    }
  }, [router])

  const sortedTiers = useMemo(() => {
    const kindOrder = ['patrocinador', 'parceiro', 'apoio_institucional']
    return [...tiers].sort((a, b) => {
      const ka = kindOrder.indexOf(a.kind)
      const kb = kindOrder.indexOf(b.kind)
      if (ka !== kb) return ka - kb
      if ((a.position ?? 0) !== (b.position ?? 0)) return (a.position ?? 0) - (b.position ?? 0)
      return (a.name_pt || '').localeCompare(b.name_pt || '', 'pt')
    })
  }, [tiers])

  const tabs = useMemo(() => KIND_TABS.map((tab) => ({
    ...tab,
    count: tab.value === 'all'
      ? organizations.length
      : organizations.filter((org) => org.kind === tab.value).length,
  })), [organizations])

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return organizations.filter((org) => {
      if (kindFilter !== 'all' && org.kind !== kindFilter) return false
      if (q && !(org.name || '').toLowerCase().includes(q)) return false
      return true
    })
  }, [organizations, kindFilter, searchQuery])

  const handleRestore = useCallback(async (id) => {
    setActionLoading(`restore-${id}`)
    try {
      const result = await restoreOrganization(id)
      if (!result.success) alert(result.error)
      else router.refresh()
    } finally {
      setActionLoading(null)
    }
  }, [router])

  const handleMoveTier = useCallback(async (id, direction) => {
    setTierMovingId(id)
    try {
      const result = await reorderOrganizationTier(id, direction)
      if (!result.success) alert(result.error)
      else router.refresh()
    } finally {
      setTierMovingId(null)
    }
  }, [router])

  const handleDeleteTier = useCallback(async (id) => {
    if (!confirm('Remover este nível? As organizações que o usam ficam sem nível.')) return
    const result = await deleteOrganizationTier(id)
    if (!result.success) alert(result.error)
    else router.refresh()
  }, [router])

  const handleSaveTier = useCallback(async (e) => {
    e.preventDefault()
    setTierError('')
    setTierSaving(true)
    try {
      const result = await saveOrganizationTier(
        tierEditingId ? { ...tierForm, id: tierEditingId } : tierForm
      )
      if (!result.success) {
        setTierError(result.error || 'Erro ao guardar nível.')
      } else {
        setTierForm(EMPTY_TIER)
        setTierEditingId(null)
        router.refresh()
      }
    } finally {
      setTierSaving(false)
    }
  }, [tierForm, tierEditingId, router])

  return (
    <>
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Eventos</span>
          <h1 className="admin-page-title">Organizações</h1>
          <p className="admin-page-subtitle">
            Patrocinadores, parceiros e apoios institucionais — reutilizáveis em vários eventos.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={handleExportCsv} disabled={organizations.length === 0}>
            <Download size={16} /> Exportar CSV
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
          >
            <Upload size={16} /> {importing ? 'A importar...' : 'Importar CSV'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            style={{ display: 'none' }}
            onChange={(e) => handleImportFile(e.target.files?.[0])}
          />
          <Link href={`/${lang}/admin/organizacoes/new`} className="admin-btn admin-btn-primary">
            <Plus size={16} /> Nova organização
          </Link>
        </div>
      </div>
      {importMessage && (
        <p style={{ fontSize: 13, marginBottom: 16, color: 'var(--admin-text-muted)' }} role="status">
          {importMessage}
        </p>
      )}

      {/* Níveis configuráveis */}
      <section className="admin-card" style={{ marginBottom: 24, padding: 20 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 4px' }}>Níveis de destaque</h2>
        <p style={{ fontSize: 13, color: 'var(--admin-text-muted)', margin: '0 0 16px' }}>
          Configure os níveis por tipo (ex.: Destaque, Ouro, Prata). A posição menor aparece primeiro; use as setas para mudar a ordem.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {sortedTiers.length === 0 && (
            <span style={{ fontSize: 13, color: 'var(--admin-text-muted)' }}>Ainda não há níveis.</span>
          )}
          {sortedTiers.map((tier) => {
            const peers = sortedTiers.filter((t) => t.kind === tier.kind)
            const peerIndex = peers.findIndex((t) => t.id === tier.id)
            const moving = tierMovingId === tier.id
            return (
            <div key={tier.id} style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px',
              border: '1px solid var(--admin-border)', borderRadius: 10, fontSize: 13,
            }}>
              <strong>{tier.name_pt}</strong>
              <span style={{ color: 'var(--admin-text-muted)' }}>
                {KIND_LABELS[tier.kind] || tier.kind} · #{tier.position}
              </span>
              <button
                type="button"
                className="admin-btn admin-btn-sm"
                title="Mover para cima"
                aria-label={`Mover ${tier.name_pt} para cima`}
                disabled={moving || peerIndex === 0}
                onClick={() => handleMoveTier(tier.id, 'up')}
              >
                <ChevronUp size={13} />
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-sm"
                title="Mover para baixo"
                aria-label={`Mover ${tier.name_pt} para baixo`}
                disabled={moving || peerIndex === peers.length - 1}
                onClick={() => handleMoveTier(tier.id, 'down')}
              >
                <ChevronDown size={13} />
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-sm"
                title="Editar nível"
                onClick={() => {
                  setTierEditingId(tier.id)
                  setTierForm({
                    kind: tier.kind,
                    name_pt: tier.name_pt,
                    name_en: tier.name_en || '',
                    position: tier.position ?? 0,
                  })
                }}
              >
                <Pencil size={13} />
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-sm admin-btn-danger"
                title="Remover nível"
                onClick={() => handleDeleteTier(tier.id)}
              >
                <Trash2 size={13} />
              </button>
            </div>
            )
          })}
        </div>

        <form onSubmit={handleSaveTier} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
          <div className="admin-form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: 12 }}>Tipo</label>
            <select
              value={tierForm.kind}
              onChange={(e) => setTierForm((f) => ({ ...f, kind: e.target.value }))}
              className="admin-input"
            >
              {Object.entries(KIND_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div className="admin-form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: 12 }}>Nome (PT)</label>
            <input
              type="text"
              value={tierForm.name_pt}
              onChange={(e) => setTierForm((f) => ({ ...f, name_pt: e.target.value }))}
              className="admin-input"
              placeholder="Ex.: Destaque"
              required
            />
          </div>
          <div className="admin-form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: 12 }}>Nome (EN)</label>
            <input
              type="text"
              value={tierForm.name_en}
              onChange={(e) => setTierForm((f) => ({ ...f, name_en: e.target.value }))}
              className="admin-input"
              placeholder="Ex.: Featured"
            />
          </div>
          <div className="admin-form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: 12 }}>Posição</label>
            <input
              type="number"
              value={tierForm.position}
              onChange={(e) => setTierForm((f) => ({ ...f, position: e.target.value }))}
              className="admin-input"
              style={{ width: 90 }}
              step={1}
              placeholder="10"
            />
          </div>
          <button type="submit" className="admin-btn admin-btn-primary" disabled={tierSaving}>
            <Save size={15} /> {tierEditingId ? 'Atualizar nível' : 'Adicionar nível'}
          </button>
          {tierEditingId && (
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => { setTierEditingId(null); setTierForm(EMPTY_TIER); setTierError('') }}
            >
              <X size={15} /> Cancelar
            </button>
          )}
        </form>
        {tierError && <p style={{ color: '#b91c1c', fontSize: 13, marginTop: 8 }}>{tierError}</p>}
      </section>

      <Sheet>
        <SheetHead title="Organizações" subtitle="Dados reutilizáveis entre eventos">
          <SheetSearch
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Pesquisar por nome"
            label="Pesquisar organizações"
          />
        </SheetHead>

        <SheetTabs
          label="Filtrar organizações por tipo"
          items={tabs}
          value={kindFilter}
          onChange={setKindFilter}
        />

        <SheetBar count={`${filtered.length} de ${organizations.length}`} />

        {filtered.length === 0 ? (
          <SheetEmpty>Nenhuma organização encontrada.</SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.3fr .85fr .85fr .7fr 54px' }}>
              <thead>
                <tr>
                  <th>Organização</th>
                  <th>Tipo</th>
                  <th>Nível</th>
                  <th>Eventos</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((org) => (
                  <tr key={org.id} style={org.is_archived ? { opacity: 0.55 } : undefined}>
                    <td className="admin-dt-main">
                      <span className="admin-dt-title">
                        {escapeHtml(org.name)}
                        {org.is_archived ? ' (arquivada)' : ''}
                      </span>
                      <span className="admin-dt-meta">
                        {org.website_url || 'Sem website'}
                      </span>
                    </td>
                    <td className="admin-dt-cell" data-label="Tipo">
                      {KIND_LABELS[org.kind] || org.kind}
                    </td>
                    <td className="admin-dt-cell admin-dt-muted" data-label="Nível">
                      {org.tier?.name_pt || '—'}
                    </td>
                    <td className="admin-dt-cell admin-dt-muted" data-label="Eventos">
                      <span title={`Aparece em ${org.events_count ?? 0} evento(s)`}>
                        <CalendarDays size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} aria-hidden="true" />
                        {org.events_count ?? 0}
                      </span>
                    </td>
                    <td className="admin-dt-actions">
                      <Link href={`/${lang}/admin/organizacoes/${org.id}`} className="admin-act admin-act-primary">
                        <Pencil /> Editar
                      </Link>
                      <button
                        type="button"
                        className="admin-act"
                        onClick={() => handleDuplicate(org.id)}
                        disabled={duplicatingId === org.id}
                        title="Criar uma cópia desta organização"
                      >
                        <Copy /> Duplicar
                      </button>
                      {!org.is_archived ? (
                        <button
                          type="button"
                          className="admin-act"
                          onClick={() => setConfirmAction({ type: 'archive', id: org.id, name: org.name })}
                          disabled={actionLoading === `archive-${org.id}`}
                        >
                          <Archive /> Arquivar
                        </button>
                      ) : (
                        ehSuper && (
                          <button
                            type="button"
                            className="admin-act"
                            onClick={() => handleRestore(org.id)}
                            disabled={actionLoading === `restore-${org.id}`}
                          >
                            <ArchiveRestore /> Restaurar
                          </button>
                        )
                      )}
                      {ehSuper && (
                        <button
                          type="button"
                          className="admin-act is-danger"
                          onClick={() => setConfirmAction({ type: 'delete', id: org.id, name: org.name })}
                          disabled={actionLoading === `delete-${org.id}`}
                        >
                          <Trash2 /> Eliminar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Sheet>

      <ConfirmModal
        isOpen={!!confirmAction}
        onClose={() => setConfirmAction(null)}
        onConfirm={async () => {
          if (!confirmAction) return
          setActionLoading(`${confirmAction.type}-${confirmAction.id}`)
          try {
            const result = confirmAction.type === 'archive'
              ? await archiveOrganization(confirmAction.id)
              : await deleteOrganization(confirmAction.id)
            if (!result.success) alert(result.error)
            else router.refresh()
          } finally {
            setActionLoading(null)
            setConfirmAction(null)
          }
        }}
        title={confirmAction?.type === 'delete' ? 'Eliminar definitivamente?' : 'Arquivar organização?'}
        message={
          confirmAction?.type === 'delete'
            ? `"${confirmAction?.name}" será removida permanentemente e desligada de todos os eventos.`
            : `"${confirmAction?.name}" deixa de aparecer nos eventos, mas pode ser restaurada depois.`
        }
        confirmLabel={confirmAction?.type === 'delete' ? 'Eliminar' : 'Arquivar'}
        variant={confirmAction?.type === 'delete' ? 'danger' : 'warning'}
        loading={!!actionLoading && actionLoading.startsWith(confirmAction?.type ?? '')}
      />
    </>
  )
}
