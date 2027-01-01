import { getInscricoesAnalitica, getAllEventsForFilter } from '@/lib/actions/lists'
import InscricoesAnalyticsPage from '@/components/admin/InscricoesAnalyticsPage'

export const dynamic = 'force-dynamic'

export default async function InscricoesEstatisticasPage({ params, searchParams }) {
  const { lang } = await params
  const sp = (await searchParams) || {}

  const eventoId = typeof sp.evento === 'string' ? sp.evento : ''
  const estado =
    typeof sp.estado === 'string' && ['confirmada', 'lista_espera', 'cancelada'].includes(sp.estado)
      ? sp.estado
      : ''

  const [analitica, eventos] = await Promise.all([
    getInscricoesAnalitica({ eventoId, estado }),
    getAllEventsForFilter(),
  ])

  return (
    <InscricoesAnalyticsPage
      lang={lang}
      analitica={analitica}
      eventos={eventos}
      filtroEvento={eventoId}
      filtroEstado={estado}
    />
  )
}
