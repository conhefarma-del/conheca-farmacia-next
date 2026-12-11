import {
  getInscricoesAdmin,
  getAllEventsForFilter,
  getInscricoesResumo,
  getWaitlistPorEvento,
} from '@/lib/actions/lists'
import { getCurrentRole } from '@/lib/actions/content'
import InscritosListPage from '@/components/admin/InscritosListPage'

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 25

export default async function InscritosPage({ params, searchParams }) {
  const { lang } = await params
  const sp = (await searchParams) || {}

  const page = Math.max(1, Number.parseInt(sp.page || '1', 10) || 1)
  const q = typeof sp.q === 'string' ? sp.q : ''
  const eventoId = typeof sp.evento === 'string' ? sp.evento : ''
  // Filtro por estado: vazio = todas. A whitelist evita mandar lixo à query.
  const estado =
    typeof sp.estado === 'string' && ['confirmada', 'lista_espera', 'cancelada'].includes(sp.estado)
      ? sp.estado
      : ''

  const [{ rows, total }, eventos, currentUserRole, resumo, esperaPorEvento] = await Promise.all([
    getInscricoesAdmin({ page, pageSize: PAGE_SIZE, q, eventoId, estado }),
    getAllEventsForFilter(),
    getCurrentRole(),
    getInscricoesResumo(eventoId),
    getWaitlistPorEvento(),
  ])

  return (
    <InscritosListPage
      lang={lang}
      inscricoes={rows}
      total={total}
      page={page}
      pageSize={PAGE_SIZE}
      busca={q}
      filtroEvento={eventoId}
      filtroEstado={estado}
      eventos={eventos}
      resumo={resumo}
      esperaPorEvento={esperaPorEvento}
      currentUserRole={currentUserRole}
    />
  )
}
