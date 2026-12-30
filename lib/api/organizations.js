import { createAnonClient } from '@/lib/supabase/server-anon'

export const ORGANIZATION_KINDS = ['patrocinador', 'parceiro', 'apoio_institucional']

const KIND_ORDER = { patrocinador: 0, parceiro: 1, apoio_institucional: 2 }

const KIND_I18N = {
  patrocinador: 'evento_detail.organizations_kind_patrocinador',
  parceiro: 'evento_detail.organizations_kind_parceiro',
  apoio_institucional: 'evento_detail.organizations_kind_apoio',
}

export function organizationKindLabelKey(kind) {
  return KIND_I18N[kind] || kind
}

/**
 * Organizações (patrocinadores, parceiros, apoios institucionais) ligadas a um
 * evento, com o nome do nível já localizado em PT/EN e ordenadas por tipo →
 * posição do nível → nome.
 *
 * Devolve [] quando não há ligações ou em caso de erro (a página do evento
 * continua a renderizar sem a secção).
 *
 * @param {string} eventId
 * @param {'pt'|'en'} lang
 */
export async function getEventOrganizations(eventId, lang = 'pt') {
  if (!eventId) return []
  try {
    const supabase = await createAnonClient()

    const { data: links, error: linksErr } = await supabase
      .from('event_organization_links')
      .select('organization_id, position')
      .eq('event_id', eventId)
    if (linksErr || !links?.length) return []

    const ids = links.map((l) => l.organization_id).filter(Boolean)
    if (!ids.length) return []

    const [{ data: organizations, error: orgErr }, { data: tiers, error: tierErr }] = await Promise.all([
      supabase
        .from('event_organizations')
        .select('id, kind, name, logo_url, description_pt, description_en, website_url, instagram_url, linkedin_url, facebook_url, tier_id')
        .in('id', ids)
        .eq('is_archived', false),
      supabase
        .from('event_organization_tiers')
        .select('id, kind, name_pt, name_en, position'),
    ])

    if (orgErr || !organizations?.length) {
      if (orgErr) console.error('getEventOrganizations organizations error:', orgErr)
      return []
    }
    if (tierErr) console.error('getEventOrganizations tiers error:', tierErr)

    const tierById = new Map((tiers || []).map((t) => [t.id, t]))
    const positionByOrg = new Map(links.map((l) => [l.organization_id, l.position ?? 0]))

    return organizations
      .map((org) => {
        const tier = org.tier_id ? tierById.get(org.tier_id) : null
        return {
          id: org.id,
          kind: org.kind,
          name: org.name,
          logoUrl: org.logo_url || '',
          description: (lang === 'en' ? org.description_en : org.description_pt) || org.description_pt || '',
          websiteUrl: org.website_url || '',
          instagramUrl: org.instagram_url || '',
          linkedinUrl: org.linkedin_url || '',
          facebookUrl: org.facebook_url || '',
          tier: tier
            ? {
                id: tier.id,
                name: (lang === 'en' ? tier.name_en : tier.name_pt) || tier.name_pt,
                position: tier.position ?? 0,
              }
            : null,
          linkPosition: positionByOrg.get(org.id) ?? 0,
        }
      })
      .sort((a, b) => {
        const ka = KIND_ORDER[a.kind] ?? 9
        const kb = KIND_ORDER[b.kind] ?? 9
        if (ka !== kb) return ka - kb
        const ta = a.tier ? a.tier.position : Number.POSITIVE_INFINITY
        const tb = b.tier ? b.tier.position : Number.POSITIVE_INFINITY
        if (ta !== tb) return ta - tb
        if (a.linkPosition !== b.linkPosition) return a.linkPosition - b.linkPosition
        return (a.name || '').localeCompare(b.name || '')
      })
  } catch (err) {
    console.error('getEventOrganizations error:', err)
    return []
  }
}
