import { LOCATOR_ORIGIN, SITE_ORIGIN } from '@/lib/account-urls'

export const metadata = {
  title: 'Entrada da equipa',
  robots: { index: false, follow: false },
}

/**
 * Porta de entrada da equipa (`equipa.conhecafarmacia.com`).
 *
 * NÃO autentica ninguém e não cria cliente Supabase: é uma página estática
 * com as duas portas. Cada área continua a ter o seu login, o seu TOTP e a
 * sua lista de permissões (`public.admin_users` vs
 * `localizador.admin_users`). É essa separação que impede que um problema
 * no site público se torne uma sessão da área interna.
 *
 * O mesmo e-mail e o mesmo autenticador servem nas duas — mas o código é
 * pedido por sessão, porque `aal2` é uma propriedade da sessão, não da
 * conta.
 */

const AREAS = [
  {
    href: `${SITE_ORIGIN}/pt/admin`,
    kicker: 'Painel do site',
    title: 'Conteúdo e operação',
    description:
      'Artigos, eventos, lives, inscrições e as definições do painel de administração.',
    action: 'Entrar no painel do site',
  },
  {
    href: `${LOCATOR_ORIGIN}/interno/login`,
    kicker: 'Área interna',
    title: 'Farmácias, planos e contas',
    description:
      'Gestão das farmácias, planos, contas da equipa e trilha de auditoria do Localizador.',
    action: 'Entrar na área interna',
  },
]

export default function EquipaPage() {
  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        padding: '48px 24px',
        background: 'linear-gradient(160deg, #002a32 0%, #00493a 40%, #006171 100%)',
        color: '#fff',
        fontFamily: 'var(--font-inter, system-ui, sans-serif)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 940 }}>
        <header style={{ marginBottom: 40 }}>
          <img
            src="/logo/logo-principal-branco.svg"
            alt="Conheça Farmácia"
            style={{ width: 230, maxWidth: '80%', height: 'auto', display: 'block' }}
          />

          <p
            style={{
              margin: '28px 0 0',
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.22em',
              textTransform: 'uppercase',
              color: '#7fd4ab',
            }}
          >
            Equipa Conheça Farmácia
          </p>

          <h1
            style={{
              margin: '10px 0 0',
              fontFamily: "var(--font-fraunces, 'Fraunces', serif)",
              fontSize: 'clamp(2rem, 5vw, 2.75rem)',
              fontWeight: 500,
              lineHeight: 1.15,
              letterSpacing: '-0.02em',
            }}
          >
            Onde quer entrar?
          </h1>

          <p
            style={{
              margin: '14px 0 0',
              maxWidth: 620,
              fontSize: 15,
              lineHeight: 1.6,
              color: 'rgba(255,255,255,0.68)',
            }}
          >
            Duas portas e dois logins. O mesmo e-mail e o mesmo autenticador servem nas duas
            áreas — o código de 6 dígitos é pedido em cada sessão.
          </p>
        </header>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 16,
          }}
        >
          {AREAS.map((area) => (
            <a
              key={area.href}
              href={area.href}
              className="equipa-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                padding: '24px 24px 22px',
                borderRadius: 18,
                border: '1px solid rgba(255,255,255,0.16)',
                background: 'rgba(255,255,255,0.06)',
                color: '#fff',
                textDecoration: 'none',
              }}
            >
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  color: '#7fd4ab',
                }}
              >
                {area.kicker}
              </span>

              <h2
                style={{
                  margin: 0,
                  fontFamily: "var(--font-fraunces, 'Fraunces', serif)",
                  fontSize: 24,
                  fontWeight: 500,
                  lineHeight: 1.2,
                }}
              >
                {area.title}
              </h2>

              <p
                style={{
                  margin: 0,
                  fontSize: 14,
                  lineHeight: 1.55,
                  color: 'rgba(255,255,255,0.68)',
                }}
              >
                {area.description}
              </p>

              <span
                style={{
                  marginTop: 8,
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#7fd4ab',
                }}
              >
                {area.action} →
              </span>
            </a>
          ))}
        </div>

        <p
          style={{
            margin: '28px 0 0',
            fontSize: 13,
            lineHeight: 1.6,
            color: 'rgba(255,255,255,0.5)',
          }}
        >
          Não tem acesso a uma das áreas? Fale com quem gere a equipa.
        </p>
      </div>

      <style>{`
        .equipa-card {
          transition: background 0.15s ease, border-color 0.15s ease;
        }
        .equipa-card:hover {
          background: rgba(255, 255, 255, 0.11) !important;
          border-color: rgba(255, 255, 255, 0.34) !important;
        }
        .equipa-card:focus-visible {
          outline: 2px solid #7fd4ab;
          outline-offset: 3px;
        }
        @media (prefers-reduced-motion: reduce) {
          .equipa-card {
            transition: none;
          }
        }
      `}</style>
    </main>
  )
}
