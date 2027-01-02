'use client'

import { Fragment, useEffect, useRef } from 'react'

/**
 * Liquid glass «tipo lente» — porte do `liquid-glass.tsx` do bklit-ui (MIT):
 * https://github.com/bklit/bklit-ui (packages/ui/src/charts/tooltip/liquid-glass.tsx)
 *
 * A refração vem de um mapa de deslocamento em forma de cápsula:
 *   · vermelho em gradiente horizontal (eixo X) e azul em gradiente vertical
 *     (eixo Y), combinados com `difference` → direção do empurrão;
 *   · um rectângulo cinzento (50% = neutro) desfocado por cima apaga o centro,
 *     por isso só a borda do vidro dobra o fundo, como uma lente;
 *   · cada canal (R, G, B) desloca-se um pouco diferente → franja cromática fina;
 *   · saturação alta no `backdrop-filter` dá o aspeto de vidro «limpo», não baço.
 *
 * `backdrop-filter: url(#…)` só é aplicado em Chromium (Chrome, Edge, Arc,
 * Opera). Safari e Firefox ficam com o fallback `blur() saturate()` do CSS.
 */

const MAP_WIDTH = 128
const MAP_HEIGHT = 32
/** Espessura do aro refrator (fração do lado curto). */
const MAP_BORDER = 0.07
/** Suavidade do centro neutro — maior = aro refrator mais largo. */
const MAP_BLUR = 4
/** Deslocamento base (px); negativo puxa o fundo para dentro, como uma lente. */
const DISPLACEMENT_SCALE = -48
/** Deslocamento extra por canal para a franja cromática. */
const CHANNEL_OFFSETS = { r: 0, g: 6, b: 12 }
export const GLASS_SATURATION = 1.6

let cachedMapUri = null
export function getLensMapUri() {
  if (cachedMapUri) return cachedMapUri
  const radius = MAP_HEIGHT / 2
  const inset = Math.min(MAP_WIDTH, MAP_HEIGHT) * (MAP_BORDER / 2)
  const svg = `<svg
xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}" width="${MAP_WIDTH}" height="${MAP_HEIGHT}">
<defs>
<linearGradient id="r" x1="100%" y1="0%" x2="0%" y2="0%"><stop offset="0%" stop-color="#000"/><stop offset="100%" stop-color="#f00"/></linearGradient>
<linearGradient id="b" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#000"/><stop offset="100%" stop-color="#00f"/></linearGradient>
<filter id="s"><feGaussianBlur stdDeviation="${MAP_BLUR}"/></filter>
</defs>
<rect width="${MAP_WIDTH}" height="${MAP_HEIGHT}" fill="#000"/>
<rect width="${MAP_WIDTH}" height="${MAP_HEIGHT}" rx="${radius}" fill="url(#r)"/>
<rect width="${MAP_WIDTH}" height="${MAP_HEIGHT}" rx="${radius}" fill="url(#b)" style="mix-blend-mode:difference"/>
<rect x="${inset}" y="${inset}" width="${MAP_WIDTH - inset * 2}" height="${MAP_HEIGHT - inset * 2}" rx="${radius - inset}" fill="hsl(0 0% 50% / 0.93)" filter="url(#s)"/>
</svg>`
  cachedMapUri = `data:image/svg+xml,${encodeURIComponent(svg)}`
  return cachedMapUri
}

function channel(key, matrix, result) {
  return (
    <Fragment key={key}>
      <feDisplacementMap
        in="SourceGraphic"
        in2="map"
        result={`${result}-displaced`}
        scale={DISPLACEMENT_SCALE + CHANNEL_OFFSETS[key]}
        xChannelSelector="R"
        yChannelSelector="B"
      />
      <feColorMatrix
        in={`${result}-displaced`}
        result={result}
        type="matrix"
        values={matrix}
      />
    </Fragment>
  )
}

/**
 * Um filtro de vidro. O `feImage` é esticado ao tamanho do elemento alvo
 * (selector) por um ResizeObserver, para o mapa caber sempre na superfície.
 * Renderiza o SVG escondido (largura/altura 0, não `display: none`).
 */
export function LiquidGlassFilter({ id, selector }) {
  const imageRef = useRef(null)

  useEffect(() => {
    const image = imageRef.current
    if (!image) return
    const target = document.querySelector(selector)
    if (!target) return
    const sync = () => {
      const w = target.offsetWidth
      const h = target.offsetHeight
      if (w > 0 && h > 0) {
        image.setAttribute('width', `${w}`)
        image.setAttribute('height', `${h}`)
      }
    }
    sync()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(sync)
    observer.observe(target)
    return () => observer.disconnect()
  }, [selector])

  return (
    <svg className="lg-glass-defs" aria-hidden="true" focusable="false">
      <defs>
        <filter id={id} colorInterpolationFilters="sRGB">
          <feImage
            ref={imageRef}
            href={getLensMapUri()}
            preserveAspectRatio="none"
            result="map"
            x="0"
            y="0"
            width={MAP_WIDTH}
            height={MAP_HEIGHT}
          />
          {channel('r', '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', 'red')}
          {channel('g', '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', 'green')}
          {channel('b', '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0', 'blue')}
          <feBlend in="red" in2="green" mode="screen" result="rg" />
          <feBlend in="rg" in2="blue" mode="screen" result="rgb" />
          <feGaussianBlur in="rgb" stdDeviation="0.3" />
        </filter>
      </defs>
    </svg>
  )
}
