'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { ArrowLeftRight, ArrowUpRight, ChevronDown, LogIn, LogOut, Trophy, User } from 'lucide-react'
import { getSectionHref } from '@/lib/i18n-routes'
import { featureEnabled } from '@/lib/features'
import ThemeToggle from '@/components/ui/ThemeToggle'
import { createClient } from '@/lib/supabase/client'

export default function MobileDrawer({ lang, t, open, onClose }) {
  const pathname = usePathname()
  const [toolsOpen, setToolsOpen] = useState(false)
  const [user, setUser] = useState(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setUser(data.user)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
    })
    return () => subscription.unsubscribe()
  }, [])

  // Map subpaths to their parent section (matches MPA PAGE_SECTION_MAP)
  const SECTION_MAP = {
    inscricao: 'eventos',
  }

  const isActive = (path) => {
    const segments = pathname.split('/').filter(Boolean)
    const section = segments[1] || ''
    const mapped = SECTION_MAP[section] || section
    return mapped === path ? 'drawer-link-active' : ''
  }

  // Sync body.drawer-open class with open prop (triggers CSS push animation)
  useEffect(() => {
    if (open) {
      document.body.classList.add('drawer-open')
    } else {
      document.body.classList.remove('drawer-open')
    }
    return () => document.body.classList.remove('drawer-open')
  }, [open])

  const navLinks = [
    { href: `/${lang}`, label: t('nav.inicio'), path: '' },
    { href: getSectionHref(lang, 'artigos'), label: t('nav.artigos'), path: 'artigos' },
    ...(featureEnabled('cientificos')
      ? [{ href: getSectionHref(lang, 'cientificos'), label: t('nav.cientificos'), path: 'cientificos' }]
      : []),
    { href: getSectionHref(lang, 'eventos'), label: t('nav.eventos'), path: 'eventos' },
    ...(lang === 'pt'
      ? [{ href: `/${lang}/entrevistas`, label: t('nav.entrevistas'), path: 'entrevistas' }]
      : []),
    { href: getSectionHref(lang, 'sobre'), label: t('nav.sobre'), path: 'sobre' },
  ]

  // Sub-menu "Ferramentas" no mobile. Interações fica fora, em destaque,
  // no primeiro nível; aqui a ordem é Medicamentos, Classes, Alvos, Praticar e Guias.
  const toolsLinks = [
    { href: getSectionHref(lang, 'medicamentos'), label: t('nav.medicamentos'), path: 'medicamentos' },
    { href: getSectionHref(lang, 'classes'), label: t('nav.classes'), path: 'classes' },
    { href: getSectionHref(lang, 'alvos'), label: t('nav.alvos'), path: 'alvos' },
    ...(featureEnabled('protocolos')
      ? [{ href: getSectionHref(lang, 'protocolos'), label: t('nav.protocolos'), path: 'protocolos' }]
      : []),
    ...(featureEnabled('competicao')
      ? [{ href: `/${lang}/competicao`, label: t('competition.nav') || 'Competição', path: 'competicao' }]
      : []),
    { href: getSectionHref(lang, 'praticar'), label: t('nav.praticar'), path: 'praticar' },
    { href: getSectionHref(lang, 'guias'), label: t('nav.guias'), path: 'guias' },
  ]

  const toolsActive = toolsLinks.some((l) => isActive(l.path))

  const handleClose = () => {
    onClose()
  }

  return (
    <>
      <div
        className={`drawer-overlay${open ? ' active' : ''}`}
        onClick={handleClose}
      />
      <div className={`mobile-drawer${open ? ' open' : ''}`}>
        <button className="drawer-close" onClick={handleClose} aria-label="Close menu">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        <div className="drawer-logo">
          {/* Painel branco: o logótipo verde no tema claro, o branco no escuro. */}
          <Image
            src="/logo/logo-principal-verde.svg"
            alt="Conheça Farmácia"
            width={120}
            height={40}
            className="drawer-logo-light"
          />
          <Image
            src="/logo/logo-principal-branco.svg"
            alt=""
            aria-hidden="true"
            width={120}
            height={40}
            className="drawer-logo-dark"
          />
          <span className="drawer-eyebrow">{t('nav.tagline')}</span>
        </div>

        <ul className="drawer-links">
          {navLinks.map((link) => (
            <li key={link.path}>
              <Link href={link.href} className={isActive(link.path)} onClick={handleClose}>
                {link.label}
              </Link>
            </li>
          ))}
          {/* Comparar e Interações ficam em primeiro nível, um clique. */}
          <li>
            <Link
              href={getSectionHref(lang, 'comparar')}
              className="drawer-featured"
              onClick={handleClose}
            >
              {t('nav.comparar')}
              <ArrowLeftRight size={15} aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link
              href={getSectionHref(lang, 'interacoes')}
              className="drawer-featured"
              onClick={handleClose}
            >
              {t('nav.interacoes')}
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </li>
          {/* Separa a navegação das ferramentas, como nas opções de conta. */}
          <li className="drawer-sep" aria-hidden="true" />
          <li>
            <button
              className={`drawer-submenu-btn${toolsActive ? ' drawer-submenu-btn--active' : ''}`}
              onClick={() => setToolsOpen((o) => !o)}
              aria-expanded={toolsOpen}
            >
              {t('nav.ferramentas')}
              <ChevronDown
                size={16}
                aria-hidden="true"
                className={toolsOpen ? 'is-open' : ''}
              />
            </button>
            {toolsOpen && (
              <ul className="drawer-submenu">
                {toolsLinks.map((link) => (
                  <li key={link.path}>
                    <Link href={link.href} className={isActive(link.path)} onClick={handleClose}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        </ul>

        <div className="drawer-footer">
          {user ? (
            <div className="drawer-auth-links">
              <Link href={`/${lang}/perfil`} className="drawer-auth-link" onClick={handleClose}>
                <User size={18} />
                Perfil
              </Link>
              <button
                className="drawer-auth-link drawer-auth-logout"
                onClick={async () => {
                  const supabase = createClient()
                  await supabase.auth.signOut()
                  window.location.href = `/${lang}`
                }}
              >
                <LogOut size={18} />
                Terminar Sessão
              </button>
            </div>
          ) : (
            <Link href={`/${lang}/entrar`} className="drawer-auth-link" onClick={handleClose}>
              <LogIn size={18} />
              Entrar
            </Link>
          )}
          <div className="drawer-footer-row">
            <span className="drawer-brand-mini">Conheça Farmácia</span>
            <ThemeToggle className="drawer-theme-toggle" />
          </div>
        </div>
      </div>
    </>
  )
}
