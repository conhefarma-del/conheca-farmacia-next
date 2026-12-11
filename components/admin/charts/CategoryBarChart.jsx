'use client'

/**
 * CategoryBarChart — barras horizontais em CSS.
 *
 * Sem SVG e sem biblioteca: cada barra é um `span` com largura em
 * percentagem. O resultado lê-se como o resto do admin (filete de 1 px,
 * canto de 4 px) e não precisa de medir nada.
 *
 * Props:
 *   - items: Array<{ label: string, value: number }>
 *   - emptyLabel: texto quando não há dados
 */

const numberFmt = new Intl.NumberFormat('pt-PT')

export default function CategoryBarChart({ items = [], emptyLabel = 'Sem dados ainda.' }) {
  const rows = (Array.isArray(items) ? items : [])
    .map((item) => ({
      label: String(item?.label ?? '').trim() || 'Sem categoria',
      value: Number(item?.value) || 0,
    }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value)

  if (rows.length === 0) {
    return <p className="admin-chart-empty">{emptyLabel}</p>
  }

  const max = rows[0].value

  return (
    <ul className="admin-bars">
      {rows.map((item) => (
        <li className="admin-bars-row" key={item.label}>
          <span className="admin-bars-label" title={item.label}>
            {item.label}
          </span>
          <span className="admin-bars-track">
            <span
              className="admin-bars-fill"
              style={{ width: `${Math.max(4, (item.value / max) * 100)}%` }}
            />
          </span>
          <span className="admin-bars-value">{numberFmt.format(item.value)}</span>
        </li>
      ))}
    </ul>
  )
}
