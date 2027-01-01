'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useCallback } from 'react'
import { featureEnabled } from '@/lib/features'
import {
  Home,
  FileText,
  Calendar,
  Languages,
  Mail,
  Settings,
  LogOut,
  Menu,
  X,
  Users,
  HelpCircle,
  Shield,
  BookOpen,
  ClipboardList,
  Pill,
  MessageSquareText,
  Layers,
  ListChecks,
  ChevronDown,
  Scale,
  Microscope,
  Mic,
  Atom,
  Workflow,
  Grid3x3,
  Trophy,
  School,
  Plus,
  Building2,
  Images,
  Table2,
  BarChart3,
} from 'lucide-react'

/**
 * Sidebar do painel — a mesma linguagem da plataforma de gestão: barra de
 * 256 px sempre verde-escura, itens numerados de 13.5 px, submenus com os
 * filhos alinhados à etiqueta do pai, e o utilizador no rodapé.
 *
 * O nome do utilizador abre a Equipa, mas só para superadmin: é lá que se
 * criam e gerem as outras contas. Para um admin simples fica texto.
 */
export default function AdminSidebar({ lang, user, onLogout }) {
  const pathname = usePathname()

  // A gaveta mobile fecha sozinha ao navegar: guarda a rota em que abriu.
  // Sem efeitos — a rota nova já não bate certo com a guardada.
  const [gavetaAbertaEm, setGavetaAbertaEm] = useState(null)
  const isOpen = gavetaAbertaEm === pathname

  // Submenus: abrem sozinhos quando uma rota filha está activa e nunca se
  // fecham sozinhos enquanto se navega dentro do grupo. O que o utilizador
  // decide vale só na rota em que decidiu.
  const [manual, setManual] = useState({ rota: null, aberto: {} })

  const abertoDe = useCallback(
    (chave, ativo) => {
      const valor = manual.rota === pathname ? manual.aberto[chave] : undefined
      return valor === undefined ? Boolean(ativo) : valor
    },
    [manual, pathname]
  )

  const alternar = useCallback(
    (chave, ativo) => {
      setManual((m) => {
        const base = m.rota === pathname ? m.aberto : {}
        return { rota: pathname, aberto: { ...base, [chave]: !abertoDe(chave, ativo) } }
      })
    },
    [abertoDe, pathname]
  )

  // Lives fundidas em Eventos (migração 159) — já não há admin de lives
  const links = [
    { href: `/${lang}/admin/dashboard`, label: 'Dashboard', icon: Home },
    { href: `/${lang}/admin/guias`, label: 'Guias de Estudo', icon: BookOpen },
    { href: `/${lang}/admin/protocolos`, label: 'Protocolos Clínicos', icon: ClipboardList },
    { href: `/${lang}/admin/newsletter`, label: 'Newsletter', icon: Mail },
    { href: `/${lang}/admin/feedback`, label: 'Feedback', icon: MessageSquareText },
    { href: `/${lang}/admin/definicoes`, label: 'Definições', icon: Settings },
  ]

  const isActive = (href) => pathname === href || pathname.startsWith(href + '/')

  // Fechar sidebar ao clicar no overlay
  const handleOverlayClick = useCallback(() => {
    setGavetaAbertaEm(null)
  }, [])

  return (
    <>
      {/* Mobile Hamburger */}
      <button
        className="admin-hamburger"
        id="hamburger-btn"
        aria-label={isOpen ? 'Fechar menu' : 'Abrir menu'}
        onClick={() => setGavetaAbertaEm(isOpen ? null : pathname)}
        onMouseDown={(e) => { e.preventDefault(); setGavetaAbertaEm(isOpen ? null : pathname); }}
        style={{
          position: 'fixed',
          top: 12,
          left: 12,
          // Abaixo da sidebar (1000): quando o menu abre, o botão fica
          // coberto em vez de flutuar por cima dela.
          zIndex: 200,
          // Sobre a barra verde-escura: branco translúcido, não papel.
          background: 'rgba(255, 255, 255, 0.1)',
          border: '1px solid rgba(255, 255, 255, 0.22)',
          borderRadius: 8,
          padding: 8,
          color: '#fff',
          cursor: 'pointer',
          display: 'none',
        }}
      >
        {isOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* Mobile Overlay */}
      <div
        className={`admin-sidebar-overlay${isOpen ? ' active' : ''}`}
        id="sidebar-overlay"
        onClick={handleOverlayClick}
      />

      {/* Sidebar */}
      <aside className={`admin-sidebar${isOpen ? ' open' : ''}`}>
        <div className="admin-sidebar-header">
          <div className="admin-sidebar-logo">
            <img
              src="/logo/logo-principal-branco.svg"
              alt="conheceFarma"
            />
            <p className="admin-sidebar-subtitle">Painel do site</p>
          </div>
        </div>

        <nav className="admin-nav-vertical">
          {/* Dashboard */}
          {(() => {
            const href = `/${lang}/admin/dashboard`
            return (
              <Link href={href} className={isActive(href) ? 'active' : ''}>
                <Home size={16} /> Dashboard
              </Link>
            )
          })()}

          {/* Biblioteca de imagens (media reutilizável) */}
          {(() => {
            const href = `/${lang}/admin/media`
            return (
              <Link href={href} className={isActive(href) ? 'active' : ''}>
                <Images size={16} /> Media
              </Link>
            )
          })()}

          {/* Artigos → submenu: Traduções EN, Científicos */}
          {(() => {
            const artigosHref = `/${lang}/admin/artigos`
            const traducoesHref = `/${lang}/admin/traducoes`
            const cientificosHref = `/${lang}/admin/cientificos`
            const artigosActive = isActive(artigosHref)
            const traducoesActive = isActive(traducoesHref)
            const cientificosActive = isActive(cientificosHref)
            const grupoAtivo = artigosActive || traducoesActive || cientificosActive
            const aberto = abertoDe('artigos', grupoAtivo)
            return (
              <div
                className={`admin-nav-group${aberto ? ' is-open' : ''}${grupoAtivo ? ' has-active' : ''}`}
              >
                <div className="admin-nav-row">
                  <Link href={artigosHref} className={artigosActive ? 'active' : ''}>
                    <FileText size={16} /> Artigos
                  </Link>
                  <button
                    type="button"
                    className="admin-nav-arrow"
                    onClick={(e) => { e.stopPropagation(); alternar('artigos', grupoAtivo) }}
                    aria-expanded={aberto}
                    aria-label="Abrir ou fechar submenu de Artigos"
                    title={aberto ? 'Fechar submenu' : 'Abrir submenu'}
                  >
                    <ChevronDown size={16} className={aberto ? 'is-open' : ''} />
                  </button>
                </div>
                {aberto && (
                  <div className="admin-nav-submenu">
                    <Link href={traducoesHref} className={traducoesActive ? 'active' : ''}>
                      <Languages size={14} /> Traduções EN
                    </Link>
                    <Link href={cientificosHref} className={cientificosActive ? 'active' : ''}>
                      <Microscope size={14} /> Científicos
                    </Link>
                  </div>
                )}
              </div>
            )
          })()}

          {/* Eventos → submenu: Inscritos, Organizações */}
          {(() => {
            const eventosHref = `/${lang}/admin/eventos`
            const inscritosHref = `/${lang}/admin/inscritos`
            const analiseHref = `/${lang}/admin/inscritos/estatisticas`
            const organizacoesHref = `/${lang}/admin/organizacoes`
            const eventosActive = isActive(eventosHref)
            const analiseActive = pathname === analiseHref
            const inscritosActive = isActive(inscritosHref)
            const organizacoesActive = isActive(organizacoesHref)
            const grupoAtivo = eventosActive || inscritosActive || organizacoesActive
            const aberto = abertoDe('eventos', grupoAtivo)
            return (
              <div
                className={`admin-nav-group${aberto ? ' is-open' : ''}${grupoAtivo ? ' has-active' : ''}`}
              >
                <div className="admin-nav-row">
                  <Link href={eventosHref} className={eventosActive ? 'active' : ''}>
                    <Calendar size={16} /> Eventos
                  </Link>
                  <button
                    type="button"
                    className="admin-nav-arrow"
                    onClick={(e) => { e.stopPropagation(); alternar('eventos', grupoAtivo) }}
                    aria-expanded={aberto}
                    aria-label="Abrir ou fechar submenu de Eventos"
                    title={aberto ? 'Fechar submenu' : 'Abrir submenu'}
                  >
                    <ChevronDown size={16} className={aberto ? 'is-open' : ''} />
                  </button>
                </div>
                {aberto && (
                  <div className="admin-nav-submenu">
                    <Link href={inscritosHref} className={inscritosActive && !analiseActive ? 'active' : ''}>
                      <Users size={14} /> Inscritos
                    </Link>
                    <Link href={analiseHref} className={analiseActive ? 'active' : ''}>
                      <BarChart3 size={14} /> Análise
                    </Link>
                    <Link href={organizacoesHref} className={organizacoesActive ? 'active' : ''}>
                      <Building2 size={14} /> Organizações
                    </Link>
                  </div>
                )}
              </div>
            )
          })()}

          {/* Entrevistas */}
          {(() => {
            const href = `/${lang}/admin/entrevistas`
            return (
              <Link href={href} className={isActive(href) ? 'active' : ''}>
                <Mic size={16} /> Entrevistas
              </Link>
            )
          })()}

          {/* Flashcards */}
          {(() => {
            const href = `/${lang}/admin/flashcards`
            return (
              <Link href={href} className={isActive(href) ? 'active' : ''}>
                <Layers size={16} /> Flashcards
              </Link>
            )
          })()}

          {/* Quiz */}
          {(() => {
            const href = `/${lang}/admin/quiz`
            return (
              <Link href={href} className={isActive(href) ? 'active' : ''}>
                <ListChecks size={16} /> Quiz
              </Link>
            )
          })()}

          {/* Guias, Protocolos */}
          {links.slice(1, 3).map((link) => {
            const Icon = link.icon
            return (
              <Link key={link.href} href={link.href} className={isActive(link.href) ? 'active' : ''}>
                <Icon size={16} /> {link.label}
              </Link>
            )
          })}

          {/* Classes Terapêuticas */}
          {(() => {
            const href = `/${lang}/admin/classes`
            return (
              <Link href={href} className={isActive(href) ? 'active' : ''}>
                <Grid3x3 size={16} /> Classes
              </Link>
            )
          })()}

          {/* Competições / Escolas (admin do módulo de competições — oculto com a secção) */}
          {featureEnabled('competicao') && (
            <>
          {/* Competições */}
          {(() => {
            const href = `/${lang}/admin/competicoes`
            return (
              <Link href={href} className={isActive(href) ? 'active' : ''}>
                <Trophy size={16} /> Competições
              </Link>
            )
          })()}

          {/* Escolas */}
          {(() => {
            const href = `/${lang}/admin/schools`
            return (
              <Link href={href} className={isActive(href) ? 'active' : ''}>
                <School size={16} /> Escolas
              </Link>
            )
          })()}
            </>
          )}

          {/* Interações → submenu: Dimensões */}
          {(() => {
            const interacoesHref = `/${lang}/admin/interacoes`
            const dimensoesHref = `/${lang}/admin/interacoes/dimensoes`
            const alvosHref = `/${lang}/admin/alvos`
            const drugLinksHref = `/${lang}/admin/alvos/drug-links`
            const interacoesActive = isActive(interacoesHref)
            const dimensoesActive = isActive(dimensoesHref)
            const alvosActive = isActive(alvosHref)
            const drugLinksActive = isActive(drugLinksHref)
            const grupoAtivo = interacoesActive || dimensoesActive || alvosActive || drugLinksActive
            const aberto = abertoDe('interacoes', grupoAtivo)
            return (
              <div
                className={`admin-nav-group${aberto ? ' is-open' : ''}${grupoAtivo ? ' has-active' : ''}`}
              >
                <div className="admin-nav-row">
                  <Link href={interacoesHref} className={interacoesActive ? 'active' : ''}>
                    <Pill size={16} /> Interações
                  </Link>
                  <button
                    type="button"
                    className="admin-nav-arrow"
                    onClick={(e) => { e.stopPropagation(); alternar('interacoes', grupoAtivo) }}
                    aria-expanded={aberto}
                    aria-label="Abrir ou fechar submenu de Interações"
                    title={aberto ? 'Fechar submenu' : 'Abrir submenu'}
                  >
                    <ChevronDown size={16} className={aberto ? 'is-open' : ''} />
                  </button>
                </div>
                {aberto && (
                  <div className="admin-nav-submenu">
                    <Link href={dimensoesHref} className={dimensoesActive ? 'active' : ''}>
                      <Layers size={14} /> Dimensões
                    </Link>
                    <Link href={alvosHref} className={alvosActive ? 'active' : ''}>
                      <Atom size={14} /> Alvos Moleculares
                    </Link>
                    <Link href={drugLinksHref} className={drugLinksActive ? 'active' : ''}>
                      <Workflow size={14} /> Fármaco ↔ Alvo
                    </Link>
                  </div>
                )}
              </div>
            )
          })()}

          {/* Comparador */}
          {(() => {
            const href = `/${lang}/admin/comparador`
            return (
              <Link href={href} className={isActive(href) ? 'active' : ''}>
                <Table2 size={16} /> Comparador
              </Link>
            )
          })()}

          {/* Utilizadores da área de conta (conta.conhecafarmacia.com) */}
          {(() => {
            const href = `/${lang}/admin/utilizadores`
            return (
              <Link href={href} className={isActive(href) ? 'active' : ''}>
                <Users size={16} /> Utilizadores
              </Link>
            )
          })()}

          {/* Newsletter, Feedback */}
          {links.slice(3, 5).map((link) => {
            const Icon = link.icon
            return (
              <Link key={link.href} href={link.href} className={isActive(link.href) ? 'active' : ''}>
                <Icon size={16} /> {link.label}
              </Link>
            )
          })}

          {/* Conteúdo Legal → submenu: FAQ, Política de Privacidade, Termos */}
          {(() => {
            const faqHref = `/${lang}/admin/conteudo-legal/faq`
            const politicaHref = `/${lang}/admin/conteudo-legal/politica-privacidade`
            const termosHref = `/${lang}/admin/conteudo-legal/termos`
            const faqActive = isActive(faqHref)
            const politicaActive = isActive(politicaHref)
            const termosActive = isActive(termosHref)
            const grupoAtivo = faqActive || politicaActive || termosActive
            const aberto = abertoDe('conteudo-legal', grupoAtivo)
            return (
              <div
                className={`admin-nav-group${aberto ? ' is-open' : ''}${grupoAtivo ? ' has-active' : ''}`}
              >
                <div className="admin-nav-row">
                  <Link href={faqHref} className={faqActive || politicaActive ? 'active' : ''}>
                    <Scale size={16} /> Conteúdo Legal
                  </Link>
                  <button
                    type="button"
                    className="admin-nav-arrow"
                    onClick={(e) => { e.stopPropagation(); alternar('conteudo-legal', grupoAtivo) }}
                    aria-expanded={aberto}
                    aria-label="Abrir ou fechar submenu de Conteúdo Legal"
                    title={aberto ? 'Fechar submenu' : 'Abrir submenu'}
                  >
                    <ChevronDown size={16} className={aberto ? 'is-open' : ''} />
                  </button>
                </div>
                {aberto && (
                  <div className="admin-nav-submenu">
                    <Link href={faqHref} className={faqActive ? 'active' : ''}>
                      <HelpCircle size={14} /> FAQ
                    </Link>
                    <Link href={politicaHref} className={politicaActive ? 'active' : ''}>
                      <Shield size={14} /> Política de Privacidade
                    </Link>
                    <Link href={termosHref} className={termosActive ? 'active' : ''}>
                      <FileText size={14} /> Termos de Utilização
                    </Link>
                  </div>
                )}
              </div>
            )
          })()}

          {/* Definições */}
          {(() => {
            const href = `/${lang}/admin/definicoes`
            return (
              <Link href={href} className={isActive(href) ? 'active' : ''}>
                <Settings size={16} /> Definições
              </Link>
            )
          })()}
        </nav>

        <div className="admin-sidebar-footer">
          {/* Ação principal — o par do "Nova atividade" do gestão */}
          <Link href={`/${lang}/admin/artigos/new`} className="admin-sidebar-cta">
            <Plus size={15} />
            Novo artigo
          </Link>

          <div className="admin-sidebar-user">
            <span className="admin-sidebar-avatar">{iniciais(user?.name)}</span>
            <span className="admin-sidebar-identity">
              {user?.role === 'superadmin' ? (
                <Link
                  href={`/${lang}/admin/equipa`}
                  className="admin-sidebar-name is-link"
                  title="Gerir administradores"
                >
                  {user?.name || 'Administrador'}
                </Link>
              ) : (
                <span className="admin-sidebar-name">{user?.name || 'Administrador'}</span>
              )}
              <span className="admin-sidebar-role">
                {user?.role === 'superadmin' ? 'Superadmin' : 'Administração'}
              </span>
            </span>
            <button
              className="admin-sidebar-btn"
              onClick={onLogout}
              onMouseDown={(e) => { e.preventDefault(); onLogout(); }}
              aria-label="Sair"
              title="Terminar sessão"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile hamburger visibility override */}
      <style>{`
        @media (max-width: 768px) {
          .admin-hamburger {
            display: flex !important;
          }
        }
      `}</style>
    </>
  )
}

/** Duas iniciais do nome — o mesmo monograma do gestão. */
function iniciais(nome) {
  return (nome || 'Administrador')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')
}
