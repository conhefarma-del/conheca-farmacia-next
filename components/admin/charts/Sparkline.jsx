'use client'

/**
 * Sparkline — miniatura de tendência, sem eixos nem tooltip.
 *
 * É um único `path` (linha + área) num viewBox fixo de 0 0 100 32. O
 * desenho estica com o cartão (`preserveAspectRatio="none"`) e o traço
 * mantém a espessura real (`vector-effect`), por isso não precisa de medir
 * o contentor nem de esperar por um `ResizeObserver`.
 *
 * Props:
 *   - data: number[] — valores por dia, do mais antigo para o mais recente
 *   - height: altura em px (default 30)
 *   - color: cor do traço (default verde da marca)
 */

const VIEW_W = 100
const VIEW_H = 32
const PAD_Y = 3

function buildGeometry(values) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  // Série plana: desenha a linha a meio, em vez de dividir por zero.
  const span = max - min || 1
  const usable = VIEW_H - PAD_Y * 2

  const points = values.map((value, i) => {
    const x = values.length === 1 ? VIEW_W / 2 : (i / (values.length - 1)) * VIEW_W
    const y = PAD_Y + usable - ((value - min) / span) * usable
    return [Number(x.toFixed(2)), Number(y.toFixed(2))]
  })

  const line = points
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`)
    .join(' ')

  const area = `${line} L${VIEW_W} ${VIEW_H} L0 ${VIEW_H} Z`

  return { line, area }
}

export default function Sparkline({
  data = [],
  height = 30,
  color = 'var(--admin-primary)',
  strokeWidth = 1.5,
  fillOpacity = 0.14,
  label,
}) {
  const values = (Array.isArray(data) ? data : [])
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value))

  if (values.length < 2) {
    return <span className="admin-sparkline admin-sparkline-empty" style={{ height }} aria-hidden="true" />
  }

  const { line, area } = buildGeometry(values)

  return (
    <svg
      className="admin-sparkline"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      preserveAspectRatio="none"
      style={{ height }}
      role="img"
      aria-label={label || `Tendência dos últimos ${values.length} dias`}
    >
      <path d={area} fill={color} fillOpacity={fillOpacity} stroke="none" />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
