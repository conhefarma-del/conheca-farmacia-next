'use client'

import { useContext, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LangContext } from '@/lib/contexts'
import { responderPresencaConta } from '@/lib/actions/account'

/**
 * Resposta de presença na área de conta — sem esperar pelo email de RSVP.
 *
 * «Vou comparecer» grava `presenca_estado = confirmou`. «Não vou comparecer»
 * é a mesma desistência do email: cancela a inscrição, liberta a vaga e
 * promove a lista de espera. Quem está na fila só vê «Sair da lista».
 * O servidor volta a validar a sessão, o vínculo da inscrição e a data.
 */

const ERROS = {
  CANCELADA: 'presenceNotActive',
  NAO_CONFIRMADA: 'presenceNotActive',
  JA_DECORREU: 'presenceTooLate',
  EMAIL_NAO_CONFIRMADO: 'presenceConfirmEmail',
  SEM_SESSAO: 'presenceError',
  SEM_PERMISSAO: 'presenceError',
  INVALIDA: 'presenceError',
  FALHOU: 'presenceError',
}

export default function EventPresenceActions({ id, presenca = 'pendente', naListaEspera = false }) {
  const { t } = useContext(LangContext)
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [estado, setEstado] = useState(presenca)
  const [erro, setErro] = useState(null)

  function enviar(resposta) {
    setErro(null)
    startTransition(async () => {
      const resultado = await responderPresencaConta(id, resposta)
      if (resultado?.ok) {
        setEstado(resultado.estado)
        // Cancelled rows leave the list; confirmed ones update their label.
        router.refresh()
        return
      }
      setErro(t(`account.events.${ERROS[resultado?.error] || 'presenceError'}`))
    })
  }

  function desistir() {
    const texto = t(
      naListaEspera ? 'account.events.confirmLeaveWaitlist' : 'account.events.confirmDeclineConfirm',
    )
    if (!window.confirm(texto)) return
    enviar('nao')
  }

  return (
    <div className="conta-presence">
      {naListaEspera ? (
        <button
          type="button"
          className="conta-btn conta-btn--ghost conta-btn--sm"
          disabled={pending}
          onClick={desistir}
        >
          {pending ? t('account.events.presenceSaving') : t('account.events.leaveWaitlist')}
        </button>
      ) : (
        <>
          {estado !== 'confirmou' && (
            <button
              type="button"
              className="conta-btn conta-btn--primary conta-btn--sm"
              disabled={pending}
              onClick={() => enviar('sim')}
            >
              {pending ? t('account.events.presenceSaving') : t('account.events.confirmPresence')}
            </button>
          )}
          <button
            type="button"
            className="conta-btn conta-btn--ghost conta-btn--sm"
            disabled={pending}
            onClick={desistir}
          >
            {t('account.events.declinePresence')}
          </button>
        </>
      )}

      {erro && (
        <span className="conta-row-meta conta-presence-error" role="status">
          {erro}
        </span>
      )}
    </div>
  )
}
