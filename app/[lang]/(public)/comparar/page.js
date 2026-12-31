import { loadTranslations, t, SUPPORTED_LANGS, DEFAULT_LANG } from '@/lib/i18n'
import { buildBreadcrumbSchema } from '@/lib/seo'
import { getSectionHref } from '@/lib/i18n-routes'
import { getPublicDrugs } from '@/lib/actions/interacoes'
import {
  getPublicComparisonCatalog,
  getPublicComparisonCells,
  getPublicComparisonDrugDetails,
} from '@/lib/actions/comparador'
import ComparadorPageClient from '@/components/comparador/ComparadorPageClient'

export const revalidate = 3600

export async function generateMetadata({ params }) {
  const { lang } = await params
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : DEFAULT_LANG
  const translations = loadTranslations(safeLang)
  const tFn = (key) => t(translations, key)

  return {
    title: `${tFn('comparador_page.hero_title')} | Conheça Farmácia`,
    description: tFn('comparador_page.hero_subtitle'),
    alternates: { languages: { pt: '/pt/comparar', en: '/en/compare' } },
  }
}

export default async function CompararPage({ params }) {
  const { lang } = await params
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : DEFAULT_LANG
  const [drugs, catalog, cells] = await Promise.all([
    getPublicDrugs(safeLang),
    getPublicComparisonCatalog(safeLang),
    getPublicComparisonCells(safeLang),
  ])
  const comparisonDrugIds = [...new Set(cells.map((c) => c.drugId))]
  const details = await getPublicComparisonDrugDetails(comparisonDrugIds, safeLang)
  const translations = loadTranslations(safeLang)
  const tFn = (key) => t(translations, key)
  const breadcrumb = buildBreadcrumbSchema([
    { label: tFn('comparador_page.breadcrumb_home'), href: `/${safeLang}` },
    {
      label: tFn('comparador_page.breadcrumb_medicamentos'),
      href: getSectionHref(safeLang, 'medicamentos'),
    },
    { label: tFn('comparador_page.breadcrumb_comparador'), href: getSectionHref(safeLang, 'comparar') },
  ])

  return (
    <>
      {breadcrumb && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }}
        />
      )}
      <ComparadorPageClient
        lang={safeLang}
        drugs={drugs}
        catalog={catalog}
        cells={cells}
        details={details}
      />
    </>
  )
}
