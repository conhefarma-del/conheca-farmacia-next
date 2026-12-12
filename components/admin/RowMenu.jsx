'use client'

import { useEffect, useRef } from 'react'

/**
 * RowMenu — o menu «⋯» de cada linha.
 *
 * Ações secundárias e destrutivas ficam aqui, fora da linha. Abre com
 * `<details>` (funciona sem JavaScript a partir do teclado), fecha ao
 * clicar fora, ao escolher uma ação e com Escape.
 */
export default function RowMenu({ children, label = 'Mais ações' }) {
  const ref = useRef(null)

  useEffect(() => {
    const fechar = () => {
      if (ref.current) ref.current.open = false
    }

    const onPointerDown = (event) => {
      if (ref.current && !ref.current.contains(event.target)) fechar()
    }

    const onKeyDown = (event) => {
      if (event.key === 'Escape') fechar()
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  return (
    <details className="admin-rowmenu" ref={ref}>
      <summary aria-label={label} title={label}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="19" cy="12" r="1.7" />
        </svg>
      </summary>
      <div
        className="admin-rowmenu-panel"
        onClick={(event) => {
          if (event.target.closest('button, a') && ref.current) ref.current.open = false
        }}
      >
        {children}
      </div>
    </details>
  )
}
