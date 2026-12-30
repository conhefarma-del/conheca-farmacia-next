'use client'

import { useContext } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { LangContext } from '@/lib/contexts'

// Bloco «Fonte» de uma célula — mesmo padrão da página de interações
// (nome da fonte + link + data/jurisdição + localizador).
export default function SourceBlock({ source, locator = '' }) {
  const { t } = useContext(LangContext)
  if (!source) return null
  const metaParts = []
  if (source.jurisdiction) metaParts.push(source.jurisdiction)
  if (source.sourceDate) metaParts.push(source.sourceDate)

  return (
    <div className="cmp-source-block">
      <span className="cmp-source-label">{t('comparador_page.source_label')}</span>
      <p className="cmp-source-text">
        {source.url ? (
          <a href={source.url} target="_blank" rel="noopener noreferrer">
            {source.name}
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        ) : (
          source.name
        )}
        {metaParts.length > 0 && (
          <span className="cmp-source-meta"> · {metaParts.join(' · ')}</span>
        )}
        {locator && (
          <span className="cmp-source-locator"> — {locator}</span>
        )}
      </p>
    </div>
  )
}
