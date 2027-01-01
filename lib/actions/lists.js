'use server'

import { getAdminSession } from '@/lib/admin-guard'
import { maskEmail } from '@/lib/validar'

import { createClient } from '@/lib/supabase/server'
// SEC-ATH-02: verificação única em `@/lib/admin-guard` (sessão + role).
const requireAdmin = getAdminSession

// ============================================================
//  ARTIGOS — List + Stats + Analytics
// ============================================================

/**
 * Buscar todos os artigos para admin (incluindo drafts).
 * SEC-API-03: colunas explícitas.
 */
export async function getAllArticlesAdmin() {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const { data, error } = await supabase
      .from('articles')
      .select('id, slug, title, excerpt, category, category_label, image_url, status, author_name, author_role, published_date, read_time, view_count, share_count, total_reading_time, featured, is_archived, archived_at, archived_by')
      .order('published_date', { ascending: false })

    if (error) return []
    return data || []
  } catch {
    return []
  }
}

/**
 * Estatísticas de artigos (total, published, drafts).
 */
export async function getArticleStats() {
  const ctx = await requireAdmin()
  if (!ctx) return { total: 0, published: 0, drafts: 0 }

  const { supabase } = ctx

  try {
    const [totalResult, publishedResult, archivedResult] = await Promise.all([
      supabase
        .from('articles')
        .select('*', { count: 'exact', head: true }),
      supabase
        .from('articles')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'published'),
      supabase
        .from('articles')
        .select('*', { count: 'exact', head: true })
        .eq('is_archived', true),
    ])

    const total = totalResult.count || 0
    const published = publishedResult.count || 0
    const archived = archivedResult.count || 0

    return { total, published, drafts: total - published, archived }
  } catch {
    return { total: 0, published: 0, drafts: 0, archived: 0 }
  }
}

/**
 * Métricas dos artigos com mais visitas: vistas, partilhas e leitura.
 * Uma só consulta serve a tabela inteira, porque as três colunas vêm juntas.
 * SEC-API-03: colunas explícitas.
 */
export async function getArticleMetrics(limit = 3) {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const { data, error } = await supabase
      .from('articles')
      .select('title, slug, view_count, share_count, total_reading_time')
      .eq('status', 'published')
      .order('view_count', { ascending: false })
      .limit(limit)

    if (error) return []
    return data || []
  } catch {
    return []
  }
}

// ============================================================
//  EVENTOS — List + Stats + Analytics
// ============================================================

/**
 * Buscar todos os eventos para admin (incluindo drafts).
 * SEC-API-03: colunas explícitas.
 */
export async function getAllEventsAdmin() {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const { data: events, error } = await supabase
      .from('events')
      .select('id, slug, title, excerpt, category, category_label, image_url, status, date, time, end_time, location, type, capacity, registration_link, registration_enabled, view_count, featured, is_archived, archived_at, archived_by')
      .order('date', { ascending: false })

    if (error) return []

    // Contar inscrições por evento a partir da tabela inscricoes (FK by evento_id UUID)
    const ids = (events || []).map(e => e.id).filter(Boolean)
    if (ids.length === 0) return events || []

    const { data: inscricoes } = await supabase
      .from('inscricoes')
      .select('evento_id')
      .in('evento_id', ids)

    // Contar por id
    const countMap = {}
    for (const row of inscricoes || []) {
      countMap[row.evento_id] = (countMap[row.evento_id] || 0) + 1
    }

    return (events || []).map(e => ({
      ...e,
      inscricoes_count: countMap[e.id] || 0,
    }))
  } catch {
    return []
  }
}

/**
 * Estatísticas de eventos.
 */
export async function getEventStats() {
  const ctx = await requireAdmin()
  if (!ctx) return { total: 0, published: 0, drafts: 0 }

  const { supabase } = ctx

  try {
    const [totalResult, publishedResult, archivedResult] = await Promise.all([
      supabase
        .from('events')
        .select('*', { count: 'exact', head: true }),
      supabase
        .from('events')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'published'),
      supabase
        .from('events')
        .select('*', { count: 'exact', head: true })
        .eq('is_archived', true),
    ])

    const total = totalResult.count || 0
    const published = publishedResult.count || 0
    const archived = archivedResult.count || 0

    return { total, published, drafts: total - published, archived }
  } catch {
    return { total: 0, published: 0, drafts: 0, archived: 0 }
  }
}

/** Dias até à data, contados em Africa/Luanda. */
function daysUntil(dateValue) {
  if (!dateValue) return null

  const dayFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Luanda',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })

  const today = dayFormat.format(new Date())
  const target = dayFormat.format(new Date(dateValue))
  const diff = Date.parse(`${target}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)

  return Math.round(diff / 86_400_000)
}

/**
 * Métricas dos eventos com mais visitas: vistas, lotação e dias que faltam.
 *
 * A lotação precisa do `id` do evento para contar as linhas de
 * `inscricoes.evento_id`. Sem `id` na consulta, a contagem fica a zero.
 */
export async function getEventMetrics(limit = 3) {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const { data: events, error } = await supabase
      .from('events')
      .select('id, title, slug, view_count, capacity, date')
      .eq('status', 'published')
      .order('view_count', { ascending: false })
      .limit(limit)

    if (error || !events || events.length === 0) return []

    const ids = events.map((event) => event.id).filter(Boolean)
    const countMap = {}

    if (ids.length > 0) {
      const { data: inscricoes } = await supabase
        .from('inscricoes')
        .select('evento_id')
        .in('evento_id', ids)

      for (const row of inscricoes || []) {
        countMap[row.evento_id] = (countMap[row.evento_id] || 0) + 1
      }
    }

    return events.map((event) => {
      const inscritos = countMap[event.id] || 0
      const capacity = Number(event.capacity) || 0

      return {
        ...event,
        inscritos,
        capacity,
        lotacao: capacity > 0 ? Math.round((inscritos / capacity) * 100) : null,
        dias: daysUntil(event.date),
      }
    })
  } catch {
    return []
  }
}

// ============================================================
//  LIVES — List + Stats + Analytics
// ============================================================

/**
 * Buscar todas as lives para admin (incluindo drafts).
 * SEC-API-03: colunas explícitas.
 */
export async function getAllLivesAdmin() {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const { data, error } = await supabase
      .from('lives')
      .select('id, slug, title, excerpt, category, category_label, image_url, status, date, time, end_time, platform, access_link, view_count, access_count, download_count, featured, is_archived, archived_at, archived_by')
      .order('date', { ascending: false })

    if (error) return []
    return data || []
  } catch {
    return []
  }
}

/**
 * Estatísticas de lives.
 */
export async function getLiveStats() {
  const ctx = await requireAdmin()
  if (!ctx) return { total: 0, published: 0, drafts: 0 }

  const { supabase } = ctx

  try {
    const [totalResult, publishedResult, archivedResult] = await Promise.all([
      supabase
        .from('lives')
        .select('*', { count: 'exact', head: true }),
      supabase
        .from('lives')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'published'),
      supabase
        .from('lives')
        .select('*', { count: 'exact', head: true })
        .eq('is_archived', true),
    ])

    const total = totalResult.count || 0
    const published = publishedResult.count || 0
    const archived = archivedResult.count || 0

    return { total, published, drafts: total - published, archived }
  } catch {
    return { total: 0, published: 0, drafts: 0, archived: 0 }
  }
}

/**
 * Top lives por métrica.
 */
export async function getTopLives(metric = 'views', limit = 3) {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const orderColumn = metric === 'access'
      ? 'access_count'
      : metric === 'downloads'
        ? 'download_count'
        : 'view_count'

    const { data, error } = await supabase
      .from('lives')
      .select(`title, slug, ${orderColumn}`)
      .eq('status', 'published')
      .order(orderColumn, { ascending: false })
      .limit(limit)

    if (error) return []
    return data || []
  } catch {
    return []
  }
}

// ============================================================
//  ENTREVISTAS — Lista para CMS (Módulo de Entrevistas, migration 152)
// ============================================================

export async function getAllInterviewsAdmin() {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const { data, error } = await supabase
      .from('interviews')
      .select('id, slug, title, excerpt, category, category_label, interviewee, date, read_time, video_duration, video_id, status, featured, is_archived, archived_at, archived_by, view_count')
      .order('date', { ascending: false })

    if (error) return []
    return data || []
  } catch {
    return []
  }
}

export async function getInterviewStats() {
  const ctx = await requireAdmin()
  if (!ctx) return { total: 0, published: 0, drafts: 0, archived: 0 }

  const { supabase } = ctx

  try {
    const [totalResult, publishedResult, archivedResult] = await Promise.all([
      supabase.from('interviews').select('*', { count: 'exact', head: true }),
      supabase.from('interviews').select('*', { count: 'exact', head: true }).eq('status', 'published'),
      supabase.from('interviews').select('*', { count: 'exact', head: true }).eq('is_archived', true),
    ])

    const total = totalResult.count || 0
    const published = publishedResult.count || 0
    const archived = archivedResult.count || 0

    return { total, published, drafts: total - published, archived }
  } catch {
    return { total: 0, published: 0, drafts: 0, archived: 0 }
  }
}

/**
 * Entrevistas publicadas com mais alcance, para a tabela de métricas.
 *
 * Devolve vistas, partilhas, tempo de leitura e audições. Se a migration 309
 * ainda não estiver aplicada as colunas não existem: o PostgREST devolve erro
 * e devolvemos lista vazia (o painel mostra o estado vazio, não rebenta).
 */
export async function getInterviewMetrics(limit = 3) {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const { data, error } = await supabase
      .from('interviews')
      .select('title, slug, view_count, share_count, total_reading_time, listen_count')
      .eq('status', 'published')
      .order('view_count', { ascending: false })
      .limit(limit)

    if (error) return []
    return data || []
  } catch {
    return []
  }
}

// ============================================================
//  INSCRIÇÕES — Lista para CMS (Inscritos)
// ============================================================

/**
 * Todas as inscrições com dados do evento (id, title, date) para a listagem do CMS.
 * SEC-API-03: colunas explícitas. Ordenado por created_at DESC.
 * Apenas admin+.
 */
/** Procura segura para o `.or()` do PostgREST. */
function sanitizeSearch(term) {
  return String(term || '').replace(/[,()."\\%_]/g, ' ').trim().slice(0, 80)
}

/**
 * Inscrições para o painel, com paginação e filtros no servidor.
 *
 * Devolve o mínimo que a tabela usa — sem telefone, `share_code` nem
 * `certificado_token`. O e-mail vai mascarado; o token do certificado só é
 * pedido quando o admin abre o certificado (`emitirCertificado`).
 */
const ESTADOS_INSCRICAO = new Set(['confirmada', 'lista_espera', 'cancelada'])

export async function getInscricoesAdmin({ page = 1, pageSize = 25, q = '', eventoId = '', estado = '' } = {}) {
  const ctx = await requireAdmin()
  if (!ctx) return { rows: [], total: 0 }

  const { supabase } = ctx
  const safePage = Math.max(1, Number(page) || 1)
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || 25))
  const term = sanitizeSearch(q)
  const filtroEstado = ESTADOS_INSCRICAO.has(estado) ? estado : ''
  const from = (safePage - 1) * safeSize
  const to = from + safeSize - 1

  try {
    let query = supabase
      .from('inscricoes')
      .select(`
        id, nome, email, created_at, evento_id, evento_slug,
        compareceu, status, cancelada_em, menor_consentimento,
        presenca_estado, presenca_confirmada_em, email_rsvp_enviado_em, promovida_em,
        evento:events ( id, title, date )
      `, { count: 'exact' })
      // A fila lê-se por ordem de chegada; tudo o resto continua do mais
      // recente para o mais antigo. O id desempata `created_at` iguais para
      // a posição na fila ser estável entre páginas.
      .order('created_at', { ascending: filtroEstado === 'lista_espera' })
      .order('id', { ascending: filtroEstado === 'lista_espera' })
      .range(from, to)

    if (eventoId) query = query.eq('evento_id', eventoId)
    if (filtroEstado) query = query.eq('status', filtroEstado)
    if (term) query = query.or(`nome.ilike.%${term}%,email.ilike.%${term}%`)

    const { data, count, error } = await query
    if (error) return { rows: [], total: 0 }

    return {
      rows: (data || []).map((row) => ({ ...row, email: maskEmail(row.email) })),
      total: count || 0,
    }
  } catch {
    return { rows: [], total: 0 }
  }
}

/**
 * Contagens por estado para o cabeçalho de /admin/inscritos e para o botão
 * de pedido de confirmação (quantas pessoas vão receber o email).
 * Sem `eventoId`, conta todos os eventos.
 */
export async function getInscricoesResumo(eventoId = '') {
  const vazio = {
    confirmadas: 0,
    lista_espera: 0,
    canceladas: 0,
    rsvp_enviados: 0,
    presencas_confirmadas: 0,
    presencas_nao_vai: 0,
  }
  const ctx = await requireAdmin()
  if (!ctx) return vazio

  const { supabase } = ctx

  const contar = (status) => {
    let query = supabase
      .from('inscricoes')
      .select('*', { count: 'exact', head: true })
      .eq('status', status)
    if (eventoId) query = query.eq('evento_id', eventoId)
    return query
  }

  // Respostas ao pedido de confirmação. «não vão» conta o estado de presença
  // e não o status: quem cancela (pelo link ou pelo painel) fica com
  // `nao_vai`, por isso uma linha cancelada também entra nesta contagem.
  const contarPresenca = (estado) => {
    let query = supabase
      .from('inscricoes')
      .select('*', { count: 'exact', head: true })
      .eq('presenca_estado', estado)
    if (eventoId) query = query.eq('evento_id', eventoId)
    return query
  }

  try {
    let comPedido = supabase
      .from('inscricoes')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'confirmada')
      .not('email_rsvp_enviado_em', 'is', null)
    if (eventoId) comPedido = comPedido.eq('evento_id', eventoId)

    const [confirmadas, lista, canceladas, rsvp, presencasSim, presencasNao] = await Promise.all([
      contar('confirmada'),
      contar('lista_espera'),
      contar('cancelada'),
      comPedido,
      contarPresenca('confirmou'),
      contarPresenca('nao_vai'),
    ])

    return {
      confirmadas: confirmadas?.count || 0,
      lista_espera: lista?.count || 0,
      canceladas: canceladas?.count || 0,
      rsvp_enviados: rsvp?.count || 0,
      presencas_confirmadas: presencasSim?.count || 0,
      presencas_nao_vai: presencasNao?.count || 0,
    }
  } catch {
    return vazio
  }
}

/**
 * Quantas pessoas estão em lista de espera por evento.
 *
 * Alimenta o filtro de `/admin/inscritos` («Título — N em espera»), para o
 * admin ver a fila de cada evento sem ter de abrir um a um. A fila é pequena
 * por natureza; uma query só com `evento_id` evita uma RPC de agregação nova.
 */
export async function getWaitlistPorEvento() {
  const ctx = await requireAdmin()
  if (!ctx) return {}

  try {
    const { data, error } = await ctx.supabase
      .from('inscricoes')
      .select('evento_id')
      .eq('status', 'lista_espera')

    if (error) return {}

    const porEvento = {}
    for (const row of data || []) {
      if (!row.evento_id) continue
      porEvento[row.evento_id] = (porEvento[row.evento_id] || 0) + 1
    }
    return porEvento
  } catch {
    return {}
  }
}

/**
 * Eventos da listagem de inscritos — usados no filtro, no comprovativo e no
 * certificado. Tem de trazer os campos que esses modais leem: sem os
 * `certificado_*` o certificado saía sempre com o template por defeito
 * (parecia que as alterações do admin não ficavam guardadas).
 * Apenas admin+.
 */
export async function getAllEventsForFilter() {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const { data, error } = await supabase
      .from('events')
      .select('id, title, slug, date, time, type, location, capacity, certificado_cor, certificado_texto, certificado_logo_url, certificado_carga_horaria, certificado_assinante_1_nome, certificado_assinante_1_cargo, certificado_assinante_2_nome, certificado_assinante_2_cargo')
      .order('date', { ascending: false })

    if (error) return []
    return data || []
  } catch {
    return []
  }
}

// ============================================================
//  FLASHCARDS — Listas para CMS (decks + cartões)
// ============================================================

/**
 * Decks (todos os estados) com contagem de cartões — para a listagem admin.
 */
export async function getAllFlashcardDecksAdmin() {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const [decksResult, cardsResult] = await Promise.all([
      supabase
        .from('flashcard_decks')
        .select('id, slug, name_pt, description_pt, atc_prefix, color, sort_order, status, is_archived, archived_at')
        .order('sort_order', { ascending: true }),
      supabase.from('flashcards').select('deck_id, status'),
    ])

    if (decksResult.error) return []

    const countByDeck = new Map()
    const publishedByDeck = new Map()
    for (const c of cardsResult.data || []) {
      countByDeck.set(c.deck_id, (countByDeck.get(c.deck_id) || 0) + 1)
      if (c.status === 'published') {
        publishedByDeck.set(c.deck_id, (publishedByDeck.get(c.deck_id) || 0) + 1)
      }
    }

    return (decksResult.data || []).map((d) => ({
      ...d,
      cardCount: countByDeck.get(d.id) || 0,
      publishedCount: publishedByDeck.get(d.id) || 0,
    }))
  } catch {
    return []
  }
}

/**
 * Estatísticas globais dos flashcards para o admin.
 */
export async function getFlashcardStats() {
  const ctx = await requireAdmin()
  if (!ctx) return { decks: 0, publishedDecks: 0, cards: 0, publishedCards: 0, archivedCards: 0 }

  const { supabase } = ctx

  try {
    const [decksResult, cardsResult] = await Promise.all([
      supabase.from('flashcard_decks').select('*', { count: 'exact', head: true }),
      supabase.from('flashcards').select('*', { count: 'exact', head: true }),
    ])
    const publishedDecks = await supabase
      .from('flashcard_decks')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'published')
    const publishedCards = await supabase
      .from('flashcards')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'published')
    const archivedCards = await supabase
      .from('flashcards')
      .select('*', { count: 'exact', head: true })
      .eq('is_archived', true)

    return {
      decks: decksResult.count || 0,
      publishedDecks: publishedDecks.count || 0,
      cards: cardsResult.count || 0,
      publishedCards: publishedCards.count || 0,
      archivedCards: archivedCards.count || 0,
    }
  } catch {
    return { decks: 0, publishedDecks: 0, cards: 0, publishedCards: 0, archivedCards: 0 }
  }
}

/**
 * Cartões de um deck (admin) — para a listagem de cartões no form do deck.
 */
export async function getFlashcardsByDeckAdmin(deckId) {
  const ctx = await requireAdmin()
  if (!ctx) return []

  const { supabase } = ctx

  try {
    const { data, error } = await supabase
      .from('flashcards')
      .select('id, deck_id, drug_id, card_type, front_pt, back_pt, source_note, status, is_archived')
      .eq('deck_id', deckId)
      .order('created_at', { ascending: false })

    if (error) return []
    return data || []
  } catch {
    return []
  }
}

/**
 * Cartão por id (admin) — para o form de edição de cartão.
 */
export async function getFlashcardCardByIdAdmin(id) {
  const ctx = await requireAdmin()
  if (!ctx) return null

  const { supabase } = ctx

  try {
    const { data, error } = await supabase
      .from('flashcards')
      .select('id, deck_id, drug_id, card_type, front_pt, front_en, back_pt, back_en, source_note, status')
      .eq('id', id)
      .single()

    if (error) return null
    return data || null
  } catch {
    return null
  }
}

// ============================================================
//  INSCRIÇÕES — Análise (dashboard de inscritos)
// ============================================================

const GENERO_LABEL = { masculino: 'Masculino', feminino: 'Feminino' }

const PROFISSAO_LABEL = {
  enfermeiro: 'Enfermeiro(a)',
  medico: 'Médico(a)',
  farmaceutico: 'Farmacêutico(a)',
  'estudante-saude': 'Estudante (Saúde)',
  'tecnico-medio-saude': 'Técnico Médio de Saúde',
  'tecnico-radiologia': 'Técnico de Radiologia',
  'tecnico-analises-clinicas': 'Técnico de Análises Clínicas',
  'medico-dentista': 'Médico(a) Dentista',
  'biologo-analista': 'Biólogo(a) / Analista Clínico',
  psicologo: 'Psicólogo(a)',
  nutricionista: 'Nutricionista',
  fisioterapeuta: 'Fisioterapeuta',
  outro: 'Outro',
}

const ESCOLARIDADE_LABEL = {
  'tecnico-profissional': 'Técnico Profissional',
  licenciatura: 'Licenciatura',
  'pos-graduacao-mestrado': 'Pós-graduação / Mestrado',
  doutoramento: 'Doutoramento',
}

const FAIXA_LABEL = {
  'menor-18': 'Menos de 18 anos',
  '18-24': '18 – 24 anos',
  '25-34': '25 – 34 anos',
  '35-44': '35 – 44 anos',
  '45-54': '45 – 54 anos',
  '55+': '55+ anos',
}

const ORIGEM_LABEL = {
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  linkedin: 'LinkedIn',
  'amigo-indicacao': 'Recomendação de amigo',
  outro: 'Outro',
}

function agrupar(rows, campo, labels) {
  const contagem = new Map()
  for (const row of rows) {
    const chave = row?.[campo] ? String(row[campo]) : ''
    const label = chave ? labels[chave] || chave : 'Não indicado'
    contagem.set(label, (contagem.get(label) || 0) + 1)
  }
  return [...contagem.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
}

/** Série diária dos últimos `dias` dias, com os dias vazios a zero. */
function serieDiaria(rows, dias = 30) {
  const porDia = new Map()
  for (const row of rows) {
    if (!row?.created_at) continue
    const dia = String(row.created_at).slice(0, 10)
    porDia.set(dia, (porDia.get(dia) || 0) + 1)
  }

  const hoje = new Date()
  const serie = []
  for (let i = dias - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate() - i))
    const dia = d.toISOString().slice(0, 10)
    serie.push({ dia, inscricoes: porDia.get(dia) || 0 })
  }
  return serie
}

/**
 * Análise agregada das inscrições para o dashboard de inscritos.
 *
 * Lê em páginas de 1000 (limite do PostgREST) para contar todas as linhas,
 * mesmo quando o total passa esse limite. Devolve contagens por género,
 * nível académico, profissão, faixa etária, origem, município e evento,
 * além da série diária dos últimos 30 dias.
 */
export async function getInscricoesAnalitica({ eventoId = '', estado = '' } = {}) {
  const vazio = {
    total: 0,
    confirmadas: 0,
    lista_espera: 0,
    canceladas: 0,
    compareceu: 0,
    genero: [],
    nivel: [],
    profissao: [],
    faixa: [],
    origem: [],
    municipio: [],
    eventos: [],
    serie: [],
  }
  const ctx = await requireAdmin()
  if (!ctx) return vazio

  const { supabase } = ctx
  const filtroEstado = ESTADOS_INSCRICAO.has(estado) ? estado : ''
  const PAGE = 1000
  const rows = []

  try {
    for (let from = 0; ; from += PAGE) {
      let query = supabase
        .from('inscricoes')
        .select(
          'id, genero, faixa_etaria, nivel_escolaridade, profissao, origem_evento, municipio, status, compareceu, created_at, evento_id, evento:events ( id, title )'
        )
        .order('created_at', { ascending: true })
        .range(from, from + PAGE - 1)

      if (eventoId) query = query.eq('evento_id', eventoId)
      if (filtroEstado) query = query.eq('status', filtroEstado)

      const { data, error } = await query
      if (error) break
      rows.push(...(data || []))
      if (!data || data.length < PAGE) break
    }

    const municipio = new Map()
    const eventos = new Map()
    let compareceu = 0
    for (const row of rows) {
      if (row.compareceu) compareceu += 1
      const mun = String(row.municipio || '').trim()
      const munLabel = mun ? mun.replace(/\b\w/g, (c) => c.toUpperCase()) : 'Não indicado'
      municipio.set(munLabel, (municipio.get(munLabel) || 0) + 1)
      const ev = row.evento?.title || 'Sem evento'
      eventos.set(ev, (eventos.get(ev) || 0) + 1)
    }

    return {
      total: rows.length,
      confirmadas: rows.filter((r) => r.status === 'confirmada').length,
      lista_espera: rows.filter((r) => r.status === 'lista_espera').length,
      canceladas: rows.filter((r) => r.status === 'cancelada').length,
      compareceu,
      genero: agrupar(rows, 'genero', GENERO_LABEL),
      nivel: agrupar(rows, 'nivel_escolaridade', ESCOLARIDADE_LABEL),
      profissao: agrupar(rows, 'profissao', PROFISSAO_LABEL),
      faixa: agrupar(rows, 'faixa_etaria', FAIXA_LABEL),
      origem: agrupar(rows, 'origem_evento', ORIGEM_LABEL),
      municipio: [...municipio.entries()]
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 10),
      eventos: [...eventos.entries()]
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value),
      serie: serieDiaria(rows, 30),
    }
  } catch {
    return vazio
  }
}

/**
 * Ficha completa de uma inscrição para o painel de detalhe.
 *
 * Devolve todos os dados que o inscrito preencheu (incluindo e-mail e
 * telefone sem máscara — só para admin autenticado). `null` se não existir.
 */
export async function getInscricaoDetalhe(id) {
  const ctx = await requireAdmin()
  if (!ctx) return null

  const safeId = Number.parseInt(id, 10)
  if (!Number.isFinite(safeId)) return null

  try {
    const { data, error } = await ctx.supabase
      .from('inscricoes')
      .select(
        'id, nome, email, telefone, municipio, genero, faixa_etaria, profissao, nivel_escolaridade, origem_evento, menor_consentimento, status, compareceu, presenca_estado, created_at, evento_id, evento_slug, evento:events ( id, title, date, location )'
      )
      .eq('id', safeId)
      .single()

    if (error) return null
    return data || null
  } catch {
    return null
  }
}
