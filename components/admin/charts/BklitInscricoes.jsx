'use client'

import { useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  BarYAxis,
  ChartLegend,
  ChartTooltip,
  FunnelChart,
  Grid,
  PieCenter,
  PieChart,
  PieSlice,
  XAxis,
} from '@bklit/ui'

/**
 * Gráficos bklit (@bklit/ui) para a análise de inscrições.
 *
 * - InscricoesArea: evolução diária (área).
 * - InscricoesBarras: categorias em barras horizontais.
 * - InscricoesDonut: donut com legenda (ex.: género).
 * - InscricoesFunil: funil de estados (inscrições → confirmadas → presenças).
 *
 * Os dados vêm já agregados pela Server Action `getInscricoesAnalitica`.
 */

const numberFmt = new Intl.NumberFormat('pt-PT')
const CORES = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)']

export function InscricoesArea({ serie = [] }) {
  const rows = (Array.isArray(serie) ? serie : [])
    .filter((r) => r && r.dia)
    .map((r) => ({
      date: new Date(`${r.dia}T12:00:00`),
      inscricoes: Number(r.inscricoes) || 0,
    }))

  if (rows.length < 2) {
    return <p className="admin-chart-empty">Sem dados suficientes para este período.</p>
  }

  return (
    <div className="admin-bklit-chart">
      <AreaChart data={rows} xDataKey="date" style={{ aspectRatio: 'auto', height: 220 }}>
        <Grid horizontal />
        <Area
          dataKey="inscricoes"
          fill="var(--chart-2)"
          fillOpacity={0.25}
          stroke="var(--chart-2)"
          strokeWidth={2}
        />
        <XAxis numTicks={5} />
        <ChartTooltip />
      </AreaChart>
    </div>
  )
}

export function InscricoesBarras({ items = [], alturaMin = 160 }) {
  const rows = (Array.isArray(items) ? items : [])
    .map((i) => ({ name: String(i?.label ?? '').trim() || 'Sem categoria', total: Number(i?.value) || 0 }))
    .filter((i) => i.total > 0)
    .sort((a, b) => b.total - a.total)

  if (rows.length === 0) {
    return <p className="admin-chart-empty">Sem dados ainda.</p>
  }

  const altura = Math.max(alturaMin, rows.length * 36 + 56)

  return (
    <div className="admin-bklit-chart">
      <BarChart
        data={rows}
        xDataKey="name"
        orientation="horizontal"
        aspectRatio={`600 / ${altura}`}
        margin={{ left: 96, right: 12, top: 8, bottom: 8 }}
        barGap={0.25}
      >
        <Grid horizontal={false} vertical />
        <Bar dataKey="total" fill="var(--chart-1)" lineCap={4} />
        <BarYAxis />
        <ChartTooltip showCrosshair={false} />
      </BarChart>
    </div>
  )
}

export function InscricoesDonut({ items = [], centroLabel = 'Total' }) {
  const [hovered, setHovered] = useState(null)
  const rows = (Array.isArray(items) ? items : [])
    .map((i, idx) => ({
      label: String(i?.label ?? '').trim() || 'Sem categoria',
      value: Number(i?.value) || 0,
      color: CORES[idx % CORES.length],
    }))
    .filter((i) => i.value > 0)

  if (rows.length === 0) {
    return <p className="admin-chart-empty">Sem dados ainda.</p>
  }

  return (
    <div className="admin-bklit-donut">
      <PieChart
        data={rows}
        size={200}
        innerRadius={54}
        padAngle={0.02}
        cornerRadius={4}
        hoveredIndex={hovered}
        onHoverChange={setHovered}
      >
        {rows.map((_, index) => (
          <PieSlice key={index} index={index} hoverEffect="grow" />
        ))}
        <PieCenter defaultLabel={centroLabel} />
      </PieChart>
      <ChartLegend
        items={rows}
        hoveredIndex={hovered}
        onHover={setHovered}
        showValue
        showPercentage
        formatValue={(v) => numberFmt.format(v)}
      />
    </div>
  )
}

export function InscricoesFunil({ dados = {}, altura = 240 }) {
  const total = Number(dados.total) || 0
  const confirmadas = Number(dados.confirmadas) || 0
  const compareceu = Number(dados.compareceu) || 0

  if (total === 0) {
    return <p className="admin-chart-empty">Sem dados ainda.</p>
  }

  const stages = [
    { label: 'Inscrições', value: total },
    { label: 'Confirmadas', value: Math.min(confirmadas, total) },
    { label: 'Compareceram', value: Math.min(compareceu, confirmadas, total) },
  ]

  return (
    <div className="admin-bklit-chart">
      <FunnelChart
        data={stages}
        orientation="horizontal"
        color="var(--chart-1)"
        layers={3}
        showPercentage
        showValues
        showLabels
        formatValue={(v) => numberFmt.format(v)}
        style={{ aspectRatio: 'auto', height: altura }}
      />
    </div>
  )
}
