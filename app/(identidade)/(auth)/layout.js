import Image from 'next/image'
import { SITE_ORIGIN } from '@/lib/account-urls'

/**
 * Chrome das páginas de autenticação da conta (entrar, registar, recuperar).
 *
 * Não é o cabeçalho dos produtos: sem menu do site, sem utility bar. Só a
 * marca em ponto pequeno e a porta de saída para o «Site», para ninguém
 * ficar preso aqui depois de entrar. O Localizador ainda não é público, por
 * isso não é anunciado nas páginas de entrar/registar.
 *
 * As páginas de perfil NÃO passam por aqui: usam o AccountShell.
 */

const DESTINATIONS = [{ href: SITE_ORIGIN, label: 'Site' }]

export default function AuthLayout({ children }) {
  return (
    <div className="min-h-dvh flex flex-col bg-brand-bg-alt">
      <div className="border-b border-brand-divider/60">
        <div className="container-center flex items-center justify-between gap-3 py-3">
          <Image
            src="/logo/logo-principal-verde.png"
            alt="Conheça Farmácia"
            width={120}
            height={41}
            priority
            style={{ height: 22, width: 'auto' }}
          />

          <nav aria-label="Ir para" className="flex items-center gap-1.5">
            {DESTINATIONS.map(({ href, label }) => (
              <a
                key={href}
                href={href}
                className="rounded-full border border-brand-divider px-3 py-1.5 text-xs font-medium text-brand-deep/70 transition-colors hover:border-brand-accent/40 hover:text-brand-deep"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </div>

      <main className="flex-1">{children}</main>

      <footer className="py-6">
        <div className="container-center text-center text-xs text-brand-deep/40">
          Uma conta para o Conheça Farmácia.
        </div>
      </footer>
    </div>
  )
}
