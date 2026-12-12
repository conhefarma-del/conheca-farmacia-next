'use client'

import { Fragment, useMemo, useState } from 'react'
import Link from 'next/link'
import { Pencil, Archive, ArchiveRestore, Trash2, FileText, FlaskConical } from 'lucide-react'
import AdminPagination from './AdminPagination'
import InlineProfileForm from './InlineProfileForm'
import InlinePharmacologyForm from './InlinePharmacologyForm'
import RowMenu from '@/components/admin/RowMenu'
import {
  Sheet,
  SheetHead,
  SheetSearch,
  SheetTabs,
  SheetBar,
  SheetSort,
  SheetEmpty,
  SheetFoot,
  StatusDot,
} from '@/components/admin/AdminTable'

// Filtro alfabético: letras A–Z pela inicial do nome (PT ou EN), sem diacríticos
// ("Ácido" agrupa em A). Letras sem fármacos aparecem desactivadas.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

function initialOf(name) {
  const ch = (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .charAt(0)
    .toUpperCase()
  return /[A-Z]/.test(ch) ? ch : ''
}

function estadoDoFarmaco(d) {
  if (d.is_archived) return { tone: 'off', label: 'Arquivado' }
  if (d.status === 'published') return { tone: 'ok', label: 'Publicado' }
  if (d.status === 'draft') return { tone: 'draft', label: 'Rascunho' }
  return { tone: 'off', label: 'Sem estado' }
}

function estadoDoConteudo(status) {
  if (status === 'published') return 'publicado'
  if (status === 'draft') return 'rascunho'
  return null
}

/**
 * Tabela de fármacos com filtros (busca, ordem, grupo/classe, letra inicial,
 * estado) e paginação.
 *  - `limit` (ex.: 10): modo «visão geral» — só as primeiras N + «Ver todos».
 *  - sem `limit`: modo completo — páginaSize por página com paginação.
 */
export default function DrugAdminTable({
  drugs = [],
  currentUserRole,
  limit = null,
  pageSize = 25,
  viewAllHref = null,
  viewAllLabel = 'Ver todos os fármacos',
  onProfile,
  onPharmacology,
  onEdit,
  onArchive,
  onRestore,
  onDelete,
  inlineForms = false,
  onMessage,
  onReload,
}) {
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('default') // default | alpha | atc
  const [groupFilter, setGroupFilter] = useState('')
  const [alphaLetter, setAlphaLetter] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [expandedDrugId, setExpandedDrugId] = useState(null)
  const [expandedPanel, setExpandedPanel] = useState(null) // 'profile' | 'pharmacology' | null

  const isSuper = currentUserRole === 'superadmin'

  const groups = useMemo(() => {
    const set = new Set()
    drugs.forEach((d) => { if (d.class_pt) set.add(d.class_pt) })
    return [...set].sort((a, b) => a.localeCompare(b, 'pt'))
  }, [drugs])

  const letterCounts = useMemo(() => {
    const counts = {}
    drugs.forEach((d) => {
      const a = initialOf(d.name_pt)
      const b = initialOf(d.name_en)
      if (a) counts[a] = (counts[a] || 0) + 1
      if (b && b !== a) counts[b] = (counts[b] || 0) + 1
    })
    return counts
  }, [drugs])

  const filtered = useMemo(() => {
    const termo = search.trim().toLowerCase()
    let list = drugs.filter((d) => {
      const okBusca =
        !termo ||
        (d.name_pt && d.name_pt.toLowerCase().includes(termo)) ||
        (d.name_en && d.name_en.toLowerCase().includes(termo)) ||
        (d.slug && d.slug.toLowerCase().includes(termo)) ||
        (d.aliases || []).some((a) => a.toLowerCase().includes(termo))
      const okGrupo = !groupFilter || d.class_pt === groupFilter
      const okLetra =
        !alphaLetter ||
        initialOf(d.name_pt) === alphaLetter ||
        initialOf(d.name_en) === alphaLetter
      const okStatus =
        statusFilter === 'all' ||
        (statusFilter === 'archived' ? d.is_archived : !d.is_archived && d.status === statusFilter)
      return okBusca && okGrupo && okLetra && okStatus
    })
    if (sortBy === 'alpha') list = [...list].sort((a, b) => (a.name_pt || '').localeCompare(b.name_pt || '', 'pt'))
    else if (sortBy === 'atc') list = [...list].sort((a, b) => (a.atc_code || '').localeCompare(b.atc_code || ''))
    return list
  }, [drugs, search, sortBy, groupFilter, alphaLetter, statusFilter])

  const totalShown = filtered.length
  const totalPages = limit ? 1 : Math.max(1, Math.ceil(totalShown / pageSize))
  const safePage = Math.min(page, totalPages)

  const visible = useMemo(() => {
    if (limit) return filtered.slice(0, limit)
    const start = (safePage - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, limit, pageSize, safePage])

  const rangeStart = limit ? 1 : (safePage - 1) * pageSize + 1
  const rangeEnd = limit ? Math.min(limit, totalShown) : Math.min(safePage * pageSize, totalShown)

  const toggleExpand = (drugId, panel) => {
    if (expandedDrugId === drugId && expandedPanel === panel) {
      setExpandedDrugId(null)
      setExpandedPanel(null)
    } else {
      setExpandedDrugId(drugId)
      setExpandedPanel(panel)
    }
  }

  const handleInlineSaved = (ok, text) => {
    if (onMessage) onMessage(ok, text)
    if (ok && onReload) onReload()
    setExpandedDrugId(null)
    setExpandedPanel(null)
  }

  const publicados = drugs.filter((d) => d.status === 'published' && !d.is_archived).length
  const rascunhos = drugs.filter((d) => d.status !== 'published' && !d.is_archived).length
  const arquivados = drugs.filter((d) => d.is_archived).length

  return (
    <Sheet>
      <SheetHead title="Fármacos" subtitle="Nome, classe e número de interações">
        <SheetSearch
          value={search}
          onChange={(value) => { setSearch(value); setPage(1) }}
          placeholder="Nome, slug ou alias"
          label="Pesquisar fármacos"
        />
        {viewAllHref ? (
          <Link href={viewAllHref} className="admin-btn">
            {viewAllLabel}
          </Link>
        ) : null}
      </SheetHead>

      <SheetTabs
        label="Filtrar fármacos por estado"
        value={statusFilter}
        onChange={(value) => { setStatusFilter(value); setPage(1) }}
        items={[
          { value: 'all', label: 'Todos', count: drugs.length },
          { value: 'published', label: 'Publicados', count: publicados },
          { value: 'draft', label: 'Rascunhos', count: rascunhos },
          { value: 'archived', label: 'Arquivados', count: arquivados },
        ]}
      />

      <SheetBar count={`${visible.length} de ${totalShown}`}>
        <SheetSort
          label="Ordenar"
          value={sortBy}
          onChange={(value) => { setSortBy(value); setPage(1) }}
          options={[
            { value: 'default', label: 'Ordem padrão' },
            { value: 'alpha', label: 'Alfabética' },
            { value: 'atc', label: 'Classificação ATC' },
          ]}
        />
        <SheetSort
          label="Classe"
          value={groupFilter}
          onChange={(value) => { setGroupFilter(value); setPage(1) }}
          options={[
            { value: '', label: 'Todas' },
            ...groups.map((g) => ({ value: g, label: g })),
          ]}
        />
      </SheetBar>

      <div className="admin-atc-letters" role="group" aria-label="Filtrar por letra inicial">
        <button
          type="button"
          className={`admin-atc-letter${alphaLetter === '' ? ' is-active' : ''}`}
          onClick={() => { setAlphaLetter(''); setPage(1) }}
        >
          Todos
        </button>
        {ALPHABET.map((l) => {
          const count = letterCounts[l] || 0
          return (
            <button
              key={l}
              type="button"
              className={`admin-atc-letter${alphaLetter === l ? ' is-active' : ''}`}
              disabled={count === 0}
              title={count === 0 ? `Sem fármacos a começar por ${l}` : `${count} fármaco(s) a começar por ${l}`}
              onClick={() => { setAlphaLetter(alphaLetter === l ? '' : l); setPage(1) }}
            >
              {l}
            </button>
          )
        })}
      </div>

      {visible.length === 0 ? (
        <SheetEmpty>Sem fármacos com os filtros atuais.</SheetEmpty>
      ) : (
        <div className="admin-sheet-scroll">
          <table className="admin-dt" style={{ '--dt-cols': '2.6fr 1fr .7fr 1fr 118px' }}>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Classe</th>
                <th>Interações</th>
                <th>Estado</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((d) => {
                const estado = estadoDoFarmaco(d)
                const perfil = estadoDoConteudo(d.profileStatus)
                const farmacologia = estadoDoConteudo(d.pharmacologyStatus)
                return (
                  <Fragment key={d.id}>
                    <tr>
                      <td className="admin-dt-main">
                        <span className="admin-dt-title">{d.name_pt || d.slug}</span>
                        <span className="admin-dt-meta">
                          {[d.name_en, d.atc_code ? `ATC ${d.atc_code}` : null,
                            perfil ? `perfil ${perfil}` : null,
                            farmacologia ? `farmacologia ${farmacologia}` : null]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </td>
                      <td className="admin-dt-cell admin-dt-muted" data-label="Classe">
                        {d.class_pt || '—'}
                      </td>
                      <td className="admin-dt-cell admin-dt-num" data-label="Interações">
                        {d.interactionCount ?? 0}
                      </td>
                      <td className="admin-dt-cell" data-label="Estado">
                        <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                      </td>
                      <td className="admin-dt-actions">
                        <button type="button" className="admin-act admin-act-primary" onClick={() => onEdit(d)}>
                          <Pencil />
                          Editar
                        </button>
                        <RowMenu>
                          <button
                            type="button"
                            onClick={() => (inlineForms ? toggleExpand(d.id, 'profile') : onProfile(d))}
                          >
                            <FileText />
                            Perfil
                          </button>
                          <button
                            type="button"
                            onClick={() => (inlineForms ? toggleExpand(d.id, 'pharmacology') : onPharmacology(d))}
                          >
                            <FlaskConical />
                            Farmacologia
                          </button>
                          {!d.is_archived ? (
                            <button type="button" onClick={() => onArchive(d)}>
                              <Archive />
                              Arquivar
                            </button>
                          ) : (
                            isSuper && (
                              <button type="button" onClick={() => onRestore(d)}>
                                <ArchiveRestore />
                                Restaurar
                              </button>
                            )
                          )}
                          {isSuper && (
                            <button type="button" className="is-danger" onClick={() => onDelete(d)}>
                              <Trash2 />
                              Eliminar
                            </button>
                          )}
                        </RowMenu>
                      </td>
                    </tr>

                    {expandedDrugId === d.id && expandedPanel === 'profile' && (
                      <tr key={`${d.id}-profile`} className="admin-table-expanded-row">
                        <td colSpan={5} style={{ gridColumn: '1 / -1' }}>
                          <InlineProfileForm
                            drug={d}
                            onClose={() => { setExpandedDrugId(null); setExpandedPanel(null) }}
                            onSaved={handleInlineSaved}
                          />
                        </td>
                      </tr>
                    )}
                    {expandedDrugId === d.id && expandedPanel === 'pharmacology' && (
                      <tr key={`${d.id}-pharm`} className="admin-table-expanded-row">
                        <td colSpan={5} style={{ gridColumn: '1 / -1' }}>
                          <InlinePharmacologyForm
                            drug={d}
                            onClose={() => { setExpandedDrugId(null); setExpandedPanel(null) }}
                            onSaved={handleInlineSaved}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <SheetFoot count={`A mostrar ${rangeStart}–${rangeEnd} de ${totalShown} fármacos`}>
        {!limit && <AdminPagination page={safePage} totalPages={totalPages} onPageChange={setPage} />}
      </SheetFoot>
    </Sheet>
  )
}
