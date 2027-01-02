'use client'

import { useEffect, useRef, useState } from 'react'
import {
  animate,
  motion,
  MotionConfig,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
} from 'framer-motion'
import UtilityBar from './UtilityBar'
import Header from './Header'
import MobileDrawer from './MobileDrawer'

// Chrome animado do layout público (utility bar + header + drawer mobile).
// Isolado num componente próprio para que o framer-motion seja carregado como
// chunk separado via next/dynamic no PublicLayout — o bundle inicial de todas as
// páginas públicas fica mais leve e a biblioteca é cacheada entre páginas.
export default function AnimatedChrome({
  lang,
  t,
  utilityBarVisible,
  drawerOpen,
  onToggleDrawer,
  onCloseDrawer,
}) {
  // utility=60 + header=64 (h-16) — a mesma altura do header do Localizador
  const UTILITY_HEIGHT = 60
  const HEADER_HEIGHT = 64

  // Spring partilhado: utility bar e header usam a MESMA física de mola, por isso
  // deslizam em sincronia num único movimento suave quando a utility some no scroll.
  const slideSpring = { type: 'spring', stiffness: 380, damping: 38, mass: 0.9 }

  // MotionValues explícitos: o topo do chrome (header + deslocamento) é publicado
  // numa CSS var para elementos sticky (ex.: barra de progresso do protocolo)
  // ficarem colados ao header e seguirem a mola no mesmo frame.
  const utilityY = useMotionValue(0)
  const headerY = useMotionValue(UTILITY_HEIGHT)
  const headerRef = useRef(null)
  const [headerHeight, setHeaderHeight] = useState(HEADER_HEIGHT)

  useEffect(() => {
    const el = headerRef.current
    if (!el) return
    const measure = () => setHeaderHeight(el.offsetHeight || HEADER_HEIGHT)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const targetUtility = utilityBarVisible ? 0 : -UTILITY_HEIGHT
    const targetHeader = utilityBarVisible ? UTILITY_HEIGHT : 0
    const a = animate(utilityY, targetUtility, slideSpring)
    const b = animate(headerY, targetHeader, slideSpring)
    return () => {
      a.stop()
      b.stop()
    }
  }, [utilityBarVisible, utilityY, headerY])

  const chromeBottom = useTransform([headerY, headerHeight], ([y, h]) => y + h)

  useMotionValueEvent(chromeBottom, 'change', (value) => {
    document.documentElement.style.setProperty('--chrome-bottom', `${value}px`)
  })

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--chrome-bottom',
      `${headerY.get() + headerHeight}px`
    )
  }, [headerHeight, headerY])
  return (
    <MotionConfig reducedMotion="user">
      {/* A utility bar mantém-se como elemento separado, sempre visível acima do
          header. No scroll desliza para cima (-60px) enquanto o header sobe 60px
          em simultâneo, animados pela mesma mola (framer-motion) — movimento único,
          sem «cola». O drawer (mobile) empurra apenas o header + conteúdo, deixando
          a utility bar visível por cima. */}
      <motion.div
        className="utility-bar-wrapper"
        style={{ y: utilityY, position: 'fixed', top: 0, left: 0, right: 0, zIndex: 60, willChange: 'transform' }}
      >
        <UtilityBar lang={lang} t={t} />
      </motion.div>
      <motion.div
        className="header-wrapper"
        ref={headerRef}
        style={{ y: headerY, position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50, willChange: 'transform' }}
      >
        <Header lang={lang} t={t} onToggleDrawer={onToggleDrawer} />
      </motion.div>
      <MobileDrawer
        lang={lang}
        t={t}
        open={drawerOpen}
        onClose={onCloseDrawer}
      />
    </MotionConfig>
  )
}
