'use client'

import { Fragment, useContext, useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronUp, Flag } from 'lucide-react'
import { LangContext } from '@/lib/contexts'
import LevelBadge from './LevelBadge'
import SourceBlock from './SourceBlock'
import { reportCoverageError } from '@/lib/actions/comparador'

function cellKey(targetId, drugId) {
  return `${targetId}:${drugId}`
}

// Vista B — comparação lado a lado (cartões/colunas por fármaco).
export default function ComparisonCards({
  lang,
  selectedDrugs,
  groups,
  targets,
  cellMap,
  details = {},
  differencesOnly,
  onOpenCell,
  openCell,
}) {
  const { t } = useContext(LangContext)
  const [reportText, setReportText] = useState('')
  const [reportStatus, setReportStatus] = useState(null) // null | 'sending' | 'done' | 'error:code'

  const detailPath = (slug) => `/${lang}/${lang === 'pt' ? 'medicamento' : 'medicine'}/${slug}`
  const drugIds = selectedDrugs.map((d) => d.id)

  const visibleGroups = useMemo(() => {
    const out = []
    for (const group of groups) {
      const groupTargets = targets
        .filter((tg) => tg.groupId === group.id)
        .filter((tg) => {
          const present = drugIds
            .map((id) => cellMap.get(cellKey(tg.id, id)))
            .filter(Boolean)
          if (present.length === 0) return false
          if (!differencesOnly) return true
          // «Só diferenças»: esconder quando todos os fármacos escolhidos têm
          // célula e o nível é igual em todos.
          if (present.length < drugIds.length) return true
          return new Set(present.map((c) => c.level)).size > 1
        })
      if (groupTargets.length > 0) out.push({ group, targets: groupTargets })
    }
    return out
  }, [groups, targets, drugIds, cellMap, differencesOnly])

  const submitReport = async (cell) => {
    setReportStatus('sending')
    const res = await reportCoverageError({ coverageId: cell.id, message: reportText, lang })
    if (res?.success) {
      setReportStatus('done')
      setReportText('')
    } else {
      const msg = res?.code
      setReportStatus(`error:${msg === 'rate_limited' ? 'rate_limited' : msg === 'short' ? 'short' : 'failed'}`)
    }
  }

  const toggleDetail = (cell) => {
    setReportText('')
    setReportStatus(null)
    if (!cell) {
      onOpenCell(null)
      return
    }
    const isSame =
      openCell && openCell.targetId === cell.targetId && openCell.drugId === cell.drugId
    onOpenCell(isSame ? null : { targetId: cell.targetId, drugId: cell.drugId })
  }

  if (visibleGroups.length === 0) {
    return (
      <div className="cmp-empty-state">
        {differencesOnly
          ? t('comparador_page.no_diff')
          : t('comparador_page.no_cells_for_selection')}
      </div>
    )
  }

  return (
    <>
    <div className="cmp-cols-wrap">
      <div className="cmp-cols" style={{ '--cols': selectedDrugs.length }}>
        {/* Cabeçalhos */}
        <div className="cmp-row-label" aria-hidden="true" />
        {selectedDrugs.map((d) => (
          <div key={d.id} className="cmp-col-head">
            {d.className && <span className="cmp-col-class">{d.className}</span>}
            <h3>
              <Link href={detailPath(d.slug)}>{d.name}</Link>
            </h3>
          </div>
        ))}

        <DrugInfoRows selectedDrugs={selectedDrugs} details={details} lang={lang} />

        {visibleGroups.map(({ group, targets: gTargets }) => (
          <GroupRows
            key={group.id}
            lang={lang}
            group={group}
            targets={gTargets}
            selectedDrugs={selectedDrugs}
            cellMap={cellMap}
            openCell={openCell}
            onOpenCell={toggleDetail}
            reportText={reportText}
            setReportText={setReportText}
            reportStatus={reportStatus}
            submitReport={submitReport}
          />
        ))}
      </div>
    </div>

    <MobileCards
      lang={lang}
      selectedDrugs={selectedDrugs}
      visibleGroups={visibleGroups}
      cellMap={cellMap}
      details={details}
      openCell={openCell}
      onOpenCell={toggleDetail}
      reportText={reportText}
      setReportText={setReportText}
      reportStatus={reportStatus}
      submitReport={submitReport}
    />
    </>
  )
}

// Mobile — cartões por alvo, sem scroll lateral.
function MobileCards({
  lang,
  selectedDrugs,
  visibleGroups,
  cellMap,
  details = {},
  openCell,
  onOpenCell,
  reportText,
  setReportText,
  reportStatus,
  submitReport,
}) {
  const { t } = useContext(LangContext)

  return (
    <div className="cmp-mobile-cards">
      <MobileInfoCards selectedDrugs={selectedDrugs} details={details} lang={lang} />
      {visibleGroups.map(({ group, targets: gTargets }) => (
        <div key={group.id}>
          <div className="cmp-m-group-title">{group.name}</div>
          {gTargets.map((tg) => {
            const rows = selectedDrugs
              .map((d) => ({ drug: d, cell: cellMap.get(cellKey(tg.id, d.id)) }))
              .filter((r) => r.cell)
            if (rows.length === 0) return null
            return (
              <article key={tg.id} className="cmp-m-card">
                <div className="cmp-m-card-head">
                  <h3>
                    {tg.name}
                    {tg.note && <small>{tg.note}</small>}
                  </h3>
                  <span className="cmp-m-card-count">
                    {t('comparador_page.explorer_drugs_count', { n: rows.length })}
                  </span>
                </div>
                {rows.map(({ drug, cell }) => {
                  const isOpen = openCell && openCell.targetId === tg.id && openCell.drugId === drug.id
                  return (
                    <div key={drug.id} className="cmp-m-drug-wrap">
                      <button
                        type="button"
                        className="cmp-m-drug"
                        onClick={() => onOpenCell(cell)}
                        aria-expanded={isOpen}
                      >
                        <span className="cmp-m-drug-main">
                          <span className="cmp-m-drug-name">{drug.name}</span>
                          <LevelBadge level={cell.level} />
                          {cell.note && <span className="cmp-m-drug-note">{cell.note}</span>}
                        </span>
                        <span className="cmp-m-chev" aria-hidden="true">
                          {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </span>
                      </button>
                      {isOpen && (
                        <CellDetail
                          lang={lang}
                          target={tg}
                          drug={drug}
                          cell={cell}
                          onClose={() => onOpenCell(null)}
                          reportText={reportText}
                          setReportText={setReportText}
                          reportStatus={reportStatus}
                          submitReport={submitReport}
                        />
                      )}
                    </div>
                  )
                })}
              </article>
            )
          })}
        </div>
      ))}
    </div>
  )
}

// ============================================================
//  Perfil, indicações, doenças/fases, segurança e interações
//  (lidos das tabelas existentes; não fazem parte do seed curado).
// ============================================================
const SEVERITY_ORDER = { critical: 0, moderate: 1, minor: 2, none: 3 }

function hasValue(v) {
  return typeof v === 'string' ? v.trim().length > 0 : Boolean(v)
}

function buildInfoSections(selectedDrugs, details) {
  const list = selectedDrugs.map((d) => ({ drug: d, detail: details?.[d.id] || null }))
  const any = (fn) => list.some((x) => fn(x.detail))
  const sections = []

  if (any((d) => hasValue(d?.profile?.overview) || hasValue(d?.pharmacology?.mechanism))) {
    sections.push({
      id: 'profile',
      titleKey: 'info_profile',
      rows: [{ key: 'overview', labelKey: 'info_profile_overview', kind: 'profile' }],
    })
  }
  if (any((d) => hasValue(d?.profile?.indications))) {
    sections.push({
      id: 'indications',
      titleKey: 'info_indications_title',
      rows: [{ key: 'indications', labelKey: 'info_indications', kind: 'indications' }],
    })
  }

  const diseaseRows = []
  if (any((d) => (d?.diseases?.length || 0) > 0)) {
    diseaseRows.push({ key: 'diseases', labelKey: 'info_diseases', kind: 'diseases' })
  }
  if (any((d) => Boolean(d?.pregnancy))) {
    diseaseRows.push({ key: 'pregnancy', labelKey: 'info_pregnancy', kind: 'pregnancy' })
  }
  if (diseaseRows.length > 0) {
    sections.push({ id: 'diseases', titleKey: 'info_diseases_title', rows: diseaseRows })
  }

  const safetyRows = []
  if (any((d) => hasValue(d?.profile?.sideEffects))) {
    safetyRows.push({ key: 'sideEffects', labelKey: 'info_side_effects', kind: 'sideEffects' })
  }
  if (any((d) => hasValue(d?.profile?.precautions))) {
    safetyRows.push({ key: 'precautions', labelKey: 'info_precautions', kind: 'precautions' })
  }
  if (safetyRows.length > 0) {
    sections.push({ id: 'safety', titleKey: 'info_safety_title', rows: safetyRows })
  }

  const interactionRows = []
  if (any((d) => (d?.interactions?.length || 0) > 0)) {
    interactionRows.push({ key: 'drug', labelKey: 'info_interactions_drug', kind: 'interactions' })
  }
  if (any((d) => (d?.food?.length || 0) > 0)) {
    interactionRows.push({ key: 'food', labelKey: 'info_interactions_food', kind: 'food' })
  }
  if (interactionRows.length > 0) {
    sections.push({ id: 'interactions', titleKey: 'info_interactions_title', rows: interactionRows })
  }
  return sections
}

function InfoList({ text }) {
  const items = String(text || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
  if (items.length === 0) return <span className="cmp-cell-empty">—</span>
  if (items.length === 1) return <p>{items[0]}</p>
  return (
    <ul className="cmp-info-list">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  )
}

function InfoCell({ kind, detail, selectedIds, drugSlug, lang }) {
  const { t } = useContext(LangContext)
  if (!detail) return <span className="cmp-cell-empty">—</span>

  const interactionsPath = `/${lang}/${lang === 'en' ? 'interactions' : 'interacoes'}`
  const interactionHref = (partnerSlug) =>
    drugSlug && partnerSlug
      ? `${interactionsPath}?farmacos=${encodeURIComponent(drugSlug)},${encodeURIComponent(partnerSlug)}`
      : null

  if (kind === 'profile') {
    const overview = detail.profile?.overview
    const mechanism = detail.pharmacology?.mechanism
    if (!hasValue(overview) && !hasValue(mechanism)) {
      return <span className="cmp-cell-empty">—</span>
    }
    return (
      <>
        {hasValue(overview) && <p className="cmp-info-para">{overview}</p>}
        {hasValue(mechanism) && (
          <p className="cmp-info-para">
            <span className="cmp-info-sub">{t('comparador_page.info_mechanism')}</span>
            {mechanism}
          </p>
        )}
        {hasValue(detail.profile?.source) && (
          <small className="cmp-info-source">
            {t('comparador_page.info_source')}: {detail.profile.source}
          </small>
        )}
      </>
    )
  }

  if (kind === 'indications') {
    if (!hasValue(detail.profile?.indications)) return <span className="cmp-cell-empty">—</span>
    return <InfoList text={detail.profile.indications} />
  }

  if (kind === 'sideEffects') {
    if (!hasValue(detail.profile?.sideEffects)) return <span className="cmp-cell-empty">—</span>
    return <InfoList text={detail.profile.sideEffects} />
  }

  if (kind === 'precautions') {
    if (!hasValue(detail.profile?.precautions)) return <span className="cmp-cell-empty">—</span>
    return <InfoList text={detail.profile.precautions} />
  }

  if (kind === 'diseases') {
    const items = (detail.diseases || []).filter((item) => hasValue(item.condition))
    if (items.length === 0) return <span className="cmp-cell-empty">—</span>
    return (
      <ul className="cmp-info-list cmp-info-diseases">
        {items.map((item) => (
          <li key={item.id}>{item.condition}</li>
        ))}
      </ul>
    )
  }

  if (kind === 'pregnancy') {
    const p = detail.pregnancy
    if (!p) return <span className="cmp-cell-empty">—</span>
    const categoryKey = p.pregnancyCategory || 'no_data'
    return (
      <div className="cmp-info-stack">
        <div className="cmp-info-item">
          <div className="cmp-info-item-head">
            <span className="cmp-info-tag">
              {t(`comparador_page.info_pregnancy_category_${categoryKey}`)}
            </span>
          </div>
          {hasValue(p.risk) && (
            <p>
              <span className="cmp-info-sub">{t('comparador_page.info_pregnancy_risk')}</span>
              {p.risk}
            </p>
          )}
          {hasValue(p.trimester) && (
            <p>
              <span className="cmp-info-sub">{t('comparador_page.info_pregnancy_trimester')}</span>
              {p.trimester}
            </p>
          )}
          {hasValue(p.lactation) && (
            <p>
              <span className="cmp-info-sub">{t('comparador_page.info_pregnancy_lactation')}</span>
              {p.lactation}
            </p>
          )}
          {hasValue(p.contraception) && (
            <p>
              <span className="cmp-info-sub">{t('comparador_page.info_pregnancy_contraception')}</span>
              {p.contraception}
            </p>
          )}
        </div>
      </div>
    )
  }

  if (kind === 'interactions') {
    const selectedSet = new Set(selectedIds || [])
    const all = [...(detail.interactions || [])].sort(
      (a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9)
    )
    if (all.length === 0) return <span className="cmp-cell-empty">—</span>
    const selectedPairs = all.filter((i) => selectedSet.has(i.partnerId))
    const others = all.filter((i) => !selectedSet.has(i.partnerId))
    const shownOthers = others.slice(0, 4)
    const remaining = others.length - shownOthers.length
    return (
      <div className="cmp-info-stack">
        {selectedPairs.map((item) => (
          <div key={item.id} className="cmp-info-item">
            <div className="cmp-info-item-head">
              <strong>{item.partnerName || '—'}</strong>
              <span className={`cmp-info-sev cmp-info-sev-${item.severity}`}>
                {t(`interacoes_page.severidade_${item.severity}`)}
              </span>
            </div>
            {hasValue(item.summary) && <p>{item.summary}</p>}
            {hasValue(item.management) && (
              <p className="cmp-info-advice">
                <span className="cmp-info-sub">{t('interacoes_page.recomendacao')}</span>
                {item.management}
              </p>
            )}
            {interactionHref(item.partnerSlug) && (
              <Link href={interactionHref(item.partnerSlug)} className="cmp-info-link">
                {t('comparador_page.info_interaction_details')}
              </Link>
            )}
          </div>
        ))}
        {shownOthers.length > 0 && selectedPairs.length > 0 && (
          <span className="cmp-info-sub">{t('comparador_page.info_other_interactions')}</span>
        )}
        {shownOthers.map((item) => (
          <div key={item.id} className="cmp-info-item">
            <div className="cmp-info-item-head">
              <strong>{item.partnerName || '—'}</strong>
              <span className={`cmp-info-sev cmp-info-sev-${item.severity}`}>
                {t(`interacoes_page.severidade_${item.severity}`)}
              </span>
            </div>
            {hasValue(item.summary) && <p>{item.summary}</p>}
            {interactionHref(item.partnerSlug) && (
              <Link href={interactionHref(item.partnerSlug)} className="cmp-info-link">
                {t('comparador_page.info_interaction_details')}
              </Link>
            )}
          </div>
        ))}
        {remaining > 0 && (
          <small className="cmp-info-more">
            {t('comparador_page.info_more_interactions', { n: remaining })}
          </small>
        )}
      </div>
    )
  }

  if (kind === 'food') {
    const items = detail.food || []
    if (items.length === 0) return <span className="cmp-cell-empty">—</span>
    return (
      <div className="cmp-info-stack">
        {items.map((item) => (
          <div key={item.id} className="cmp-info-item">
            <div className="cmp-info-item-head">
              <strong>{item.entity}</strong>
              <span className={`cmp-info-sev cmp-info-sev-${item.severity}`}>
                {t(`interacoes_page.severidade_${item.severity}`)}
              </span>
            </div>
            {hasValue(item.advice) && <p>{item.advice}</p>}
          </div>
        ))}
      </div>
    )
  }

  return <span className="cmp-cell-empty">—</span>
}

function DrugInfoRows({ selectedDrugs, details, lang }) {
  const { t } = useContext(LangContext)
  const sections = buildInfoSections(selectedDrugs, details)
  const selectedIds = selectedDrugs.map((d) => d.id)
  if (sections.length === 0) return null
  return (
    <>
      {sections.map((section) => (
        <Fragment key={section.id}>
          <div className="cmp-section-row" style={{ gridColumn: '1 / -1' }}>
            {t(`comparador_page.${section.titleKey}`)}
          </div>
          {section.rows.map((row) => (
            <Fragment key={row.key}>
              <div className="cmp-row-label cmp-sub-label">
                <span>{t(`comparador_page.${row.labelKey}`)}</span>
              </div>
              {selectedDrugs.map((d) => (
                <div key={`${section.id}-${row.key}-${d.id}`} className="cmp-cell cmp-info-cell">
                  <InfoCell
                    kind={row.kind}
                    detail={details?.[d.id]}
                    selectedIds={selectedIds}
                    drugSlug={d.slug}
                    lang={lang}
                  />
                </div>
              ))}
            </Fragment>
          ))}
        </Fragment>
      ))}
    </>
  )
}

function MobileInfoCards({ selectedDrugs, details, lang }) {
  const { t } = useContext(LangContext)
  const sections = buildInfoSections(selectedDrugs, details)
  const selectedIds = selectedDrugs.map((d) => d.id)
  if (sections.length === 0) return null
  return (
    <div className="cmp-mobile-info">
      {sections.map((section) => (
        <div key={section.id}>
          <div className="cmp-m-group-title">{t(`comparador_page.${section.titleKey}`)}</div>
          <article className="cmp-m-card cmp-m-info-card">
            {section.rows.map((row) => (
              <div key={row.key} className="cmp-m-info-row">
                <div className="cmp-m-info-row-label">
                  {t(`comparador_page.${row.labelKey}`)}
                </div>
                {selectedDrugs.map((d) => (
                  <div key={d.id} className="cmp-m-info-drug">
                    <div className="cmp-m-drug-name">{d.name}</div>
                    <div className="cmp-m-info-body">
                      <InfoCell
                        kind={row.kind}
                        detail={details?.[d.id]}
                        selectedIds={selectedIds}
                        drugSlug={d.slug}
                        lang={lang}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </article>
        </div>
      ))}
    </div>
  )
}

function GroupRows({
  lang,
  group,
  targets,
  selectedDrugs,
  cellMap,
  openCell,
  onOpenCell,
  reportText,
  setReportText,
  reportStatus,
  submitReport,
}) {
  const { t } = useContext(LangContext)
  const rows = []

  for (const tg of targets) {
    rows.push(
      <div key={`label-${tg.id}`} className="cmp-row-label cmp-sub-label">
        <span>
          {tg.name}
          {tg.note && <small>{tg.note}</small>}
        </span>
      </div>
    )
    for (const d of selectedDrugs) {
      const cell = cellMap.get(cellKey(tg.id, d.id))
      const isOpen = openCell && openCell.targetId === tg.id && openCell.drugId === d.id
      rows.push(
        <div key={`cell-${tg.id}-${d.id}`} className="cmp-cell">
          {cell ? (
            <button
              type="button"
              className="cmp-cell-btn"
              onClick={() => onOpenCell(isOpen ? null : { targetId: tg.id, drugId: d.id })}
              aria-expanded={isOpen}
            >
              <LevelBadge level={cell.level} />
              {cell.note && <span className="cmp-cell-note-text">{cell.note}</span>}
              <span className="cmp-cell-expand" aria-hidden="true">
                {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </span>
            </button>
          ) : (
            <span className="cmp-cell-empty" aria-label={t('comparador_page.no_data')}>—</span>
          )}
        </div>
      )
      if (isOpen && cell) {
        rows.push(
          <CellDetail
            key={`detail-${tg.id}-${d.id}`}
            lang={lang}
            target={tg}
            drug={d}
            cell={cell}
            onClose={() => onOpenCell(null)}
            reportText={reportText}
            setReportText={setReportText}
            reportStatus={reportStatus}
            submitReport={submitReport}
          />
        )
      }
    }
  }

  return (
    <>
      <div className="cmp-section-row" style={{ gridColumn: '1 / -1' }}>
        {group.name}
      </div>
      {rows}
    </>
  )
}

function CellDetail({
  lang,
  target,
  drug,
  cell,
  onClose,
  reportText,
  setReportText,
  reportStatus,
  submitReport,
}) {
  const { t } = useContext(LangContext)
  const errorCode =
    typeof reportStatus === 'string' && reportStatus.startsWith('error:')
      ? reportStatus.slice(6)
      : null
  const errorKey =
    errorCode === 'rate_limited'
      ? 'report_errors.rate_limited'
      : errorCode === 'short'
        ? 'report_short'
        : 'report_errors.failed'

  return (
    <div className="cmp-detail" style={{ gridColumn: '1 / -1' }} data-cmp-detail="true">
      <div className="cmp-detail-head">
        <strong>{target.name}</strong>
        <span className="cmp-detail-sep" aria-hidden="true">×</span>
        <span>{drug.name}</span>
        <LevelBadge level={cell.level} />
        {cell.offLabel && <span className="cmp-tag-offlabel">{t('comparador_page.off_label')}</span>}
        <button type="button" className="cmp-detail-close" onClick={onClose}>
          {t('comparador_page.close_detail')}
        </button>
      </div>
      {cell.note && (
        <p className="cmp-detail-note">
          <span className="cmp-detail-label">{t('comparador_page.note_label')}:</span> {cell.note}
        </p>
      )}
      <SourceBlock source={cell.source} locator={cell.sourceLocator} />

      <div className="cmp-report">
        {reportStatus === 'done' ? (
          <p className="cmp-report-done">{t('comparador_page.report_done')}</p>
        ) : (
          <>
            <label className="cmp-report-label" htmlFor={`cmp-report-${cell.id}`}>
              <Flag size={12} aria-hidden="true" /> {t('comparador_page.report_title')}
            </label>
            <textarea
              id={`cmp-report-${cell.id}`}
              className="cmp-report-input"
              rows={2}
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              placeholder={t('comparador_page.report_placeholder')}
            />
            <div className="cmp-report-actions">
              <button
                type="button"
                className="cmp-btn cmp-btn-ghost cmp-btn-sm"
                disabled={reportStatus === 'sending'}
                onClick={() => submitReport(cell)}
              >
                {reportStatus === 'sending'
                  ? t('comparador_page.report_sending')
                  : t('comparador_page.report_submit')}
              </button>
              {errorCode && <span className="cmp-report-error">{t(`comparador_page.${errorKey}`)}</span>}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
