'use client'

import { useContext, useMemo, useState } from 'react'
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
