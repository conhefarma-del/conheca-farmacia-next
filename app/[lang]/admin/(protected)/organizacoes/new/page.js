import OrganizationForm from '@/components/admin/OrganizationForm'
import { getOrganizationTiersAdmin } from '@/lib/actions/organizations'

export default async function NewOrganizationPage({ params }) {
  const { lang } = await params
  const tiers = await getOrganizationTiersAdmin()
  return (
    <>
      <div className="admin-page-header">
        <h1 className="admin-page-title">Nova Organização</h1>
        <p className="admin-page-subtitle">Patrocinador, parceiro ou apoio institucional</p>
      </div>
      <OrganizationForm mode="create" tiers={tiers} lang={lang} />
    </>
  )
}
