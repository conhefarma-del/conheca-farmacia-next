'use server'

import { getAdminSession } from '@/lib/admin-guard'

import { after } from 'next/server'
import { revalidatePath, revalidateTag, updateTag } from 'next/cache'
import { enviarEmailEvento } from '@/lib/email-evento'
import { createAdminClient } from '@/lib/supabase/admin'
import { isValidHexColor, validateUrl } from '@/lib/security'
import { sanitizeHtml } from '@/lib/sanitize'
import { slugify } from '@/lib/utils/slugify'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// SEC-ATH-02: verificação única em `@/lib/admin-guard` (sessão + role).
const requireAdmin = getAdminSession

/**
 * SEC-ATH-02 (extensão): verifica role = superadmin.
 * Definido em migration 020 (2026-06-15).
 */
async function requireSuperAdmin() {
  const ctx = await requireAdmin()
  if (!ctx) return null
  if (ctx.role !== 'superadmin') return null
  return ctx
}

/**
 * Retorna a role do user autenticado. Para uso em Server Components (parents das ListPages).
 * Devolve 'superadmin' | 'admin' | null.
 * Definido em Phase 2.1 do plano 2026-06-15-admin-role-ui.
 */
export async function getCurrentRole() {
  const ctx = await requireAdmin()
  if (!ctx) return null
  return ctx.role
}

/**
 * Log de auditoria para operações CRUD.
 */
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
  } catch {
    // SEC-AUD-02: Não bloquear operação por falha de log
  }
}

// ============================================================
//  ARTIGOS
// ============================================================

/**
 * Arquivar artigo (soft delete).
 * SEC-API-02: admin + superadmin. Migration 020.
 */
export async function archiveArticle(id) {
  try {
    if (!id) {
      return { success: false, error: 'ID do artigo é obrigatório.' }
    }

    const ctx = await requireAdmin()
    if (!ctx) {
      return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    }

    const { supabase, user } = ctx

    const { data: article } = await supabase
      .from('articles')
      .select('title, is_archived')
      .eq('id', id)
      .single()

    if (!article) {
      return { success: false, error: 'Artigo não encontrado.' }
    }

    if (article.is_archived) {
      return { success: true } // já arquivado, idempotente
    }

    const { error } = await supabase
      .from('articles')
      .update({
        is_archived: true,
        archived_at: new Date().toISOString(),
        archived_by: user.id,
      })
      .eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao arquivar artigo.' }
    }

    await logAudit(supabase, user, 'ARCHIVE', 'articles', id, { title: article.title })
    revalidatePath(`/[lang]/admin/artigos`, 'page')
    updateTag('articles')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Eliminar artigo definitivamente (hard delete).
 * SEC-API-02 + migration 020: só superadmin.
 */
export async function deleteArticle(id) {
  try {
    if (!id) {
      return { success: false, error: 'ID do artigo é obrigatório.' }
    }

    const ctx = await requireSuperAdmin()
    if (!ctx) {
      return { success: false, error: 'Operação restrita a superadmin.' }
    }

    const { supabase, user } = ctx

    const { data: article } = await supabase
      .from('articles')
      .select('title')
      .eq('id', id)
      .single()

    const { error } = await supabase
      .from('articles')
      .delete()
      .eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao eliminar artigo.' }
    }

    await logAudit(supabase, user, 'DELETE', 'articles', id, { title: article?.title })
    revalidatePath(`/[lang]/admin/artigos`, 'page')
    updateTag('articles')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Restaurar artigo arquivado.
 * SEC-API-02 + migration 020: só superadmin.
 */
export async function restoreArticle(id) {
  try {
    if (!id) {
      return { success: false, error: 'ID do artigo é obrigatório.' }
    }

    const ctx = await requireSuperAdmin()
    if (!ctx) {
      return { success: false, error: 'Operação restrita a superadmin.' }
    }

    const { supabase, user } = ctx

    const { data: article } = await supabase
      .from('articles')
      .select('title, is_archived')
      .eq('id', id)
      .single()

    if (!article) {
      return { success: false, error: 'Artigo não encontrado.' }
    }

    if (!article.is_archived) {
      return { success: true } // já restaurado
    }

    const { error } = await supabase
      .from('articles')
      .update({
        is_archived: false,
        archived_at: null,
        archived_by: null,
      })
      .eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao restaurar artigo.' }
    }

    await logAudit(supabase, user, 'RESTORE', 'articles', id, { title: article.title })
    revalidatePath(`/[lang]/admin/artigos`, 'page')
    updateTag('articles')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Toggle status do artigo (published ↔ draft).
 * SEC-API-02: Verifica sessão + admin_users antes de UPDATE.
 */
export async function toggleArticleStatus(id, currentStatus) {
  try {
    if (!id || !currentStatus) {
      return { success: false, error: 'ID e status são obrigatórios.' }
    }

    const newStatus = currentStatus === 'published' ? 'draft' : 'published'

    // SEC-API-02: Verificar sessão + admin_users
    const ctx = await requireAdmin()
    if (!ctx) {
      return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    }

    const { supabase, user } = ctx

    const { error } = await supabase
      .from('articles')
      .update({ status: newStatus })
      .eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao alterar status.' }
    }

    // Audit log
    await logAudit(
      supabase,
      user,
      newStatus === 'published' ? 'PUBLISH' : 'UNPUBLISH',
      'articles',
      id,
      { status: newStatus }
    )

    revalidatePath(`/[lang]/admin/artigos`, 'page')
    updateTag('articles')

    return { success: true, newStatus }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

// ============================================================
//  EVENTOS
// ============================================================

/**
 * Arquivar evento (soft delete).
 * SEC-API-02: admin + superadmin. Migration 020.
 */
export async function archiveEvent(id) {
  try {
    if (!id) {
      return { success: false, error: 'ID do evento é obrigatório.' }
    }

    const ctx = await requireAdmin()
    if (!ctx) {
      return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    }

    const { supabase, user } = ctx

    const { data: event } = await supabase
      .from('events')
      .select('title, is_archived')
      .eq('id', id)
      .single()

    if (!event) {
      return { success: false, error: 'Evento não encontrado.' }
    }

    if (event.is_archived) {
      return { success: true } // já arquivado, idempotente
    }

    const { error } = await supabase
      .from('events')
      .update({
        is_archived: true,
        archived_at: new Date().toISOString(),
        archived_by: user.id,
      })
      .eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao arquivar evento.' }
    }

    await logAudit(supabase, user, 'ARCHIVE', 'events', id, { title: event.title })
    revalidatePath(`/[lang]/admin/eventos`, 'page')
    revalidatePath('/[lang]', 'page')
    updateTag('events')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Eliminar evento definitivamente (hard delete).
 * SEC-API-02 + migration 020: só superadmin.
 */
export async function deleteEvent(id) {
  try {
    if (!id) {
      return { success: false, error: 'ID do evento é obrigatório.' }
    }

    const ctx = await requireSuperAdmin()
    if (!ctx) {
      return { success: false, error: 'Operação restrita a superadmin.' }
    }

    const { supabase, user } = ctx

    const { data: event } = await supabase
      .from('events')
      .select('title')
      .eq('id', id)
      .single()

    const { error } = await supabase
      .from('events')
      .delete()
      .eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao eliminar evento.' }
    }

    await logAudit(supabase, user, 'DELETE', 'events', id, { title: event?.title })
    revalidatePath(`/[lang]/admin/eventos`, 'page')
    revalidatePath('/[lang]', 'page')
    updateTag('events')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Restaurar evento arquivado.
 * SEC-API-02 + migration 020: só superadmin.
 */
export async function restoreEvent(id) {
  try {
    if (!id) {
      return { success: false, error: 'ID do evento é obrigatório.' }
    }

    const ctx = await requireSuperAdmin()
    if (!ctx) {
      return { success: false, error: 'Operação restrita a superadmin.' }
    }

    const { supabase, user } = ctx

    const { data: event } = await supabase
      .from('events')
      .select('title, is_archived')
      .eq('id', id)
      .single()

    if (!event) {
      return { success: false, error: 'Evento não encontrado.' }
    }

    if (!event.is_archived) {
      return { success: true } // já restaurado
    }

    const { error } = await supabase
      .from('events')
      .update({
        is_archived: false,
        archived_at: null,
        archived_by: null,
      })
      .eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao restaurar evento.' }
    }

    await logAudit(supabase, user, 'RESTORE', 'events', id, { title: event.title })
    revalidatePath(`/[lang]/admin/eventos`, 'page')
    revalidatePath('/[lang]', 'page')
    updateTag('events')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Toggle status do evento (published ↔ draft).
 * SEC-API-02: Verifica sessão + admin_users antes de UPDATE.
 */
export async function toggleEventStatus(id, currentStatus) {
  try {
    if (!id || !currentStatus) {
      return { success: false, error: 'ID e status são obrigatórios.' }
    }

    const newStatus = currentStatus === 'published' ? 'draft' : 'published'

    const ctx = await requireAdmin()
    if (!ctx) {
      return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    }

    const { supabase, user } = ctx

    const { error } = await supabase
      .from('events')
      .update({ status: newStatus })
      .eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao alterar status.' }
    }

    await logAudit(
      supabase,
      user,
      newStatus === 'published' ? 'PUBLISH' : 'UNPUBLISH',
      'events',
      id,
      { status: newStatus }
    )

    revalidatePath(`/[lang]/admin/eventos`, 'page')
    revalidatePath('/[lang]', 'page')
    updateTag('events')

    return { success: true, newStatus }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Liga/desliga as inscrições de um evento (`registration_enabled`).
 * Não toca no status: o evento continua publicado, mas a página dele
 * deixa de mostrar o botão «Inscrever-me» e a barra de vagas
 * (components/content/RegistrationButton).
 */
export async function toggleEventRegistration(id) {
  try {
    if (!id) {
      return { success: false, error: 'ID do evento é obrigatório.' }
    }

    const ctx = await requireAdmin()
    if (!ctx) {
      return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    }

    const { supabase, user } = ctx

    const { data: event, error: readError } = await supabase
      .from('events')
      .select('registration_enabled')
      .eq('id', id)
      .maybeSingle()

    if (readError || !event) {
      return { success: false, error: 'Erro ao ler o evento.' }
    }

    const registrationEnabled = event.registration_enabled === false

    const { error } = await supabase
      .from('events')
      .update({ registration_enabled: registrationEnabled })
      .eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao alterar as inscrições.' }
    }

    await logAudit(supabase, user, 'UPDATE', 'events', id, {
      registration_enabled: registrationEnabled,
    })

    revalidatePath(`/[lang]/admin/eventos`, 'page')
    revalidatePath('/[lang]', 'page')
    updateTag('events')

    return { success: true, registrationEnabled }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

// ============================================================
//  LIVES
// ============================================================

/**
 * Arquivar live (soft delete).
 * SEC-API-02: admin + superadmin. Migration 020.
 */
export async function archiveLive(id) {
  try {
    if (!id) {
      return { success: false, error: 'ID da live é obrigatório.' }
    }

    const ctx = await requireAdmin()
    if (!ctx) {
      return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    }

    const { supabase, user } = ctx

    const { data: live } = await supabase
      .from('lives')
      .select('title, is_archived')
      .eq('id', id)
      .single()

    if (!live) {
      return { success: false, error: 'Live não encontrada.' }
    }

    if (live.is_archived) {
      return { success: true } // já arquivada, idempotente
    }

    const { error } = await supabase
      .from('lives')
      .update({
        is_archived: true,
        archived_at: new Date().toISOString(),
        archived_by: user.id,
      })
      .eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao arquivar live.' }
    }

    await logAudit(supabase, user, 'ARCHIVE', 'lives', id, { title: live.title })
    revalidatePath(`/[lang]/admin/lives`, 'page')
    updateTag('lives')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Eliminar live definitivamente (hard delete).
 * SEC-API-02 + migration 020: só superadmin.
 */
export async function deleteLive(id) {
  try {
    if (!id) {
      return { success: false, error: 'ID da live é obrigatório.' }
    }

    const ctx = await requireSuperAdmin()
    if (!ctx) {
      return { success: false, error: 'Operação restrita a superadmin.' }
    }

    const { supabase, user } = ctx

    const { data: live } = await supabase
      .from('lives')
      .select('title')
      .eq('id', id)
      .single()

    const { error } = await supabase
      .from('lives')
      .delete()
      .eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao eliminar live.' }
    }

    await logAudit(supabase, user, 'DELETE', 'lives', id, { title: live?.title })
    revalidatePath(`/[lang]/admin/lives`, 'page')
    updateTag('lives')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Restaurar live arquivada.
 * SEC-API-02 + migration 020: só superadmin.
 */
export async function restoreLive(id) {
  try {
    if (!id) {
      return { success: false, error: 'ID da live é obrigatório.' }
    }

    const ctx = await requireSuperAdmin()
    if (!ctx) {
      return { success: false, error: 'Operação restrita a superadmin.' }
    }

    const { supabase, user } = ctx

    const { data: live } = await supabase
      .from('lives')
      .select('title, is_archived')
      .eq('id', id)
      .single()

    if (!live) {
      return { success: false, error: 'Live não encontrada.' }
    }

    if (!live.is_archived) {
      return { success: true } // já restaurada
    }

    const { error } = await supabase
      .from('lives')
      .update({
        is_archived: false,
        archived_at: null,
        archived_by: null,
      })
      .eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao restaurar live.' }
    }

    await logAudit(supabase, user, 'RESTORE', 'lives', id, { title: live.title })
    revalidatePath(`/[lang]/admin/lives`, 'page')
    updateTag('lives')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Toggle status da live (published ↔ draft).
 * SEC-API-02: Verifica sessão + admin_users antes de UPDATE.
 */
export async function toggleLiveStatus(id, currentStatus) {
  try {
    if (!id || !currentStatus) {
      return { success: false, error: 'ID e status são obrigatórios.' }
    }

    const newStatus = currentStatus === 'published' ? 'draft' : 'published'

    const ctx = await requireAdmin()
    if (!ctx) {
      return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    }

    const { supabase, user } = ctx

    const { error } = await supabase
      .from('lives')
      .update({ status: newStatus })
      .eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao alterar status.' }
    }

    await logAudit(
      supabase,
      user,
      newStatus === 'published' ? 'PUBLISH' : 'UNPUBLISH',
      'lives',
      id,
      { status: newStatus }
    )

    revalidatePath(`/[lang]/admin/lives`, 'page')
    updateTag('lives')

    return { success: true, newStatus }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

// ============================================================
//  ARTIGOS — Create / Update
// ============================================================

export async function createArticle(formData) {
  try {
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx

    if (!formData.title || !formData.slug) {
      return { success: false, error: 'Título e slug são obrigatórios.' }
    }

    const articleData = {
      slug: formData.slug,
      title: formData.title,
      excerpt: formData.excerpt || null,
      meta_description: formData.meta_description || null,
      category: formData.category || null,
      category_label: formData.category_label || null,
      // SEC-UMN-06 (vistoria o-sentinela 2026-08-11, #8): sanitização
      // server-side do conteúdo HTML (defesa em profundidade — o render-time
      // DOMPurify protege os leitores, mas um admin comprometido ou um futuro
      // consumidor de API podia gravar HTML que outros admins veem no preview).
      // Espelha o padrão de translation.js/legalContent.js.
      content: sanitizeHtml(formData.content || ''),
      author_name: formData.author_name || null,
      author_role: formData.author_role || null,
      author_bio: formData.author_bio || null,
      author_avatar: formData.author_avatar || null,
      author_avatar_bg: formData.author_avatar_bg || null,
      image_url: formData.image_url || null,
      published_date: formData.published_date || null,
      read_time: formData.read_time ? parseInt(formData.read_time) : null,
      references_arr: formData.references || [],
      status: formData.status || 'draft',
      featured_langs: Array.isArray(formData.featured_langs) ? formData.featured_langs : [],
    }

    const { data, error } = await supabase
      .from('articles')
      .insert(articleData)
      .select('id')
      .single()

    if (error) return { success: false, error: `Erro ao criar artigo: ${error.message}` }

    await logAudit(supabase, user, 'CREATE', 'articles', data.id, { title: articleData.title })
    revalidatePath(`/[lang]/admin/artigos`, 'page')
    updateTag('articles')

    return { success: true, id: data.id }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function updateArticle(id, formData) {
  try {
    if (!id) return { success: false, error: 'ID do artigo é obrigatório.' }

    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx

    const articleData = {
      slug: formData.slug,
      title: formData.title,
      excerpt: formData.excerpt || null,
      meta_description: formData.meta_description || null,
      category: formData.category || null,
      category_label: formData.category_label || null,
      // SEC-UMN-06 (#8): sanitização server-side do conteúdo HTML.
      content: sanitizeHtml(formData.content || ''),
      author_name: formData.author_name || null,
      author_role: formData.author_role || null,
      author_bio: formData.author_bio || null,
      author_avatar: formData.author_avatar || null,
      author_avatar_bg: formData.author_avatar_bg || null,
      image_url: formData.image_url || null,
      published_date: formData.published_date || null,
      read_time: formData.read_time ? parseInt(formData.read_time) : null,
      references_arr: formData.references || [],
      status: formData.status || 'draft',
      featured_langs: Array.isArray(formData.featured_langs) ? formData.featured_langs : [],
    }

    const { error } = await supabase.from('articles').update(articleData).eq('id', id)
    if (error) return { success: false, error: `Erro ao atualizar artigo: ${error.message}` }

    await logAudit(supabase, user, 'UPDATE', 'articles', id, { title: articleData.title })
    revalidatePath(`/[lang]/admin/artigos`, 'page')
    updateTag('articles')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

// ============================================================
//  EVENTOS — Create / Update
// ============================================================

/**
 * `capacity` vazia = ilimitada (null); 0, negativos e decimais são inválidos.
 * Devolve `undefined` para entrada inválida, para o caller responder com erro.
 */
function parseEventCapacity(value) {
  if (value === '' || value === null || value === undefined) return null
  const n = Number(value)
  if (!Number.isInteger(n) || n <= 0) return undefined
  return n
}

/**
 * Ordem no Hero (migration 313): inteiro ou null (sem ordem definida).
 * Entrada inválida fica null em vez de bloquear o save.
 */
function parseHeroOrder(value) {
  if (value === '' || value === null || value === undefined) return null
  const n = Number(value)
  return Number.isInteger(n) ? n : null
}

/**
 * Idiomas do destaque no Hero: apenas pt/en, sem duplicados.
 */
function parseHeroLangs(value) {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((l) => l === 'pt' || l === 'en'))]
}

/**
 * Substitui as ligações evento ↔ organizações (patrocinadores, parceiros,
 * apoios institucionais). Só corre quando `organization_ids` vem no formData
 * — chamadas antigas sem o campo não apagam ligações existentes.
 */
async function syncEventOrganizations(supabase, eventId, organizationIds) {
  if (!Array.isArray(organizationIds)) return null
  const clean = [...new Set(organizationIds.filter((id) => UUID_REGEX.test(id)))]
  const { error: delErr } = await supabase
    .from('event_organization_links')
    .delete()
    .eq('event_id', eventId)
  if (delErr) return delErr
  if (clean.length === 0) return null
  const rows = clean.map((organizationId, index) => ({
    event_id: eventId,
    organization_id: organizationId,
    position: index,
  }))
  const { error: insErr } = await supabase.from('event_organization_links').insert(rows)
  return insErr || null
}

export async function createEvent(formData) {
  try {
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx

    if (!formData.title || !formData.slug) {
      return { success: false, error: 'Título e slug são obrigatórios.' }
    }

    const parsedCapacity = parseEventCapacity(formData.capacity)
    if (parsedCapacity === undefined) {
      return { success: false, error: 'Capacidade inválida. Use um número inteiro maior que zero.' }
    }

    const eventData = {
      slug: formData.slug,
      title: formData.title,
      excerpt: formData.excerpt || null,
      // Descrição longa em Markdown (migração 304). O excerpt fica como resumo.
      content: formData.content || null,
      category: formData.category || null,
      category_label: formData.category_label || null,
      date: formData.date || null,
      time: formData.time || null,
      end_time: formData.end_time || null,
      location: formData.location || null,
      location_maps_url: formData.location_maps_url || null,
      location_maps_embed_url: formData.location_maps_embed_url || null,
      type: formData.type || null,
      capacity: parsedCapacity,
      registration_link: formData.registration_link || null,
      image_url: formData.image_url || null,
      hosts: formData.hosts || [],
      status: formData.status || 'draft',
      featured_langs: Array.isArray(formData.featured_langs) ? formData.featured_langs : [],
      hero_featured_langs: parseHeroLangs(formData.hero_featured_langs),
      hero_order: parseHeroOrder(formData.hero_order),
      // Campos de evento online (fundidos das lives — migração 159)
      platform: formData.platform || null,
      access_link: formData.access_link || null,
      meeting_id: formData.meeting_id || null,
      password: formData.password || null,
      materials: formData.materials || null,
      topic: formData.topic || null,
      registration_enabled: formData.registration_enabled !== false,
    }

    const { data, error } = await supabase
      .from('events')
      .insert(eventData)
      .select('id')
      .single()

    if (error) return { success: false, error: `Erro ao criar evento: ${error.message}` }

    const orgLinkError = await syncEventOrganizations(supabase, data.id, formData.organization_ids)
    if (orgLinkError) return { success: false, error: `Erro ao guardar organizações: ${orgLinkError.message}` }

    await logAudit(supabase, user, 'CREATE', 'events', data.id, { title: eventData.title })
    revalidatePath(`/[lang]/admin/eventos`, 'page')
    revalidatePath('/[lang]', 'page')
    updateTag('events')
    // updateTag só cobre entradas `'use cache'`; as páginas do evento leem de
    // `unstable_cache` com a tag 'events' e precisam deste expire imediato.
    revalidateTag('events', { expire: 0 })

    return { success: true, id: data.id }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function updateEvent(id, formData, options = {}) {
  try {
    if (!id) return { success: false, error: 'ID do evento é obrigatório.' }

    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx

    // Buscar o valor actual antes de atualizar (slug para o histórico,
    // capacity para validar a alteração e a auditoria).
    const { data: existingEvent } = await supabase
      .from('events')
      .select('slug, capacity')
      .eq('id', id)
      .single()
    const oldSlug = existingEvent?.slug

    const parsedCapacity = parseEventCapacity(formData.capacity)
    if (parsedCapacity === undefined) {
      return { success: false, error: 'Capacidade inválida. Use um número inteiro maior que zero.' }
    }

    // Validar campos de certificado
    const cor = formData.certificado_cor
    if (cor && !isValidHexColor(cor)) {
      return { success: false, error: 'Cor do certificado inválida. Use formato hex (#RRGGBB).' }
    }
    const logo = formData.certificado_logo_url
    if (logo && validateUrl(logo) === '#') {
      return { success: false, error: 'URL do logótipo do certificado inválida.' }
    }

    const eventData = {
      slug: formData.slug,
      title: formData.title,
      excerpt: formData.excerpt || null,
      // Descrição longa em Markdown (migração 304). O excerpt fica como resumo.
      content: formData.content || null,
      category: formData.category || null,
      category_label: formData.category_label || null,
      date: formData.date || null,
      time: formData.time || null,
      end_time: formData.end_time || null,
      location: formData.location || null,
      location_maps_url: formData.location_maps_url || null,
      location_maps_embed_url: formData.location_maps_embed_url || null,
      type: formData.type || null,
      capacity: parsedCapacity,
      registration_link: formData.registration_link || null,
      image_url: formData.image_url || null,
      hosts: formData.hosts || [],
      status: formData.status || 'draft',
      featured_langs: Array.isArray(formData.featured_langs) ? formData.featured_langs : [],
      hero_featured_langs: parseHeroLangs(formData.hero_featured_langs),
      hero_order: parseHeroOrder(formData.hero_order),
      // Campos de evento online (fundidos das lives — migração 159)
      platform: formData.platform || null,
      access_link: formData.access_link || null,
      meeting_id: formData.meeting_id || null,
      password: formData.password || null,
      materials: formData.materials || null,
      topic: formData.topic || null,
      registration_enabled: formData.registration_enabled !== false,
      // Campos de certificado
      certificado_cor: formData.certificado_cor || '#00493A',
      certificado_texto: formData.certificado_texto || 'Certificamos que o participante concluiu com aproveitamento.',
      certificado_logo_url: formData.certificado_logo_url || null,
      certificado_carga_horaria: formData.certificado_carga_horaria || null,
      certificado_assinante_1_nome: formData.certificado_assinante_1_nome || 'Conheça Farmácia',
      certificado_assinante_1_cargo: formData.certificado_assinante_1_cargo || 'Conheça Farmácia',
      certificado_assinante_2_nome: formData.certificado_assinante_2_nome || null,
      certificado_assinante_2_cargo: formData.certificado_assinante_2_cargo || null,
    }

    // A capacidade é alterada pela RPC atómica (lock + validação). O UPDATE
    // geral não a escreve, para não haver uma janela sem validação.
    const capacityAnterior = existingEvent?.capacity ?? null
    let capacityResult = null
    if (parsedCapacity !== capacityAnterior) {
      // A RPC é `security definer` e só tem EXECUTE para `service_role`
      // (migração 297). Chamada com a sessão do admin devolvia
      // «permission denied for function set_event_capacity». O caller já
      // passou por `requireAdmin()`, por isso o cliente de serviço é aqui
      // apenas o transporte que a ACL aceita.
      const { data, error } = await createAdminClient().rpc('set_event_capacity', {
        p_event_id: id,
        p_capacity: parsedCapacity,
        p_force: options.forceCapacity === true,
      })
      if (error) {
        return { success: false, error: `Erro ao atualizar capacidade: ${error.message}` }
      }
      const row = Array.isArray(data) ? data[0] : data
      if (!row?.ok) {
        if (row?.code === 'below_count') {
          return {
            success: false,
            code: 'below_count',
            count: row.count,
            error: `Há ${row.count} inscritos. Reduzir para ${parsedCapacity} fecha o evento.`,
          }
        }
        return { success: false, error: 'Não foi possível atualizar a capacidade.' }
      }

      // A RPC já promoveu quem cabia nas vagas novas. O aviso é posterior e
      // não desfaz a promoção se o email falhar.
      const promovidosCapacidade = Array.isArray(row?.promoted_ids)
        ? row.promoted_ids.filter(Boolean)
        : []
      if (promovidosCapacidade.length > 0) {
        after(async () => {
          await enviarEmailEvento('waitlist_promoted', promovidosCapacidade.map((p) => ({ id: p })))
        })
      }

      capacityResult = row
    }

    delete eventData.capacity
    eventData.updated_at = new Date().toISOString()

    // Concorrência optimista: se outro admin gravou entretanto, o UPDATE
    // condicional não encontra a linha e devolve conflito em vez de perder
    // silenciosamente as alterações de um deles.
    const expectedUpdatedAt = options.expectedUpdatedAt || formData.expected_updated_at || null
    let updateQuery = supabase.from('events').update(eventData).eq('id', id)
    if (expectedUpdatedAt) updateQuery = updateQuery.eq('updated_at', expectedUpdatedAt)

    const { data: updated, error } = await updateQuery.select('id').maybeSingle()
    if (error) return { success: false, error: `Erro ao atualizar evento: ${error.message}` }
    if (!updated) {
      return {
        success: false,
        code: 'conflict',
        error: 'Este evento foi alterado por outro admin entretanto. Recarregue a página e repita.',
      }
    }

    // (evento_slug propagation removed — evento_id (UUID) is the source-of-truth FK
    //  and is stable across slug renames. See migration 024.)

    const orgLinkError = await syncEventOrganizations(supabase, id, formData.organization_ids)
    if (orgLinkError) return { success: false, error: `Erro ao guardar organizações: ${orgLinkError.message}` }

    await logAudit(supabase, user, 'UPDATE', 'events', id, {
      title: eventData.title,
      capacity_anterior: capacityAnterior,
      capacity_nova: parsedCapacity,
      inscritos_no_momento: capacityResult?.count ?? null,
      forcado: options.forceCapacity === true,
      promovidos: Array.isArray(capacityResult?.promoted_ids)
        ? capacityResult.promoted_ids.length
        : 0,
    })
    revalidatePath(`/[lang]/admin/eventos`, 'page')
    revalidatePath('/[lang]', 'page')
    updateTag('events')
    revalidateTag('events', { expire: 0 })

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

// ============================================================
//  LIVES — Create / Update
// ============================================================

export async function createLive(formData) {
  try {
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx

    if (!formData.title || !formData.slug) {
      return { success: false, error: 'Título e slug são obrigatórios.' }
    }

    let materials = formData.materials || []
    if (typeof materials === 'string') {
      try { materials = JSON.parse(materials) } catch { materials = [] }
    }

    const liveData = {
      slug: formData.slug,
      title: formData.title,
      excerpt: formData.excerpt || null,
      category: formData.category || null,
      category_label: formData.category_label || null,
      date: formData.date || null,
      time: formData.time || null,
      end_time: formData.end_time || null,
      platform: formData.platform || null,
      access_link: formData.access_link || null,
      meeting_id: formData.meeting_id || null,
      password: formData.password || null,
      materials,
      hosts: Array.isArray(formData.hosts)
        ? formData.hosts.filter((h) => h && (h.name || h.role || h.organization))
        : [],
      topic: formData.topic || null,
      image_url: formData.image_url || null,
      status: formData.status || 'draft',
      featured_langs: Array.isArray(formData.featured_langs) ? formData.featured_langs : [],
    }

    const { data, error } = await supabase
      .from('lives')
      .insert(liveData)
      .select('id')
      .single()

    if (error) return { success: false, error: `Erro ao criar live: ${error.message}` }

    await logAudit(supabase, user, 'CREATE', 'lives', data.id, { title: liveData.title })
    revalidatePath(`/[lang]/admin/lives`, 'page')
    updateTag('lives')

    return { success: true, id: data.id }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function updateLive(id, formData) {
  try {
    if (!id) return { success: false, error: 'ID da live é obrigatório.' }

    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx

    let materials = formData.materials || []
    if (typeof materials === 'string') {
      try { materials = JSON.parse(materials) } catch { materials = [] }
    }

    const liveData = {
      slug: formData.slug,
      title: formData.title,
      excerpt: formData.excerpt || null,
      category: formData.category || null,
      category_label: formData.category_label || null,
      date: formData.date || null,
      time: formData.time || null,
      end_time: formData.end_time || null,
      platform: formData.platform || null,
      access_link: formData.access_link || null,
      meeting_id: formData.meeting_id || null,
      password: formData.password || null,
      materials,
      hosts: Array.isArray(formData.hosts)
        ? formData.hosts.filter((h) => h && (h.name || h.role || h.organization))
        : [],
      topic: formData.topic || null,
      image_url: formData.image_url || null,
      status: formData.status || 'draft',
      featured_langs: Array.isArray(formData.featured_langs) ? formData.featured_langs : [],
    }

    const { error } = await supabase.from('lives').update(liveData).eq('id', id)
    if (error) return { success: false, error: `Erro ao atualizar live: ${error.message}` }

    await logAudit(supabase, user, 'UPDATE', 'lives', id, { title: liveData.title })
    revalidatePath(`/[lang]/admin/lives`, 'page')
    updateTag('lives')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

// ============================================================
//  INSCRIÇÕES — Marcar compareceu / Certificado
// ============================================================

/**
 * Marca (ou desmarca) participação de um inscrito.
 * Apenas admin+. Ao marcar compareceu=true, preenche certificado_emitido_at/por.
 * Retorna { ok: true } ou throw via o padrão do ficheiro.
 */
export async function marcarCompareceu(inscricaoId, compareceu) {
  try {
    if (!inscricaoId) {
      return { success: false, error: 'ID da inscrição é obrigatório.' }
    }

    const ctx = await requireAdmin()
    if (!ctx) {
      return { success: false, error: 'Sessão expirada. Faça login novamente.' }
    }

    const { supabase, user } = ctx

    // Presença e emissão de certificado são actos distintos. Marcar presença
    // já não emite nem apaga o certificado (ver `emitirCertificado`).
    const { error } = await supabase
      .from('inscricoes')
      .update({ compareceu: Boolean(compareceu) })
      .eq('id', inscricaoId)

    if (error) {
      return { success: false, error: `Erro ao atualizar participação: ${error.message}` }
    }

    await logAudit(
      supabase,
      user,
      'UPDATE',
      'inscricoes',
      inscricaoId,
      { compareceu: Boolean(compareceu), action: 'marcar_compareceu' }
    )

    revalidatePath(`/[lang]/admin/inscritos`, 'page')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Cancela uma inscrição a pedido do admin, com motivo e auditoria.
 * A RPC valida de novo presença e data; o e-mail é do participante.
 */
export async function cancelarInscricaoAdmin(inscricaoId, motivo) {
  try {
    if (!inscricaoId) return { success: false, error: 'ID da inscrição é obrigatório.' }

    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx
    const { data, error } = await supabase.rpc('cancel_inscription', {
      p_id: String(inscricaoId),
      p_email: '',
      p_actor: user.id,
      p_motivo: motivo || null,
      p_is_admin: true,
    })

    if (error) return { success: false, error: `Erro ao cancelar: ${error.message}` }

    const row = Array.isArray(data) ? data[0] : data
    if (row?.code === 'already_cancelled') return { success: true }
    if (row?.code !== 'ok') return { success: false, error: 'Não foi possível cancelar esta inscrição.' }

    // A vaga ficou livre na RPC; o aviso à lista de espera é posterior e não
    // desfaz a promoção se o email falhar.
    const promovidos = Array.isArray(row?.promoted_ids)
      ? row.promoted_ids.filter(Boolean)
      : row?.promoted_id
        ? [row.promoted_id]
        : []
    if (promovidos.length > 0) {
      after(async () => {
        await enviarEmailEvento('waitlist_promoted', promovidos.map((id) => ({ id })))
      })
    }

    await logAudit(supabase, user, 'UPDATE', 'inscricoes', inscricaoId, {
      action: 'cancelar_inscricao',
      motivo: motivo || null,
      promovidos: promovidos.length,
    })
    revalidatePath(`/[lang]/admin/inscritos`, 'page')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Emite o certificado (regista autor/data) e devolve o token para o painel.
 * Exige presença marcada; o token nunca segue na listagem.
 */
export async function emitirCertificado(inscricaoId) {
  try {
    if (!inscricaoId) return { success: false, error: 'ID da inscrição é obrigatório.' }

    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx
    const { data, error } = await supabase
      .from('inscricoes')
      .select('id, compareceu, certificado_token')
      .eq('id', inscricaoId)
      .maybeSingle()

    if (error || !data) return { success: false, error: 'Inscrição não encontrada.' }
    if (!data.compareceu) {
      return { success: false, error: 'Marque a presença antes de emitir o certificado.' }
    }

    // Linhas antigas podem ter o token nulo (a coluna é nullable): gera-se
    // aqui, para o painel nunca montar `/certificado/null`.
    const token = data.certificado_token || crypto.randomUUID()

    const { error: updateError } = await supabase
      .from('inscricoes')
      .update({
        certificado_emitido_at: new Date().toISOString(),
        certificado_emitido_por: user.id,
        certificado_token: token,
      })
      .eq('id', inscricaoId)

    if (updateError) return { success: false, error: 'Erro ao emitir o certificado.' }

    await logAudit(supabase, user, 'UPDATE', 'inscricoes', inscricaoId, {
      action: 'emitir_certificado',
    })

    return { success: true, token }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

// ============================================================
//  ENTREVISTAS — Create / Update / Archive / Delete
//  Módulo de Entrevistas (migration 152)
// ============================================================

function normalizeInterviewee(obj, fallbackName) {
  if (!obj || typeof obj !== 'object') return { name: fallbackName || '' }
  return {
    name: obj.name || '',
    role: obj.role || '',
    bio: obj.bio || '',
    avatar: obj.avatar || (obj.name || '').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
    avatarBg: obj.avatarBg || '#00493a',
  }
}

/**
 * Normaliza a lista de entrevistados (até 5). Aceita o formato antigo
 * (objeto único) ou o novo (array). Filtra entradas vazias e guarda sempre
 * como array JSONB.
 */
function normalizeInterviewees(list, fallbackName) {
  const raw = Array.isArray(list) ? list : list ? [list] : []
  return raw
    .filter((p) => p && typeof p === 'object')
    .map((p) => normalizeInterviewee(p, fallbackName))
    .filter((p) => p.name || p.role || p.bio)
    .slice(0, 5)
}

/**
 * Upsert de um entrevistado no registo (interview_people) — devolve o id
 * (novo ou existente). Mesmas regras da migração 154 (role como campo
 * distintivo, no lugar da institution dos autores científicos):
 *   1. nome + role iguais (ambas conhecidas) → mesma pessoa
 *   2. nome igual e um dos lados sem role → funde (só se único)
 *   3. roles conhecidos e diferentes → pessoa nova (slug único)
 */
async function upsertPerson(supabase, p) {
  const name = String(p.name || '').trim()
  const role = String(p.role || '').trim() || null
  const fields = {
    name,
    role: role || null,
    bio: p.bio || null,
    avatar: p.avatar || null,
    avatar_bg: p.avatarBg || '#00493a',
  }

  // Regra 1: nome + role iguais
  if (role) {
    const { data: exact } = await supabase
      .from('interview_people')
      .select('id')
      .eq('name', name)
      .eq('role', role)
      .maybeSingle()
    if (exact) {
      await supabase
        .from('interview_people')
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq('id', exact.id)
      return exact.id
    }
  }

  // Regra 2: nome igual e um dos lados sem role → funde (só se único)
  const { data: sameName } = await supabase
    .from('interview_people')
    .select('id, role')
    .eq('name', name)
    .limit(2)
  if (sameName && sameName.length === 1 && (!sameName[0].role || !role)) {
    await supabase
      .from('interview_people')
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq('id', sameName[0].id)
    return sameName[0].id
  }

  // Regra 3: cria novo com slug único (desambiguado)
  const baseSlug = slugify(name) || 'entrevistado'
  let slug = baseSlug
  let n = 2
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { data: clash } = await supabase
      .from('interview_people')
      .select('id')
      .eq('slug', slug)
      .maybeSingle()
    if (!clash) break
    slug = `${baseSlug}-${n}`
    n += 1
  }

  const { data: created, error } = await supabase
    .from('interview_people')
    .insert({ ...fields, slug })
    .select('id')
    .single()
  if (error) throw error
  return created.id
}

/**
 * Sincroniza o registo interview_people + junction interview_person_links
 * a partir do JSONB canónico `interviewee` da entrevista (154). Mesmas
 * regras da migração 154. A junction é reconstruída (delete + insert) —
 * idempotente, pode correr em cada save.
 */
async function syncInterviewPeople(supabase, interviewId, interviewees) {
  if (!Array.isArray(interviewees)) interviewees = []

  await supabase.from('interview_person_links').delete().eq('interview_id', interviewId)
  if (interviewees.length === 0) return

  const links = []
  for (let i = 0; i < interviewees.length; i++) {
    const personId = await upsertPerson(supabase, interviewees[i])
    links.push({ interview_id: interviewId, person_id: personId, position: i + 1 })
  }

  const { error } = await supabase.from('interview_person_links').insert(links)
  if (error) throw error
}

export async function createInterview(formData) {
  try {
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx

    if (!formData.title || !formData.slug) {
      return { success: false, error: 'Título e slug são obrigatórios.' }
    }

    const interviewData = {
      slug: formData.slug,
      title: formData.title,
      excerpt: formData.excerpt || null,
      category: formData.category || null,
      category_label: formData.category_label || null,
      interviewee: normalizeInterviewees(formData.interviewees || formData.interviewee, ''),
      interviewer: normalizeInterviewee(formData.interviewer, ''),
      date: formData.date || null,
      read_time: formData.read_time ? parseInt(formData.read_time) : null,
      video_duration: formData.video_duration || null,
      thumbnail_url: formData.thumbnail_url || null,
      video_id: formData.video_id || null,
      audio_url: formData.audio_url || null,
      executive_summary: formData.executive_summary || null,
      pull_quotes: Array.isArray(formData.pull_quotes) ? formData.pull_quotes.filter(Boolean) : [],
      qa: Array.isArray(formData.qa) ? formData.qa : [],
      content: formData.content || null,
      references_arr: Array.isArray(formData.references_arr) ? formData.references_arr.filter(Boolean) : [],
      related: Array.isArray(formData.related) ? formData.related.filter(Boolean) : [],
      status: formData.status || 'draft',
      featured: Boolean(formData.featured),
      meta_description: formData.meta_description || null,
    }

    const { data, error } = await supabase
      .from('interviews')
      .insert(interviewData)
      .select('id')
      .single()

    if (error) return { success: false, error: `Erro ao criar entrevista: ${error.message}` }

    // Registo de identidade dos entrevistados (interview_people, migração 154)
    await syncInterviewPeople(supabase, data.id, interviewData.interviewee)

    await logAudit(supabase, user, 'CREATE', 'interviews', data.id, { title: interviewData.title })
    revalidatePath(`/[lang]/admin/entrevistas`, 'page')
    updateTag('interviews')

    return { success: true, id: data.id }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function updateInterview(id, formData) {
  try {
    if (!id) return { success: false, error: 'ID da entrevista é obrigatório.' }

    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx

    const interviewData = {
      slug: formData.slug,
      title: formData.title,
      excerpt: formData.excerpt || null,
      category: formData.category || null,
      category_label: formData.category_label || null,
      interviewee: normalizeInterviewees(formData.interviewees || formData.interviewee, ''),
      interviewer: normalizeInterviewee(formData.interviewer, ''),
      date: formData.date || null,
      read_time: formData.read_time ? parseInt(formData.read_time) : null,
      video_duration: formData.video_duration || null,
      thumbnail_url: formData.thumbnail_url || null,
      video_id: formData.video_id || null,
      audio_url: formData.audio_url || null,
      executive_summary: formData.executive_summary || null,
      pull_quotes: Array.isArray(formData.pull_quotes) ? formData.pull_quotes.filter(Boolean) : [],
      qa: Array.isArray(formData.qa) ? formData.qa : [],
      content: formData.content || null,
      references_arr: Array.isArray(formData.references_arr) ? formData.references_arr.filter(Boolean) : [],
      related: Array.isArray(formData.related) ? formData.related.filter(Boolean) : [],
      status: formData.status || 'draft',
      featured: Boolean(formData.featured),
      meta_description: formData.meta_description || null,
    }

    const { error } = await supabase.from('interviews').update(interviewData).eq('id', id)
    if (error) return { success: false, error: `Erro ao atualizar entrevista: ${error.message}` }

    // Registo de identidade dos entrevistados (interview_people, migração 154)
    await syncInterviewPeople(supabase, id, interviewData.interviewee)

    await logAudit(supabase, user, 'UPDATE', 'interviews', id, { title: interviewData.title })
    revalidatePath(`/[lang]/admin/entrevistas`, 'page')
    updateTag('interviews')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Contador de visualizações — action pública (sem requireAdmin de propósito):
 * qualquer visitante pode incrementar a view de uma entrevista publicada via
 * o RPC `increment_interview_view` (SECURITY DEFINER, só incrementa um
 * contador de entrevistas publicadas — não expõe nem altera mais nada).
 * Best-effort: nunca lança erro (o contador não deve partir a página).
 */
export async function incrementInterviewView(interviewId) {
  try {
    if (!interviewId || typeof interviewId !== 'string' || !UUID_REGEX.test(interviewId)) return
    const supabase = await createClient()
    await supabase.rpc('increment_interview_view', { p_interview_id: interviewId })
  } catch (err) {
    console.error('incrementInterviewView error:', err)
  }
}

export async function toggleInterviewStatus(id, currentStatus) {
  try {
    if (!id) return { success: false, error: 'ID da entrevista é obrigatório.' }

    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx
    const next = currentStatus === 'published' ? 'draft' : 'published'

    const { error } = await supabase
      .from('interviews')
      .update({ status: next })
      .eq('id', id)

    if (error) return { success: false, error: `Erro ao alterar status: ${error.message}` }

    await logAudit(supabase, user, 'UPDATE', 'interviews', id, { status: next })
    updateTag('interviews')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function archiveInterview(id) {
  try {
    if (!id) return { success: false, error: 'ID da entrevista é obrigatório.' }

    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx

    const { data: interview } = await supabase
      .from('interviews')
      .select('title, is_archived')
      .eq('id', id)
      .single()

    if (!interview) return { success: false, error: 'Entrevista não encontrada.' }
    if (interview.is_archived) return { success: true }

    const { error } = await supabase
      .from('interviews')
      .update({ is_archived: true, archived_at: new Date().toISOString(), archived_by: user.id })
      .eq('id', id)

    if (error) return { success: false, error: 'Erro ao arquivar entrevista.' }

    await logAudit(supabase, user, 'ARCHIVE', 'interviews', id, { title: interview.title })
    revalidatePath(`/[lang]/admin/entrevistas`, 'page')
    updateTag('interviews')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function restoreInterview(id) {
  try {
    if (!id) return { success: false, error: 'ID da entrevista é obrigatório.' }

    const ctx = await requireSuperAdmin()
    if (!ctx) return { success: false, error: 'Operação restrita a superadmin.' }

    const { supabase, user } = ctx

    const { error } = await supabase
      .from('interviews')
      .update({ is_archived: false, archived_at: null, archived_by: null })
      .eq('id', id)

    if (error) return { success: false, error: 'Erro ao restaurar entrevista.' }

    await logAudit(supabase, user, 'UPDATE', 'interviews', id, { action: 'restore' })
    revalidatePath(`/[lang]/admin/entrevistas`, 'page')
    updateTag('interviews')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function deleteInterview(id) {
  try {
    if (!id) return { success: false, error: 'ID da entrevista é obrigatório.' }

    const ctx = await requireSuperAdmin()
    if (!ctx) return { success: false, error: 'Operação restrita a superadmin.' }

    const { supabase, user } = ctx

    const { data: interview } = await supabase
      .from('interviews')
      .select('title')
      .eq('id', id)
      .single()

    const { error } = await supabase.from('interviews').delete().eq('id', id)

    if (error) {
      return { success: false, error: 'Erro ao eliminar entrevista.' }
    }

    await logAudit(supabase, user, 'DELETE', 'interviews', id, { title: interview?.title })
    revalidatePath(`/[lang]/admin/entrevistas`, 'page')
    updateTag('interviews')

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

// ============================================================
//  CATEGORIAS DE ENTREVISTAS — CRUD (migração 155)
// ============================================================

export async function createInterviewCategory(formData) {
  try {
    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx

    const name = String(formData.name || '').trim().slice(0, 120)
    const slug = String(formData.slug || '')
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 120)
    if (!name || !slug) {
      return { success: false, error: 'Nome e slug são obrigatórios.' }
    }
    if (!isValidHexColor(formData.color)) {
      return { success: false, error: 'Cor inválida. Use formato hex (#RRGGBB).' }
    }

    const { data, error } = await supabase
      .from('interview_categories')
      .insert({
        slug,
        name,
        color: formData.color,
        sort_order: parseInt(formData.sort_order, 10) || 0,
      })
      .select('id')
      .single()

    if (error) return { success: false, error: `Erro ao criar categoria: ${error.message}` }

    await logAudit(supabase, user, 'CREATE', 'interview_categories', data.id, { name })
    revalidatePath(`/[lang]/admin/entrevistas`, 'page')
    updateTag('interviews')
    return { success: true, id: data.id }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function updateInterviewCategory(id, formData) {
  try {
    if (!id) return { success: false, error: 'ID da categoria é obrigatório.' }

    const ctx = await requireAdmin()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const { supabase, user } = ctx

    const name = String(formData.name || '').trim().slice(0, 120)
    if (!name) return { success: false, error: 'Nome é obrigatório.' }
    if (!isValidHexColor(formData.color)) {
      return { success: false, error: 'Cor inválida. Use formato hex (#RRGGBB).' }
    }

    const { error } = await supabase
      .from('interview_categories')
      .update({
        name,
        color: formData.color,
        sort_order: parseInt(formData.sort_order, 10) || 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)

    if (error) return { success: false, error: `Erro ao atualizar categoria: ${error.message}` }

    await logAudit(supabase, user, 'UPDATE', 'interview_categories', id, { name })
    revalidatePath(`/[lang]/admin/entrevistas`, 'page')
    updateTag('interviews')
    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

export async function deleteInterviewCategory(id) {
  try {
    if (!id) return { success: false, error: 'ID da categoria é obrigatório.' }

    const ctx = await requireSuperAdmin()
    if (!ctx) return { success: false, error: 'Operação restrita a superadmin.' }

    const { supabase, user } = ctx

    // As entrevistas guardam `category` = slug (não o id), por isso resolvemos
    // o slug antes de contar o uso
    const { data: cat } = await supabase
      .from('interview_categories')
      .select('name, slug')
      .eq('id', id)
      .single()
    if (!cat) return { success: false, error: 'Categoria não encontrada.' }

    // Não permitir eliminar categorias com entrevistas não arquivadas
    const { count } = await supabase
      .from('interviews')
      .select('id', { count: 'exact', head: true })
      .eq('category', cat.slug)
      .eq('is_archived', false)
    if (count > 0) {
      return { success: false, error: `Categoria em uso por ${count} entrevista(s). Reatribua ou arquive as entrevistas primeiro.` }
    }

    const { error } = await supabase.from('interview_categories').delete().eq('id', id)
    if (error) return { success: false, error: `Erro ao eliminar categoria: ${error.message}` }

    await logAudit(supabase, user, 'DELETE', 'interview_categories', id, { name: cat?.name })
    revalidatePath(`/[lang]/admin/entrevistas`, 'page')
    updateTag('interviews')
    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}
