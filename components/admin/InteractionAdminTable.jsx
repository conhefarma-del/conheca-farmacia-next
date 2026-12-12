'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Pencil, Archive, ArchiveRestore, Trash2 } from 'lucide-react'
import AdminPagination from './AdminPagination'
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

const SEVERITY_LABELS = {
  critical: 'Grave',
  moderate: 'Moderada',
  minor: 'Menor',
  none: 'Sem relevância',
}

const SEVERITY_TONE = {
  critical: 'danger',
  moderate: 'warning',
  minor: 'warning',
  none: 'ok',
}

function estadoDaInteracao(i) {
  if (i.is_archived) return { tone: 'off', label: 'Arquivado' }
  if (i.status === 'published') return { tone: 'ok', label: 'Publicado' }
  return { tone: 'draft', label: 'Rascunho' }
}

/**
 * Tabela de interações com filtros (busca, severidade, estado) e paginação.
 *  - `limit` (ex.: 10): modo «visão geral» — só as primeiras N + «Ver todas».
 *  - sem `limit`: modo completo — páginaSize por página com paginação.
 */
export default function InteractionAdminTable({
  interactions = [],
  currentUserRole,
  limit = null,
  pageSize = 25,
  viewAllHref = null,
  viewAllLabel = 'Ver todas as interações',
  onEdit,
  onArchive,
  onRestore,
  onDelete,
}) {
  const [search, setSearch] = useState('')
  const [severityFilter, setSeverityFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [page, setPage] = useState(1)

  const isSuper = currentUserRole === 'superadmin'

  const filtered = useMemo(() => {
    const termo = search.trim().toLowerCase()
    const list = interactions.filter((i) => {
      const okBusca =
        !termo ||
        (i.drugAName && i.drugAName.toLowerCase().includes(termo)) ||
        (i.drugBName && i.drugBName.toLowerCase().includes(termo))
      const okSev = severityFilter === 'all' || i.severity === severityFilter
      const okStatus =
        statusFilter === 'all' ||
        (statusFilter === 'archived' ? i.is_archived : !i.is_archived && i.status === statusFilter)
      return okBusca && okSev && okStatus
    })
    const order = { critical: 0, moderate: 1, minor: 2, none: 3 }
    return [...list].sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9))
  }, [interactions, search, severityFilter, statusFilter])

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

  const publicadas = interactions.filter((i) => i.status === 'published' && !i.is_archived).length
  const rascunhos = interactions.filter((i) => i.status !== 'published' && !i.is_archived).length
  const arquivadas = interactions.filter((i) => i.is_archived).length

  return (
    <Sheet>
      <SheetHead title="Interações" subtitle="Par de fármacos, severidade e estado">
        <SheetSearch
          value={search}
          onChange={(value) => { setSearch(value); setPage(1) }}
          placeholder="Procurar por fármaco"
          label="Pesquisar interações"
        />
        {viewAllHref ? (
          <Link href={viewAllHref} className="admin-btn">
            {viewAllLabel}
          </Link>
        ) : null}
      </SheetHead>

      <SheetTabs
        label="Filtrar interações por estado"
        value={statusFilter}
        onChange={(value) => { setStatusFilter(value); setPage(1) }}
        items={[
          { value: 'all', label: 'Todas', count: interactions.length },
          { value: 'published', label: 'Publicadas', count: publicadas },
          { value: 'draft', label: 'Rascunhos', count: rascunhos },
          { value: 'archived', label: 'Arquivadas', count: arquivadas },
        ]}
      />

      <SheetBar count={`${visible.length} de ${totalShown}`}>
        <SheetSort
          label="Severidade"
          value={severityFilter}
          onChange={(value) => { setSeverityFilter(value); setPage(1) }}
          options={[
            { value: 'all', label: 'Todas' },
            ...Object.entries(SEVERITY_LABELS).map(([k, v]) => ({ value: k, label: v })),
          ]}
        />
      </SheetBar>

      {visible.length === 0 ? (
        <SheetEmpty>Sem interações com os filtros atuais.</SheetEmpty>
      ) : (
        <div className="admin-sheet-scroll">
          <table className="admin-dt" style={{ '--dt-cols': '2.6fr 1fr 1fr 54px' }}>
            <thead>
              <tr>
                <th>Par</th>
                <th>Severidade</th>
                <th>Estado</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((i) => {
                const estado = estadoDaInteracao(i)
                return (
                  <tr key={i.id}>
                    <td className="admin-dt-main">
                      <span className="admin-dt-title">
                        {i.drugAName} × {i.drugBName}
                      </span>
                    </td>
                    <td className="admin-dt-cell" data-label="Severidade">
                      <StatusDot tone={SEVERITY_TONE[i.severity] || 'off'}>
                        {SEVERITY_LABELS[i.severity] || i.severity}
                      </StatusDot>
                    </td>
                    <td className="admin-dt-cell" data-label="Estado">
                      <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                    </td>
                    <td className="admin-dt-actions">
                      <button type="button" className="admin-act admin-act-primary" onClick={() => onEdit(i)}>
                        <Pencil />
                        Editar
                      </button>
                      <RowMenu>
                        {!i.is_archived ? (
                          <button type="button" onClick={() => onArchive(i)}>
                            <Archive />
                            Arquivar
                          </button>
                        ) : (
                          isSuper && (
                            <button type="button" onClick={() => onRestore(i)}>
                              <ArchiveRestore />
                              Restaurar
                            </button>
                          )
                        )}
                        {isSuper && (
                          <button type="button" className="is-danger" onClick={() => onDelete(i)}>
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

      <SheetFoot count={`A mostrar ${rangeStart}–${rangeEnd} de ${totalShown} interações`}>
        {!limit && <AdminPagination page={safePage} totalPages={totalPages} onPageChange={setPage} />}
      </SheetFoot>
    </Sheet>
  )
}
