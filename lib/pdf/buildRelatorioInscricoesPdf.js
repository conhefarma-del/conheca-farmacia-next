// Gera o PDF do relatório de inscrições (A4, várias páginas) com o mesmo
// pipeline do comprovativo: satori (JSX → SVG) → resvg-js (SVG → PNG) →
// pdf-lib (PNG → página A4).
//
// Cada página é renderizada a 2x para texto nítido.

import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'
import { PDFDocument } from 'pdf-lib'
import { loadFonts } from './buildPdf.js'

// A4 em pixéis lógicos (96 dpi): 794 x 1123.
export const PAGE_W = 794
export const PAGE_H = 1123

// A4 em pontos (72 dpi): 595.28 x 841.89 pt.
const A4_W_PT = 595.28
const A4_H_PT = 841.89
const SCALE = 2

export async function buildRelatorioInscricoesPdf(pages) {
  const fonts = await loadFonts()
  const pdf = await PDFDocument.create()

  for (const element of pages) {
    const svg = await satori(element, { width: PAGE_W, height: PAGE_H, fonts })
    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: PAGE_W * SCALE } })
    const pngBuffer = resvg.render().asPng()
    const png = await pdf.embedPng(pngBuffer)
    const page = pdf.addPage([A4_W_PT, A4_H_PT])
    page.drawImage(png, { x: 0, y: 0, width: A4_W_PT, height: A4_H_PT })
  }

  pdf.setTitle('Relatório de inscrições')
  pdf.setProducer('Conheça Farmácia')
  return await pdf.save()
}
