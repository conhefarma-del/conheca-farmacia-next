'use client'

import { useMemo, useRef, useState } from 'react'
import { Download, Upload, Globe, FileText } from 'lucide-react'
import {
  importExternalIdsBatch,
  exportCoverageCsv,
  getCoverageCsvTemplate,
  importCoverageCsv,
} from '@/lib/actions/comparador'
import { buildCsv, downloadCsv } from '@/lib/csv'

const EXTERNAL_SOURCES = ['dailymed', 'openfda', 'health_canada', 'ema', 'abdm']
const SOURCE_LABELS = {
  dailymed: 'DailyMed (EUA)',
  openfda: 'openFDA (EUA)',
  health_canada: 'Health Canada DPD',
  ema: 'EMA (UE)',
  abdm: 'ABDM Drug Registry (Índia)',
}

const CSV_HEADERS = [
  'group_slug',
  'target_slug',
  'drug_slug',
  'level',
  'note_pt',
  'note_en',
  'source_slug',
  'source_locator',
  'off_label',
]

const SAMPLE_ROW = [
  'gram-positivos',
  'mssa',
  'amoxicilina',
  'variable',
  'Ativo em estirpes sensíveis; confirmar suscetibilidade.',
  'Active against susceptible strains; confirm susceptibility.',
  'dailymed-amoxicilina',
  'secção 12.4',
  'false',
]

export default function ComparadorImportTab({ data, refresh, notify }) {
  const drugs = data.drugs || []
  const externalIds = data.externalIds || []
  const [source, setSource] = useState('dailymed')
  const [busyIds, setBusyIds] = useState(false)
  const [busyCsv, setBusyCsv] = useState(false)
  const [lastIdsResult, setLastIdsResult] = useState(null)
  const [csvResult, setCsvResult] = useState(null)
  const [csvError, setCsvError] = useState(null)
  const fileRef = useRef(null)

  const publishedDrugs = useMemo(
    () => drugs.filter((d) => d.status === 'published' && !d.is_archived),
    [drugs]
  )

  const countsBySource = useMemo(() => {
    const map = {}
    for (const row of externalIds) {
      map[row.source] = (map[row.source] || 0) + 1
    }
    return map
  }, [externalIds])

  const pendingDrugs = useMemo(() => {
    const withId = new Set(externalIds.filter((e) => e.source === source).map((e) => e.drug_id))
    return publishedDrugs.filter((d) => !withId.has(d.id))
  }, [externalIds, publishedDrugs, source])

  const runBatch = async () => {
    const batch = pendingDrugs.slice(0, 25)
    if (batch.length === 0) {
      notify(false, 'Todos os fármacos publicados já têm IDs nesta fonte.')
      return
    }
    setBusyIds(true)
    setLastIdsResult(null)
    const res = await importExternalIdsBatch({ source, drugIds: batch.map((d) => d.id) })
    setBusyIds(false)
    if (res.success) {
      setLastIdsResult(res)
      notify(true, `Lote processado: ${res.saved} IDs guardados (${res.processed} fármacos).`)
      await refresh()
    } else {
      notify(false, res.error || 'Erro ao importar IDs.')
    }
  }

  const downloadTemplate = async () => {
    setCsvError(null)
    const res = await getCoverageCsvTemplate()
    if (res.success) {
      downloadCsv(res.filename, res.csv || buildCsv(CSV_HEADERS, [SAMPLE_ROW]))
    } else {
      setCsvError(res.error || 'Erro ao gerar modelo.')
      downloadCsv('comparador-cobertura-modelo.csv', buildCsv(CSV_HEADERS, [SAMPLE_ROW]))
    }
  }

  const runExport = async () => {
    setBusyCsv(true)
    setCsvError(null)
    const res = await exportCoverageCsv()
    setBusyCsv(false)
    if (res.success) {
      downloadCsv(res.filename, res.csv)
      notify(true, `CSV exportado com ${res.count} células.`)
    } else {
      setCsvError(res.error || 'Erro ao exportar CSV.')
    }
  }

  const onFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 2_000_000) {
      setCsvError('Ficheiro demasiado grande (máx. 2 MB).')
      return
    }
    setBusyCsv(true)
    setCsvError(null)
    setCsvResult(null)
    try {
      const text = await file.text()
      const res = await importCoverageCsv(text)
      if (res.success) {
        setCsvResult(res)
        notify(true, `CSV importado: ${res.created} criadas, ${res.updated} atualizadas (rascunho).`)
        await refresh()
      } else {
        setCsvError(res.error || 'Erro ao importar CSV.')
      }
    } catch (e) {
      setCsvError(e?.message || 'Erro ao ler o ficheiro.')
    }
    setBusyCsv(false)
  }

  return (
    <div>
      <div className="cmp-card">
        <div className="cmp-row-between" style={{ marginBottom: 10 }}>
          <div>
            <strong>IDs externos dos fármacos</strong>
            <p className="cmp-muted" style={{ margin: '4px 0 0' }}>
              Associa cada fármaco existente às fontes abertas (DailyMed, openFDA, Health Canada, ABDM). Importa em
              lotes de 25 fármacos publicados sem ID nesta fonte. Não altera níveis.
            </p>
          </div>
          <span className="cmp-badge draft">{publishedDrugs.length} fármacos publicados</span>
        </div>

        <div className="cmp-row" style={{ marginBottom: 6 }}>
          {EXTERNAL_SOURCES.map((s) => (
            <span key={s} className="cmp-badge draft">
              {SOURCE_LABELS[s] || s}: {countsBySource[s] || 0}
            </span>
          ))}
        </div>

        <div className="cmp-row-between" style={{ marginTop: 12 }}>
          <div className="cmp-row">
            <label className="cmp-muted" htmlFor="cmp-ext-source">Fonte</label>
            <select
              id="cmp-ext-source"
              value={source}
              onChange={(e) => {
                setSource(e.target.value)
                setLastIdsResult(null)
              }}
              style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 10px', fontSize: 13 }}
            >
              {EXTERNAL_SOURCES.map((s) => (
                <option key={s} value={s}>{SOURCE_LABELS[s] || s}</option>
              ))}
            </select>
            <span className="cmp-muted">{pendingDrugs.length} sem ID</span>
          </div>
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={runBatch}
            disabled={busyIds || pendingDrugs.length === 0}
          >
            <Globe size={14} /> {busyIds ? 'A importar…' : `Importar lote de 25`}
          </button>
        </div>

        {(source === 'abdm' || source === 'ema') && (
          <p className="cmp-note">
            {source === 'abdm'
              ? 'ABDM: precisa de ABDM_CLIENT_ID, ABDM_CLIENT_SECRET e ABDM_API_URL (após aprovação do sandbox).'
              : 'EMA: sem pesquisa pública por DCI; usar link manual na aba «Fontes».'}
          </p>
        )}

        {lastIdsResult && (
          <div className="cmp-note">
            Lote: {lastIdsResult.processed} processados · {lastIdsResult.saved} IDs guardados ·{' '}
            {lastIdsResult.failed?.length || 0} falhas.
            {lastIdsResult.skipped?.length > 0 && (
              <div>
                {lastIdsResult.skipped.map((msg) => (
                  <div key={msg}>{msg}</div>
                ))}
              </div>
            )}
            {lastIdsResult.failed?.length > 0 && (
              <div style={{ marginTop: 6 }}>
                {lastIdsResult.failed.slice(0, 5).map((f) => (
                  <div key={`${f.drug}-${f.error}`}>
                    {f.drug}: {f.error}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="cmp-card">
        <div className="cmp-row-between" style={{ marginBottom: 10 }}>
          <div>
            <strong>CSV de cobertura</strong>
            <p className="cmp-muted" style={{ margin: '4px 0 0' }}>
              Importa células em rascunho (criar ou atualizar) a partir de CSV. Cabeçalhos: {CSV_HEADERS.join(', ')}.
              Níveis: recommended, active, variable, ineffective. Notas PT e EN obrigatórias.
            </p>
          </div>
        </div>
        <div className="cmp-row">
          <button type="button" className="admin-btn admin-btn-secondary" onClick={downloadTemplate}>
            <FileText size={14} /> Descarregar modelo
          </button>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={runExport} disabled={busyCsv}>
            <Download size={14} /> {busyCsv ? 'A exportar…' : 'Exportar cobertura'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={onFile}
            style={{ display: 'none' }}
            aria-label="Ficheiro CSV de cobertura"
          />
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={() => fileRef.current?.click()}
            disabled={busyCsv}
          >
            <Upload size={14} /> {busyCsv ? 'A importar…' : 'Importar CSV'}
          </button>
        </div>

        {csvError && <div className="cmp-error" style={{ marginTop: 10 }}>{csvError}</div>}
        {csvResult && (
          <div className="cmp-note">
            {csvResult.total} linhas lidas · {csvResult.created} criadas · {csvResult.updated} atualizadas (todas em
            rascunho, para enviar e aprovar na aba «Cobertura»).
            {csvResult.errors?.length > 0 && (
              <div style={{ marginTop: 6 }}>
                <strong>Linhas com erro ({csvResult.errors.length}{csvResult.errors.length >= 50 ? '+' : ''}):</strong>
                {csvResult.errors.map((err) => (
                  <div key={`${err.line}-${err.error}`}>
                    Linha {err.line}: {err.error}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
