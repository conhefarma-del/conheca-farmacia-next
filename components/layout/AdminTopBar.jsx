'use client'

import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/components/providers/ThemeProvider'

/**
 * AdminTopBar — barra superior do painel.
 *
 * Igual à do gestão: barra fina de 56 px no desktop, só com ações à direita
 * (o tema). O utilizador vive no rodapé da sidebar, não aqui — o painel não
 * tem página de perfil. No telemóvel, onde a sidebar é gaveta, a barra veste
 * o verde da sidebar e mostra o logotipo branco ao centro.
 */
export default function AdminTopBar() {
  const { isDark, toggleTheme } = useTheme()

  return (
    <div className="admin-top-bar">
      <span className="admin-top-spacer" aria-hidden="true" />
      {/* Só aparece no telemóvel, sobre a barra verde. No desktop o logotipo
          vive na sidebar (ver admin.css). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo/logo-principal-branco.svg" alt="conheceFarma" className="admin-top-logo" />
      <div className="admin-top-actions">
        <button
          type="button"
          className="admin-top-theme"
          onClick={toggleTheme}
          aria-label="Alternar tema"
          title={isDark ? 'Tema claro' : 'Tema escuro'}
        >
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
    </div>
  )
}
