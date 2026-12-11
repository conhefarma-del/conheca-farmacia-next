'use server'

import { getAdminSession } from '@/lib/admin-guard'

// SEC-ATH-02: verificação única em `@/lib/admin-guard` (sessão + role).
const requireAdmin = getAdminSession

/**
 * Buscar estatísticas do dashboard.
 * SEC-API-03: SELECT com colunas explícitas.
 */
export async function getDashboardStats() {
  const ctx = await requireAdmin()
  if (!ctx) return null

  const { supabase } = ctx

  try {
    const [
      articlesResult,
      eventsResult,
      livesResult,
      usersResult,
      categoriesResult,
      feedbackResult,
    ] = await Promise.all([
      // SEC-API-03: head: true — apenas count, sem dados
      supabase
        .from('articles')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'published'),

      supabase
        .from('events')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'published'),

      supabase
        .from('lives')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'published'),

      supabase
        .from('admin_users')
        .select('*', { count: 'exact', head: true }),

      // Categorias únicas — buscar apenas a coluna category
      Promise.all([
        supabase
          .from('articles')
          .select('category')
          .eq('status', 'published')
          .not('category', 'is', null),
        supabase
          .from('events')
          .select('category')
          .eq('status', 'published')
          .not('category', 'is', null),
        supabase
          .from('lives')
          .select('category')
          .eq('status', 'published')
          .not('category', 'is', null),
      ]),

      // Feedback não lido
      supabase
        .from('drug_feedback')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'novo')
        .eq('is_archived', false),
    ])

    const articles = articlesResult.count || 0
    const events = eventsResult.count || 0
    const lives = livesResult.count || 0
    const users = usersResult.count || 0

    // Contar categorias únicas
    const [artCats, evtCats, liveCats] = categoriesResult
    const allCategories = [
      ...(artCats.data || []).map((r) => r.category),
      ...(evtCats.data || []).map((r) => r.category),
      ...(liveCats.data || []).map((r) => r.category),
    ].filter(Boolean)
    const uniqueCategories = new Set(allCategories).size

    return {
      articles,
      events,
      lives,
      users,
      categories: uniqueCategories,
      total: articles + events + lives,
      newFeedback: feedbackResult.count || 0,
    }
  } catch {
    return {
      articles: 0,
      events: 0,
      lives: 0,
      users: 0,
      categories: 0,
      total: 0,
      newFeedback: 0,
    }
  }
}

/**
 * Buscar timeline de atividades recentes (audit_logs).
 * SEC-API-03: colunas explícitas.
 */
export async function getActivityTimeline(limit = 10) {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const { data, error } = await supabase
      .from('audit_logs')
      .select('id, action, table_name, record_id, created_at, user_email, new_values')
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error) return []
    return data || []
  } catch {
    return []
  }
}

/**
 * Série diária de visitas e inscrições (RPC `admin_dashboard_daily`, migração 308).
 *
 * A agregação vive na base de dados porque o PostgREST não faz GROUP BY. A
 * RPC devolve um ponto por dia, com os dias vazios incluídos, e já aplica a
 * RLS de `page_views` e `inscricoes`.
 *
 * @param {number} days - tamanho da janela (2 a 400; a RPC limita)
 * @returns {Promise<Array<{ dia: string, visitas: number, inscricoes: number }>>}
 */
export async function getDailySeries(days = 7) {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const { data, error } = await supabase.rpc('admin_dashboard_daily', {
      p_days: Number.isFinite(Number(days)) ? Number(days) : 7,
    })

    if (error) return []

    return (data || []).map((row) => ({
      dia: row.dia,
      visitas: row.visitas || 0,
      inscricoes: row.inscricoes || 0,
    }))
  } catch {
    return []
  }
}

/**
 * Buscar distribuição de categorias (articles + events + lives).
 * SEC-API-03: apenas coluna category.
 */
export async function getCategoryDistribution() {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const [articlesResult, eventsResult, livesResult] = await Promise.all([
      supabase
        .from('articles')
        .select('category')
        .eq('status', 'published')
        .not('category', 'is', null),
      supabase
        .from('events')
        .select('category')
        .eq('status', 'published')
        .not('category', 'is', null),
      supabase
        .from('lives')
        .select('category')
        .eq('status', 'published')
        .not('category', 'is', null),
    ])

    const allCategories = [
      ...(articlesResult.data || []).map((r) => r.category),
      ...(eventsResult.data || []).map((r) => r.category),
      ...(livesResult.data || []).map((r) => r.category),
    ].filter(Boolean)

    const categoryCounts = {}
    allCategories.forEach((cat) => {
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1
    })

    const distribution = Object.keys(categoryCounts).map((category) => ({
      category,
      count: categoryCounts[category],
    }))

    distribution.sort((a, b) => b.count - a.count)
    return distribution
  } catch {
    return []
  }
}
