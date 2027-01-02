'use client'

import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, ChevronRight, Search, X } from 'lucide-react'
import { LangContext } from '@/lib/contexts'
import '@/styles/comparador.css'
import LevelBadge, { LEVEL_META } from './LevelBadge'
import ComparisonCards from './ComparisonCards'
import TargetExplorer from './TargetExplorer'
import SourcesSection from './SourcesSection'

const MAX_DRUGS = 4

function cellKey(targetId, drugId) {
  return `${targetId}:${drugId}`
}

function readInitialState(drugs) {
  if (typeof window === 'undefined') return { mode: 'compare', selectedIds: [] }
  const params = new URLSearchParams(window.location.search)
  const raw = params.get('f') || ''
  const slugs = raw.split(',').map((s) => s.trim()).filter(Boolean)
  const ids = drugs.filter((d) => slugs.includes(d.slug)).map((d) => d.id).slice(0, MAX_DRUGS)
  // Por omissão abre na comparação lado a lado. Só vai para o explorador de
  // alvos quando o URL o pede (modo=alvo).
  const mode = params.get('modo') === 'alvo' ? 'target' : 'compare'
  return { mode, selectedIds: ids }
}

export default function ComparadorPageClient({ lang, drugs, catalog, cells, details = {} }) {
  const { t } = useContext(LangContext)

  const groups = catalog?.groups || []
  const targets = catalog?.targets || []

  const drugById = useMemo(() => {
    const map = new Map()
    for (const d of drugs) map.set(d.id, d)
    return map
  }, [drugs])

  const targetById = useMemo(() => {
    const map = new Map()
    for (const tg of targets) map.set(tg.id, tg)
    return map
  }, [targets])

  // Só células publicadas de alvos e fármacos publicados.
  const publicCells = useMemo(
    () => cells.filter((c) => targetById.has(c.targetId) && drugById.has(c.drugId)),
    [cells, targetById, drugById]
  )

  const cellMap = useMemo(() => {
    const map = new Map()
    for (const c of publicCells) map.set(cellKey(c.targetId, c.drugId), c)
    return map
  }, [publicCells])

  // Fármacos com pelo menos uma célula publicada (só estes entram no picker).
  const availableDrugs = useMemo(() => {
    const ids = new Set(publicCells.map((c) => c.drugId))
    return drugs
      .filter((d) => ids.has(d.id))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
  }, [drugs, publicCells])

  const [initial] = useState(() => readInitialState(availableDrugs))
  const [mode, setMode] = useState(initial.mode)
  const [selectedIds, setSelectedIds] = useState(initial.selectedIds)
  const [tray, setTray] = useState([])
  const [activeTargetId, setActiveTargetId] = useState(() => {
    const firstWithCells = targets.find((tg) => publicCells.some((c) => c.targetId === tg.id))
    return firstWithCells?.id || null
  })
  const [differencesOnly, setDifferencesOnly] = useState(false)
  const [helpLevel, setHelpLevel] = useState(null)
  const [openCell, setOpenCell] = useState(null)
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [openClassId, setOpenClassId] = useState(null)
  const [showAllClasses, setShowAllClasses] = useState(false)
  const [classLimit, setClassLimit] = useState(6)
  const classPanelRef = useRef(null)
  const lastClassChipRef = useRef(null)

  const scrollBehavior = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'auto'
      : 'smooth'

  const closeClassPanel = () => {
    setOpenClassId(null)
    requestAnimationFrame(() => {
      lastClassChipRef.current?.scrollIntoView({
        behavior: scrollBehavior(),
        block: 'center',
      })
    })
  }

  // Ao abrir uma classe, leva o painel de opções para o ecrã (importante no
  // mobile quando todas as classes estão expandidas e o painel fica longe).
  useEffect(() => {
    if (!openClassId) return
    const id = requestAnimationFrame(() => {
      classPanelRef.current?.scrollIntoView({
        behavior: scrollBehavior(),
        block: 'center',
      })
    })
    return () => cancelAnimationFrame(id)
  }, [openClassId])

  // Em desktop mostram-se 6 classes; em mobile mostram-se 3 antes do botão
  // «Ver mais».
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 720px)')
    const apply = () => setClassLimit(mq.matches ? 3 : 6)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  // Classes de fármacos disponíveis (grupos `kind = 'class'`) e respectivos
  // fármacos com pelo menos uma célula publicada. Lista curta mostrada por
  // baixo do picker, para o utilizador não ter de adivinhar pelo nome.
  const availableClasses = useMemo(() => {
    const cellsByTarget = new Map()
    for (const c of publicCells) {
      if (!cellsByTarget.has(c.targetId)) cellsByTarget.set(c.targetId, new Set())
      cellsByTarget.get(c.targetId).add(c.drugId)
    }
    const out = []
    for (const group of groups) {
      if (group.kind !== 'class') continue
      const drugIds = new Set()
      for (const tg of targets) {
        if (tg.groupId !== group.id) continue
        for (const id of cellsByTarget.get(tg.id) || []) drugIds.add(id)
      }
      const list = availableDrugs.filter((d) => drugIds.has(d.id))
      if (list.length > 0) out.push({ id: group.id, name: group.name, drugs: list })
    }
    return out.sort((a, b) =>
      a.name.localeCompare(b.name, 'pt', { sensitivity: 'base' })
    )
  }, [groups, targets, publicCells, availableDrugs])

  const openClass = availableClasses.find((c) => c.id === openClassId) || null

  // Sincroniza o URL (?f=slug1,slug2 e ?modo=alvo) para partilhar.
  useEffect(() => {
    const slugs = selectedIds.map((id) => drugById.get(id)?.slug).filter(Boolean)
    const params = new URLSearchParams()
    if (mode === 'target') params.set('modo', 'alvo')
    if (slugs.length > 0) params.set('f', slugs.join(','))
    const qs = params.toString()
    const url = `${window.location.pathname}${qs ? `?${qs}` : ''}`
    window.history.replaceState(null, '', url)
  }, [selectedIds, mode, drugById])

  const selectedDrugs = selectedIds.map((id) => drugById.get(id)).filter(Boolean)

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return availableDrugs
      .filter((d) => !selectedIds.includes(d.id))
      .filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          (d.className || '').toLowerCase().includes(q) ||
          (d.aliases || []).some((a) => a.toLowerCase().includes(q))
      )
      .slice(0, 8)
  }, [query, availableDrugs, selectedIds])

  const addDrug = (id) => {
    if (selectedIds.includes(id)) return
    if (selectedIds.length >= MAX_DRUGS) return
    setSelectedIds([...selectedIds, id])
    setOpenCell(null)
    setQuery('')
    setFocused(false)
  }

  const removeDrug = (id) => {
    setSelectedIds(selectedIds.filter((x) => x !== id))
    setOpenCell(null)
  }

  const toggleTray = (id) => {
    setTray((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= MAX_DRUGS) return prev
      return [...prev, id]
    })
  }

  const compareFromTray = () => {
    if (tray.length < 2) return
    setSelectedIds(tray.slice(0, MAX_DRUGS))
    setOpenCell(null)
    setMode('compare')
  }

  // Fontes a mostrar no fim: todas as células visíveis no modo actual.
  const visibleSources = useMemo(() => {
    if (mode === 'target') {
      return publicCells
        .filter((c) => c.targetId === activeTargetId)
        .map((c) => c.source)
        .filter(Boolean)
    }
    const idSet = new Set(selectedIds)
    return publicCells
      .filter((c) => idSet.has(c.drugId))
      .map((c) => c.source)
      .filter(Boolean)
  }, [mode, publicCells, activeTargetId, selectedIds])

  const hasData = availableDrugs.length > 0 && publicCells.length > 0

  return (
    <div className="cmp-page">
      {/* Hero — mesma estrutura e dimensões de /interacoes */}
      <section className="events-hero">
        <div className="container-center">
          <div className="text-center py-12 md:py-16">
            <h1 className="text-5xl md:text-7xl font-bold text-brand-deep mb-6 break-words">
              {t('comparador_page.hero_title')}
            </h1>
            <p className="hero-subtitle text-center">
              {t('comparador_page.hero_subtitle')}
            </p>
          </div>
        </div>
      </section>

      <div className="container-center cmp-body">
        <div className="cmp-mode-tabs-wrap">
          <div className="cmp-mode-tabs" role="tablist" aria-label={t('comparador_page.hero_title')}>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'compare'}
              className={mode === 'compare' ? 'is-active' : ''}
              onClick={() => setMode('compare')}
            >
              <ArrowLeftRight size={14} aria-hidden="true" />
              {t('comparador_page.mode_compare')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'target'}
              className={mode === 'target' ? 'is-active' : ''}
              onClick={() => setMode('target')}
            >
              <ChevronRight size={14} aria-hidden="true" />
              {t('comparador_page.mode_target')}
            </button>
          </div>
        </div>

        {!hasData ? (
          <div className="cmp-empty-state">{t('comparador_page.picker_empty')}</div>
        ) : mode === 'compare' ? (
          <>
            <section className="cmp-picker" aria-label={t('comparador_page.picker_label')}>
              <div className="cmp-picker-row">
                <div className="cmp-chips">
                  {selectedDrugs.map((d) => (
                    <span key={d.id} className="cmp-chip">
                      <span className="cmp-chip-dot" aria-hidden="true" />
                      {d.name}
                      <button
                        type="button"
                        onClick={() => removeDrug(d.id)}
                        aria-label={t('comparador_page.remove_drug', { name: d.name })}
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="cmp-search-wrap">
                  <Search size={16} aria-hidden="true" />
                  <input
                    type="search"
                    value={query}
                    disabled={selectedIds.length >= MAX_DRUGS}
                    onChange={(e) => {
                      setQuery(e.target.value)
                      if (e.target.value.trim()) setOpenClassId(null)
                    }}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setTimeout(() => setFocused(false), 150)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && suggestions[0]) addDrug(suggestions[0].id)
                    }}
                    placeholder={
                      selectedIds.length >= MAX_DRUGS
                        ? t('comparador_page.picker_max')
                        : t('comparador_page.picker_placeholder')
                    }
                    aria-label={t('comparador_page.picker_placeholder')}
                  />
                  {focused && query.trim() && (
                    <div className="cmp-dropdown">
                      {suggestions.length > 0 ? (
                        suggestions.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => addDrug(d.id)}
                          >
                            <span>{d.name}</span>
                            {d.className && <small>{d.className}</small>}
                          </button>
                        ))
                      ) : (
                        <div className="cmp-dropdown-empty">{t('comparador_page.picker_no_results')}</div>
                      )}
                    </div>
                  )}
                </div>
              </div>
              {availableClasses.length > 0 && (
                <div className="cmp-classes">
                  <span className="cmp-classes-label">{t('comparador_page.classes_label')}</span>
                  <div className="cmp-class-chips" role="list">
                    {(showAllClasses ? availableClasses : availableClasses.slice(0, classLimit)).map((cls) => {
                      const isOpen = openClassId === cls.id
                      return (
                        <button
                          key={cls.id}
                          type="button"
                          role="listitem"
                          className={`cmp-class-chip${isOpen ? ' is-open' : ''}`}
                          aria-expanded={isOpen}
                          aria-controls={`cmp-class-panel-${cls.id}`}
                          onClick={(e) => {
                            setFocused(false)
                            if (isOpen) {
                              closeClassPanel()
                            } else {
                              lastClassChipRef.current = e.currentTarget
                              setOpenClassId(cls.id)
                            }
                          }}
                        >
                          {cls.name}
                          <span className="cmp-class-count">
                            {t('comparador_page.explorer_drugs_count', { n: cls.drugs.length })}
                          </span>
                        </button>
                      )
                    })}
                    {availableClasses.length > classLimit && (
                      <button
                        type="button"
                        className="cmp-class-chip cmp-class-more"
                        onClick={() => {
                          setShowAllClasses((v) => !v)
                          if (showAllClasses) closeClassPanel()
                        }}
                      >
                        {showAllClasses
                          ? t('comparador_page.classes_show_less')
                          : t('comparador_page.classes_show_more', { n: availableClasses.length - classLimit })}
                      </button>
                    )}
                  </div>
                  {openClass && (
                    <div
                      ref={classPanelRef}
                      id={`cmp-class-panel-${openClass.id}`}
                      className="cmp-class-panel"
                      role="region"
                      aria-label={openClass.name}
                    >
                      <div className="cmp-class-panel-head">
                        <strong>{openClass.name}</strong>
                        <button
                          type="button"
                          className="cmp-class-close"
                          onClick={closeClassPanel}
                          aria-label={t('comparador_page.close_detail')}
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </div>
                      {selectedIds.length >= MAX_DRUGS && (
                        <p className="cmp-class-max">{t('comparador_page.picker_max')}</p>
                      )}
                      <div className="cmp-class-list">
                        {openClass.drugs.map((d) => {
                          const added = selectedIds.includes(d.id)
                          const full = !added && selectedIds.length >= MAX_DRUGS
                          return (
                            <button
                              key={d.id}
                              type="button"
                              className="cmp-class-drug"
                              disabled={added || full}
                              onClick={() => addDrug(d.id)}
                            >
                              <span className="cmp-class-drug-name">{d.name}</span>
                              <span className="cmp-class-drug-action">
                                {added
                                  ? t('comparador_page.explorer_added')
                                  : t('comparador_page.classes_add')}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <p className="cmp-hint">{t('comparador_page.picker_hint')}</p>
            </section>

            <div className="cmp-toolbar">
              <div className="cmp-legend" aria-label={t('comparador_page.legend')}>
                {Object.entries(LEVEL_META).map(([level]) => (
                  <button
                    key={level}
                    type="button"
                    className={`cmp-legend-btn${helpLevel === level ? ' is-open' : ''}`}
                    aria-expanded={helpLevel === level}
                    aria-controls="cmp-level-help"
                    onClick={() => setHelpLevel((cur) => (cur === level ? null : level))}
                  >
                    <LevelBadge level={level} />
                  </button>
                ))}
              </div>
              <label className="cmp-diff-toggle">
                <input
                  type="checkbox"
                  checked={differencesOnly}
                  onChange={(e) => setDifferencesOnly(e.target.checked)}
                />
                {t('comparador_page.differences_only')}
              </label>
            </div>

            <p id="cmp-level-help" className="cmp-legend-help" role="status">
              {helpLevel
                ? t(`comparador_page.${LEVEL_META[helpLevel].key}_desc`)
                : t('comparador_page.legend_hint')}
            </p>

            {selectedDrugs.length === 0 ? (
              <div className="cmp-empty-state">{t('comparador_page.no_selection')}</div>
            ) : (
              <ComparisonCards
                lang={lang}
                selectedDrugs={selectedDrugs}
                groups={groups}
                targets={targets}
                cellMap={cellMap}
                details={details}
                differencesOnly={differencesOnly}
                openCell={openCell}
                onOpenCell={setOpenCell}
              />
            )}
          </>
        ) : (
          <TargetExplorer
            targets={targets}
            groups={groups}
            cells={publicCells}
            drugById={drugById}
            activeTargetId={activeTargetId}
            onSelectTarget={setActiveTargetId}
            tray={tray}
            onToggleTray={toggleTray}
            onClearTray={() => setTray([])}
            onCompareTray={compareFromTray}
          />
        )}

        <SourcesSection sources={visibleSources} />

        <div className="cmp-disclaimer" role="note">
          <span aria-hidden="true">ⓘ</span>
          <div>
            <strong>{t('comparador_page.disclaimer_strong')}</strong> {t('comparador_page.disclaimer_rest')}
          </div>
        </div>
      </div>
    </div>
  )
}
