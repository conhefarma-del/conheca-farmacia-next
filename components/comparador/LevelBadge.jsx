'use client'

import { useContext } from 'react'
import { Check, Circle, Minus, X } from 'lucide-react'
import { LangContext } from '@/lib/contexts'

export const LEVEL_META = {
  recommended: { icon: Check, key: 'level_recommended', cls: 'rec' },
  active: { icon: Circle, key: 'level_active', cls: 'act' },
  variable: { icon: Minus, key: 'level_variable', cls: 'var' },
  ineffective: { icon: X, key: 'level_ineffective', cls: 'no' },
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
  const Icon = meta.icon
  return (
    <span className={`cmp-lv ${meta.cls}`}>
      <span className="cmp-lv-sym" aria-hidden="true">
        <Icon size={12} strokeWidth={2.5} />
      </span>
      <span className="cmp-lv-txt">{t(`comparador_page.${meta.key}`)}</span>
    </span>
  )
}
