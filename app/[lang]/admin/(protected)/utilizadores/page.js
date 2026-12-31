import { getAdminSession } from '@/lib/admin-guard'
import { redirect } from 'next/navigation'
import { listarUtilizadores } from '@/lib/actions/utilizadores'
import UtilizadoresAdminPage from '@/components/admin/UtilizadoresAdminPage'

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 25

export default async function UtilizadoresPage({ params, searchParams }) {
  const { lang } = await params

  const ctx = await getAdminSession()
  if (!ctx) redirect(`/${lang}/admin`)

  const sp = (await searchParams) || {}
  const page = Math.max(1, Number.parseInt(sp.page || '1', 10) || 1)
  const q = typeof sp.q === 'string' ? sp.q : ''
  const estado =
    typeof sp.estado === 'string' && ['confirmados', 'pendentes', 'comPassword', 'google'].includes(sp.estado)
      ? sp.estado
      : ''

  const { rows, total, resumo } = await listarUtilizadores({ page, pageSize: PAGE_SIZE, q, estado })

  return (
    <UtilizadoresAdminPage
      lang={lang}
      utilizadores={rows}
      total={total}
      page={page}
      pageSize={PAGE_SIZE}
      busca={q}
      filtroEstado={estado}
      resumo={resumo}
    />
  )
}
