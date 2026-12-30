'use client'

import { useContext, useState } from 'react'
import Image from 'next/image'
import { LangContext } from '@/lib/contexts'

const KIND_ORDER = ['patrocinador', 'parceiro', 'apoio_institucional']
const KIND_I18N_KEYS = {
  patrocinador: 'evento_detail.organizations_kind_patrocinador',
  parceiro: 'evento_detail.organizations_kind_parceiro',
  apoio_institucional: 'evento_detail.organizations_kind_apoio',
}

const SOCIAL_LABELS = {
  instagramUrl: 'Instagram',
  linkedinUrl: 'LinkedIn',
  facebookUrl: 'Facebook',
}

function SocialIcon({ network }) {
  if (network === 'instagramUrl') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect width="20" height="20" x="2" y="2" rx="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    )
  }
  if (network === 'linkedinUrl') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.36V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45z" />
      </svg>
    )
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.23.2 2.23.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.77l-.44 2.89h-2.33v6.99A10 10 0 0 0 22 12z" />
    </svg>
  )
}

function monogram(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase()
}

function SponsorCard({ org, open, onToggle, t }) {
  const panelId = `sponsor-panel-${org.id}`
  const socials = Object.keys(SOCIAL_LABELS).filter((key) => org[key])

  return (
    <article className={`sponsor-card${open ? ' is-open' : ''}${org.tier && org.tier.position === 10 ? ' sponsor-card--destaque' : ''}`}>
      <button
        type="button"
        className="sponsor-card-main"
        aria-expanded={open ? 'true' : 'false'}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="sponsor-logo-box">
          {org.logoUrl ? (
            <Image src={org.logoUrl} alt="" width={64} height={64} sizes="64px" />
          ) : (
            <span className="sponsor-logo-monogram">{monogram(org.name)}</span>
          )}
        </span>
        <span className="sponsor-card-heading">
          {org.tier && <span className="sponsor-badge">{org.tier.name}</span>}
          <span className="sponsor-name">{org.name}</span>
        </span>
        <span className="sponsor-chevron" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>

      <div className="sponsor-card-panel" id={panelId} hidden={!open}>
        <div className="sponsor-card-panel-inner">
          <div className="sponsor-card-body">
            {org.description && <p>{org.description}</p>}
            <div className="sponsor-actions">
              {org.websiteUrl && (
                <a
                  className="sponsor-btn sponsor-btn--primary"
                  href={org.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t('evento_detail.organizations_visit_site') || 'Visitar site'}
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                    <path d="M15 3h6v6" />
                    <path d="M10 14 21 3" />
                  </svg>
                </a>
              )}
              {socials.length > 0 && (
                <span className="sponsor-socials">
                  {socials.map((key) => (
                    <a
                      key={key}
                      className="sponsor-social"
                      href={org[key]}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${org.name} — ${SOCIAL_LABELS[key]}`}
                      title={SOCIAL_LABELS[key]}
                    >
                      <SocialIcon network={key} />
                    </a>
                  ))}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}

/**
 * Secção pública de organizações de um evento (patrocinadores, parceiros e
 * apoios institucionais). Cards expansivos; o primeiro abre por defeito.
 * Sem página interna própria — só links externos (site + redes sociais).
 */
export default function EventOrganizations({ organizations = [] }) {
  const { t } = useContext(LangContext)
  const [openId, setOpenId] = useState(() => organizations[0]?.id || null)

  if (!organizations || organizations.length === 0) return null

  const byKind = new Map()
  for (const org of organizations) {
    if (!byKind.has(org.kind)) byKind.set(org.kind, [])
    byKind.get(org.kind).push(org)
  }
  const kinds = KIND_ORDER.filter((k) => byKind.has(k))

  return (
    <section className="sponsors-section" id="patrocinadores" aria-labelledby="sponsors-title">
      <div className="container-center">
        <div className="sponsors-head">
          <span className="sponsors-eyebrow">{t('evento_detail.organizations_eyebrow') || 'Parceiros'}</span>
          <h2 className="sponsors-title" id="sponsors-title">
            {t('evento_detail.organizations_title') || 'Patrocinadores e Parceiros'}
          </h2>
          <p className="sponsors-subtitle">
            {t('evento_detail.organizations_subtitle') || 'Organizações que tornam este evento possível. Toque num cartão para ver detalhes e ligações.'}
          </p>
        </div>

        {kinds.map((kind) => {
          const orgs = byKind.get(kind)
          // Agrupar por nível (posição); organizações sem nível ficam no fim
          const groups = []
          const seen = new Map()
          for (const org of orgs) {
            const key = org.tier ? org.tier.id : '__none__'
            if (!seen.has(key)) {
              const entry = { tier: org.tier || null, orgs: [] }
              seen.set(key, entry)
              groups.push(entry)
            }
            seen.get(key).orgs.push(org)
          }

          return (
            <div className="sponsor-kind" key={kind}>
              <h3 className="sponsor-kind-title">{t(KIND_I18N_KEYS[kind]) || kind}</h3>
              {groups.map((group) => (
                <div className="sponsor-tier" key={group.tier ? group.tier.id : `${kind}-none`}>
                  {group.tier && groups.length > 1 && (
                    <div className="sponsor-tier-label">{group.tier.name}</div>
                  )}
                  <div className="sponsor-grid">
                    {group.orgs.map((org) => (
                      <SponsorCard
                        key={org.id}
                        org={org}
                        open={openId === org.id}
                        onToggle={() => setOpenId((current) => (current === org.id ? null : org.id))}
                        t={t}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}
