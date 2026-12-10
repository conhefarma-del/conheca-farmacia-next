'use client'

import { useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { ShieldCheck } from 'lucide-react'
import { verifyMFA } from '@/lib/actions/auth'

/**
 * Confirmação do segundo fator para quem JÁ tem TOTP inscrito.
 *
 * É o par do `TwoFactorSection` (que inscreve um factor novo). A página
 * `/admin/2fa` escolhe entre os dois: sem factor verificado mostra a
 * inscrição; com factor verificado mostra este formulário. Sem esta
 * distinção, um admin com 2FA ativo e sessão `aal1` ficava preso a olhar
 * para o botão «Ativar 2FA».
 */
export default function TwoFactorChallenge({ factorId }) {
  const params = useParams()
  const lang = params.lang || 'pt'

  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault()
      setError('')

      if (code.length !== 6) {
        setError('O código deve ter 6 dígitos.')
        return
      }

      setLoading(true)

      try {
        const result = await verifyMFA(factorId, code)

        if (!result.success) {
          setError(result.error || 'Código inválido ou expirado.')
          return
        }

        // Recarga completa: a Server Action gravou as cookies da sessão
        // `aal2` e elas têm de seguir no pedido ao painel. Um `router.push`
        // podia servir uma árvore já em cache e devolver o utilizador a
        // esta página.
        window.location.assign(`/${lang}/admin/dashboard`)
      } catch {
        setError('Erro ao verificar código.')
      } finally {
        setLoading(false)
      }
    },
    [factorId, code, lang]
  )

  return (
    <div
      style={{
        maxWidth: 420,
        margin: '0 auto',
        padding: '24px 0',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          margin: '0 auto 20px',
          width: 64,
          height: 64,
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--admin-success-bg, #e6f4ea)',
        }}
      >
        <ShieldCheck size={32} style={{ color: 'var(--admin-success, #0a844f)' }} />
      </div>

      <p style={{ fontSize: 14, color: 'var(--admin-text-muted)', marginBottom: 24 }}>
        Introduza o código de 6 dígitos da sua aplicação autenticadora.
      </p>

      <form onSubmit={handleSubmit} style={{ textAlign: 'left' }}>
        <div className="admin-form-group" style={{ marginBottom: 16 }}>
          <label htmlFor="totp-challenge-code">Código de verificação</label>
          <input
            id="totp-challenge-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            required
            autoFocus
            placeholder="000000"
            className="admin-input"
            style={{
              textAlign: 'center',
              fontFamily: "'JetBrains Mono', monospace",
              letterSpacing: '0.5em',
              fontSize: 24,
            }}
          />
        </div>

        {error && (
          <div
            style={{
              padding: '10px 16px',
              marginBottom: 16,
              borderRadius: 8,
              background: 'rgba(220, 38, 38, 0.08)',
              color: 'var(--admin-danger, #dc2626)',
              fontSize: 14,
              border: '1px solid rgba(220, 38, 38, 0.2)',
            }}
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          className="admin-btn admin-btn-primary"
          disabled={loading || code.length !== 6}
          style={{ width: '100%' }}
        >
          {loading ? 'A verificar...' : 'Confirmar e entrar'}
        </button>
      </form>
    </div>
  )
}
