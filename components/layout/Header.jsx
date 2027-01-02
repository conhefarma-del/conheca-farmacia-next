'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { ArrowLeftRight, Atom, Bookmark, BookOpen, BrainCircuit, ChevronDown, ClipboardList, Layers, LogIn, LogOut, Pencil, Pill, Tablets, Trophy, User } from 'lucide-react'
import ThemeToggle from '@/components/ui/ThemeToggle'
import GlassNavPill from '@/components/layout/GlassNavPill'
import InviteNotifications from '@/components/ui/InviteNotifications'
import { getSectionHref } from '@/lib/i18n-routes'
import { featureEnabled } from '@/lib/features'
import { createClient } from '@/lib/supabase/client'

/**
 * A foto da conta manda (`avatar_url_upload`), a do Google serve de recurso
 * quando ainda não há upload. Sem nenhuma, o avatar são as iniciais — o
 * identicon do Gravatar parecia uma imagem falhada.
 */
const avatarDe = (u) => u?.user_metadata?.avatar_url_upload || u?.user_metadata?.avatar_url || null

const iniciaisDe = (u) => {
  const nome =
    u?.user_metadata?.full_name ||
    u?.user_metadata?.display_name ||
    (u?.email ? u.email.split('@')[0] : '')
  const parts = String(nome).trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase()
}

export default function Header({ lang, t, onToggleDrawer }) {
  const pathname = usePathname()
  const [toolsOpen, setToolsOpen] = useState(false)
  const toolsRef = useRef(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef(null)
  // A pílula de vidro mede a aba ativa em relação ao contentor da nav.
  const navRef = useRef(null)
  const activeNavRef = useRef(null)
  const [user, setUser] = useState(null)
  const [avatarUrl, setAvatarUrl] = useState(null)
  // URL morto (ficheiro apagado no Storage) não pode deixar o círculo vazio:
  // cai para as iniciais, como se não houvesse fotografia.
  const [avatarQuebrado, setAvatarQuebrado] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUser(data.user)
        setAvatarUrl(avatarDe(data.user))
        setAvatarQuebrado(false)
      }
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user)
        setAvatarUrl(avatarDe(session.user))
        setAvatarQuebrado(false)
      } else {
        setUser(null)
        setAvatarUrl(null)
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  // Map subpaths to their parent section (matches MPA PAGE_SECTION_MAP)
  const SECTION_MAP = {
    inscricao: 'eventos',
  }

  const isActive = (path) => {
    const segments = pathname.split('/').filter(Boolean) // ['', 'pt', 'artigos', 'slug'] → ['pt', 'artigos', 'slug']
    const section = segments[1] || '' // index 0 = lang, 1 = section
    const mapped = SECTION_MAP[section] || section
    return mapped === path ? 'nav-link-active' : ''
  }

  // Fecha os dropdowns ao clicar fora
  useEffect(() => {
    const onDocClick = (e) => {
      if (toolsRef.current && !toolsRef.current.contains(e.target)) setToolsOpen(false)
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false)
    }
    document.addEventListener('click', onDocClick)
    return () => document.removeEventListener('click', onDocClick)
  }, [])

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

  // Sub-menu "Ferramentas": mega menu com ícones e descrições.
  // Ordem: Interações, Comparar, Medicamentos, Classes, Alvos, Praticar e Guias.
  const toolsLinks = [
    {
      href: getSectionHref(lang, 'interacoes'),
      label: t('nav.interacoes'),
      desc: t('nav.interacoes_desc'),
      path: 'interacoes',
      icon: <Pill size={18} aria-hidden="true" />,
    },
    {
      href: getSectionHref(lang, 'comparar'),
      label: t('nav.comparar'),
      desc: t('nav.comparar_desc'),
      path: 'comparar',
      icon: <ArrowLeftRight size={18} aria-hidden="true" />,
    },
    {
      href: getSectionHref(lang, 'medicamentos'),
      label: t('nav.medicamentos'),
      desc: t('nav.medicamentos_desc'),
      path: 'medicamentos',
      icon: <Tablets size={18} aria-hidden="true" />,
    },
    {
      href: getSectionHref(lang, 'classes'),
      label: t('nav.classes'),
      desc: t('nav.classes_desc'),
      path: 'classes',
      icon: <Layers size={18} aria-hidden="true" />,
    },
    {
      href: getSectionHref(lang, 'alvos'),
      label: t('nav.alvos'),
      desc: t('nav.alvos_desc'),
      path: 'alvos',
      icon: <Atom size={18} aria-hidden="true" />,
    },
    ...(featureEnabled('protocolos')
      ? [{
          href: getSectionHref(lang, 'protocolos'),
          label: t('nav.protocolos'),
          desc: t('nav.protocolos_desc'),
          path: 'protocolos',
          icon: <ClipboardList size={18} aria-hidden="true" />,
        }]
      : []),
    ...(featureEnabled('competicao')
      ? [{
          href: `/${lang}/competicao`,
          label: t('competition.nav') || 'Competição',
          desc: t('competition.page_description') || 'Quiz competitivo entre escolas',
          path: 'competicao',
          icon: <Trophy size={18} aria-hidden="true" />,
        }]
      : []),
    {
      href: getSectionHref(lang, 'praticar'),
      label: t('nav.praticar'),
      desc: t('nav.praticar_desc'),
      path: 'praticar',
      icon: <BrainCircuit size={18} aria-hidden="true" />,
    },
    {
      href: getSectionHref(lang, 'guias'),
      label: t('nav.guias'),
      desc: t('nav.guias_desc'),
      path: 'guias',
      icon: <BookOpen size={18} aria-hidden="true" />,
    },
  ]

  const toolsActive = toolsLinks.some((l) => isActive(l.path))
  const isAt = (page) => pathname === `/${lang}/${page}`

  return (
    <header className="header">
      <nav className="nav-container">
        <Link href={`/${lang}`} className="logo">
          <Image
            src="/logo/3.png"
            alt="Conheça Farmácia"
            width={120}
            height={40}
            priority
            className="logo-light"
          />
          <Image
            src="/logo/logo-principal-branco.svg"
            alt=""
            aria-hidden="true"
            width={120}
            height={40}
            priority
            className="logo-dark"
          />
        </Link>

        <div className="nav-links" ref={navRef}>
          <GlassNavPill
            containerRef={navRef}
            anchorRef={activeNavRef}
            signature={pathname}
          />
          {navLinks.map((link) => {
            const active = isActive(link.path)
            return (
              <Link
                key={link.path}
                ref={active ? activeNavRef : null}
                href={link.href}
                className={active}
              >
                {link.label}
              </Link>
            )
          })}

          <div
            className="nav-item"
            ref={toolsRef}
            onMouseEnter={() => setToolsOpen(true)}
            onMouseLeave={() => setToolsOpen(false)}
          >
            <button
              ref={toolsActive ? activeNavRef : null}
              className={`nav-dropdown-btn${toolsActive ? ' nav-link-active' : ''}`}
              onClick={() => setToolsOpen((o) => !o)}
              aria-expanded={toolsOpen}
              aria-haspopup="true"
            >
              {t('nav.ferramentas')}
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={`nav-dropdown-chevron${toolsOpen ? ' is-open' : ''}`}
              />
            </button>
            <div className={`mega-menu${toolsOpen ? ' is-open' : ''}`}>
              <div className="mega-grid">
                {toolsLinks.map((link) => (
                  <Link
                    key={link.path}
                    href={link.href}
                    className={`mega-link${isActive(link.path) ? ' is-active' : ''}`}
                    onClick={() => setToolsOpen(false)}
                  >
                    <span className="mega-icon">{link.icon}</span>
                    <span className="mega-body">
                      <span className="mega-label">{link.label}</span>
                      <span className="mega-desc">{link.desc}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="header-right">
          <ThemeToggle />
          {user && featureEnabled('competicao') && <InviteNotifications lang={lang} />}

          {/* Profile dropdown / Entrar link */}
          <div className="profile-wrapper" ref={profileRef}>
            {user ? (
              <>
                <button
                  className="profile-btn"
                  onClick={() => setProfileOpen((o) => !o)}
                  aria-expanded={profileOpen}
                  aria-haspopup="true"
                  aria-label="Perfil"
                >
                  {avatarUrl && !avatarQuebrado ? (
                    <img
                      src={avatarUrl}
                      alt=""
                      className="profile-avatar"
                      width={32}
                      height={32}
                      onError={() => setAvatarQuebrado(true)}
                    />
                  ) : (
                    <div
                      className="profile-avatar-placeholder"
                      style={{ fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.02em' }}
                      aria-hidden="true"
                    >
                      {iniciaisDe(user)}
                    </div>
                  )}
                </button>
                <div className={`profile-dropdown${profileOpen ? ' is-open' : ''}`}>
                  <div className="profile-dropdown-header">
                    <span className="profile-dropdown-name">
                      {user.user_metadata?.full_name || user.user_metadata?.display_name || user.email?.split('@')[0]}
                    </span>
                    <span className="profile-dropdown-email">{user.email}</span>
                  </div>
                  <div className="profile-dropdown-divider" />
                  <Link href={`/${lang}/perfil`} className={`profile-dropdown-item${isAt('perfil') ? ' is-active' : ''}`} onClick={() => setProfileOpen(false)}>
                    <User size={16} />
                    Perfil
                  </Link>
                  <Link href={`/${lang}/anotacoes`} className={`profile-dropdown-item${isAt('anotacoes') ? ' is-active' : ''}`} onClick={() => setProfileOpen(false)}>
                    <Pencil size={16} />
                    Anotações
                  </Link>
                  <Link href={`/${lang}/guardados`} className={`profile-dropdown-item${isAt('guardados') ? ' is-active' : ''}`} onClick={() => setProfileOpen(false)}>
                    <Bookmark size={16} />
                    Guardados
                  </Link>
                  <div className="profile-dropdown-divider" />
                  <button
                    className="profile-dropdown-item profile-dropdown-logout"
                    onClick={async () => {
                      const supabase = createClient()
                      await supabase.auth.signOut()
                      window.location.href = `/${lang}`
                    }}
                  >
                    <LogOut size={16} />
                    Terminar Sessão
                  </button>
                </div>
              </>
            ) : (
              <Link href={`/${lang}/entrar`} className="profile-login-link">
                <span>Entrar</span>
              </Link>
            )}
          </div>

          <button
            className="hamburger"
            onClick={onToggleDrawer}
            aria-label="Menu"
          >
            <span></span>
            <span></span>
            <span></span>
          </button>
        </div>
      </nav>
    </header>
  )
}
