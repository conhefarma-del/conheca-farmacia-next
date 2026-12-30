'use client'

import { useCallback, useState } from 'react'
import { getComparisonAdminData } from '@/lib/actions/comparador'
import ComparadorTargetsTab from './ComparadorTargetsTab'
import ComparadorCoverageTab from './ComparadorCoverageTab'
import ComparadorSourcesTab from './ComparadorSourcesTab'
import ComparadorReviewTab from './ComparadorReviewTab'
import ComparadorImportTab from './ComparadorImportTab'

const TABS = [
  { id: 'alvos', label: 'Alvos' },
  { id: 'cobertura', label: 'Cobertura' },
  { id: 'fontes', label: 'Fontes' },
  { id: 'revisao', label: 'Revisão' },
  { id: 'importar', label: 'Importar' },
]

const STYLES = `
.cmp-tabs{display:flex;gap:4px;border-bottom:1px solid #e5e7eb;margin:16px 0 20px;overflow-x:auto}
.cmp-tab{border:0;background:transparent;padding:10px 14px;font-size:13.5px;font-weight:600;color:#64748b;border-bottom:2px solid transparent;cursor:pointer;white-space:nowrap}
.cmp-tab[aria-selected="true"]{color:#00493a;border-bottom-color:#00493a}
.cmp-card{border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px;background:#fff;margin-bottom:14px}
.cmp-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.cmp-row-between{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.cmp-muted{color:#64748b;font-size:12.5px}
.cmp-badge{display:inline-flex;align-items:center;gap:5px;border-radius:999px;padding:3px 9px;font-size:11.5px;font-weight:700;white-space:nowrap}
.cmp-badge.draft{background:#f1f5f9;color:#475569}
.cmp-badge.in_review{background:#fef3c7;color:#92400e}
.cmp-badge.published{background:#dcfce7;color:#166534}
.cmp-badge.archived{background:#fee2e2;color:#991b1b}
.cmp-badge.rec{background:#e6f4ec;color:#0a6b3f}
.cmp-badge.act{background:#e8f1f4;color:#0d5a6b}
.cmp-badge.var{background:#fbf1dc;color:#8a5a09}
.cmp-badge.no{background:#f6e9e9;color:#8a2a2a}
.cmp-table{border-collapse:collapse;width:100%;font-size:12.5px}
.cmp-table th,.cmp-table td{border-bottom:1px solid #e5e7eb;padding:7px 8px;text-align:left;vertical-align:middle}
.cmp-table thead th{background:#f8fafc;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#64748b}
.cmp-scroll{overflow:auto;max-height:65vh;border:1px solid #e5e7eb;border-radius:10px}
.cmp-matrix{border-collapse:separate;border-spacing:0;width:100%;font-size:12.5px}
.cmp-matrix th,.cmp-matrix td{border-bottom:1px solid #e5e7eb;padding:7px 8px;text-align:left;vertical-align:middle}
.cmp-matrix thead th{background:#f8fafc;font-size:11px;color:#475569;position:sticky;top:0;z-index:2;min-width:120px}
.cmp-matrix thead th:first-child,.cmp-matrix tbody th{position:sticky;left:0;background:#fff;z-index:1;min-width:190px;border-right:1px solid #e5e7eb}
.cmp-matrix thead th:first-child{z-index:3;background:#f8fafc}
.cmp-cell-btn{border:1px dashed #cbd5e1;background:transparent;border-radius:8px;padding:4px 8px;cursor:pointer;font-size:12px;color:#475569;text-align:left;width:100%}
.cmp-cell-btn:hover{border-color:#0a844f;background:#f8fafc}
.cmp-drawer{position:fixed;top:0;right:0;bottom:0;width:min(470px,100vw);background:#fff;box-shadow:-8px 0 30px rgba(0,0,0,.16);z-index:1200;display:flex;flex-direction:column}
.cmp-drawer-head{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #e5e7eb}
.cmp-drawer-head h3{margin:0;font-size:15px}
.cmp-drawer-body{padding:14px 16px;overflow:auto;flex:1}
.cmp-drawer-body label{display:block;font-size:11.5px;font-weight:700;color:#475569;margin:10px 0 4px;text-transform:uppercase;letter-spacing:.03em}
.cmp-drawer-body input[type="text"],.cmp-drawer-body input[type="number"],.cmp-drawer-body input[type="date"],.cmp-drawer-body input[type="url"],.cmp-drawer-body select,.cmp-drawer-body textarea{width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;font-size:13px;font-family:inherit;background:#fff;color:#0f172a;box-sizing:border-box}
.cmp-drawer-body textarea{resize:vertical}
.cmp-drawer-foot{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;padding:12px 16px;border-top:1px solid #e5e7eb;background:#f8fafc}
.cmp-error{background:#fef2f2;border:1px solid #fecaca;color:#991b1b;border-radius:8px;padding:8px 10px;font-size:12.5px;margin-bottom:10px}
.cmp-note{background:#f1f5f9;border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;font-size:12px;color:#475569;margin-top:10px}
.cmp-check{display:flex;align-items:center;gap:7px;font-size:12.5px;color:#334155;margin-top:8px}
`

export default function ComparadorAdminPage({ lang, initialData }) {
  const [data, setData] = useState(
    initialData || { groups: [], targets: [], sources: [], coverage: [], queue: [], drugs: [], externalIds: [], role: null, userId: null }
  )
  const [tab, setTab] = useState('alvos')
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)

  const isSuper = data.role === 'superadmin'
  const userId = data.userId

  const notify = useCallback((ok, text) => {
    if (ok) {
      setMessage(text)
      setError(null)
    } else {
      setError(text || 'Erro.')
      setMessage(null)
    }
  }, [])

  const refresh = useCallback(async () => {
    const next = await getComparisonAdminData()
    if (next) setData(next)
  }, [])

  const groupsActive = (data.groups || []).filter((g) => !g.is_archived).length
  const targetsActive = (data.targets || []).filter((t) => !t.is_archived).length
  const sourcesActive = (data.sources || []).filter((s) => !s.is_archived).length
  const cellsActive = (data.coverage || []).filter((c) => !c.is_archived).length
  const cellsPending = (data.coverage || []).filter((c) => c.status === 'in_review' && !c.is_archived).length
  const queueOpen = (data.queue || []).filter((q) => q.status === 'open').length

  return (
    <div className="admin-alvos" data-lang={lang}>
      <style>{STYLES}</style>

      <div className="admin-page-header">
        <div>
          <span className="admin-page-kicker">Catálogo clínico</span>
          <h1 className="admin-page-title">Comparador</h1>
          <p className="admin-page-subtitle">
            Alvos de cobertura, fontes e níveis curados por fármaco. Os fármacos são os já existentes na base
            de dados ({data.drugs?.length || 0}).
          </p>
          <p className="admin-page-facts">
            <b>{groupsActive}</b> grupos · <b>{targetsActive}</b> alvos · <b>{sourcesActive}</b> fontes ·{' '}
            <b>{cellsActive}</b> células · <b>{cellsPending}</b> em revisão · <b>{queueOpen}</b> na fila
          </p>
        </div>
      </div>

      {message && <div className="admin-message admin-success-message">{message}</div>}
      {error && <div className="admin-message admin-error-message">{error}</div>}

      <div className="cmp-tabs" role="tablist" aria-label="Secções do comparador">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            className="cmp-tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
          >
            {t.label}
            {t.id === 'revisao' && cellsPending + queueOpen > 0 ? ` (${cellsPending + queueOpen})` : ''}
          </button>
        ))}
      </div>

      {tab === 'alvos' && (
        <ComparadorTargetsTab data={data} refresh={refresh} notify={notify} isSuper={isSuper} />
      )}
      {tab === 'cobertura' && (
        <ComparadorCoverageTab data={data} refresh={refresh} notify={notify} isSuper={isSuper} userId={userId} />
      )}
      {tab === 'fontes' && (
        <ComparadorSourcesTab data={data} refresh={refresh} notify={notify} isSuper={isSuper} />
      )}
      {tab === 'revisao' && (
        <ComparadorReviewTab
          data={data}
          refresh={refresh}
          notify={notify}
          isSuper={isSuper}
          userId={userId}
          onOpenCoverage={() => setTab('cobertura')}
        />
      )}
      {tab === 'importar' && (
        <ComparadorImportTab data={data} refresh={refresh} notify={notify} />
      )}
      <p className="cmp-muted" style={{ marginTop: 18 }}>
        Nota: editar uma célula publicada devolve-a a rascunho; só volta ao site depois de nova aprovação.
      </p>
    </div>
  )
}
