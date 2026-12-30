'use server'

import { getAdminSession } from '@/lib/admin-guard'
import { revalidatePath, revalidateTag } from 'next/cache'
import { validateUrl, isValidHttpUrl } from '@/lib/security'

const requireAdmin = getAdminSession
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const KINDS = ['patrocinador', 'parceiro', 'apoio_institucional']

async function logAudit(supabase, user, action, tableName, recordId, newValues = null) {
  try {
    await supabase.from('audit_logs').insert({
      action,
      table_name: tableName,
      record_id: String(recordId),
      user_email: user.email,
      new_values: newValues ? JSON.stringify(newValues) : null,
      created_at: new Date().toISOString(),
    })
  } catch { /* não bloquear por falha de log */ }
}

function cleanUrl(value) {
  if (!value) return null
  const url = String(value).trim()
  if (!url) return null
  if (validateUrl(url) === '#') return null
  return url
}

const ORGANIZATION_URL_FIELDS = [
  ['website_url', 'Website'],
  ['instagram_url', 'Instagram'],
  ['linkedin_url', 'LinkedIn'],
  ['facebook_url', 'Facebook'],
]

/** Devolve uma mensagem de erro se algum link preenchido não for http(s) válido. */
function validateOrganizationLinks(formData) {
  for (const [field, label] of ORGANIZATION_URL_FIELDS) {
    const value = String(formData?.[field] || '').trim()
    if (value && !isValidHttpUrl(value)) {
      return `${label}: use um link válido que comece por http:// ou https://.`
    }
  }
  return null
}

function bumpEventCaches() {
  revalidatePath('/[lang]/admin/organizacoes', 'page')
  revalidatePath('/[lang]/admin/eventos', 'page')
  revalidatePath('/[lang]/(public)/eventos/[slug]', 'page')
  revalidatePath('/[lang]/(public)/events/[slug]', 'page')
  revalidateTag('events', { expire: 0 })
}

// ============================================================
//  Leitura para o admin
// ============================================================

export async function getAllOrganizationsAdmin() {
  const ctx = await requireAdmin()
  if (!ctx) return []
  const { supabase } = ctx
  const [{ data: organizations, error: orgErr }, { data: tiers, error: tierErr }, { data: links }] = await Promise.all([
    supabase
      .from('event_organizations')
      .select('id, kind, name, logo_url, description_pt, description_en, website_url, instagram_url, linkedin_url, facebook_url, tier_id, is_archived, created_at')
      .order('name', { ascending: true }),
    supabase
      .from('event_organization_tiers')
      .select('id, kind, name_pt, name_en, position')
      .order('kind', { ascending: true })
      .order('position', { ascending: true }),
    supabase
      .from('event_organization_links')
      .select('organization_id'),
  ])
  if (orgErr) console.error('getAllOrganizationsAdmin error:', orgErr)
  if (tierErr) console.error('getAllOrganizationsAdmin tiers error:', tierErr)

  const eventCountById = new Map()
  for (const link of links || []) {
    if (!link?.organization_id) continue
    eventCountById.set(link.organization_id, (eventCountById.get(link.organization_id) || 0) + 1)
  }

  const tierById = new Map((tiers || []).map((t) => [t.id, t]))
  return (organizations || []).map((org) => ({
    ...org,
    tier: org.tier_id ? tierById.get(org.tier_id) || null : null,
    events_count: eventCountById.get(org.id) || 0,
  }))
}

export async function getOrganizationTiersAdmin() {
  const ctx = await requireAdmin()
  if (!ctx) return []
  const { supabase } = ctx
  const { data, error } = await supabase
    .from('event_organization_tiers')
    .select('id, kind, name_pt, name_en, position')
    .order('position', { ascending: true })
  if (error) return []
  return data || []
}

export async function getOrganizationByIdForAdmin(id) {
  if (!id || !UUID_REGEX.test(id)) return null
  const ctx = await requireAdmin()
  if (!ctx) return null
  const { supabase } = ctx
  const { data, error } = await supabase
    .from('event_organizations')
    .select('id, kind, name, logo_url, description_pt, description_en, website_url, instagram_url, linkedin_url, facebook_url, tier_id, is_archived')
    .eq('id', id)
    .single()
  if (error) return null
  return data
}

/** Opções para o EventForm (organizações activas + níveis configurados). */
export async function getOrganizationOptions() {
  const ctx = await requireAdmin()
  if (!ctx) return { organizations: [], tiers: [] }
  const { supabase } = ctx
  const [{ data: organizations }, { data: tiers }] = await Promise.all([
    supabase
      .from('event_organizations')
      .select('id, kind, name, tier_id')
      .eq('is_archived', false)
      .order('name', { ascending: true }),
    supabase
      .from('event_organization_tiers')
      .select('id, kind, name_pt, name_en, position')
      .order('position', { ascending: true }),
  ])
  return { organizations: organizations || [], tiers: tiers || [] }
}

// ============================================================
//  CRUD de organizações
// ============================================================

function buildOrganizationPayload(formData) {
  const kind = KINDS.includes(formData.kind) ? formData.kind : 'patrocinador'
  return {
    kind,
    name: (formData.name || '').trim(),
    logo_url: cleanUrl(formData.logo_url),
    description_pt: (formData.description_pt || '').trim() || null,
    description_en: (formData.description_en || '').trim() || null,
    website_url: cleanUrl(formData.website_url),
    instagram_url: cleanUrl(formData.instagram_url),
    linkedin_url: cleanUrl(formData.linkedin_url),
    facebook_url: cleanUrl(formData.facebook_url),
    tier_id: formData.tier_id && UUID_REGEX.test(formData.tier_id) ? formData.tier_id : null,
  }
}

export async function createOrganization(formData) {
  try {
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    const { supabase, user } = ctx

    const payload = buildOrganizationPayload(formData)
    if (!payload.name) return { success: false, error: 'O nome é obrigatório.' }
    const linksError = validateOrganizationLinks(formData)
    if (linksError) return { success: false, error: linksError }

    const { data, error } = await supabase
      .from('event_organizations')
      .insert(payload)
      .select('id')
      .single()
    if (error) return { success: false, error: `Erro ao criar organização: ${error.message}` }

    await logAudit(supabase, user, 'CREATE', 'event_organizations', data.id, { name: payload.name, kind: payload.kind })
    bumpEventCaches()
    return { success: true, id: data.id }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function updateOrganization(id, formData) {
  try {
    if (!id || !UUID_REGEX.test(id)) return { success: false, error: 'ID inválido.' }
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    const { supabase, user } = ctx

    const payload = buildOrganizationPayload(formData)
    if (!payload.name) return { success: false, error: 'O nome é obrigatório.' }
    const linksError = validateOrganizationLinks(formData)
    if (linksError) return { success: false, error: linksError }

    const { error } = await supabase
      .from('event_organizations')
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) return { success: false, error: `Erro ao atualizar organização: ${error.message}` }

    await logAudit(supabase, user, 'UPDATE', 'event_organizations', id, { name: payload.name, kind: payload.kind })
    bumpEventCaches()
    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function duplicateOrganization(id) {
  try {
    if (!id || !UUID_REGEX.test(id)) return { success: false, error: 'ID inválido.' }
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    const { supabase, user } = ctx

    const { data: org, error: readErr } = await supabase
      .from('event_organizations')
      .select('kind, name, logo_url, description_pt, description_en, website_url, instagram_url, linkedin_url, facebook_url, tier_id')
      .eq('id', id)
      .single()
    if (readErr || !org) return { success: false, error: 'Organização não encontrada.' }

    const { data, error } = await supabase
      .from('event_organizations')
      .insert({
        kind: org.kind,
        name: `${org.name} (cópia)`,
        logo_url: org.logo_url,
        description_pt: org.description_pt,
        description_en: org.description_en,
        website_url: org.website_url,
        instagram_url: org.instagram_url,
        linkedin_url: org.linkedin_url,
        facebook_url: org.facebook_url,
        tier_id: org.tier_id,
      })
      .select('id')
      .single()
    if (error) return { success: false, error: `Erro ao duplicar organização: ${error.message}` }

    await logAudit(supabase, user, 'DUPLICATE', 'event_organizations', data.id, {
      source_id: id,
      name: `${org.name} (cópia)`,
    })
    bumpEventCaches()
    return { success: true, id: data.id }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

const KIND_ALIASES = {
  patrocinador: 'patrocinador',
  patrocinadores: 'patrocinador',
  patrocinadora: 'patrocinador',
  sponsors: 'patrocinador',
  sponsor: 'patrocinador',
  parceiro: 'parceiro',
  parceiros: 'parceiro',
  parceira: 'parceiro',
  partners: 'parceiro',
  partner: 'parceiro',
  apoio_institucional: 'apoio_institucional',
  'apoio institucional': 'apoio_institucional',
  apoios_institucionais: 'apoio_institucional',
  'apoios institucionais': 'apoio_institucional',
  apoio: 'apoio_institucional',
  'institutional support': 'apoio_institucional',
}

function normalizeKind(value) {
  const key = String(value || '').trim().toLowerCase()
  return KIND_ALIASES[key] || null
}

/**
 * Importação em massa a partir de linhas CSV já lidas no browser.
 * Espera objectos com as colunas exportadas por OrganizacoesAdminPage.
 */
export async function importOrganizationsCsv(rows) {
  try {
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    const { supabase, user } = ctx

    if (!Array.isArray(rows) || rows.length === 0) {
      return { success: false, error: 'O ficheiro CSV está vazio.' }
    }
    if (rows.length > 2000) {
      return { success: false, error: 'O ficheiro tem demasiadas linhas (máximo 2000).' }
    }

    const { data: tiers } = await supabase
      .from('event_organization_tiers')
      .select('id, kind, name_pt, name_en')

    const findTier = (kind, name) => {
      const key = String(name || '').trim().toLowerCase()
      if (!key) return null
      const match = (tiers || []).find((tier) =>
        tier.kind === kind &&
        ((tier.name_pt || '').trim().toLowerCase() === key ||
          (tier.name_en || '').trim().toLowerCase() === key)
      )
      return match ? match.id : null
    }

    const payloads = []
    let skipped = 0
    for (const row of rows) {
      const name = String(row.name || row.nome || '').trim()
      const kind = normalizeKind(row.kind || row.tipo)
      if (!name || !kind) {
        skipped += 1
        continue
      }
      const urlOrNull = (value) => {
        const url = String(value || '').trim()
        return url && isValidHttpUrl(url) ? url : null
      }
      payloads.push({
        kind,
        name,
        logo_url: urlOrNull(row.logo_url),
        description_pt: String(row.description_pt || '').trim() || null,
        description_en: String(row.description_en || '').trim() || null,
        website_url: urlOrNull(row.website_url),
        instagram_url: urlOrNull(row.instagram_url),
        linkedin_url: urlOrNull(row.linkedin_url),
        facebook_url: urlOrNull(row.facebook_url),
        tier_id: findTier(kind, row.tier || row.nivel),
      })
    }

    if (payloads.length === 0) {
      return { success: false, error: 'Nenhuma linha válida encontrada. Verifique as colunas name e kind.' }
    }

    const { data, error } = await supabase
      .from('event_organizations')
      .insert(payloads)
      .select('id')
    if (error) return { success: false, error: `Erro ao importar organizações: ${error.message}` }

    await logAudit(supabase, user, 'IMPORT', 'event_organizations', 'csv', {
      imported: payloads.length,
      skipped,
    })
    bumpEventCaches()
    return { success: true, imported: payloads.length, skipped, ids: (data || []).map((r) => r.id) }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function archiveOrganization(id) {
  try {
    if (!id || !UUID_REGEX.test(id)) return { success: false, error: 'ID inválido.' }
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    const { supabase, user } = ctx

    const { error } = await supabase
      .from('event_organizations')
      .update({ is_archived: true, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) return { success: false, error: `Erro ao arquivar organização: ${error.message}` }

    await logAudit(supabase, user, 'ARCHIVE', 'event_organizations', id)
    bumpEventCaches()
    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function restoreOrganization(id) {
  try {
    if (!id || !UUID_REGEX.test(id)) return { success: false, error: 'ID inválido.' }
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    if (ctx.role !== 'superadmin') return { success: false, error: 'Apenas superadmin pode restaurar.' }
    const { supabase, user } = ctx

    const { error } = await supabase
      .from('event_organizations')
      .update({ is_archived: false, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) return { success: false, error: `Erro ao restaurar organização: ${error.message}` }

    await logAudit(supabase, user, 'RESTORE', 'event_organizations', id)
    bumpEventCaches()
    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function deleteOrganization(id) {
  try {
    if (!id || !UUID_REGEX.test(id)) return { success: false, error: 'ID inválido.' }
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    if (ctx.role !== 'superadmin') return { success: false, error: 'Apenas superadmin pode eliminar.' }
    const { supabase, user } = ctx

    const { error } = await supabase
      .from('event_organizations')
      .delete()
      .eq('id', id)
    if (error) return { success: false, error: `Erro ao eliminar organização: ${error.message}` }

    await logAudit(supabase, user, 'DELETE', 'event_organizations', id)
    bumpEventCaches()
    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

// ============================================================
//  Níveis (configuráveis por tipo)
// ============================================================

export async function saveOrganizationTier(formData) {
  try {
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    const { supabase, user } = ctx

    const kind = KINDS.includes(formData.kind) ? formData.kind : null
    const namePt = (formData.name_pt || '').trim()
    if (!kind) return { success: false, error: 'Tipo inválido.' }
    if (!namePt) return { success: false, error: 'O nome do nível é obrigatório.' }

    const payload = {
      kind,
      name_pt: namePt,
      name_en: (formData.name_en || namePt).trim(),
      position: Number.isFinite(Number(formData.position)) ? Number(formData.position) : 0,
    }

    if (formData.id && UUID_REGEX.test(formData.id)) {
      const { error } = await supabase
        .from('event_organization_tiers')
        .update(payload)
        .eq('id', formData.id)
      if (error) return { success: false, error: `Erro ao atualizar nível: ${error.message}` }
      await logAudit(supabase, user, 'UPDATE', 'event_organization_tiers', formData.id, payload)
    } else {
      const { data, error } = await supabase
        .from('event_organization_tiers')
        .insert(payload)
        .select('id')
        .single()
      if (error) {
        if (error.code === '23505') return { success: false, error: 'Já existe um nível com esse nome para este tipo.' }
        return { success: false, error: `Erro ao criar nível: ${error.message}` }
      }
      await logAudit(supabase, user, 'CREATE', 'event_organization_tiers', data.id, payload)
    }
    bumpEventCaches()
    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function reorderOrganizationTier(id, direction) {
  try {
    if (!id || !UUID_REGEX.test(id)) return { success: false, error: 'ID inválido.' }
    if (direction !== 'up' && direction !== 'down') {
      return { success: false, error: 'Direção inválida.' }
    }
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    const { supabase, user } = ctx

    const { data: target, error: targetErr } = await supabase
      .from('event_organization_tiers')
      .select('id, kind')
      .eq('id', id)
      .single()
    if (targetErr || !target) return { success: false, error: 'Nível não encontrado.' }

    const { data: tiers, error } = await supabase
      .from('event_organization_tiers')
      .select('id, position')
      .eq('kind', target.kind)
      .order('position', { ascending: true })
      .order('name_pt', { ascending: true })
    if (error) return { success: false, error: `Erro ao reordenar níveis: ${error.message}` }

    const list = [...(tiers || [])]
    const index = list.findIndex((tier) => tier.id === id)
    const swapIndex = direction === 'up' ? index - 1 : index + 1
    if (index < 0 || swapIndex < 0 || swapIndex >= list.length) return { success: true }

    const tmp = list[index]
    list[index] = list[swapIndex]
    list[swapIndex] = tmp

    // Regravar posições espaçadas (10, 20, …) para a ordem ficar estável.
    const updates = await Promise.all(
      list.map((tier, i) =>
        supabase
          .from('event_organization_tiers')
          .update({ position: (i + 1) * 10 })
          .eq('id', tier.id)
      )
    )
    const failed = updates.find((result) => result.error)
    if (failed) return { success: false, error: `Erro ao reordenar níveis: ${failed.error.message}` }

    await logAudit(supabase, user, 'UPDATE', 'event_organization_tiers', id, {
      reordered_kind: target.kind,
      order: list.map((tier) => tier.id),
    })
    bumpEventCaches()
    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function deleteOrganizationTier(id) {
  try {
    if (!id || !UUID_REGEX.test(id)) return { success: false, error: 'ID inválido.' }
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    const { supabase, user } = ctx
    const { error } = await supabase
      .from('event_organization_tiers')
      .delete()
      .eq('id', id)
    if (error) return { success: false, error: `Erro ao remover nível: ${error.message}` }
    await logAudit(supabase, user, 'DELETE', 'event_organization_tiers', id)
    bumpEventCaches()
    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}
