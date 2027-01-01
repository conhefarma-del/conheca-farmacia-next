'use server'

// Comparador de medicamentos — ações (Fase 1: dados curados + admin).
// Público: leitores em cache (tag 'comparador', 3600s).
// Admin: getAdminSession; aprovação de célula com requires_second_review
// exige utilizador diferente de quem a criou.

import { headers } from 'next/headers'
import { getAdminSession } from '@/lib/admin-guard'
import { createAnonClient } from '@/lib/supabase/server-anon'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseCsv, buildCsv } from '@/lib/csv'
import { EXTERNAL_SOURCES, fetchExternalIdsForSource } from '@/lib/comparador/external-ids'
import { unstable_cache, revalidatePath, updateTag } from 'next/cache'
import { z } from 'zod'

const URL_HTTPS = z.string().refine(
  (u) => !u || /^https:\/\//i.test(u),
  'URL deve começar por https://'
)

const DATE_OR_EMPTY = z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/, 'Data deve ser AAAA-MM-DD ou vazia')

const SLUG = z.string().min(1).regex(/^[a-z0-9-]+$/, 'Slug inválido (apenas letras minúsculas, números e hífens)')

const groupSchema = z.object({
  slug: SLUG,
  name_pt: z.string().min(1, 'Nome (PT) é obrigatório'),
  name_en: z.string().min(1, 'Name (EN) is required'),
  kind: z.enum(['bacteria', 'chronic', 'class']).default('bacteria'),
  scope_class: z.string().optional().default(''),
  sort_order: z.number().int().optional().default(0),
  status: z.enum(['draft', 'published']).default('draft'),
})

const targetSchema = z.object({
  group_id: z.string().uuid('Grupo inválido'),
  slug: SLUG,
  name_pt: z.string().min(1, 'Nome (PT) é obrigatório'),
  name_en: z.string().min(1, 'Name (EN) is required'),
  note_pt: z.string().optional().default(''),
  note_en: z.string().optional().default(''),
  sort_order: z.number().int().optional().default(0),
  requires_second_review: z.boolean().optional().default(true),
  status: z.enum(['draft', 'published']).default('draft'),
})

const sourceSchema = z.object({
  slug: SLUG,
  name: z.string().min(1, 'Nome da fonte é obrigatório'),
  source_type: z
    .enum(['label', 'smpc', 'breakpoint', 'guideline', 'review', 'armac', 'other'])
    .default('other'),
  url: URL_HTTPS.optional().default(''),
  jurisdiction: z.string().optional().default(''),
  source_date: DATE_OR_EMPTY.optional().default(''),
  accessed_at: DATE_OR_EMPTY.optional().default(''),
  snapshot: z.string().optional().default(''),
  snapshot_hash: z.string().optional().default(''),
  is_public: z.boolean().optional().default(true),
  status: z.enum(['draft', 'published']).default('draft'),
})

const coverageSchema = z.object({
  target_id: z.string().uuid('Alvo inválido'),
  drug_id: z.string().uuid('Fármaco inválido'),
  level: z.enum(['recommended', 'active', 'variable', 'ineffective']),
  note_pt: z.string().optional().default(''),
  note_en: z.string().optional().default(''),
  source_id: z.string().uuid('Fonte obrigatória'),
  source_locator: z.string().optional().default(''),
  off_label: z.boolean().optional().default(false),
})

function firstIssue(parsed) {
  return parsed.error.issues[0]?.message || 'Dados inválidos'
}

function cleanDates(payload) {
  const out = { ...payload }
  if ('source_date' in out) out.source_date = out.source_date || null
  if ('accessed_at' in out) out.accessed_at = out.accessed_at || null
  return out
}

async function ctxAdmin() {
  const ctx = await getAdminSession()
  return ctx || null
}

function invalid(parsed) {
  return { success: false, error: firstIssue(parsed) }
}


function friendlyDbError(error) {
  if (!error) return 'Erro desconhecido.'
  if (error.code === '23505') return 'Já existe um registo com esse slug/nome.'
  if (error.code === '23503') return 'Registo ligado a outro que não pode ser removido.'
  return error.message || 'Erro ao guardar.'
}

function revalidateComparador() {
  updateTag('comparador')
  revalidatePath('/[lang]/comparar')
  revalidatePath('/[lang]/compare')
  revalidatePath('/[lang]/admin/comparador')
}

async function logHistory(supabase, coverageId, action, before, after, userId, reason = '') {
  try {
    await supabase.from('comparison_coverage_history').insert({
      coverage_id: coverageId,
      action,
      before: before || null,
      after: after || null,
      reason: reason || '',
      changed_by: userId || null,
    })
  } catch {
    // histórico não bloqueia a operação
  }
}

function addYear(date) {
  const d = new Date(date)
  d.setFullYear(d.getFullYear() + 1)
  return d.toISOString()
}

// ============================================================
//  Público (cache 3600s, tag 'comparador')
// ============================================================

const getCatalogCached = unstable_cache(
  async (lang = 'pt') => {
    const supabase = await createAnonClient()
    const [groupsRes, targetsRes] = await Promise.all([
      supabase
        .from('comparison_groups')
        .select('id, slug, name_pt, name_en, kind, sort_order')
        .eq('status', 'published')
        .eq('is_archived', false)
        .order('sort_order', { ascending: true }),
      supabase
        .from('comparison_targets')
        .select('id, group_id, slug, name_pt, name_en, note_pt, note_en, sort_order, requires_second_review')
        .eq('status', 'published')
        .eq('is_archived', false)
        .order('sort_order', { ascending: true }),
    ])
    if (groupsRes.error) return { groups: [], targets: [] }
    const pick = (row, prefix) => (lang === 'en' ? row[`${prefix}_en`] || row[`${prefix}_pt`] : row[`${prefix}_pt`])
    const groups = (groupsRes.data || []).map((g) => ({
      id: g.id,
      slug: g.slug,
      name: pick(g, 'name'),
      kind: g.kind,
    }))
    const targets = (targetsRes.data || []).map((t) => ({
      id: t.id,
      groupId: t.group_id,
      slug: t.slug,
      name: pick(t, 'name'),
      note: pick(t, 'note') || '',
      sortOrder: t.sort_order || 0,
    }))
    return { groups, targets }
  },
  ['api', 'comparador', 'catalog'],
  { revalidate: 3600, tags: ['comparador'] }
)

export async function getPublicComparisonCatalog(lang = 'pt') {
  return getCatalogCached(lang)
}

const getCellsCached = unstable_cache(
  async (lang = 'pt') => {
    const supabase = await createAnonClient()
    // Paginação: o PostgREST devolve no máximo 1000 linhas por pedido.
    const PAGE = 1000
    let data = []
    for (let from = 0; ; from += PAGE) {
      const { data: page, error } = await supabase
        .from('comparison_coverage')
        .select(
          'id, target_id, drug_id, level, note_pt, note_en, off_label, source_locator, reviewed_at, next_review_at, ' +
            'source:comparison_sources(id, name, url, source_type, jurisdiction, source_date, is_public)'
        )
        .eq('status', 'published')
        .eq('is_archived', false)
        .order('id', { ascending: true })
        .range(from, from + PAGE - 1)
      if (error) return []
      data = data.concat(page || [])
      if (!page || page.length < PAGE) break
    }
    const pick = (row, prefix) => (lang === 'en' ? row[`${prefix}_en`] || row[`${prefix}_pt`] : row[`${prefix}_pt`])
    return data.map((c) => ({
      id: c.id,
      targetId: c.target_id,
      drugId: c.drug_id,
      level: c.level,
      note: pick(c, 'note') || '',
      offLabel: Boolean(c.off_label),
      sourceLocator: c.source_locator || '',
      reviewedAt: c.reviewed_at || null,
      source: c.source
        ? {
            id: c.source.id,
            name: c.source.name,
            url: c.source.url || '',
            sourceType: c.source.source_type,
            jurisdiction: c.source.jurisdiction || '',
            sourceDate: c.source.source_date || null,
          }
        : null,
    }))
  },
  ['api', 'comparador', 'cells'],
  { revalidate: 3600, tags: ['comparador'] }
)

export async function getPublicComparisonCells(lang = 'pt') {
  return getCellsCached(lang)
}

// Público: dados editoriais que já existem noutras tabelas (perfil, farmacologia,
// doenças, gestação, alimentos e interações fármaco–fármaco). Não são copiados
// para o comparador; são lidos apenas para os fármacos com células publicadas.
const getDrugDetailsCached = unstable_cache(
  async (drugIdsKey = '', lang = 'pt') => {
    const ids = drugIdsKey.split(',').filter(Boolean)
    if (ids.length === 0) return {}
    const supabase = await createAnonClient()
    const pick = (row, prefix) =>
      lang === 'en' ? row[`${prefix}_en`] || row[`${prefix}_pt`] : row[`${prefix}_pt`]

    const [profilesRes, pharmacologyRes, diseasesRes, pregnancyRes, foodRes, interactionsRes] =
      await Promise.all([
        supabase
          .from('drug_profiles')
          .select(
            'drug_id, overview_public_pt, overview_public_en, overview_pro_pt, overview_pro_en, ' +
              'indications_pt, indications_en, side_effects_pt, side_effects_en, ' +
              'precautions_pt, precautions_en, source_pt, source_en'
          )
          .in('drug_id', ids)
          .eq('status', 'published')
          .eq('is_archived', false),
        supabase
          .from('drug_pharmacology')
          .select(
            'drug_id, pharmacodynamics_pt, pharmacodynamics_en, mechanism_pt, mechanism_en, ' +
              'metabolism_pt, metabolism_en, absorption_pt, absorption_en, ' +
              'half_life_pt, half_life_en, source_pt, source_en'
          )
          .in('drug_id', ids)
          .eq('status', 'published')
          .eq('is_archived', false),
        supabase
          .from('drug_disease_interactions')
          .select(
            'id, drug_id, condition_pt, condition_en, interaction_type, severity, ' +
              'reason_pt, reason_en, advice_pt, advice_en, source_pt, source_en, sort_order'
          )
          .in('drug_id', ids)
          .eq('status', 'published')
          .eq('is_archived', false)
          .order('sort_order', { ascending: true }),
        supabase
          .from('drug_pregnancy_info')
          .select(
            'drug_id, pregnancy_category, risk_pt, risk_en, trimester_pt, trimester_en, ' +
              'lactation_pt, lactation_en, contraception_pt, contraception_en, source_pt, source_en'
          )
          .in('drug_id', ids)
          .eq('status', 'published')
          .eq('is_archived', false),
        supabase
          .from('drug_food_interactions')
          .select(
            'id, drug_id, entity_pt, entity_en, severity, mechanism_pt, mechanism_en, ' +
              'advice_pt, advice_en, source_pt, source_en, sort_order'
          )
          .in('drug_id', ids)
          .eq('status', 'published')
          .eq('is_archived', false)
          .order('sort_order', { ascending: true }),
        supabase
          .from('drug_interactions')
          .select(
            'id, drug_a_id, drug_b_id, severity, summary_pt, summary_en, ' +
              'management_pt, management_en, monitoring_pt, monitoring_en, ' +
              'red_flags_pt, red_flags_en, source_pt, source_en'
          )
          .or(`drug_a_id.in.(${ids.join(',')}),drug_b_id.in.(${ids.join(',')})`)
          .eq('status', 'published')
          .eq('is_archived', false),
      ])

    const profiles = profilesRes.error ? [] : profilesRes.data || []
    const pharmacology = pharmacologyRes.error ? [] : pharmacologyRes.data || []
    const diseases = diseasesRes.error ? [] : diseasesRes.data || []
    const pregnancy = pregnancyRes.error ? [] : pregnancyRes.data || []
    const food = foodRes.error ? [] : foodRes.data || []
    const pairs = interactionsRes.error ? [] : interactionsRes.data || []

    const involvedIds = [...new Set(pairs.flatMap((p) => [p.drug_a_id, p.drug_b_id]))]
    let drugNames = new Map()
    let drugSlugs = new Map()
    if (involvedIds.length > 0) {
      const { data: nameRows } = await supabase
        .from('drugs')
        .select('id, name_pt, name_en, slug')
        .in('id', involvedIds)
        .eq('status', 'published')
        .eq('is_archived', false)
      drugNames = new Map(
        (nameRows || []).map((d) => [d.id, pick(d, 'name')])
      )
      drugSlugs = new Map((nameRows || []).map((d) => [d.id, d.slug || '']))
    }

    const profileByDrug = new Map(profiles.map((p) => [p.drug_id, p]))
    const pharmByDrug = new Map(pharmacology.map((p) => [p.drug_id, p]))
    const pregByDrug = new Map(pregnancy.map((p) => [p.drug_id, p]))

    const out = {}
    for (const id of ids) {
      const p = profileByDrug.get(id)
      const ph = pharmByDrug.get(id)
      const pr = pregByDrug.get(id)
      out[id] = {
        profile: p
          ? {
              overview: pick(p, 'overview_public') || pick(p, 'overview_pro'),
              indications: pick(p, 'indications'),
              sideEffects: pick(p, 'side_effects'),
              precautions: pick(p, 'precautions'),
              source: pick(p, 'source'),
            }
          : null,
        pharmacology: ph
          ? {
              mechanism: pick(ph, 'mechanism'),
              pharmacodynamics: pick(ph, 'pharmacodynamics'),
              metabolism: pick(ph, 'metabolism'),
              absorption: pick(ph, 'absorption'),
              halfLife: pick(ph, 'half_life'),
              source: pick(ph, 'source'),
            }
          : null,
        diseases: diseases
          .filter((d) => d.drug_id === id)
          .map((d) => ({
            id: d.id,
            condition: pick(d, 'condition'),
            interactionType: d.interaction_type,
            severity: d.severity,
            reason: pick(d, 'reason'),
            advice: pick(d, 'advice'),
            source: pick(d, 'source'),
          })),
        pregnancy: pr
          ? {
              pregnancyCategory: pr.pregnancy_category,
              risk: pick(pr, 'risk'),
              trimester: pick(pr, 'trimester'),
              lactation: pick(pr, 'lactation'),
              contraception: pick(pr, 'contraception'),
              source: pick(pr, 'source'),
            }
          : null,
        food: food
          .filter((f) => f.drug_id === id)
          .map((f) => ({
            id: f.id,
            entity: pick(f, 'entity'),
            severity: f.severity,
            mechanism: pick(f, 'mechanism'),
            advice: pick(f, 'advice'),
            source: pick(f, 'source'),
          })),
        interactions: pairs
          .filter((pair) => pair.drug_a_id === id || pair.drug_b_id === id)
          .map((pair) => {
            const isA = pair.drug_a_id === id
            const partnerId = isA ? pair.drug_b_id : pair.drug_a_id
            return {
              id: pair.id,
              partnerId,
              partnerName: drugNames.get(partnerId) || '',
              partnerSlug: drugSlugs.get(partnerId) || '',
              severity: pair.severity,
              summary: pick(pair, 'summary'),
              management: pick(pair, 'management'),
              monitoring: pick(pair, 'monitoring'),
              redFlags: pick(pair, 'red_flags'),
              source: pick(pair, 'source'),
            }
          }),
      }
    }
    return out
  },
  ['api', 'comparador', 'drug-details'],
  { revalidate: 3600, tags: ['comparador', 'interacoes'] }
)

export async function getPublicComparisonDrugDetails(drugIds = [], lang = 'pt') {
  const key = [...new Set(drugIds)].filter(Boolean).sort().join(',')
  return getDrugDetailsCached(key, lang)
}

// Público: «comunicar erro» numa célula publicada → item user_report na fila.
// Rate limit DB-backed (check_rate_limit/log_auth_attempt, attempt='comparador_report'),
// 10 pedidos/5min/IP. Escrita via service role (a fila não tem anon_write).
const REPORT_MAX = 10
const REPORT_WINDOW_SECONDS = 300

async function isReportRateLimited(ip) {
  try {
    const admin = createAdminClient()
    const { data, error } = await admin.rpc('check_rate_limit', {
      p_ip: ip,
      p_email_hash: null,
      p_attempt_type: 'comparador_report',
      p_max_attempts: REPORT_MAX,
      p_window_seconds: REPORT_WINDOW_SECONDS,
    })
    if (error) throw error
    await admin.rpc('log_auth_attempt', {
      p_ip: ip,
      p_email_hash: null,
      p_attempt_type: 'comparador_report',
      p_success: true,
      p_user_id: null,
    })
    return data === true
  } catch {
    return false // falha aberta — não bloquear por erro de RPC
  }
}

export async function reportCoverageError({ coverageId, message, lang } = {}) {
  const parsed = z
    .object({
      coverageId: z.string().uuid(),
      message: z.string().trim().min(3, 'short').max(1000, 'long'),
      lang: z.enum(['pt', 'en']).optional().default('pt'),
    })
    .safeParse({ coverageId, message, lang })
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message
    return { success: false, code: msg === 'short' || msg === 'long' ? msg : 'invalid' }
  }

  const headersList = await headers()
  const ip = headersList.get('x-forwarded-for')?.split(',')[0]?.trim() || null
  if (await isReportRateLimited(ip)) {
    return { success: false, code: 'rate_limited' }
  }

  try {
    const admin = createAdminClient()
    const { data: cell } = await admin
      .from('comparison_coverage')
      .select('id')
      .eq('id', parsed.data.coverageId)
      .eq('status', 'published')
      .eq('is_archived', false)
      .maybeSingle()
    if (!cell) return { success: false, code: 'invalid' }

    const details = JSON.stringify({
      lang: parsed.data.lang,
      message: parsed.data.message.slice(0, 1000),
    })
    const { error } = await admin.from('comparison_review_queue').insert({
      coverage_id: cell.id,
      kind: 'user_report',
      details,
      status: 'open',
    })
    if (error) return { success: false, code: 'failed' }
    return { success: true }
  } catch {
    return { success: false, code: 'failed' }
  }
}

// ============================================================
//  Admin — leitura agregada
// ============================================================

export async function getComparisonAdminData() {
  const ctx = await ctxAdmin()
  if (!ctx) {
    return { groups: [], targets: [], sources: [], coverage: [], queue: [], drugs: [], externalIds: [], userId: null, role: null }
  }
  const [groupsRes, targetsRes, sourcesRes, coverageRes, queueRes, drugsRes, externalIdsRes] = await Promise.all([
    ctx.supabase.from('comparison_groups').select('*').order('sort_order', { ascending: true }),
    ctx.supabase.from('comparison_targets').select('*').order('sort_order', { ascending: true }),
    ctx.supabase.from('comparison_sources').select('*').order('name', { ascending: true }),
    ctx.supabase
      .from('comparison_coverage')
      .select(
        '*, ' +
          'target:comparison_targets(id, name_pt, name_en, group_id, requires_second_review), ' +
          'drug:drugs(id, slug, name_pt, name_en, class_pt, class_en), ' +
          'source:comparison_sources(id, name)'
      )
      .order('updated_at', { ascending: false }),
    ctx.supabase.from('comparison_review_queue').select('*').order('created_at', { ascending: false }),
    ctx.supabase
      .from('drugs')
      .select('id, slug, name_pt, name_en, class_pt, class_en, status, is_archived')
      .order('name_pt', { ascending: true }),
    ctx.supabase
      .from('comparison_drug_external_ids')
      .select('id, drug_id, source, external_id, url, meta, fetched_at, last_hash, updated_at')
      .order('updated_at', { ascending: false }),
  ])

  return {
    groups: groupsRes.data || [],
    targets: targetsRes.data || [],
    sources: sourcesRes.data || [],
    coverage: (coverageRes.data || []).map((c) => ({
      ...c,
      drugName: c.drug?.name_pt || '—',
      drugClass: c.drug?.class_pt || '',
      drugSlug: c.drug?.slug || null,
      targetName: c.target?.name_pt || '—',
      targetGroupId: c.target?.group_id || null,
      requiresSecondReview: Boolean(c.target?.requires_second_review),
      sourceName: c.source?.name || '',
    })),
    queue: queueRes.data || [],
    drugs: drugsRes.data || [],
    externalIds: externalIdsRes.error ? [] : externalIdsRes.data || [],
    userId: ctx.user.id,
    role: ctx.role,
  }
}

// ============================================================
//  Admin — Grupos
// ============================================================

export async function createComparisonGroup(data) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const parsed = groupSchema.safeParse(data)
  if (!parsed.success) return invalid(parsed)
  const { error } = await ctx.supabase.from('comparison_groups').insert(parsed.data)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

export async function updateComparisonGroup(id, data) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const parsed = groupSchema.partial().safeParse(data)
  if (!parsed.success) return invalid(parsed)
  const { error } = await ctx.supabase.from('comparison_groups').update(parsed.data).eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

export async function archiveComparisonGroup(id) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const { error } = await ctx.supabase
    .from('comparison_groups')
    .update({ is_archived: true, archived_at: new Date().toISOString(), archived_by: ctx.user.id })
    .eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

export async function restoreComparisonGroup(id) {
  const ctx = await ctxAdmin()
  if (!ctx || ctx.role !== 'superadmin') return { success: false, error: 'Apenas superadmin' }
  const { error } = await ctx.supabase
    .from('comparison_groups')
    .update({ is_archived: false, archived_at: null, archived_by: null })
    .eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

export async function deleteComparisonGroup(id) {
  const ctx = await ctxAdmin()
  if (!ctx || ctx.role !== 'superadmin') return { success: false, error: 'Apenas superadmin' }
  const { error } = await ctx.supabase.from('comparison_groups').delete().eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

// ============================================================
//  Admin — Alvos
// ============================================================

export async function createComparisonTarget(data) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const parsed = targetSchema.safeParse(data)
  if (!parsed.success) return invalid(parsed)
  const { error } = await ctx.supabase.from('comparison_targets').insert(parsed.data)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

export async function updateComparisonTarget(id, data) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const parsed = targetSchema.partial().safeParse(data)
  if (!parsed.success) return invalid(parsed)
  const { error } = await ctx.supabase.from('comparison_targets').update(parsed.data).eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

export async function archiveComparisonTarget(id) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const { error } = await ctx.supabase
    .from('comparison_targets')
    .update({ is_archived: true, archived_at: new Date().toISOString(), archived_by: ctx.user.id })
    .eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

export async function restoreComparisonTarget(id) {
  const ctx = await ctxAdmin()
  if (!ctx || ctx.role !== 'superadmin') return { success: false, error: 'Apenas superadmin' }
  const { error } = await ctx.supabase
    .from('comparison_targets')
    .update({ is_archived: false, archived_at: null, archived_by: null })
    .eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

export async function deleteComparisonTarget(id) {
  const ctx = await ctxAdmin()
  if (!ctx || ctx.role !== 'superadmin') return { success: false, error: 'Apenas superadmin' }
  const { error } = await ctx.supabase.from('comparison_targets').delete().eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

// ============================================================
//  Admin — Fontes
// ============================================================

export async function createComparisonSource(data) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const parsed = sourceSchema.safeParse(data)
  if (!parsed.success) return invalid(parsed)
  const { error } = await ctx.supabase.from('comparison_sources').insert(cleanDates(parsed.data))
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

export async function updateComparisonSource(id, data) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const parsed = sourceSchema.partial().safeParse(data)
  if (!parsed.success) return invalid(parsed)
  const { error } = await ctx.supabase.from('comparison_sources').update(cleanDates(parsed.data)).eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

export async function archiveComparisonSource(id) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const { error } = await ctx.supabase
    .from('comparison_sources')
    .update({ is_archived: true, archived_at: new Date().toISOString(), archived_by: ctx.user.id })
    .eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

export async function restoreComparisonSource(id) {
  const ctx = await ctxAdmin()
  if (!ctx || ctx.role !== 'superadmin') return { success: false, error: 'Apenas superadmin' }
  const { error } = await ctx.supabase
    .from('comparison_sources')
    .update({ is_archived: false, archived_at: null, archived_by: null })
    .eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

export async function deleteComparisonSource(id) {
  const ctx = await ctxAdmin()
  if (!ctx || ctx.role !== 'superadmin') return { success: false, error: 'Apenas superadmin' }
  const { error } = await ctx.supabase.from('comparison_sources').delete().eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

// ============================================================
//  Admin — Cobertura (células)
// ============================================================

export async function upsertCoverageDraft(data) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const parsed = coverageSchema.safeParse(data)
  if (!parsed.success) return invalid(parsed)
  const p = parsed.data

  const { data: source } = await ctx.supabase
    .from('comparison_sources')
    .select('id, is_archived')
    .eq('id', p.source_id)
    .maybeSingle()
  if (!source || source.is_archived) return { success: false, error: 'Fonte inválida ou arquivada.' }

  const { data: existing } = await ctx.supabase
    .from('comparison_coverage')
    .select('*')
    .eq('target_id', p.target_id)
    .eq('drug_id', p.drug_id)
    .maybeSingle()

  const payload = {
    target_id: p.target_id,
    drug_id: p.drug_id,
    level: p.level,
    note_pt: p.note_pt.trim(),
    note_en: p.note_en.trim(),
    source_id: p.source_id,
    source_locator: p.source_locator.trim(),
    off_label: p.off_label,
    status: 'draft',
    reviewed_by: null,
    reviewed_at: null,
    next_review_at: null,
  }

  if (existing) {
    const { data: updated, error } = await ctx.supabase
      .from('comparison_coverage')
      .update({ ...payload, is_archived: false, archived_at: null, archived_by: null })
      .eq('id', existing.id)
      .select('*')
      .single()
    if (error) return { success: false, error: friendlyDbError(error) }
    await logHistory(ctx.supabase, existing.id, 'updated', existing, updated, ctx.user.id)
    revalidateComparador()
    return { success: true, id: existing.id }
  }

  const { data: inserted, error } = await ctx.supabase
    .from('comparison_coverage')
    .insert({ ...payload, created_by: ctx.user.id })
    .select('*')
    .single()
  if (error) return { success: false, error: friendlyDbError(error) }
  await logHistory(ctx.supabase, inserted.id, 'created', null, inserted, ctx.user.id)
  revalidateComparador()
  return { success: true, id: inserted.id }
}

export async function submitCoverageForReview(id) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const { data: row } = await ctx.supabase.from('comparison_coverage').select('*').eq('id', id).maybeSingle()
  if (!row) return { success: false, error: 'Célula não encontrada.' }
  if (row.is_archived) return { success: false, error: 'Célula arquivada.' }
  if (!row.note_pt?.trim() || !row.note_en?.trim()) {
    return { success: false, error: 'Notas em PT e EN são obrigatórias para enviar para revisão.' }
  }
  if (!row.source_id) return { success: false, error: 'Fonte obrigatória.' }
  const { data: updated, error } = await ctx.supabase
    .from('comparison_coverage')
    .update({ status: 'in_review', reviewed_by: null, reviewed_at: null })
    .eq('id', id)
    .select('*')
    .single()
  if (error) return { success: false, error: friendlyDbError(error) }
  await logHistory(ctx.supabase, id, 'submitted', row, updated, ctx.user.id)
  revalidateComparador()
  return { success: true }
}

export async function approveCoverage(id) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const { data: row } = await ctx.supabase
    .from('comparison_coverage')
    .select('*, target:comparison_targets(requires_second_review)')
    .eq('id', id)
    .maybeSingle()
  if (!row) return { success: false, error: 'Célula não encontrada.' }
  if (row.is_archived) return { success: false, error: 'Célula arquivada.' }
  if (row.status !== 'in_review') return { success: false, error: 'Só células em revisão podem ser aprovadas.' }
  if (row.target?.requires_second_review && row.created_by === ctx.user.id) {
    return {
      success: false,
      error: 'Esta célula exige revisão por outra pessoa (o autor não pode aprovar).',
    }
  }
  if (!row.note_pt?.trim() || !row.note_en?.trim()) {
    return { success: false, error: 'Notas em PT e EN são obrigatórias para publicar.' }
  }
  if (!row.source_id) return { success: false, error: 'Fonte obrigatória.' }

  const now = new Date().toISOString()
  const { data: updated, error } = await ctx.supabase
    .from('comparison_coverage')
    .update({
      status: 'published',
      reviewed_by: ctx.user.id,
      reviewed_at: now,
      next_review_at: addYear(now),
    })
    .eq('id', id)
    .select('*')
    .single()
  if (error) return { success: false, error: friendlyDbError(error) }
  await logHistory(ctx.supabase, id, 'published', row, updated, ctx.user.id)
  revalidateComparador()
  return { success: true }
}

export async function rejectCoverage(id, reason) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const cleanReason = (reason || '').trim()
  if (cleanReason.length < 3) return { success: false, error: 'Indique o motivo da devolução.' }
  const { data: row } = await ctx.supabase.from('comparison_coverage').select('*').eq('id', id).maybeSingle()
  if (!row) return { success: false, error: 'Célula não encontrada.' }
  if (row.status !== 'in_review') return { success: false, error: 'Só células em revisão podem ser devolvidas.' }
  const { data: updated, error } = await ctx.supabase
    .from('comparison_coverage')
    .update({
      status: 'draft',
      reviewed_by: ctx.user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*')
    .single()
  if (error) return { success: false, error: friendlyDbError(error) }
  await logHistory(ctx.supabase, id, 'rejected', row, updated, ctx.user.id, cleanReason)
  revalidateComparador()
  return { success: true }
}

export async function archiveCoverage(id) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const { data: row } = await ctx.supabase.from('comparison_coverage').select('*').eq('id', id).maybeSingle()
  if (!row) return { success: false, error: 'Célula não encontrada.' }
  const { error } = await ctx.supabase
    .from('comparison_coverage')
    .update({ is_archived: true, archived_at: new Date().toISOString(), archived_by: ctx.user.id })
    .eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  await logHistory(ctx.supabase, id, 'updated', row, { ...row, is_archived: true }, ctx.user.id)
  revalidateComparador()
  return { success: true }
}

export async function restoreCoverage(id) {
  const ctx = await ctxAdmin()
  if (!ctx || ctx.role !== 'superadmin') return { success: false, error: 'Apenas superadmin' }
  const { error } = await ctx.supabase
    .from('comparison_coverage')
    .update({ is_archived: false, archived_at: null, archived_by: null })
    .eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

export async function deleteCoverage(id) {
  const ctx = await ctxAdmin()
  if (!ctx || ctx.role !== 'superadmin') return { success: false, error: 'Apenas superadmin' }
  const { error } = await ctx.supabase.from('comparison_coverage').delete().eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  revalidateComparador()
  return { success: true }
}

// ============================================================
//  Admin — Fila de revisão
// ============================================================

export async function resolveReviewItem(id, resolution) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  if (!['resolved', 'dismissed'].includes(resolution)) {
    return { success: false, error: 'Resolução inválida.' }
  }
  const { error } = await ctx.supabase
    .from('comparison_review_queue')
    .update({ status: resolution, resolved_by: ctx.user.id, resolved_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return { success: false, error: friendlyDbError(error) }
  return { success: true }
}

// ============================================================
//  Admin — IDs externos (lotes de 25)
// ============================================================

const batchSchema = z.object({
  source: z.enum(EXTERNAL_SOURCES),
  drugIds: z.array(z.string().uuid()).min(1).max(25),
})

export async function importExternalIdsBatch(input) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const parsed = batchSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed)
  const { source, drugIds } = parsed.data

  const { data: drugs, error: drugsError } = await ctx.supabase
    .from('drugs')
    .select('id, slug, name_pt, name_en')
    .in('id', drugIds)
  if (drugsError) return { success: false, error: friendlyDbError(drugsError) }

  let saved = 0
  let processed = 0
  const failed = []
  const skippedNotes = new Set()

  for (const drug of drugs || []) {
    processed += 1
    const name = drug.name_pt || drug.name_en || drug.slug
    const result = await fetchExternalIdsForSource(source, name)
    if (result.skipped) skippedNotes.add(result.skipped)
    if (result.error) {
      failed.push({ drug: drug.name_pt || drug.slug, error: result.error })
      continue
    }
    const items = result.items || []
    if (items.length === 0) continue
    const rows = items.map((item) => ({
      drug_id: drug.id,
      source,
      external_id: item.external_id,
      url: item.url || '',
      meta: item.meta || {},
      fetched_at: new Date().toISOString(),
    }))
    const { error: upsertError } = await ctx.supabase
      .from('comparison_drug_external_ids')
      .upsert(rows, { onConflict: 'drug_id,source,external_id' })
    if (upsertError) {
      failed.push({ drug: drug.name_pt || drug.slug, error: friendlyDbError(upsertError) })
      continue
    }
    saved += rows.length
  }

  return {
    success: true,
    processed,
    saved,
    failed,
    skipped: Array.from(skippedNotes),
    notFound: Math.max(0, processed - saved),
  }
}

// ============================================================
//  Admin — CSV de cobertura (modelo, exportar, importar)
// ============================================================

const CSV_HEADERS = [
  'group_slug',
  'target_slug',
  'drug_slug',
  'level',
  'note_pt',
  'note_en',
  'source_slug',
  'source_locator',
  'off_label',
]

const LEVEL_VALUES = ['recommended', 'active', 'variable', 'ineffective']

function parseBool(value) {
  const v = String(value || '').trim().toLowerCase()
  return v === '1' || v === 'true' || v === 'sim' || v === 'yes' || v === 'x'
}

export async function getCoverageCsvTemplate() {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const csv = buildCsv(CSV_HEADERS, [
    [
      'gram-positivos',
      'mssa',
      'amoxicilina',
      'variable',
      'Ativo em estirpes sensíveis; confirmar suscetibilidade.',
      'Active against susceptible strains; confirm susceptibility.',
      'dailymed-amoxicilina',
      'secção 12.4',
      'false',
    ],
  ])
  return { success: true, filename: 'comparador-cobertura-modelo.csv', csv }
}

export async function exportCoverageCsv() {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const { data, error } = await ctx.supabase
    .from('comparison_coverage')
    .select(
      'level, note_pt, note_en, source_locator, off_label, status, is_archived, ' +
        'target:comparison_targets(slug, group:comparison_groups(slug)), ' +
        'drug:drugs(slug), source:comparison_sources(slug)'
    )
    .eq('is_archived', false)
    .order('updated_at', { ascending: false })
  if (error) return { success: false, error: friendlyDbError(error) }

  const rows = (data || []).map((c) => [
    c.target?.group?.slug || '',
    c.target?.slug || '',
    c.drug?.slug || '',
    c.level || '',
    c.note_pt || '',
    c.note_en || '',
    c.source?.slug || '',
    c.source_locator || '',
    c.off_label ? 'true' : 'false',
    c.status || '',
  ])
  const csv = buildCsv([...CSV_HEADERS, 'status'], rows)
  return { success: true, filename: 'comparador-cobertura.csv', csv, count: rows.length }
}

export async function importCoverageCsv(csvText) {
  const ctx = await ctxAdmin()
  if (!ctx) return { success: false, error: 'Não autorizado' }
  const text = String(csvText || '')
  if (!text.trim()) return { success: false, error: 'Ficheiro CSV vazio.' }
  if (text.length > 2_000_000) return { success: false, error: 'Ficheiro demasiado grande.' }

  let records = []
  try {
    records = parseCsv(text)
  } catch {
    return { success: false, error: 'CSV inválido.' }
  }
  if (records.length === 0) return { success: false, error: 'CSV sem linhas de dados.' }
  if (records.length > 2000) return { success: false, error: 'Máximo de 2000 linhas por importação.' }

  const [groupsRes, targetsRes, drugsRes, sourcesRes] = await Promise.all([
    ctx.supabase.from('comparison_groups').select('id, slug'),
    ctx.supabase.from('comparison_targets').select('id, slug, group_id'),
    ctx.supabase.from('drugs').select('id, slug'),
    ctx.supabase.from('comparison_sources').select('id, slug, is_archived'),
  ])

  const groupBySlug = new Map((groupsRes.data || []).map((g) => [g.slug, g]))
  const targetByKey = new Map((targetsRes.data || []).map((t) => [`${t.group_id}|${t.slug}`, t]))
  const drugBySlug = new Map((drugsRes.data || []).map((d) => [d.slug, d]))
  const sourceBySlug = new Map((sourcesRes.data || []).map((s) => [s.slug, s]))

  let created = 0
  let updated = 0
  const errors = []
  const nowConfig = { status: 'draft' }

  for (let i = 0; i < records.length; i += 1) {
    const row = records[i]
    const line = i + 2 // header = linha 1
    const groupSlug = String(row.group_slug || '').trim()
    const targetSlug = String(row.target_slug || '').trim()
    const drugSlug = String(row.drug_slug || '').trim()
    const level = String(row.level || '').trim().toLowerCase()
    const notePt = String(row.note_pt || '').trim()
    const noteEn = String(row.note_en || '').trim()
    const sourceSlug = String(row.source_slug || '').trim()
    const sourceLocator = String(row.source_locator || '').trim()
    const offLabel = parseBool(row.off_label)

    const fail = (msg) => {
      if (errors.length < 50) errors.push({ line, error: msg })
    }

    const group = groupBySlug.get(groupSlug)
    if (!group) {
      fail(`grupo "${groupSlug}" não existe`)
      continue
    }
    const target = targetByKey.get(`${group.id}|${targetSlug}`)
    if (!target) {
      fail(`alvo "${targetSlug}" não existe no grupo "${groupSlug}"`)
      continue
    }
    const drug = drugBySlug.get(drugSlug)
    if (!drug) {
      fail(`fármaco "${drugSlug}" não existe`)
      continue
    }
    if (!LEVEL_VALUES.includes(level)) {
      fail(`nível inválido "${level}" (use recommended/active/variable/ineffective)`)
      continue
    }
    if (!notePt || !noteEn) {
      fail('notas em PT e EN são obrigatórias')
      continue
    }
    const source = sourceBySlug.get(sourceSlug)
    if (!source || source.is_archived) {
      fail(`fonte "${sourceSlug}" não existe ou está arquivada`)
      continue
    }

    const { data: existing } = await ctx.supabase
      .from('comparison_coverage')
      .select('*')
      .eq('target_id', target.id)
      .eq('drug_id', drug.id)
      .maybeSingle()

    const payload = {
      target_id: target.id,
      drug_id: drug.id,
      level,
      note_pt: notePt,
      note_en: noteEn,
      source_id: source.id,
      source_locator: sourceLocator,
      off_label: offLabel,
      status: 'draft',
      is_archived: false,
      archived_at: null,
      archived_by: null,
      reviewed_by: null,
      reviewed_at: null,
      next_review_at: null,
      ...nowConfig,
    }

    if (existing) {
      const { data: updatedRow, error } = await ctx.supabase
        .from('comparison_coverage')
        .update(payload)
        .eq('id', existing.id)
        .select('*')
        .single()
      if (error) {
        fail(friendlyDbError(error))
        continue
      }
      await logHistory(ctx.supabase, existing.id, 'updated', existing, updatedRow, ctx.user.id, 'importação CSV')
      updated += 1
      continue
    }

    const { data: inserted, error } = await ctx.supabase
      .from('comparison_coverage')
      .insert({ ...payload, created_by: ctx.user.id })
      .select('*')
      .single()
    if (error) {
      fail(friendlyDbError(error))
      continue
    }
    await logHistory(ctx.supabase, inserted.id, 'created', null, inserted, ctx.user.id, 'importação CSV')
    created += 1
  }

  if (created > 0 || updated > 0) revalidateComparador()
  return { success: true, created, updated, total: records.length, errors }
}
