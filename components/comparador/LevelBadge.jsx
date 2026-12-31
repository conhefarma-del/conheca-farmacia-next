'use client'

import { useContext } from 'react'
import { LangContext } from '@/lib/contexts'

export const LEVEL_META = {
  recommended: { sym: '✓', key: 'level_recommended', cls: 'rec' },
  active: { sym: '●', key: 'level_active', cls: 'act' },
  variable: { sym: '±', key: 'level_variable', cls: 'var' },
  ineffective: { sym: '✕', key: 'level_ineffective', cls: 'no' },
}

export const LEVEL_ORDER = {
  recommended: 0,
  active: 1,
  variable: 2,
  ineffective: 3,
}

export default function LevelBadge({ level }) {
  const { t } = useContext(LangContext)
  const meta = LEVEL_META[level]
  if (!meta) return null
  return (
    <span className={`cmp-lv ${meta.cls}`}>
      <span className="cmp-lv-sym" aria-hidden="true">{meta.sym}</span>
      <span className="cmp-lv-txt">{t(`comparador_page.${meta.key}`)}</span>
    </span>
  )
}
