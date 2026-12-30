import { redirect } from 'next/navigation'
import OrganizationForm from '@/components/admin/OrganizationForm'
import { getOrganizationByIdForAdmin, getOrganizationTiersAdmin } from '@/lib/actions/organizations'
import { getAdminSession } from '@/lib/admin-guard'

export default async function EditOrganizationPage({ params }) {
  const { lang, id } = await params
  const ctx = await getAdminSession()
  if (!ctx) redirect(`/${lang}/admin`)

  const [organization, tiers] = await Promise.all([
    getOrganizationByIdForAdmin(id),
    getOrganizationTiersAdmin(),
  ])
  if (!organization) redirect(`/${lang}/admin/organizacoes`)

  return (
    <>
      <div className="admin-page-header">
        <h1 className="admin-page-title">Editar Organização</h1>
        <p className="admin-page-subtitle">{organization.name}</p>
      </div>
      <OrganizationForm mode="edit" initialData={organization} tiers={tiers} lang={lang} />
    </>
  )
}
