/**
 * AnalyticsCard — tabela larga de métricas (artigos e eventos)
 *
 * Mostra as três métricas ao mesmo tempo, numa linha só, sem cliques nem
 * estado. O cartão ocupa a largura toda e assenta por baixo da grelha de
 * números.
 *
 * Props:
 *   - title: título do cartão
 *   - subtitle: nota curta à direita do título (opcional)
 *   - columns: Array<{ key, label, render?(row) }>
 *   - rows: Array de objectos com os dados de cada linha
 *   - emptyText: frase mostrada quando não há linhas
 */
export default function AnalyticsCard({
  title,
  subtitle,
  columns = [],
  rows = [],
  emptyText = 'Sem dados ainda',
}) {
  const safeColumns = Array.isArray(columns) ? columns : []
  const safeRows = Array.isArray(rows) ? rows : []

  return (
    <div className="admin-metrics-card">
      <div className="admin-metrics-head">
        <h3>{title}</h3>
        {subtitle ? <span>{subtitle}</span> : null}
      </div>

      <div
        className="admin-metrics-table"
        style={{ '--metric-cols': safeColumns.length || 1 }}
      >
        <div className="admin-metrics-row is-head">
          <span>Título</span>
          {safeColumns.map((column) => (
            <span key={column.key} className="is-num">
              {column.label}
            </span>
          ))}
        </div>

        {safeRows.length === 0 ? (
          <p className="admin-metrics-empty">{emptyText}</p>
        ) : (
          safeRows.map((row, index) => (
            <div key={row.slug || row.title || index} className="admin-metrics-row">
              <span className="admin-metrics-title">{row.title || 'Sem título'}</span>
              {safeColumns.map((column) => (
                <span key={column.key} className="admin-metrics-num">
                  {column.render ? column.render(row) : (row[column.key] ?? 0)}
                </span>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
