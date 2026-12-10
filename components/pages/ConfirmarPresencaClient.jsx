'use client'

import { useContext, useState, useTransition } from 'react'
import Link from 'next/link'
import { LangContext } from '@/lib/contexts'
import { responderPresenca } from '@/lib/actions/inscricoes-rsvp'

/**
 * Interface da resposta ao pedido de confirmação de presença.
 *
 * Os botões chamam a Server Action (POST); um GET no link nunca altera nada.
 * «Não posso» cancela a inscrição e liberta a vaga, por isso pede confirmação
 * antes de enviar — é a única acção irreversível desta página.
 */

const ERROS = {
  invalid_token: 'rsvp.invalid_message',
  not_active: 'rsvp.not_active_message',
  too_late: 'rsvp.too_late_message',
  server_error: 'rsvp.erro_interno',
}

function formatarData(data, lang) {
  if (!data) return ''
  const [ano, mes, dia] = String(data).slice(0, 10).split('-').map(Number)
  if (!ano || !mes || !dia) return String(data)
  try {
    const d = new Date(Date.UTC(ano, mes - 1, dia))
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'pt-PT', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(d)
  } catch {
    return String(data)
  }
}

function formatarHora(hora) {
  const valor = String(hora || '').trim()
  return /^\d{2}:\d{2}/.test(valor) ? valor.slice(0, 5) : valor
}

function Cartao({ children }) {
  return (
    <section className="min-h-[60vh] flex items-center justify-center px-6 py-16 bg-brand-bg">
      <div className="max-w-md w-full text-center">{children}</div>
    </section>
  )
}

function VoltarAoSite({ lang, t, className = '' }) {
  return (
    <Link
      href={`/${lang}`}
      className={`mt-6 inline-flex items-center gap-2 px-6 py-3 bg-brand-accent text-white rounded-xl font-semibold hover:bg-brand-accent/90 transition-colors ${className}`}
    >
      {t('common.voltar_ao_site')}
    </Link>
  )
}

function Icone({ kind }) {
  if (kind === 'ok') {
    return (
      <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto">
        <svg className="w-8 h-8 text-brand-accent" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
        </svg>
      </div>
    )
  }
  return (
    <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto">
      <svg className="w-8 h-8 text-red-600" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
      </svg>
    </div>
  )
}

export default function ConfirmarPresencaClient({
  lang,
  token,
  estado,
  nome = '',
  evento = null,
  presenca = 'pendente',
}) {
  const { t } = useContext(LangContext)
  const [isPending, startTransition] = useTransition()
  const [vista, setVista] = useState(estado)
  const [aCancelar, setACancelar] = useState(false)
  const [erro, setErro] = useState(null)

  const mensagens = {
    invalid: { titulo: 'rsvp.invalid_title', texto: 'rsvp.invalid_message' },
    not_active: { titulo: 'rsvp.not_active_title', texto: 'rsvp.not_active_message' },
    too_late: { titulo: 'rsvp.too_late_title', texto: 'rsvp.too_late_message' },
  }

  if (mensagens[vista]) {
    return (
      <Cartao>
        <Icone kind="erro" />
        <h1 className="mt-4 text-2xl font-bold text-brand-deep">{t(mensagens[vista].titulo)}</h1>
        <p className="mt-3 text-gray-500 leading-relaxed">{t(mensagens[vista].texto)}</p>
        <p className="mt-2 text-sm text-gray-400">
          {t('rsvp.contacto')}{' '}
          <a className="text-brand-accent" href="mailto:contato@conhecafarmacia.com">
            contato@conhecafarmacia.com
          </a>
        </p>
        <VoltarAoSite lang={lang} t={t} />
      </Cartao>
    )
  }

  if (vista === 'confirmou' || vista === 'nao_vai') {
    const sucesso = vista === 'confirmou'
    return (
      <Cartao>
        <Icone kind={sucesso ? 'ok' : 'erro'} />
        <h1 className="mt-4 text-2xl font-bold text-brand-deep">
          {t(sucesso ? 'rsvp.sucesso_sim_title' : 'rsvp.sucesso_nao_title')}
        </h1>
        <p className="mt-3 text-gray-500 leading-relaxed">
          {t(sucesso ? 'rsvp.sucesso_sim_message' : 'rsvp.sucesso_nao_message')}
        </p>
        <VoltarAoSite lang={lang} t={t} />
      </Cartao>
    )
  }

  function enviar(resposta) {
    setErro(null)
    startTransition(async () => {
      const resultado = await responderPresenca(token, resposta)
      if (resultado?.success) {
        setVista(resultado.estado === 'confirmou' ? 'confirmou' : 'nao_vai')
        setACancelar(false)
        return
      }
      const code = resultado?.code
      if (code === 'invalid_token' || code === 'not_active' || code === 'too_late') {
        setVista(code)
        return
      }
      setErro(t(ERROS[code] || ERROS.server_error))
    })
  }

  const naFila = vista === 'waitlist'
  const jaConfirmou = !naFila && presenca === 'confirmou'

  return (
    <Cartao>
      <div className="text-left">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-accent">
          {t('rsvp.eyebrow')}
        </p>
        <h1 className="mt-2 text-2xl font-bold text-brand-deep">
          {t(naFila ? 'rsvp.waitlist_title' : 'rsvp.title')}
        </h1>
        <p className="mt-3 text-gray-500 leading-relaxed">
          {nome ? `${nome}, ` : ''}
          {t(naFila ? 'rsvp.waitlist_message' : 'rsvp.intro')}
        </p>

        {evento && evento.title && (
          <div className="mt-6 rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-lg font-semibold text-brand-deep">{evento.title}</p>
            <dl className="mt-3 space-y-1 text-sm text-gray-600">
              {evento.date && (
                <div>
                  <dt className="inline font-medium text-gray-500">{t('rsvp.label_data')}: </dt>
                  <dd className="inline">{formatarData(evento.date, lang)}</dd>
                </div>
              )}
              {formatarHora(evento.time) && (
                <div>
                  <dt className="inline font-medium text-gray-500">{t('rsvp.label_hora')}: </dt>
                  <dd className="inline">{formatarHora(evento.time)}</dd>
                </div>
              )}
              {evento.location && (
                <div>
                  <dt className="inline font-medium text-gray-500">{t('rsvp.label_local')}: </dt>
                  <dd className="inline">{evento.location}</dd>
                </div>
              )}
            </dl>
          </div>
        )}

        {jaConfirmou && (
          <p className="mt-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
            {t('rsvp.already_confirmed')}
          </p>
        )}

        {erro && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {erro}
          </p>
        )}

        {aCancelar ? (
          <div className="mt-6">
            <p className="text-sm font-semibold text-brand-deep">{t('rsvp.confirm_nao_title')}</p>
            <p className="mt-1 text-sm text-gray-500 leading-relaxed">{t('rsvp.confirm_nao_message')}</p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={isPending}
                onClick={() => enviar('nao')}
                className="flex-1 rounded-xl bg-red-600 px-5 py-3 font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
              >
                {isPending ? t('rsvp.loading_text') : t('rsvp.confirm_nao_sim')}
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => setACancelar(false)}
                className="flex-1 rounded-xl border border-gray-300 px-5 py-3 font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60"
              >
                {t('rsvp.confirm_nao_voltar')}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            {!naFila && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => enviar('sim')}
                className="flex-1 rounded-xl bg-brand-accent px-5 py-3 font-semibold text-white transition-colors hover:bg-brand-accent/90 disabled:opacity-60"
              >
                {isPending ? t('rsvp.loading_text') : t('rsvp.sim')}
              </button>
            )}
            <button
              type="button"
              disabled={isPending}
              onClick={() => setACancelar(true)}
              className={`flex-1 rounded-xl border px-5 py-3 font-semibold transition-colors disabled:opacity-60 ${
                naFila
                  ? 'border-gray-300 text-gray-700 hover:bg-gray-50'
                  : 'border-red-200 text-red-700 hover:bg-red-50'
              }`}
            >
              {t(naFila ? 'rsvp.sair_fila' : 'rsvp.nao')}
            </button>
          </div>
        )}

        <Link href={`/${lang}`} className="mt-6 inline-block text-sm text-gray-400 hover:text-gray-600">
          {t('common.voltar_ao_site')}
        </Link>
      </div>
    </Cartao>
  )
}
