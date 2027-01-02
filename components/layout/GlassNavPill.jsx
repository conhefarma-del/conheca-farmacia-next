'use client'

import { useEffect, useState } from 'react'
import { getLensMapUri } from '@/components/ui/LiquidGlass'

/**
 * Indicador «liquid glass» das abas do header. Usa o mesmo filtro de lente do
 * header/drawer (mapa de deslocamento em cápsula do bklit-ui, ver
 * components/ui/LiquidGlass.jsx): a borda da pílula dobra o fundo e o centro
 * fica direito.
 *
 * O `backdrop-filter` vai em estilo inline de propósito: o Lightning CSS do
 * Turbopack descarta a propriedade padrão quando vê a versão prefixada, e o
 * Chromium ficava sem refração. O fallback (Safari/Firefox) é o blur na
 * `WebkitBackdropFilter`.
 */

const FILTER_ID = 'nav-glass-filter'

export default function GlassNavPill({ containerRef, anchorRef, signature }) {
  const [box, setBox] = useState(null)

  useEffect(() => {
    const measure = () => {
      const host = containerRef.current
      const anchor = anchorRef.current
      if (!host || !anchor) {
        setBox(null)
        return
      }
      const h = host.getBoundingClientRect()
      const a = anchor.getBoundingClientRect()
      // Em mobile a nav está `display: none` — sem medidas não há nada a pintar.
      if (a.width === 0 || h.width === 0) {
        setBox(null)
        return
      }
      setBox({
        x: a.left - h.left,
        y: a.top - h.top,
        width: a.width,
        height: a.height,
      })
    }

    measure()
    window.addEventListener('resize', measure)
    // A troca de fonte muda a largura dos rótulos.
    document.fonts?.ready.then(measure).catch(() => {})
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    if (observer && containerRef.current) observer.observe(containerRef.current)
    return () => {
      window.removeEventListener('resize', measure)
      observer?.disconnect()
    }
  }, [containerRef, anchorRef, signature])

  return (
    <>
      <span
        aria-hidden="true"
        className="nav-glass"
        data-ready={box ? '' : undefined}
        style={
          box
            ? {
                width: box.width,
                height: box.height,
                transform: `translate(${box.x}px, ${box.y}px)`,
              }
            : { opacity: 0 }
        }
      >
        <span
          aria-hidden="true"
          className="nav-glass-refract"
          style={{
            backdropFilter: `url(#${FILTER_ID}) saturate(1.6)`,
            WebkitBackdropFilter: 'blur(8px) saturate(1.6)',
          }}
        />
      </span>

      <svg className="nav-glass-defs" aria-hidden="true" focusable="false">
        <defs>
          <filter id={FILTER_ID} colorInterpolationFilters="sRGB">
            <feImage
              href={getLensMapUri()}
              preserveAspectRatio="none"
              result="map"
              x="0"
              y="0"
              width={box?.width || 128}
              height={box?.height || 32}
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              result="red-displaced"
              scale="-48"
              xChannelSelector="R"
              yChannelSelector="B"
            />
            <feColorMatrix
              in="red-displaced"
              result="red"
              type="matrix"
              values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              result="green-displaced"
              scale="-42"
              xChannelSelector="R"
              yChannelSelector="B"
            />
            <feColorMatrix
              in="green-displaced"
              result="green"
              type="matrix"
              values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              result="blue-displaced"
              scale="-36"
              xChannelSelector="R"
              yChannelSelector="B"
            />
            <feColorMatrix
              in="blue-displaced"
              result="blue"
              type="matrix"
              values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0"
            />
            <feBlend in="red" in2="green" mode="screen" result="rg" />
            <feBlend in="rg" in2="blue" mode="screen" result="rgb" />
            <feGaussianBlur in="rgb" stdDeviation="0.3" />
          </filter>
        </defs>
      </svg>
    </>
  )
}
