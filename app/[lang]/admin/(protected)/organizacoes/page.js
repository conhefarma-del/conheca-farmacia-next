import OrganizacoesAdminPage from '@/components/admin/OrganizacoesAdminPage'
import { getAllOrganizationsAdmin, getOrganizationTiersAdmin } from '@/lib/actions/organizations'
import { getCurrentRole } from '@/lib/actions/content'

export default async function OrganizacoesPage() {
  const [organizations, tiers, currentUserRole] = await Promise.all([
    getAllOrganizationsAdmin(),
    getOrganizationTiersAdmin(),
    getCurrentRole(),
  ])

  return (
    <OrganizacoesAdminPage
      organizations={organizations}
      tiers={tiers}
      currentUserRole={currentUserRole}
    />
  )
}
