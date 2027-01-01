// GET /api/admin/inscricoes/estatisticas/export?formato=pdf|xlsx&evento=&estado=
//
// Exporta a análise de inscrições (mesmos filtros da página
// /admin/inscritos/estatisticas):
//   - pdf  → relatório A4 (satori → resvg-js → pdf-lib, igual ao comprovativo)
//   - xlsx → livro Excel com Resumo, Por dia e uma folha por dimensão
//
// Acesso: só admin autenticado (getAdminSession).

import React from 'react'
import { readFile } from 'fs/promises'
import path from 'path'
import { getAdminSession } from '@/lib/admin-guard'
import { getInscricoesAnalitica } from '@/lib/actions/lists'
import { createAdminClient } from '@/lib/supabase/admin'
import { buildRelatorioInscricoesPdf } from '@/lib/pdf/buildRelatorioInscricoesPdf'
import RelatorioInscricoesPage, { buildRelatorioPages } from '@/lib/pdf/RelatorioInscricoesSatori'
import { buildXlsx } from '@/lib/xlsx/buildXlsx'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ESTADOS = ['confirmada', 'lista_espera', 'cancelada']
const ESTADO_LABEL = {
  confirmada: 'Confirmadas',
  lista_espera: 'Lista de espera',
  cancelada: 'Canceladas',
}
const numberFmt = new Intl.NumberFormat('pt-PT')

function pct(value, total) {
  if (!total) return 0
  return Math.round((value / total) * 1000) / 10
}

async function logoDataUrl() {
  try {
    const buf = await readFile(path.join(process.cwd(), 'public', 'logo', 'logo-principal-branco.png'))
    return `data:image/png;base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

async function tituloEvento(eventoId) {
  if (!eventoId) return null
  try {
    const admin = createAdminClient()
    const { data } = await admin.from('events').select('title').eq('id', eventoId).maybeSingle()
    return data?.title || null
  } catch {
    return null
  }
}

function folhaDimensao(titulo, itens, total) {
  const rows = (Array.isArray(itens) ? itens : [])
    .map((i) => ({
      label: String(i?.label ?? 'Sem categoria'),
      value: Number(i?.value) || 0,
    }))
    .filter((i) => i.value > 0)
    .sort((a, b) => b.value - a.value)

  return {
    nome: titulo,
    linhas: [
      ['Categoria', 'Total', '%'],
      ...rows.map((r) => [r.label, r.value, pct(r.value, total)]),
    ],
  }
}

function buildLivroExcel(dados, meta) {
  const total = Number(dados.total) || 0
  const confirmadas = Number(dados.confirmadas) || 0
  const compareceu = Number(dados.compareceu) || 0
  const canceladas = Number(dados.canceladas) || 0

  const resumo = {
    nome: 'Resumo',
    linhas: [
      ['Métrica', 'Valor'],
      ['Evento', meta.eventoLabel],
      ['Estado', meta.estadoLabel || 'Todas'],
      ['Gerado em', meta.geradoEm],
      [],
      ['Inscrições', total],
      ['Confirmadas', confirmadas],
      ['Lista de espera', Number(dados.lista_espera) || 0],
      ['Canceladas', canceladas],
      ['Compareceram', compareceu],
      ['Taxa de confirmação (%)', pct(confirmadas, total)],
      ['Taxa de presença (%)', pct(compareceu, total)],
      ['Taxa de cancelamento (%)', pct(canceladas, total)],
    ],
  }

  const serie = {
    nome: 'Por dia',
    linhas: [
      ['Dia', 'Inscrições'],
      ...(Array.isArray(dados.serie) ? dados.serie : []).map((r) => [
        r.dia,
        Number(r.inscricoes) || 0,
      ]),
    ],
  }

  const folhas = [
    resumo,
    serie,
    folhaDimensao('Por evento', dados.eventos, total),
    folhaDimensao('Género', dados.genero, total),
    folhaDimensao('Nível académico', dados.nivel, total),
    folhaDimensao('Profissão', dados.profissao, total),
    folhaDimensao('Faixa etária', dados.faixa, total),
    folhaDimensao('Como nos conheceu', dados.origem, total),
    folhaDimensao('Município', dados.municipio, total),
  ]

  return buildXlsx(folhas)
}

export async function GET(request) {
  const session = await getAdminSession()
  if (!session) {
    return new Response('Não autorizado', { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const formato = searchParams.get('formato') === 'xlsx' ? 'xlsx' : 'pdf'
  const eventoId = searchParams.get('evento') || ''
  const estadoRaw = searchParams.get('estado') || ''
  const estado = ESTADOS.includes(estadoRaw) ? estadoRaw : ''

  try {
    const dados = await getInscricoesAnalitica({ eventoId, estado })
    const titulo = await tituloEvento(eventoId)
    const hoje = new Date()
    const meta = {
      eventoLabel: titulo || 'Todos os eventos',
      estadoLabel: ESTADO_LABEL[estado] || '',
      geradoEm: hoje.toLocaleString('pt-PT', { dateStyle: 'medium', timeStyle: 'short' }),
      totalGeral: Number(dados.total) || 0,
    }
    const dataFile = hoje.toISOString().slice(0, 10)

    if (formato === 'xlsx') {
      const xlsx = buildLivroExcel(dados, meta)
      return new Response(xlsx, {
        status: 200,
        headers: {
          'content-type':
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'content-disposition': `attachment; filename="analise-inscricoes-${dataFile}.xlsx"`,
          'cache-control': 'no-store',
        },
      })
    }

    const logo = await logoDataUrl()
    meta.logoDataUrl = logo

    const pages = buildRelatorioPages(dados, meta).map((page, index, arr) =>
      React.createElement(RelatorioInscricoesPage, {
        key: index,
        page,
        meta,
        indice: index + 1,
        total: arr.length,
      })
    )

    const pdfBytes = await buildRelatorioInscricoesPdf(pages)
    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `attachment; filename="analise-inscricoes-${dataFile}.pdf"`,
        'cache-control': 'no-store',
      },
    })
  } catch (err) {
    console.error('[inscricoes-estatisticas-export] falhou:', err?.message)
    return new Response('Erro ao exportar', { status: 500 })
  }
}
