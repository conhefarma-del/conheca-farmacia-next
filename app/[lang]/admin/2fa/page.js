import { redirect } from 'next/navigation'
import '@/styles/admin/admin.css'
import TwoFactorSection from '@/components/admin/TwoFactorSection'
import TwoFactorChallenge from '@/components/admin/TwoFactorChallenge'
import { getAdminSession } from '@/lib/admin-guard'
import { adminLogout } from '@/lib/actions/auth'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Verificação em dois passos | Administração',
  robots: { index: false, follow: false },
}

/**
 * Segundo fator — fora do layout `(protected)`.
 *
 * O gate do painel exige sessão `aal2`. Se esta página vivesse lá dentro,
 * um admin sem TOTP inscrito ficava sem forma de se inscrever (trancado
 * fora do próprio painel). Aqui basta a sessão de administração normal
 * (validada pelo guard único, que olha ao `role`); depois de confirmar, a
 * entrada passa por /admin.
 *
 * A página é o DEGRAU do segundo fator, não só a inscrição. Quem já tem um
 * factor TOTP verificado precisa de confirmar a sessão (`aal1` → `aal2`),
 * não de voltar a ativar: mostrar-lhe o botão «Ativar 2FA» era um ciclo
 * sem saída (o painel manda para aqui, aqui só se oferece inscrever outro
 * factor). Por isso a lista de factores decide o formulário.
 */
export default async function AdminTwoFactorPage({ params }) {
  const { lang } = await params

  const ctx = await getAdminSession()
  if (!ctx) redirect(`/${lang}/admin`)

  const { supabase } = ctx

  const [{ data: aal }, { data: factorsData }] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ])

  // Já confirmado nesta sessão — não há nada para pedir.
  if (aal?.currentLevel === 'aal2') redirect(`/${lang}/admin/dashboard`)

  const verifiedFactor =
    factorsData?.totp?.find((factor) => factor.status === 'verified') || null

  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: '48px 24px' }}>
      <div className="admin-page-header">
        <h1 className="admin-page-title">Verificação em dois passos</h1>
        <p className="admin-page-subtitle">
          {verifiedFactor
            ? 'O TOTP já está ativo nesta conta. Introduza o código de 6 dígitos para abrir o painel.'
            : 'O painel só abre com a autenticação de dois fatores confirmada. Ative o TOTP abaixo e depois entre em /admin com a palavra-passe e o código de 6 dígitos.'}
        </p>
      </div>

      {verifiedFactor ? (
        <TwoFactorChallenge factorId={verifiedFactor.id} />
      ) : (
        <TwoFactorSection />
      )}

      <div
        style={{
          marginTop: 24,
          fontSize: 14,
          color: 'var(--admin-text-muted)',
          textAlign: 'center',
        }}
      >
        <form action={adminLogout.bind(null, lang)}>
          <button
            type="submit"
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              font: 'inherit',
              color: 'inherit',
              textDecoration: 'underline',
              cursor: 'pointer',
            }}
          >
            Terminar sessão e entrar com outra conta
          </button>
        </form>
      </div>
    </main>
  )
}
