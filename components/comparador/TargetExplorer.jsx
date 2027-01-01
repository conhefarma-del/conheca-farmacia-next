'use client'

import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, FlaskConical, Search, X } from 'lucide-react'
import { LangContext } from '@/lib/contexts'
import LevelBadge, { LEVEL_ORDER } from './LevelBadge'

// Vista C — explorador «O que quero tratar?».
export default function TargetExplorer({
  targets,
  groups,
  cells,
  drugById,
  activeTargetId,
  onSelectTarget,
  tray,
  onToggleTray,
  onClearTray,
  onCompareTray,
}) {
  const { t } = useContext(LangContext)
  const [isNarrow, setIsNarrow] = useState(false)
  const pendingScrollRef = useRef(false)
  const inlineRef = useRef(null)
  const desktopPanelRef = useRef(null)
  const selectedTargetRef = useRef(null)
  const [query, setQuery] = useState('')

  // No mobile os resultados abrem logo abaixo do alvo escolhido.
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 860px)')
    const update = () => setIsNarrow(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  // Ao escolher um alvo, a página acompanha o alvo selecionado: no mobile
  // abre abaixo do alvo; no desktop leva o painel de informações ao topo.
  useEffect(() => {
    if (!activeTargetId || !pendingScrollRef.current) return
    pendingScrollRef.current = false
    const el = isNarrow ? inlineRef.current : desktopPanelRef.current
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [activeTargetId, isNarrow])

  const normalize = (s) =>
    (s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')

  const targetsByGroup = useMemo(() => {
    const hasCells = new Set(cells.map((c) => c.targetId))
    const q = normalize(query.trim())
    const out = []
    for (const group of groups) {
      const groupMatches = q && normalize(group.name).includes(q)
      const list = targets.filter(
        (tg) =>
          tg.groupId === group.id &&
          hasCells.has(tg.id) &&
          (!q || groupMatches || normalize(tg.name).includes(q))
      )
      if (list.length > 0) out.push({ group, targets: list })
    }
    return out
  }, [groups, targets, cells, query])

  const activeTarget = targets.find((tg) => tg.id === activeTargetId) || null
  const activeGroup = activeTarget ? groups.find((g) => g.id === activeTarget.groupId) : null

  const ranked = useMemo(() => {
    if (!activeTarget) return []
    return cells
      .filter((c) => c.targetId === activeTarget.id && drugById.has(c.drugId))
      .map((c) => ({ cell: c, drug: drugById.get(c.drugId) }))
      .sort((a, b) => {
        const diff = (LEVEL_ORDER[a.cell.level] ?? 9) - (LEVEL_ORDER[b.cell.level] ?? 9)
        if (diff !== 0) return diff
        return (a.drug.name || '').localeCompare(b.drug.name || '')
      })
  }, [cells, activeTarget, drugById])

  const hasAnyTargets = useMemo(() => {
    const hasCells = new Set(cells.map((c) => c.targetId))
    return targets.some((tg) => hasCells.has(tg.id))
  }, [targets, cells])

  if (!hasAnyTargets) {
    return <div className="cmp-empty-state">{t('comparador_page.explorer_empty')}</div>
  }

  const scrollToSelection = () => {
    selectedTargetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const resultsPanel = (
    <div
      ref={isNarrow ? inlineRef : undefined}
      className={isNarrow ? 'cmp-inline-results' : 'cmp-results-panel'}
      aria-live="polite"
    >
      {activeTarget && (
        <div className="cmp-explorer-head">
          {!isNarrow && (
            <button
              type="button"
              className="cmp-back-selection"
              onClick={scrollToSelection}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              {t('comparador_page.explorer_back_to_selection')}
            </button>
          )}
          <h2>{activeTarget.name}</h2>
          <p>
            {activeGroup?.name}
            {activeTarget.note ? ` · ${activeTarget.note}` : ''}
          </p>
        </div>
      )}

      {ranked.length === 0 ? (
        <div className="cmp-empty-state">
          <FlaskConical size={24} aria-hidden="true" />
          {t('comparador_page.no_cells_for_selection')}
        </div>
      ) : (
        <div className="cmp-result-list">
          {ranked.map(({ cell, drug }, i) => {
            const inTray = tray.includes(drug.id)
            return (
              <div key={`${cell.id}`} className="cmp-result-row">
                <div className="cmp-rank" aria-hidden="true">{i + 1}</div>
                <div className="cmp-result-body">
                  <h4>
                    {drug.name}
                    {drug.className && <span className="cmp-result-class"> · {drug.className}</span>}
                  </h4>
                  <div className="cmp-result-badge">
                    <LevelBadge level={cell.level} />
                    {cell.offLabel && (
                      <span className="cmp-tag-offlabel">{t('comparador_page.off_label')}</span>
                    )}
                  </div>
                  {cell.note && <p className="cmp-result-note">{cell.note}</p>}
                </div>
                <div className="cmp-result-actions">
                  <button
                    type="button"
                    className={`cmp-btn cmp-btn-sm ${inTray ? 'cmp-btn-primary' : 'cmp-btn-ghost'}`}
                    aria-pressed={inTray}
                    onClick={() => onToggleTray(drug.id)}
                  >
                    {inTray ? t('comparador_page.explorer_added') : t('comparador_page.explorer_add')}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )

  return (
    <>
      <div className="cmp-explorer-grid">
        <aside className="cmp-target-list" aria-label={t('comparador_page.explorer_targets')}>
          <div className="cmp-target-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('comparador_page.explorer_search_placeholder')}
              aria-label={t('comparador_page.explorer_search_placeholder')}
            />
          </div>
          {targetsByGroup.length === 0 && (
            <div className="cmp-target-empty">
              {t('comparador_page.explorer_no_results')}
            </div>
          )}
          {targetsByGroup.map(({ group, targets: list }) => (
            <div key={group.id}>
              <div className="cmp-group-title">{group.name}</div>
              {list.map((tg) => {
                const count = cells.filter(
                  (c) =>
                    c.targetId === tg.id &&
                    drugById.has(c.drugId) &&
                    (c.level === 'recommended' || c.level === 'active')
                ).length
                const isActive = activeTargetId === tg.id
                return (
                  <div key={tg.id}>
                    <button
                      type="button"
                      ref={(el) => {
                        if (isActive) selectedTargetRef.current = el
                      }}
                      aria-current={isActive ? 'true' : undefined}
                      aria-expanded={isNarrow ? isActive : undefined}
                      onClick={() => {
                        if (isNarrow && isActive) {
                          pendingScrollRef.current = false
                          onSelectTarget(null)
                          return
                        }
                        pendingScrollRef.current = true
                        onSelectTarget(tg.id)
                      }}
                    >
                      <span>{tg.name}</span>
                      <span className="cmp-count">{t('comparador_page.explorer_drugs_count', { n: count })}</span>
                    </button>
                    {isNarrow && isActive && resultsPanel}
                  </div>
                )
              })}
            </div>
          ))}
        </aside>

        {!isNarrow && (
          <section ref={desktopPanelRef} className="cmp-results-panel">
            {resultsPanel}
          </section>
        )}
      </div>

      {tray.length > 0 && (
        <>
          <div
            className="cmp-tray"
            role="region"
            aria-label={t('comparador_page.explorer_tray_title', { n: tray.length })}
          >
            <div className="cmp-tray-main">
              <div className="cmp-tray-title">
                {t('comparador_page.explorer_tray_title', { n: tray.length })}
              </div>
              <div className="cmp-tray-chips">
                {tray.map((id) => {
                  const name = drugById.get(id)?.name || '—'
                  return (
                    <span key={id} className="cmp-tray-chip">
                      {name}
                      <button
                        type="button"
                        onClick={() => onToggleTray(id)}
                        aria-label={t('comparador_page.remove_drug', { name })}
                      >
                        <X size={12} aria-hidden="true" />
                      </button>
                    </span>
                  )
                })}
              </div>
              <div className="cmp-tray-hint">{t('comparador_page.explorer_tray_hint')}</div>
            </div>
            <div className="cmp-tray-actions">
              <button type="button" className="cmp-btn cmp-btn-ghost cmp-btn-sm" onClick={onClearTray}>
                {t('comparador_page.clear')}
              </button>
              <button
                type="button"
                className="cmp-btn cmp-btn-primary cmp-btn-sm"
                disabled={tray.length < 2}
                onClick={onCompareTray}
              >
                {tray.length < 2
                  ? t('comparador_page.explorer_tray_min')
                  : t('comparador_page.explorer_tray_go', { n: tray.length })}
              </button>
            </div>
          </div>
          <div className="cmp-tray-spacer" aria-hidden="true" />
        </>
      )}
    </>
  )
}
