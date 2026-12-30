import { getComparisonAdminData } from '@/lib/actions/comparador'
import ComparadorAdminPage from '@/components/admin/ComparadorAdminPage'

export const dynamic = 'force-dynamic'

export default async function ComparadorAdminRoute({ params }) {
  const { lang } = await params
  const data = await getComparisonAdminData()
  return <ComparadorAdminPage lang={lang} initialData={data} />
}
