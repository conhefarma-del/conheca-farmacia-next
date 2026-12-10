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
 * A moldura é a dos logins (`/portal/login`, `/interno/login`, `/admin`):
 * painel escuro à esquerda com a marca, conteúdo à direita sobre o fundo do
 * site. Os cartões usam a mesma caixa dos campos desses logins, para a página
 * não parecer uma quarta linguagem.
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
    <main className="equipa">
      <aside className="equipa-side">
        <img
          className="equipa-side-logo"
          src="/logo/logo-principal-branco.svg"
          alt="Conheça Farmácia"
          width={150}
          height={51}
        />

        <div>
          <p className="equipa-eyebrow">Equipa Conheça Farmácia</p>
          <h1 className="equipa-side-title">
            Duas áreas,
            <br />
            um só ponto de partida.
          </h1>
          <p className="equipa-side-text">
            O site e o Localizador têm logins separados — de propósito. O mesmo e-mail e o mesmo
            autenticador servem nas duas portas, mas o código de 6 dígitos é pedido em cada sessão.
          </p>
        </div>

        <div className="equipa-side-foot">
          <span>Conheça Farmácia</span>
          <span>Equipa</span>
        </div>
      </aside>

      <section className="equipa-panel">
        <div className="equipa-inner">
          <div className="equipa-mobile">
            <img
              src="/logo/logo-principal-verde.svg"
              alt="Conheça Farmácia"
              width={110}
              height={38}
            />
            <p className="equipa-eyebrow equipa-eyebrow--green">Equipa Conheça Farmácia</p>
          </div>

          <header className="equipa-head">
            <h2 className="equipa-title">Entrar</h2>
            <p className="equipa-sub">Escolha a área que vai gerir. Cada uma pede o seu login.</p>
          </header>

          <div className="equipa-cards">
            {AREAS.map((area) => (
              <a key={area.href} href={area.href} className="equipa-card">
                <span className="equipa-card-kicker">{area.kicker}</span>
                <span className="equipa-card-title">{area.title}</span>
                <span className="equipa-card-text">{area.description}</span>
                <span className="equipa-card-cta">
                  {area.action}
                  <span aria-hidden="true">→</span>
                </span>
              </a>
            ))}
          </div>

          <p className="equipa-note">Não tem acesso a uma das áreas? Fale com quem gere a equipa.</p>
        </div>
      </section>

      <style>{`
        .equipa {
          min-height: 100dvh;
          display: grid;
          grid-template-columns: 1fr;
          background: #fff;
          color: #002a32;
          font-family: var(--font-inter, system-ui, sans-serif);
        }

        /* Painel estrutural escuro — a mesma cara dos logins do portal e da
           área interna. Só no desktop, como lá. */
        .equipa-side {
          display: none;
        }

        .equipa-eyebrow {
          margin: 0;
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 0.24em;
          text-transform: uppercase;
          color: #7fd4ab;
        }

        .equipa-eyebrow--green {
          margin-top: 10px;
          color: #0a844f;
        }

        .equipa-side-title {
          margin: 16px 0 0;
          font-size: 36px;
          font-weight: 700;
          line-height: 1.1;
          letter-spacing: -0.02em;
          color: #fff;
        }

        .equipa-side-text {
          margin: 20px 0 0;
          max-width: 420px;
          font-size: 15px;
          line-height: 1.6;
          color: rgba(255, 255, 255, 0.55);
        }

        .equipa-side-foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 12px;
          color: rgba(255, 255, 255, 0.35);
        }

        .equipa-panel {
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 48px 24px;
        }

        .equipa-inner {
          width: 100%;
          max-width: 420px;
          margin: 0 auto;
        }

        .equipa-mobile {
          display: flex;
          flex-direction: column;
          align-items: center;
          margin-bottom: 40px;
          text-align: center;
        }

        .equipa-head {
          margin-bottom: 28px;
        }

        .equipa-title {
          margin: 0;
          font-size: 28px;
          font-weight: 700;
          letter-spacing: -0.02em;
          color: #002a32;
        }

        .equipa-sub {
          margin: 12px 0 0;
          font-size: 14px;
          line-height: 1.55;
          color: #6b7280;
        }

        .equipa-cards {
          display: grid;
          gap: 12px;
        }

        /* A caixa dos campos dos logins: fundo #f9f9f9, hairline de 1,5px,
           raio de 12px e o mesmo anel de foco verde. */
        .equipa-card {
          display: grid;
          gap: 6px;
          padding: 18px;
          border: 1.5px solid #e5e7eb;
          border-radius: 12px;
          background: #f9f9f9;
          color: inherit;
          text-decoration: none;
          transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
        }

        .equipa-card:hover {
          border-color: #00493a;
          background: #fff;
          box-shadow: 0 0 0 3px rgba(0, 73, 58, 0.1);
        }

        .equipa-card:focus-visible {
          outline: 2px solid #00493a;
          outline-offset: 2px;
        }

        .equipa-card-kicker {
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: #0a844f;
        }

        .equipa-card-title {
          font-size: 17px;
          font-weight: 700;
          letter-spacing: -0.01em;
          color: #002a32;
        }

        .equipa-card-text {
          font-size: 13px;
          line-height: 1.55;
          color: #6b7280;
        }

        .equipa-card-cta {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          margin-top: 10px;
          font-size: 14px;
          font-weight: 600;
          color: #00493a;
        }

        .equipa-note {
          margin: 24px 0 0;
          font-size: 12px;
          line-height: 1.6;
          color: #9ca3af;
        }

        @media (min-width: 1024px) {
          .equipa {
            grid-template-columns: 1fr 1fr;
          }

          .equipa-side {
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            padding: 48px;
            background: #003528;
          }

          .equipa-mobile {
            display: none;
          }

          .equipa-side-logo {
            width: 150px;
            height: auto;
          }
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
