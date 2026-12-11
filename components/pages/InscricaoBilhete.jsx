'use client'

import { useState, useEffect } from 'react'

function dateParts(value, lang) {
  if (!value) return {}
  const iso = value instanceof Date ? value.toISOString() : String(value)
  const [year, month, day] = iso.slice(0, 10).split('-')
  if (!year || !month || !day) return {}
  let monthLabel = month
  try {
    monthLabel = new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'pt-PT', {
      month: 'short',
      timeZone: 'UTC',
    })
      .format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))))
      .replace('.', '')
      .toUpperCase()
  } catch {}
  return { day, month: monthLabel, year }
}

function eventTimeLabel(eventMeta) {
  if (eventMeta?.time) return String(eventMeta.time).slice(0, 5)
  if (eventMeta?.startAt) return String(eventMeta.startAt).slice(11, 16) || null
  return null
}

function formatSubmittedAt(date, lang) {
  if (!date) return null
  const d = new Date(date)
  if (isNaN(d.getTime())) return null
  try {
    const dateStr = new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'pt-PT', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d)
    const timeStr = new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'pt-PT', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: lang === 'en',
    }).format(d)
    return `${dateStr} · ${timeStr}`
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ')
  }
}

/**
 * InscricaoBilhete — bilhete/comprovativo 200 × 80 mm (2,5:1).
 *
 * Identidade do modelo `docs/bilhete-sinergia-2027/bilhete-200x80-verde.html`:
 * fundo verde com o padrão do evento, canhoto com logo/ref/QR, corpo com
 * selo, título (última palavra em menta), caixas da data, hora, local,
 * inscrito e emissão. No ecrã as medidas escalam com o contentor (cqw);
 * a impressão fixa o papel em 200 × 80 mm.
 *
 * Reutilizado no fluxo de inscrição (InscricaoPageClient) e no modal do CMS
 * (ComprovativoModal) — o PDF do servidor segue o mesmo modelo.
 */
export default function InscricaoBilhete({ lang, formData, eventTitle, eventMeta, shortRef, inscriptionDate, logoSrc, t }) {
  const en = lang === 'en'
  const validationUrl = shortRef
    ? `https://conhecafarmacia.com/validar?ref=${shortRef}`
    : 'https://conhecafarmacia.com'
  const [qrDataUrl, setQrDataUrl] = useState(null)

  useEffect(() => {
    let cancelled = false
    if (!shortRef) { setQrDataUrl(null); return }
    import('qrcode').then(({ default: qrcode }) => {
      qrcode.toDataURL(validationUrl, {
        type: 'image/png',
        width: 200,
        margin: 0,
        errorCorrectionLevel: 'M',
        color: { dark: '#002a32', light: '#ffffff' },
      }).then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl)
      }).catch((err) => {
        console.warn('[InscricaoBilhete] Falha ao gerar QR:', err)
      })
    })
    return () => { cancelled = true }
  }, [shortRef, validationUrl])

  const parts = dateParts(eventMeta?.date || eventMeta?.startAt, lang)
  const eventTime = eventTimeLabel(eventMeta)
  const eventLocation = eventMeta?.location || null
  const submittedAtStr = formatSubmittedAt(inscriptionDate, lang)

  const title = String(eventTitle || '').trim()
  const words = title.split(/\s+/).filter(Boolean)
  const hasAccent = words.length > 1
  const kicker = `${en ? 'Registration' : 'Inscrição'}${parts.year ? ` · ${parts.year}` : ''}`

  return (
    <div className="comprovativo-frame">
    <div
      id="comprovativo-bilhete"
      className="comprovativo-bilhete"
      role="document"
      aria-label={t ? t('inscricao_success.comprovativo') : 'Comprovativo de Inscrição'}
    >
      {/* CANHOTO */}
      <aside className="comprovativo-stub">
        <img
          src={logoSrc}
          alt="Conheça Farmácia"
          className="comprovativo-stub-logo"
        />

        <div className="comprovativo-stub-ref">
          <div className="comprovativo-stub-label">
            {t ? t('inscricao_success.comprovativo') : 'Comprovativo'}
          </div>
          <div className="comprovativo-stub-refcode">{shortRef || '—'}</div>
        </div>

        <div className="comprovativo-stub-qr">
          {qrDataUrl && (
            <div className="comprovativo-stub-qr-tile">
              <img src={qrDataUrl} alt={en ? 'Ticket validation QR' : 'QR para validar o bilhete'} />
            </div>
          )}
          <div className="comprovativo-stub-qr-note">
            {en ? 'Validate online' : 'Validar online'}
          </div>
        </div>

        <div className="comprovativo-stub-foot">
          <div>{en ? 'Personal and non-transferable.' : 'Documento pessoal e intransmissível.'}</div>
          <div>{en ? 'Present it at the event entrance.' : 'Apresente à entrada do evento.'}</div>
        </div>
      </aside>

      {/* CORPO */}
      <div className="comprovativo-main">
        <div className="comprovativo-top">
          <span className="comprovativo-badge">
            {t ? t('inscricao_success.comprovativo_badge') : 'Inscrição Confirmada'}
          </span>
        </div>

        <div className="comprovativo-head">
          <div className="comprovativo-kicker">{kicker}</div>
          <h3 className={`comprovativo-title${title.length > 26 ? ' comprovativo-title--long' : ''}`}>
            {words.map((word, index) => (
              <span
                key={`${word}-${index}`}
                className={hasAccent && index === words.length - 1 ? 'is-accent' : undefined}
              >
                {word}
              </span>
            ))}
          </h3>

          {(parts.day || eventTime || eventLocation) && (
            <div className="comprovativo-meta">
              {parts.day && (
                <div className="comprovativo-date-boxes">
                  <span className="comprovativo-date-box">{parts.day}</span>
                  <span className="comprovativo-date-box">{parts.month}</span>
                  <span className="comprovativo-date-box">{parts.year}</span>
                </div>
              )}

              {eventTime && (
                <>
                  <div className="comprovativo-meta-sep" />
                  <div className="comprovativo-meta-cell">
                    <div className="comprovativo-label">
                      {t ? t('inscricao_success.comprovativo_label_hora') : 'Hora'}
                    </div>
                    <div className="comprovativo-value">{eventTime}</div>
                  </div>
                </>
              )}

              {eventLocation && (
                <>
                  <div className="comprovativo-meta-sep" />
                  <div className="comprovativo-meta-cell comprovativo-meta-cell--local">
                    <div className="comprovativo-label">
                      {t ? t('inscricao_success.comprovativo_label_local') : 'Local'}
                    </div>
                    <div className="comprovativo-value comprovativo-value--sm">{eventLocation}</div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="comprovativo-attendee">
          <div>
            <div className="comprovativo-label">
              {en ? 'Attendee' : 'Inscrito'}
            </div>
            <div className="comprovativo-attendee-name">{formData.nome}</div>
            <div className="comprovativo-attendee-mail">{formData.email}</div>
          </div>

          {submittedAtStr && (
            <div className="comprovativo-issued">
              <strong>{en ? 'Issued on' : 'Emitido a'}</strong>
              {submittedAtStr}
            </div>
          )}
        </div>

        <div className="comprovativo-foot">
          <span>
            {t ? t('inscricao_success.comprovativo') : 'Comprovativo de inscrição'}
            {title ? (
              <> · <span className="comprovativo-foot-brand">{title}</span></>
            ) : null}
          </span>
          <span>conhecafarmacia.com</span>
        </div>
      </div>
    </div>
    </div>
  )
}
