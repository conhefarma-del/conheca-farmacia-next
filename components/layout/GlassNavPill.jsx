'use client'

import { useEffect, useState } from 'react'

/**
 * Indicador de vidro das abas do header. Usa um blur simples do fundo
 * (sem filtro SVG nem refração): é leve e mostra o conteúdo por baixo.
 */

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
          backdropFilter: 'blur(10px) saturate(1.4)',
          WebkitBackdropFilter: 'blur(10px) saturate(1.4)',
        }}
      />
    </span>
  )
}
