'use client'

/**
 * AdminTopBar — barra superior do painel.
 *
 * Em ecrãs largos é uma superfície de papel (o verde fica na sidebar); no
 * telemóvel, onde a sidebar é gaveta, veste o verde da sidebar para ser o
 * cabeçalho da app. O logo fica ao centro e o utilizador sempre à vista à
 * direita. No telemóvel o botão do menu fica por cima do canto esquerdo (ver
 * AdminSidebar) e o bloco do utilizador encolhe para o logo continuar
 * centrado.
 */
export default function AdminTopBar({ user }) {
  const initial = user?.name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'A'

  return (
    <div className="admin-top-bar">
      <span className="admin-top-spacer" aria-hidden="true" />
      {/* Dois ficheiros do mesmo logotipo: verde sobre o papel do desktop,
          branco sobre a barra verde do telemóvel (ver admin.css). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo/logo-principal-verde.svg" alt="conheceFarma" className="admin-top-logo admin-top-logo--paper" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo/logo-principal-branco.svg" alt="" aria-hidden="true" className="admin-top-logo admin-top-logo--on-green" />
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
