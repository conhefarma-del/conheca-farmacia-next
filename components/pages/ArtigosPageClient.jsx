'use client'

import { useState, useMemo, useContext } from 'react'
import { LangContext } from '@/lib/contexts'
import { getSectionHref } from '@/lib/i18n-routes'
import Link from 'next/link'
import Image from 'next/image'
import { ARTICLE_CATEGORY_COLORS, ARTICLE_CATEGORIES } from '@/lib/constants'
import { BLUR_PLACEHOLDER } from '@/lib/images'
import { slugify } from '@/lib/utils/slugify'
import NewsletterSection from '@/components/ui/NewsletterSection'
import ScientificBanner from '@/components/ui/ScientificBanner'
import { featureEnabled } from '@/lib/features'
import { X } from 'lucide-react'

export default function ArtigosPageClient({ articles, lang, autorFilter = '' }) {
  const { t } = useContext(LangContext)
  const [activeFilter, setActiveFilter] = useState('all')
  const [searchTerm, setSearchTerm] = useState('')

  const filteredArticles = useMemo(() => {
    let result = articles

    if (autorFilter) {
      result = result.filter(a =>
        slugify(a.author?.name || a.author_name || '') === autorFilter
      )
    }

    if (activeFilter !== 'all') {
      result = result.filter(a => a.category === activeFilter)
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase()
      result = result.filter(a =>
        a.title?.toLowerCase().includes(term) ||
        a.excerpt?.toLowerCase().includes(term)
      )
    }

    return result
  }, [articles, autorFilter, activeFilter, searchTerm])

  // Nome legível do autor filtrado (para o banner), derivado dos artigos
  const autorName = useMemo(() => {
    if (!autorFilter) return ''
    const match = (articles || []).find(a =>
      slugify(a.author?.name || a.author_name || '') === autorFilter
    )
    return match ? (match.author?.name || match.author_name || '') : ''
  }, [articles, autorFilter])

  const lerMais = t('content.ler_mais')
  const artigosHref = getSectionHref(lang, 'artigos')
  const mostraLimpar = activeFilter !== 'all' || Boolean(searchTerm.trim())

  return (
    <>
      {/* Hero Section */}
      <section className="articles-hero">
        <div className="container-center">
          <div className="text-center py-20 md:py-32">
            <h1 className="text-5xl md:text-7xl font-bold text-brand-deep mb-6">
              {t('artigos_page.hero_title')}
            </h1>
            <p className="hero-subtitle text-center">
              {t('artigos_page.hero_subtitle')}
            </p>
          </div>
        </div>
      </section>

      {/* Search & Filters Section */}
      <section className="articles-filter-section">
        <div className="container-center">
          <div className="max-w-4xl mx-auto">
            {/* Search Bar */}
            <div className="relative mb-8">
              <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-brand-deep/40">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('artigos_page.search_placeholder')}
                className="w-full pl-12 pr-4 py-4 rounded-2xl border border-brand-divider shadow-soft focus:ring-2 focus:ring-brand-accent focus:outline-none transition-all text-brand-deep"
              />
            </div>

            {/* Category Filters */}
            <div className="flex flex-wrap justify-center gap-3 pb-8">
              <button
                className={`filter-btn ${activeFilter === 'all' ? 'active' : ''}`}
                data-filter="all"
                onClick={() => setActiveFilter('all')}
              >
                {t('artigos_page.filter_all')}
              </button>
              {ARTICLE_CATEGORIES.map((key) => (
                <button
                  key={key}
                  className={`filter-btn ${activeFilter === key ? 'active' : ''}`}
                  data-filter={key}
                  onClick={() => setActiveFilter(key)}
                >
                  {t(`artigos_page.filter_${key.replace(/-/g, '_')}`)}
                </button>
              ))}
            </div>

            {mostraLimpar && (
              <div className="flex flex-wrap items-center justify-center gap-3 pb-6 text-sm text-brand-deep/70">
                <span>{filteredArticles.length}</span>
                <button
                  type="button"
                  onClick={() => { setSearchTerm(''); setActiveFilter('all') }}
                  className="inline-flex items-center gap-1.5 font-semibold text-brand-accent hover:underline"
                >
                  <X size={14} aria-hidden="true" />
                  {t('artigos_page.clear_filters') || 'Limpar pesquisa e filtros'}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Articles Grid — com o banner dos Científicos acima dos cards (fora do hero) */}
      <section className="section-padding bg-brand-bg-alt">
        <div className="container-center">
          {/* Banner de filtro por autor */}
          {autorFilter && autorName && (
            <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-accent/30 bg-brand-bg-alt px-5 py-3.5">
              <p className="text-sm font-semibold text-brand-deep">
                {t('artigos_page.filtering_author', { name: autorName })}
              </p>
              <Link
                href={artigosHref}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-accent hover:underline"
              >
                <X size={14} /> {t('artigos_page.clear_filter')}
              </Link>
            </div>
          )}

          {/* Banner Artigos Científicos (oculto via lib/features.js) */}
          {featureEnabled('cientificos') && (
            <div className="mb-8">
              <ScientificBanner />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredArticles.map((article) => {
              const color = ARTICLE_CATEGORY_COLORS[article.category] || '#666'
              return (
                <article key={article.slug} className="article-card border border-brand-divider/10">
                  <Link href={`${artigosHref}/${article.slug}`} className="block">
                    {article.image && (
                      <Image
                        src={article.image}
                        alt={article.title}
                        width={400}
                        height={192}
                        className="article-card-img"
                        loading="lazy"
                        placeholder="blur"
                        blurDataURL={BLUR_PLACEHOLDER}
                      />
                    )}
                  </Link>
                  <div className="article-card-content">
                    <span
                      className="article-tag"
                      style={{
                        backgroundColor: `${color}20`,
                        color: color,
                        border: `1px solid ${color}40`,
                      }}
                    >
                      {article.categoryLabel}
                    </span>
                    <Link href={`${artigosHref}/${article.slug}`}>
                      <h3 className="article-card-title">{article.title}</h3>
                    </Link>
                    <p className="article-card-excerpt">{article.excerpt}</p>
                    <Link
                      href={`${artigosHref}/${article.slug}`}
                      className="article-card-link"
                      aria-label={`Ler artigo: ${article.title}`}
                    >
                      {lerMais} <span>&rarr;</span>
                    </Link>
                  </div>
                </article>
              )
            })}
          </div>

          {/* No Results State */}
          {filteredArticles.length === 0 && (
            <div className="text-center py-20">
              <div className="text-6xl mb-4">&#128269;</div>
              <h3 className="text-xl font-bold text-brand-deep">
                {t('artigos_page.no_results_title') || 'Nenhum artigo encontrado'}
              </h3>
              <p className="text-brand-deep/60">
                {t('artigos_page.no_results_text') || 'Tente termos diferentes ou remova os filtros.'}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Newsletter Section */}
      <NewsletterSection />
    </>
  )
}
