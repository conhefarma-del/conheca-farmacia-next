import { loadTranslations, t, SUPPORTED_LANGS, DEFAULT_LANG } from '@/lib/i18n'
import { getArticles } from '@/lib/api/articles'
import { buildListingSchema } from '@/lib/seo'
import ArtigosPageClient from '@/components/pages/ArtigosPageClient'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }) {
  const { lang } = await params
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : DEFAULT_LANG
  const translations = loadTranslations(safeLang)
  const tFn = (key) => t(translations, key)

  return {
    title: `${tFn('artigos_page.hero_title')} | Conheça Farmácia`,
    description: tFn('artigos_page.hero_subtitle'),
    alternates: {
      canonical: '/en/articles',
      languages: { pt: '/pt/artigos', en: '/en/articles' },
    },
  }
}

export default async function ArticlesPage({ params }) {
  const { lang } = await params
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : DEFAULT_LANG

  let articles = []
  try {
    articles = await getArticles(safeLang)
  } catch (err) {
    console.error('Error fetching articles:', err)
  }

  const listingSchema = buildListingSchema({ section: 'artigos', items: articles, lang: safeLang })

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(listingSchema) }}
      />
      <ArtigosPageClient
        articles={articles}
        lang={safeLang}
      />
    </>
  )
}
