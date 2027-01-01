'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

/**
 * ActivityAreaChart — visitas e inscrições ao longo do tempo.
 *
 * Duas séries numa escala comum, grelha horizontal, eixo dos dias e tooltip
 * ao passar o rato. A largura vem de um ResizeObserver porque o desenho é
 * feito em pixéis reais (texto e traços não podem esticar).
 *
 * Props:
 *   - data: Array<{ dia: 'YYYY-MM-DD', visitas: number, inscricoes: number }>
 *   - height: altura do desenho em px (default 260)
 *   - loading: mostra "A carregar…" sem desmontar o gráfico
 */

const SERIES_PADRAO = [
  { key: 'visitas', label: 'Visitas', color: 'var(--chart-1)' },
  { key: 'inscricoes', label: 'Inscrições', color: 'var(--chart-2)' },
]

const M = { top: 16, right: 12, bottom: 28, left: 44 }
const numberFmt = new Intl.NumberFormat('pt-PT')

/** Dá um máximo redondo (1, 2, 2.5, 5 × 10^n) para o eixo dos valores. */
function niceMax(value) {
  if (!Number.isFinite(value) || value <= 0) return 1
  const exp = Math.floor(Math.log10(value))
  const base = Math.pow(10, exp)
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (value <= step * base) return step * base
  }
  return 10 * base
}

/** Curva suave (Bézier com pontos de controlo a meio do intervalo). */
function smoothPath(points) {
  if (points.length === 0) return ''
  if (points.length === 1) return `M${points[0][0]} ${points[0][1]}`

  let d = `M${points[0][0]} ${points[0][1]}`
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]
    const [x1, y1] = points[i]
    const cx = (x0 + x1) / 2
    d += ` C${cx} ${y0} ${cx} ${y1} ${x1} ${y1}`
  }
  return d
}

// As datas chegam como 'YYYY-MM-DD'. Formatar por corte evita o desvio de
// um dia que o `Date` provoca quando o fuso local é diferente do UTC.
function shortDate(iso) {
  const parts = String(iso || '').split('-')
  if (parts.length !== 3) return ''
  return `${parts[2]}/${parts[1]}`
}

function longDate(iso) {
  const parts = String(iso || '').split('-')
  if (parts.length !== 3) return ''
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

export default function ActivityAreaChart({
  data = [],
  height = 260,
  loading = false,
  series = SERIES_PADRAO,
  ariaLabel = 'Visitas e inscrições por dia',
}) {
  const wrapRef = useRef(null)
  const [width, setWidth] = useState(0)
  const [hoverIndex, setHoverIndex] = useState(null)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return undefined

    const update = () => setWidth(el.getBoundingClientRect().width)
    update()

    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const rows = useMemo(() => {
    const ativas = Array.isArray(series) && series.length > 0 ? series : SERIES_PADRAO
    return (Array.isArray(data) ? data : [])
      .filter((row) => row && row.dia)
      .map((row) => {
        const out = { dia: row.dia }
        for (const s of ativas) out[s.key] = Number(row[s.key]) || 0
        return out
      })
  }, [data, series])

  const innerW = Math.max(0, width - M.left - M.right)
  const innerH = Math.max(0, height - M.top - M.bottom)
  const max = useMemo(
    () => niceMax(Math.max(1, ...rows.map((row) => Math.max(...series.map((s) => row[s.key] || 0))))),
    [rows, series]
  )

  const xAt = (index) =>
    rows.length <= 1 ? M.left + innerW / 2 : M.left + (index / (rows.length - 1)) * innerW
  const yAt = (value) => M.top + innerH - (value / max) * innerH

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => max * ratio)

  // Cinco rótulos no eixo dos dias, sem repetir índices.
  const labelIndexes = useMemo(() => {
    if (rows.length === 0) return []
    const wanted = 5
    const step = Math.max(1, Math.floor((rows.length - 1) / (wanted - 1)) || 1)
    const out = []
    for (let i = 0; i < rows.length; i += step) out.push(i)
    if (out[out.length - 1] !== rows.length - 1) out.push(rows.length - 1)
    return out.slice(-wanted)
  }, [rows.length])

  const handleMove = (event) => {
    if (rows.length === 0 || innerW <= 0) return
    const rect = event.currentTarget.getBoundingClientRect()
    const px = event.clientX - rect.left - M.left
    const ratio = px / innerW
    const index = Math.round(ratio * (rows.length - 1))
    setHoverIndex(Math.min(Math.max(index, 0), rows.length - 1))
  }

  const hovered = hoverIndex != null ? rows[hoverIndex] : null
  const tipX = hovered
    ? Math.min(Math.max(xAt(hoverIndex), 76), Math.max(76, width - 76))
    : 0

  const hasData = rows.length >= 2

  const seriesAtivas = Array.isArray(series) && series.length > 0 ? series : SERIES_PADRAO

  return (
    <div
      ref={wrapRef}
      className="admin-area-chart"
      style={{ height }}
      onPointerMove={handleMove}
      onPointerLeave={() => setHoverIndex(null)}
    >
      {hasData && width > 0 ? (
        <>
          <svg width={width} height={height} role="img" aria-label={ariaLabel}>
            {ticks.map((tick) => {
              const y = yAt(tick)
              return (
                <g key={tick}>
                  <line
                    x1={M.left}
                    x2={M.left + innerW}
                    y1={y}
                    y2={y}
                    stroke="var(--admin-border)"
                    strokeWidth={1}
                  />
                  <text
                    x={M.left - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="admin-area-tick"
                  >
                    {numberFmt.format(Math.round(tick))}
                  </text>
                </g>
              )
            })}

            {seriesAtivas.map((serie) => {
              const points = rows.map((row, i) => [xAt(i), yAt(row[serie.key])])
              const line = smoothPath(points)
              const area = `${line} L${xAt(rows.length - 1)} ${M.top + innerH} L${xAt(0)} ${
                M.top + innerH
              } Z`
              return (
                <g key={serie.key}>
                  <path d={area} fill={serie.color} fillOpacity={0.12} stroke="none" />
                  <path
                    d={line}
                    fill="none"
                    stroke={serie.color}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )
            })}

            {hovered ? (
              <>
                <line
                  x1={xAt(hoverIndex)}
                  x2={xAt(hoverIndex)}
                  y1={M.top}
                  y2={M.top + innerH}
                  stroke="var(--admin-text-muted)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                {seriesAtivas.map((serie) => (
                  <circle
                    key={serie.key}
                    cx={xAt(hoverIndex)}
                    cy={yAt(hovered[serie.key])}
                    r={3.5}
                    fill="var(--admin-card-bg)"
                    stroke={serie.color}
                    strokeWidth={2}
                  />
                ))}
              </>
            ) : null}

            {labelIndexes.map((index) => (
              <text
                key={index}
                x={xAt(index)}
                y={height - 8}
                textAnchor={index === 0 ? 'start' : index === rows.length - 1 ? 'end' : 'middle'}
                className="admin-area-tick"
              >
                {shortDate(rows[index].dia)}
              </text>
            ))}
          </svg>

          {hovered ? (
            <div className="admin-area-tip" style={{ left: tipX }}>
              <div className="admin-area-tip-date">{longDate(hovered.dia)}</div>
              {seriesAtivas.map((serie) => (
                <div key={serie.key} className="admin-area-tip-row">
                  <span className="admin-area-dot" style={{ background: serie.color }} />
                  <span className="admin-area-tip-label">{serie.label}</span>
                  <span className="admin-area-tip-value">
                    {numberFmt.format(hovered[serie.key])}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : (
        <p className="admin-chart-empty">
          {loading ? 'A carregar…' : 'Sem dados suficientes para este período.'}
        </p>
      )}

      {loading && hasData ? <p className="admin-chart-loading">A carregar…</p> : null}
    </div>
  )
}
