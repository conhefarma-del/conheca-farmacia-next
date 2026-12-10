'use client'

/**
 * AdminTopBar — barra superior do painel.
 *
 * Usa o verde-escuro da sidebar nos dois temas (a barra é estrutura, como a
 * coluna da esquerda, não uma superfície de papel), com o logo ao centro e o
 * utilizador sempre à vista à direita. No telemóvel o botão do menu fica por
 * cima do canto esquerdo (ver AdminSidebar) e o bloco do utilizador encolhe
 * para o logo continuar centrado.
 */
export default function AdminTopBar({ user }) {
  const initial = user?.name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'A'

  return (
    <div className="admin-top-bar">
      <span className="admin-top-spacer" aria-hidden="true" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo/logo-principal-branco.svg" alt="conheceFarma" className="admin-top-logo" />
      <div className="admin-top-actions">
        <div className="admin-user-menu" title={user?.email || ''}>
          <div className="admin-user-avatar">{initial}</div>
          <div className="admin-user-info">
            <span className="admin-user-name">{user?.name || 'Administrador'}</span>
            <span className="admin-user-email">{user?.email || ''}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
