'use client'

import { useContext } from 'react'
import { ArrowUpRight, Library } from 'lucide-react'
import { LangContext } from '@/lib/contexts'

function sourceKey(source) {
  return source.id || `${source.name}|${source.url || ''}`
}

// Secção «Fontes e referências»: lista única das fontes usadas nas células
// visíveis na página.
export default function SourcesSection({ sources = [] }) {
  const { t } = useContext(LangContext)
  const seen = new Map()
  for (const s of sources) {
    if (!s) continue
    const key = sourceKey(s)
    if (!seen.has(key)) seen.set(key, s)
  }
  const list = [...seen.values()].sort((a, b) => (a.name || '').localeCompare(b.name || ''))
  if (list.length === 0) return null

  return (
    <section className="cmp-sources" aria-labelledby="cmp-sources-title">
      <h2 id="cmp-sources-title" className="cmp-sources-title">
        <Library size={18} aria-hidden="true" />
        {t('comparador_page.sources_title')}
      </h2>
      <ul className="cmp-sources-list">
        {list.map((s) => {
          const key = sourceKey(s)
          const meta = [s.jurisdiction, s.sourceDate].filter(Boolean).join(' · ')
          return (
            <li key={key} className="cmp-sources-item">
              {s.url ? (
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.name}
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              ) : (
                <span>{s.name}</span>
              )}
              {meta && <span className="cmp-source-meta"> · {meta}</span>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
