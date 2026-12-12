import { redirect } from 'next/navigation'
import { getAdminSession } from '@/lib/admin-guard'
import { listAdminUsers } from '@/lib/actions/equipa'
import TeamAdminPage from '@/components/admin/TeamAdminPage'

export const dynamic = 'force-dynamic'

/**
 * Equipa — os administradores do painel.
 *
 * Só o superadmin entra. Um `admin` é reenviado para o dashboard: a página
 * mostra emails e permite criar contas, e criar contas é privilégio de
 * superadmin (o nível novo pode ser superadmin).
 */
export default async function EquipaPage({ params }) {
  const { lang } = await params

  const ctx = await getAdminSession()
  if (!ctx) redirect(`/${lang}/admin`)
  if (ctx.role !== 'superadmin') redirect(`/${lang}/admin/dashboard`)

  const res = await listAdminUsers()

  return <TeamAdminPage users={res.users || []} currentUserId={ctx.user.id} />
}
