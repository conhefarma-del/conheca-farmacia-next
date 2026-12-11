// Client Component that renders the public validation receipt.
// Receives already-masked data from app/validar/page.js — never
// the raw attendee email or full name.
//
// Same 200x80 mm ticket identity as InscricaoBilhete/PDF: green ground,
// pattern, stub with reference, date boxes and mint accent on the title.

function dateParts(value) {
  if (!value) return {}
  const iso = value instanceof Date ? value.toISOString() : String(value)
  const [year, month, day] = iso.slice(0, 10).split('-')
  if (!year || !month || !day) return {}
  let monthLabel = month
  try {
    monthLabel = new Intl.DateTimeFormat('pt-PT', {
      month: 'short',
      timeZone: 'UTC',
    })
      .format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))))
      .replace('.', '')
      .toUpperCase()
  } catch {}
  return { day, month: monthLabel, year }
}

export default function ValidarBilhete({ data }) {
  const { ref, attendeePartial, attendeeEmailMasked, issuedAt, event } = data

  const parts = dateParts(event?.date)
  const eventTime = event?.time ? String(event.time).slice(0, 5) : null
  const title = String(event?.title || '').trim()
  const words = title.split(/\s+/).filter(Boolean)
  const hasAccent = words.length > 1

  return (
    <div className="validar-page">
      <header className="validar-header">
        <div className="validar-check" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            width="48"
            height="48"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>
        <h1>Inscrição validada</h1>
        <p>
          Esta referência corresponde a uma inscrição confirmada na nossa
          base de dados.
        </p>
      </header>

      <div className="comprovativo-frame">
      <article className="comprovativo-bilhete" aria-label="Comprovativo">
        {/* CANHOTO */}
        <aside className="comprovativo-stub">
          <img
            src="/logo/logo-principal-branco.png"
            alt="Conheça Farmácia"
            className="comprovativo-stub-logo"
          />

          <div className="comprovativo-stub-ref">
            <div className="comprovativo-stub-label">Referência</div>
            <div className="comprovativo-stub-refcode">{ref}</div>
          </div>

          <div className="comprovativo-stub-foot">
            <div>Validado em {new Date().toLocaleDateString('pt-PT')}</div>
            <div>Documento pessoal e intransmissível.</div>
          </div>
        </aside>

        {/* CORPO */}
        <div className="comprovativo-main">
          <div className="comprovativo-top">
            <span className="comprovativo-badge">Inscrição validada</span>
          </div>

          <div className="comprovativo-head">
            <div className="comprovativo-kicker">
              Validação{parts.year ? ` · ${parts.year}` : ''}
            </div>
            <h2 className={`comprovativo-title${title.length > 26 ? ' comprovativo-title--long' : ''}`}>
              {words.map((word, index) => (
                <span
                  key={`${word}-${index}`}
                  className={hasAccent && index === words.length - 1 ? 'is-accent' : undefined}
                >
                  {word}
                </span>
              ))}
            </h2>

            {(parts.day || eventTime || event?.location) && (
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
                      <div className="comprovativo-label">Hora</div>
                      <div className="comprovativo-value">{eventTime}</div>
                    </div>
                  </>
                )}

                {event?.location && (
                  <>
                    <div className="comprovativo-meta-sep" />
                    <div className="comprovativo-meta-cell comprovativo-meta-cell--local">
                      <div className="comprovativo-label">Local</div>
                      <div className="comprovativo-value comprovativo-value--sm">{event.location}</div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="comprovativo-attendee">
            <div>
              <div className="comprovativo-label">Inscrito</div>
              <div className="comprovativo-attendee-name">{attendeePartial}</div>
              <div className="comprovativo-attendee-mail">{attendeeEmailMasked}</div>
            </div>

            <div className="comprovativo-issued">
              <strong>Emitido a</strong>
              {issuedAt}
            </div>
          </div>

          <div className="comprovativo-foot">
            <span>
              Comprovativo de inscrição
              {title ? (
                <> · <span className="comprovativo-foot-brand">{title}</span></>
              ) : null}
            </span>
            <span>conhecafarmacia.com</span>
          </div>
        </div>
      </article>
      </div>

      <p className="validar-note">
        Referência validada em {new Date().toLocaleString('pt-PT')}.
        Para questões, contacte{' '}
        <a href="mailto:contato@conhecafarmacia.com">
          contato@conhecafarmacia.com
        </a>
        .
      </p>
    </div>
  )
}
