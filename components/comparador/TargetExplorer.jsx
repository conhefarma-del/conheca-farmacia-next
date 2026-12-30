'use client'

import { useContext, useMemo } from 'react'
import { FlaskConical } from 'lucide-react'
import { LangContext } from '@/lib/contexts'
import LevelBadge, { LEVEL_ORDER } from './LevelBadge'
import SourceBlock from './SourceBlock'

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

  const targetsByGroup = useMemo(() => {
    const hasCells = new Set(cells.map((c) => c.targetId))
    const out = []
    for (const group of groups) {
      const list = targets.filter((tg) => tg.groupId === group.id && hasCells.has(tg.id))
      if (list.length > 0) out.push({ group, targets: list })
    }
    return out
  }, [groups, targets, cells])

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

  if (targetsByGroup.length === 0) {
    return <div className="cmp-empty-state">{t('comparador_page.explorer_empty')}</div>
  }

  return (
    <>
      <div className="cmp-explorer-grid">
        <aside className="cmp-target-list" aria-label={t('comparador_page.explorer_targets')}>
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
                return (
                  <button
                    key={tg.id}
                    type="button"
                    aria-current={activeTargetId === tg.id ? 'true' : undefined}
                    onClick={() => onSelectTarget(tg.id)}
                  >
                    <span>{tg.name}</span>
                    <span className="cmp-count">{t('comparador_page.explorer_drugs_count', { n: count })}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </aside>

        <section aria-live="polite">
          {activeTarget && (
            <div className="cmp-explorer-head">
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
                      <SourceBlock source={cell.source} locator={cell.sourceLocator} />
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
        </section>
      </div>

      {tray.length > 0 && (
        <div className="cmp-tray">
          <div>
            <div className="cmp-tray-chips">
              {tray.map((id) => (
                <span key={id} className="cmp-tray-chip">
                  {drugById.get(id)?.name || '—'}
                </span>
              ))}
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
      )}
    </>
  )
}
