'use client'

import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'
import { LangContext } from '@/lib/contexts'
import { joinWaitlist, validateField } from '@/lib/api/inscription'

const RATE_LIMIT_MS = 5000
const REQUIRED_FIELDS = ['nome', 'email', 'telefone', 'profissao', 'faixa_etaria']
// Códigos de negócio com mensagem própria; o resto cai no erro genérico
// (o `t()` devolve a chave quando a tradução não existe).
const ERROR_CODES = [
  'duplicate',
  'not_full',
  'event_started',
  'registration_closed',
  'rate_limited',
  'validation_failed',
]

/**
 * Pop-up de entrada na lista de espera, aberto a partir da página do evento.
 *
 * Só aparece quando o evento está cheio (o `RegistrationButton` decide). Os
 * campos obrigatórios são os mesmos da inscrição — a validação é a mesma
 * (`validateField`) e a RPC volta a validar tudo no servidor. Se uma vaga
 * abrir enquanto o pop-up está aberto, o formulário dá lugar a um convite
 * para inscrever, em vez de deixar a pessoa entrar numa fila que já não faz
 * sentido.
 */
export default function WaitlistModal({
  open,
  onClose,
  lang,
  eventoId,
  eventoSlug,
  eventTitle,
  capacity,
  inscriptionCount = 0,
  prefill = null,
}) {
  const { t } = useContext(LangContext)
  const firstFieldRef = useRef(null)
  const lastSubmitRef = useRef(0)
  const [form, setForm] = useState({
    nome: prefill?.nome || '',
    email: prefill?.email || '',
    telefone: prefill?.telefone || '',
    genero: prefill?.genero || '',
    faixa_etaria: prefill?.faixa_etaria || '',
    profissao: prefill?.profissao || '',
    nivel_escolaridade: prefill?.nivel_escolaridade || '',
    municipio: '',
    origem_evento: '',
    menor_consentimento: false,
  })
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState({})
  const [status, setStatus] = useState('idle') // idle | submitting | success | error
  const [errorMsg, setErrorMsg] = useState('')

  const hasSpots = !capacity || inscriptionCount < capacity

  const reset = useCallback(() => {
    setStatus('idle')
    setErrorMsg('')
    setErrors({})
    setTouched({})
  }, [])

  const close = useCallback(() => {
    reset()
    onClose?.()
  }, [onClose, reset])

  // Escape e bloqueio do scroll. Separado do foco para o polling de
  // capacidade (30 s) não roubar o cursor a quem está a escrever.
  useEffect(() => {
    if (!open) return
    const handleKey = (e) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', handleKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = previousOverflow
    }
  }, [open, close])

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => firstFieldRef.current?.focus(), 50)
    return () => clearTimeout(timer)
  }, [open])

  if (!open) return null

  const handleChange = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: null }))
  }

  const handleBlur = (name) => {
    setTouched((prev) => ({ ...prev, [name]: true }))
    const error = validateField(name, form[name], REQUIRED_FIELDS.includes(name))
    setErrors((prev) => ({ ...prev, [name]: error }))
  }

  const validateAll = () => {
    const newErrors = {}
    let valid = true

    for (const key of Object.keys(form)) {
      const error = validateField(key, form[key], REQUIRED_FIELDS.includes(key))
      if (error) {
        newErrors[key] = error
        valid = false
      }
    }

    if (form.faixa_etaria === 'menor-18' && !form.menor_consentimento) {
      newErrors.menor_consentimento = t('inscricao.menor_consentimento_error')
      valid = false
    }

    setErrors(newErrors)
    setTouched(Object.fromEntries(Object.keys(form).map((k) => [k, true])))
    return valid
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (status === 'submitting') return

    const now = Date.now()
    if (now - lastSubmitRef.current < RATE_LIMIT_MS) return
    lastSubmitRef.current = now

    if (!validateAll()) return

    setStatus('submitting')
    setErrorMsg('')

    const errorFor = (code) =>
      ERROR_CODES.includes(code)
        ? t(`lista_espera.error_${code}`)
        : t('lista_espera.error_generic')

    try {
      const result = await joinWaitlist(form, eventoId, eventoSlug, lang)
      if (result?.success) {
        setStatus('success')
        return
      }
      setStatus('error')
      setErrorMsg(errorFor(result?.code))
    } catch {
      setStatus('error')
      setErrorMsg(t('lista_espera.error_generic'))
    }
  }

  const renderError = (name) => {
    if (!touched[name] || !errors[name]) return null
    return <p className="error-message visible">{errors[name]}</p>
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-brand-deep/50 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="waitlist-title"
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border border-brand-divider bg-brand-card shadow-2xl sm:max-w-lg sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-accent/10 text-brand-accent">
              <CheckCircle2 size={22} />
            </div>
            <div>
              <h2 id="waitlist-title" className="text-lg font-bold leading-snug text-brand-deep sm:text-xl">
                {status === 'success' ? t('lista_espera.success_title') : t('lista_espera.title')}
              </h2>
              {eventTitle && (
                <p className="mt-0.5 text-sm text-brand-deep/60">{eventTitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label={t('lista_espera.close')}
            className="shrink-0 text-brand-deep/40 transition-colors hover:text-brand-deep"
          >
            <X size={20} />
          </button>
        </div>

        {status === 'success' ? (
          <div className="px-6 pb-6 pt-4">
            <div
              role="status"
              className="rounded-xl border border-brand-accent/25 bg-brand-accent/5 px-4 py-4 text-sm leading-relaxed text-brand-deep/80"
            >
              {t('lista_espera.success_message')}
            </div>
            <button type="button" onClick={close} className="btn btn-primary mt-5 w-full">
              {t('lista_espera.success_done')}
            </button>
          </div>
        ) : hasSpots ? (
          <div className="px-6 pb-6 pt-4">
            <div
              role="status"
              className="rounded-xl border border-brand-accent/25 bg-brand-accent/5 px-4 py-4 text-sm leading-relaxed text-brand-deep/80"
            >
              <p className="font-semibold text-brand-deep">{t('lista_espera.spot_opened_title')}</p>
              <p className="mt-1">{t('lista_espera.spot_opened_message')}</p>
            </div>
            <Link
              href={`/${lang}/inscricao?eventoId=${eventoId}`}
              className="btn btn-primary mt-5 w-full"
            >
              {t('lista_espera.spot_opened_cta')}
            </Link>
          </div>
        ) : (
          <form className="px-6 pb-6 pt-4" onSubmit={handleSubmit} noValidate>
            <p className="mb-5 text-sm leading-relaxed text-brand-deep/60">
              {t('lista_espera.intro')}
            </p>

            <div className="form-group">
              <label htmlFor="waitlist-nome" className="form-label">
                {t('inscricao.nome_label')}
              </label>
              <input
                ref={firstFieldRef}
                id="waitlist-nome"
                type="text"
                name="nome"
                className={`form-input ${errors.nome && touched.nome ? 'error' : ''}`}
                placeholder={t('inscricao.nome_placeholder')}
                value={form.nome}
                onChange={(e) => handleChange('nome', e.target.value)}
                onBlur={() => handleBlur('nome')}
                required
                maxLength={255}
                minLength={3}
                autoComplete="name"
              />
              {renderError('nome')}
            </div>

            <div className="form-group">
              <label htmlFor="waitlist-email" className="form-label">
                {t('inscricao.email_label')}
              </label>
              <input
                id="waitlist-email"
                type="email"
                name="email"
                className={`form-input ${errors.email && touched.email ? 'error' : ''}`}
                placeholder={t('inscricao.email_placeholder')}
                value={form.email}
                onChange={(e) => handleChange('email', e.target.value)}
                onBlur={() => handleBlur('email')}
                required
                maxLength={255}
                autoComplete="email"
              />
              {renderError('email')}
            </div>

            <div className="form-group">
              <label htmlFor="waitlist-telefone" className="form-label">
                {t('inscricao.telefone_label')}
              </label>
              <input
                id="waitlist-telefone"
                type="tel"
                name="telefone"
                className={`form-input ${errors.telefone && touched.telefone ? 'error' : ''}`}
                placeholder={t('inscricao.telefone_placeholder')}
                value={form.telefone}
                onChange={(e) => handleChange('telefone', e.target.value)}
                onBlur={() => handleBlur('telefone')}
                required
                maxLength={20}
                autoComplete="tel"
              />
              {renderError('telefone')}
            </div>

            <div className="form-group">
              <label htmlFor="waitlist-faixa_etaria" className="form-label">
                {t('inscricao.faixa_etaria_label')} *
              </label>
              <select
                id="waitlist-faixa_etaria"
                name="faixa_etaria"
                className={`form-input form-select ${errors.faixa_etaria && touched.faixa_etaria ? 'error' : ''}`}
                value={form.faixa_etaria}
                onChange={(e) => handleChange('faixa_etaria', e.target.value)}
                onBlur={() => handleBlur('faixa_etaria')}
                required
              >
                <option value="">{t('inscricao.faixa_etaria_select')}</option>
                <option value="menor-18">{t('inscricao.faixa_menor_18')}</option>
                <option value="18-24">{t('inscricao.faixa_18_24')}</option>
                <option value="25-34">{t('inscricao.faixa_25_34')}</option>
                <option value="35-44">{t('inscricao.faixa_35_44')}</option>
                <option value="45-54">{t('inscricao.faixa_45_54')}</option>
                <option value="55+">{t('inscricao.faixa_55_plus')}</option>
              </select>
              {renderError('faixa_etaria')}

              {form.faixa_etaria === 'menor-18' && (
                <label
                  htmlFor="waitlist-menor_consentimento"
                  className="form-label form-checkbox mt-3"
                  style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer' }}
                >
                  <input
                    id="waitlist-menor_consentimento"
                    type="checkbox"
                    name="menor_consentimento"
                    checked={!!form.menor_consentimento}
                    onChange={(e) => {
                      handleChange('menor_consentimento', e.target.checked)
                      if (e.target.checked) {
                        setErrors((prev) => ({ ...prev, menor_consentimento: null }))
                      }
                    }}
                    style={{ marginTop: 4, flexShrink: 0 }}
                  />
                  <span>{t('inscricao.menor_consentimento_text')}</span>
                </label>
              )}
              {renderError('menor_consentimento')}
            </div>

            <div className="form-group">
              <label htmlFor="waitlist-profissao" className="form-label">
                {t('inscricao.profissao_label')}
              </label>
              <select
                id="waitlist-profissao"
                name="profissao"
                className={`form-input form-select ${errors.profissao && touched.profissao ? 'error' : ''}`}
                value={form.profissao}
                onChange={(e) => handleChange('profissao', e.target.value)}
                onBlur={() => handleBlur('profissao')}
                required
              >
                <option value="">{t('inscricao.profissao_select')}</option>
                <option value="enfermeiro">{t('inscricao.prof_enfermeiro')}</option>
                <option value="medico">{t('inscricao.prof_medico')}</option>
                <option value="farmaceutico">{t('inscricao.prof_farmaceutico')}</option>
                <option value="estudante-saude">{t('inscricao.prof_estudante')}</option>
                <option value="tecnico-medio-saude">{t('inscricao.prof_tecnico_medio')}</option>
                <option value="tecnico-radiologia">{t('inscricao.prof_tecnico_radio')}</option>
                <option value="tecnico-analises-clinicas">{t('inscricao.prof_tecnico_analises')}</option>
                <option value="medico-dentista">{t('inscricao.prof_dentista')}</option>
                <option value="biologo-analista">{t('inscricao.prof_biologo')}</option>
                <option value="psicologo">{t('inscricao.prof_psicologo')}</option>
                <option value="nutricionista">{t('inscricao.prof_nutricionista')}</option>
                <option value="fisioterapeuta">{t('inscricao.prof_fisioterapeuta')}</option>
                <option value="outro">{t('inscricao.prof_outro')}</option>
              </select>
              {renderError('profissao')}
            </div>

            {status === 'error' && errorMsg && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <p className="form-note">{t('lista_espera.required_note')}</p>

            <button
              type="submit"
              className="btn btn-primary w-full"
              disabled={status === 'submitting'}
            >
              {status === 'submitting' ? t('lista_espera.submitting') : t('lista_espera.submit')}
            </button>

            <button
              type="button"
              onClick={close}
              className="mt-2 w-full py-2 text-sm font-medium text-brand-deep/60 transition-colors hover:text-brand-deep"
            >
              {t('lista_espera.cancel')}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
