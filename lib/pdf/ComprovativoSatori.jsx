// Comprovativo (ticket) rendered to PDF via Satori.
//
// Server-only React component (no 'use client', no hooks, no context),
// consumed by `lib/pdf/buildPdf.js`.
//
// Layout: 1500x600 px = 200x80 mm (2.5:1) — the ticket format, not A4.
// buildPdf.js sets the PDF page to exactly 200x80 mm, so the image fills
// the page without letterboxing.
//
// Identity: follows the Sinergia Clínica poster — deep green ground, icon
// pattern, bold sans title with the last word in mint, date boxes.
//
// Satori constraints respected here:
//   - no pseudo-elements: the perforation is a dashed right border;
//   - no CSS grid, only flexbox;
//   - no <br>: line breaks are separate divs;
//   - images arrive as data URLs (logo, pattern, QR);
//   - background is built from explicit layers (img + gradient div) instead
//     of a multi-layer `background-image` shorthand.
//
// The title is split on its last space so the final word gets the mint
// accent, same rule as the event emails. Long titles step down in size.

export default function ComprovativoSatori({
  logoDataUrl,
  patternDataUrl,
  qrDataUrl,
  shortRef,
  eventTitle,
  eventDay,       // "05"
  eventMonth,     // "FEV"
  eventYear,      // "2027"
  eventTime,      // "08:00"
  eventLocation,
  attendeeName,
  attendeeEmail,
  inscriptionDate,
  eventBadge,     // i18n: "Inscrição Confirmada" / "Registration Confirmed"
  lang,           // 'pt' | 'en'
}) {
  const en = lang === 'en'

  const title = String(eventTitle || '').trim()
  const words = title.split(/\s+/).filter(Boolean)
  const titleSize = title.length <= 22 ? 82 : title.length <= 36 ? 62 : 46

  const MUTED = 'rgba(255,255,255,0.58)'
  const LABEL = 'rgba(255,255,255,0.55)'
  const RULE = 'rgba(255,255,255,0.18)'
  const BOX = 'rgba(255,255,255,0.42)'

  return (
    <div
      style={{
        width: 1500,
        height: 600,
        display: 'flex',
        position: 'relative',
        backgroundColor: '#062a20',
        fontFamily: 'Inter',
        color: '#ffffff',
      }}
    >
      {/* Pattern + overlay, as explicit layers */}
      <img
        src={patternDataUrl}
        width={1500}
        height={600}
        style={{ position: 'absolute', top: 0, left: 0, objectFit: 'cover' }}
      />
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: 1500,
          height: 600,
          backgroundImage:
            'linear-gradient(115deg, rgba(6,42,32,0.16) 0%, rgba(4,33,26,0.70) 58%, rgba(4,33,26,0.86) 100%)',
        }}
      />

      <div style={{ display: 'flex', flexDirection: 'row', width: 1500, height: 600, position: 'relative' }}>

        {/* ---------- canhoto ---------- */}
        <div
          style={{
            width: 404,
            height: 600,
            padding: '36px 34px 30px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            borderRight: '2px dashed rgba(255,255,255,0.28)',
          }}
        >
          <img
            src={logoDataUrl}
            width={188}
            height={64}
            style={{ objectFit: 'contain' }}
          />

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div
              style={{
                fontSize: 12.5,
                fontWeight: 700,
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
                color: '#07dca8',
              }}
            >
              {en ? 'Receipt' : 'Comprovativo'}
            </div>
            <div
              style={{
                fontSize: 56,
                fontWeight: 700,
                letterSpacing: '0.04em',
                lineHeight: 1,
                marginTop: 8,
              }}
            >
              {shortRef}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div
              style={{
                width: 172,
                height: 172,
                backgroundColor: '#ffffff',
                padding: 9,
                display: 'flex',
              }}
            >
              <img
                src={qrDataUrl}
                width={154}
                height={154}
                style={{ objectFit: 'contain' }}
              />
            </div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.62)',
                marginTop: 10,
              }}
            >
              {en ? 'Validate online' : 'Validar online'}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', fontSize: 12, lineHeight: 1.5, color: 'rgba(255,255,255,0.55)' }}>
            <div>{en ? 'Personal and non-transferable.' : 'Documento pessoal e intransmissível.'}</div>
            <div>{en ? 'Present it at the event entrance.' : 'Apresente à entrada do evento.'}</div>
          </div>
        </div>

        {/* ---------- corpo ---------- */}
        <div
          style={{
            flex: 1,
            height: 600,
            padding: '38px 48px 30px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          {/* selo */}
          <div style={{ display: 'flex' }}>
            <div
              style={{
                border: '1px solid rgba(255,255,255,0.55)',
                padding: '8px 12px',
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                lineHeight: 1,
              }}
            >
              {eventBadge}
            </div>
          </div>

          {/* titulo + meta */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div
              style={{
                fontSize: 12.5,
                fontWeight: 700,
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
                color: '#07dca8',
                marginBottom: 8,
              }}
            >
              {`${en ? 'Registration' : 'Inscrição'} · ${eventYear || ''}`}
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                flexWrap: 'wrap',
                fontSize: titleSize,
                fontWeight: 700,
                letterSpacing: '-0.035em',
                lineHeight: 0.98,
                color: '#ffffff',
              }}
            >
              {words.map((word, index) => (
                <span
                  key={`${word}-${index}`}
                  style={{
                    color: index === words.length - 1 ? '#07dca8' : '#ffffff',
                    marginRight: '0.26em',
                  }}
                >
                  {word}
                </span>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', marginTop: 24 }}>
              {/* caixas da data */}
              <div style={{ display: 'flex', flexDirection: 'row' }}>
                {[eventDay, eventMonth, eventYear].filter(Boolean).map((value, index) => (
                  <div
                    key={`${value}-${index}`}
                    style={{
                      minWidth: 60,
                      height: 58,
                      padding: '0 10px',
                      marginLeft: index === 0 ? 0 : 7,
                      border: `1px solid ${BOX}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 25,
                      fontWeight: 700,
                    }}
                  >
                    {value}
                  </div>
                ))}
              </div>

              <div style={{ width: 1, height: 44, backgroundColor: RULE, marginLeft: 26, marginRight: 26 }} />

              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    letterSpacing: '0.18em',
                    textTransform: 'uppercase',
                    color: LABEL,
                  }}
                >
                  {en ? 'Time' : 'Hora'}
                </div>
                <div style={{ fontSize: 23, fontWeight: 600, lineHeight: 1.2, marginTop: 5 }}>{eventTime}</div>
              </div>

              <div style={{ width: 1, height: 44, backgroundColor: RULE, marginLeft: 26, marginRight: 26 }} />

              <div style={{ display: 'flex', flexDirection: 'column', width: 430 }}>
                <div
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    letterSpacing: '0.18em',
                    textTransform: 'uppercase',
                    color: LABEL,
                  }}
                >
                  {en ? 'Location' : 'Local'}
                </div>
                <div
                  style={{
                    fontSize: 17,
                    fontWeight: 500,
                    lineHeight: 1.35,
                    color: 'rgba(255,255,255,0.90)',
                    marginTop: 5,
                  }}
                >
                  {eventLocation}
                </div>
              </div>
            </div>
          </div>

          {/* inscrito + emissao */}
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  color: LABEL,
                }}
              >
                {en ? 'Attendee' : 'Inscrito'}
              </div>
              <div style={{ fontSize: 34, fontWeight: 600, lineHeight: 1.05, marginTop: 6 }}>{attendeeName}</div>
              <div style={{ fontSize: 16, color: 'rgba(255,255,255,0.68)', marginTop: 6 }}>{attendeeEmail}</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', fontSize: 12.5, lineHeight: 1.5, color: 'rgba(255,255,255,0.60)' }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.16em',
                  textTransform: 'uppercase',
                  color: 'rgba(255,255,255,0.85)',
                }}
              >
                {en ? 'Issued on' : 'Emitido a'}
              </div>
              <div>{inscriptionDate}</div>
            </div>
          </div>

          {/* rodape */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              paddingTop: 12,
              borderTop: `1px solid ${RULE}`,
              fontSize: 12.5,
              color: MUTED,
            }}
          >
            <div>
              {en ? 'Registration receipt' : 'Comprovativo de inscrição'}
              {eventTitle ? ` · ${eventTitle}` : ''}
            </div>
            <div>conhecafarmacia.com</div>
          </div>
        </div>
      </div>
    </div>
  )
}
