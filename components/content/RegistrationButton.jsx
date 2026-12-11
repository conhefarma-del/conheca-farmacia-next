'use client'

import { useCallback, useContext, useState } from 'react'
import { LangContext } from '@/lib/contexts'
import { useCapacityPolling } from '@/hooks/useCapacityPolling'
import Link from 'next/link'
import WaitlistModal from '@/components/content/WaitlistModal'

/**
 * Botão de inscrição que se atualiza em tempo real consoante a capacidade do evento.
 * Quando o evento está completo, o botão passa a abrir o pop-up de lista de
 * espera — a página `/inscricao` deixa de ser o único caminho para a fila.
 * Usa `eventId` (UUID) em vez de slug — o slug é tradutível (PT ↔ EN divergem) e
 * quebrar a navegação para `/inscricao?evento=<slug-en>` quando o InscricaoPage
 * faz lookup pelo slug PT.
 */
export default function RegistrationButton({
  eventId,
  eventoSlug = null,
  eventTitle = null,
  capacity,
  initialCount = 0,
  isPast,
  lang,
  registrationEnabled = true,
  accessLink = null,
  prefill = null,
}) {
  const { t } = useContext(LangContext)
  const { inscriptionCount } = useCapacityPolling(eventId, initialCount)
  const [waitlistOpen, setWaitlistOpen] = useState(false)
  const closeWaitlist = useCallback(() => setWaitlistOpen(false), [])
  const isFull = capacity && inscriptionCount >= capacity

  if (isPast) {
    return (
      <button
        className="btn btn-lg btn-inscrever btn-secondary"
        disabled
      >
        {t('evento_detail.recording_btn') || 'Evento passado'}
      </button>
    )
  }

  // Evento sem inscrição (ex.: live/webinar com acesso direto)
  if (!registrationEnabled) {
    return accessLink ? (
      <a
        href={accessLink}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-primary btn-lg btn-inscrever"
      >
        {t('evento_detail.access_btn') || 'Aceder à transmissão'}
      </a>
    ) : null
  }

  if (isFull) {
    return (
      <div className="flex flex-col items-start gap-3">
        <button
          type="button"
          className="btn btn-primary btn-lg btn-inscrever"
          onClick={() => setWaitlistOpen(true)}
          aria-haspopup="dialog"
        >
          {t('lista_espera.cta') || 'Entrar na lista de espera'}
        </button>
        <p className="text-sm text-brand-deep/60">
          {t('evento_detail.event_full') || 'Evento completo'}
        </p>
        <WaitlistModal
          open={waitlistOpen}
          onClose={closeWaitlist}
          lang={lang}
          eventoId={eventId}
          eventoSlug={eventoSlug}
          eventTitle={eventTitle}
          capacity={capacity}
          inscriptionCount={inscriptionCount}
          prefill={prefill}
        />
      </div>
    )
  }

  return (
    <Link
      href={`/${lang}/inscricao?eventoId=${eventId}`}
      className="btn btn-primary btn-lg btn-inscrever"
    >
      {t('evento_detail.register_btn') || 'Inscrever-me'}
    </Link>
  )
}
