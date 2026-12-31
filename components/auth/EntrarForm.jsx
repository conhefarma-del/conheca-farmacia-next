'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { reenviarConfirmacaoEmail } from '@/lib/actions/auth'
import { Mail, Lock, LogIn, Eye, EyeOff } from 'lucide-react'

/**
 * Formulário de entrada — partilhado pelo site (/pt/entrar) e pela área de
 * conta (/entrar, em conta.conhecafarmacia.com).
 *
 * `basePath` é onde vivem as rotas de conta ("" em conta.*, "/pt" no site) e
 * `siteBase` é o conteúdo do site (política de privacidade). `nextUrl` é o
 * destino depois de entrar — já validado no servidor por `safeNext()`.
 *
 * `recoveryPath` não se deduz de `basePath`: o pedido de reposição chama-se
 * `/recuperar` em conta.* e `/pt/esqueci-palavra-passe` no site. Com o nome
 * do site, o botão em conta.* saía para o domínio errado.
 */
export default function EntrarClient({
  lang,
  basePath = `/${lang}`,
  nextUrl = null,
  confirmPath = `/${lang}/conta-criada`,
  siteBase = `/${lang}`,
  recoveryPath = `/${lang}/esqueci-palavra-passe`,
  notice = null,
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [needsConfirmation, setNeedsConfirmation] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendMessage, setResendMessage] = useState('')
  const [resendError, setResendError] = useState('')

  const handleEmailLogin = async (e) => {
    e.preventDefault()
    if (!email || !password) return
    setLoading(true)
    setError('')
    setSuccess('')
    setNeedsConfirmation(false)
    setResendMessage('')
    setResendError('')

    try {
      const supabase = createClient()
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (signInError) {
        const code = signInError.code || ''
        const msg = String(signInError.message || '')
        if (code === 'email_not_confirmed' || /email not confirmed/i.test(msg)) {
          setError(
            'A tua conta ainda não está confirmada. Confirma o e-mail que te enviámos ou pede um novo link.',
          )
          setNeedsConfirmation(true)
        } else if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg)) {
          setError('E-mail ou palavra-passe incorretos.')
        } else if (/rate limit|too many/i.test(msg)) {
          setError('Muitas tentativas. Tenta novamente daqui a pouco.')
        } else {
          setError('Não foi possível entrar. Tenta novamente.')
        }
        setLoading(false)
        return
      }

      if (data.user) {
        setSuccess('Login efetuado com sucesso!')
        window.location.href = nextUrl || `${basePath}/perfil`
      }
    } catch {
      setError('Erro ao conectar ao servidor')
    } finally {
      setLoading(false)
    }
  }

  const handleResendConfirmation = async () => {
    if (!email) return
    setResending(true)
    setResendError('')
    setResendMessage('')
    try {
      const result = await reenviarConfirmacaoEmail(email)
      if (!result?.success) {
        setResendError(result?.error || 'Não foi possível enviar o e-mail agora. Tenta novamente.')
      } else {
        setResendMessage(
          'Se a conta estiver por confirmar, enviámos um novo e-mail de confirmação. Verifica a caixa de entrada e a pasta de spam.',
        )
      }
    } catch {
      setResendError('Erro ao conectar ao servidor. Tenta novamente.')
    } finally {
      setResending(false)
    }
  }

  const handleGoogleLogin = async () => {
    setLoading(true)
    setError('')
    try {
      // O redirect do OAuth leva só um caminho — o `next` viaja numa cookie
      // curta que /auth/confirm lê e apaga. Sem isto, quem entra com Google a
      // partir de outra página perdia o caminho de volta.
      if (nextUrl) {
        document.cookie = `cf-next=${encodeURIComponent(nextUrl)}; path=/; max-age=600; samesite=lax${
          window.location.protocol === 'https:' ? '; secure' : ''
        }`
      }

      const supabase = createClient()
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}${confirmPath}`,
        },
      })
      if (oauthError) {
        setError(oauthError.message || 'Erro ao iniciar sessão com Google')
        setLoading(false)
      }
    } catch {
      setError('Erro ao conectar ao servidor')
      setLoading(false)
    }
  }

  return (
    <section className="py-20 bg-background">
      <div className="container-center max-w-md mx-auto px-4">
        <div className="text-center mb-8">
          <LogIn size={40} className="mx-auto mb-4 text-brand-accent" />
          <h1 className="text-3xl font-bold text-brand-deep mb-2">Entrar</h1>
          <p className="text-brand-deep/60">Acede à tua conta Conheça Farmácia</p>
        </div>

        {notice && (
          <div
            role="status"
            className="mb-6 rounded-xl border border-brand-divider bg-card px-4 py-3 text-center text-sm text-brand-deep/75"
          >
            {notice}
          </div>
        )}

        {/* Google Login */}
        <button
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full py-3 px-4 rounded-xl border border-brand-divider bg-card hover:bg-brand-deep/5 transition-all flex items-center justify-center gap-3 font-medium text-brand-deep mb-6"
        >
          <svg width="20" height="20" viewBox="0 0 24 24">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
          </svg>
          Continuar com Google
        </button>

        <p className="text-xs text-brand-deep/50 text-center mb-6 leading-relaxed">
          Ao continuar com Google, autorizas o acesso ao teu nome, email e fotografia de perfil.{' '}
          Esses dados são utilizados apenas para autenticação e não são partilhados com terceiros.{' '}
          Consulta a nossa{' '}
          <a href={`${siteBase}/politica-privacidade`} className="underline hover:text-brand-accent transition-colors">
            Política de Privacidade
          </a>.
        </p>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-brand-divider" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="bg-background px-4 text-brand-deep/40">ou</span>
          </div>
        </div>

        {/* Email/Password Login */}
        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-brand-deep mb-2">Email</label>
            <div className="relative">
              <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-deep/40" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teu@email.com"
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-brand-divider focus:ring-2 focus:ring-brand-accent focus:outline-none transition-all text-brand-deep"
                required
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-brand-deep">Password</label>
              <Link href={recoveryPath} className="text-xs text-brand-accent hover:underline">
                Esqueci a palavra-passe
              </Link>
            </div>
            <div className="relative">
              <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-deep/40" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-12 py-3 rounded-xl border border-brand-divider focus:ring-2 focus:ring-brand-accent focus:outline-none transition-all text-brand-deep"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-deep/40 hover:text-brand-deep transition-colors"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && <p className="text-red-600 text-sm text-center">{error}</p>}
          {needsConfirmation && (
            <div className="rounded-xl border border-brand-divider bg-card px-4 py-3 text-center text-sm">
              <p className="text-brand-deep/70">
                Não encontraste o e-mail? Verifica a pasta de spam ou pede um novo link.
              </p>
              <button
                type="button"
                onClick={handleResendConfirmation}
                disabled={resending || !email}
                className="mt-2 font-medium text-brand-accent hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {resending ? 'A enviar...' : 'Reenviar e-mail de confirmação'}
              </button>
              {resendMessage && <p className="mt-2 text-green-700">{resendMessage}</p>}
              {resendError && <p className="mt-2 text-red-600">{resendError}</p>}
            </div>
          )}
          {success && <p className="text-green-600 text-sm text-center">{success}</p>}

          <button
            type="submit"
            disabled={loading || !email || !password}
            className="w-full py-3 rounded-xl bg-brand-accent text-white font-semibold hover:bg-brand-accent/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <LogIn size={18} />
                Entrar
              </>
            )}
          </button>
        </form>

        <p className="text-center text-sm text-brand-deep/60 mt-6">
          Não tens conta?{' '}
          {/* `/registar` é a rota desta área; `/registo` não existe e o proxy
              mandava quem clicava para o site de conteúdos, no domínio real. */}
          <Link href={`${basePath}/registar`} className="text-brand-accent hover:underline">
            Criar conta
          </Link>
        </p>
      </div>
    </section>
  )
}
