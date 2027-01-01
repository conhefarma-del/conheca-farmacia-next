'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { enviarEmailEvento } from '@/lib/email-evento'
import { z } from 'zod'

// SEC-ATH-04: Zod schema para validação de inscrições
const inscriptionFormSchema = z.object({
  nome: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  email: z.string().email('Email inválido'),
  telefone: z.string().min(9, 'Telefone inválido'),
  profissao: z.string().min(1, 'Profissão é obrigatória'),
  genero: z.string().optional(),
  faixa_etaria: z.string().min(1, 'Faixa etária é obrigatória'),
  nivel_escolaridade: z.string().optional(),
  origem_evento: z.string().optional(),
  municipio: z.string().max(80).optional(),
  menor_consentimento: z.boolean().optional(),
  honeypot: z.string().optional(),
}).superRefine((val, ctx) => {
  // Política 2.1 — participantes menores de 18 anos exigem consentimento do responsável legal
  if (val.faixa_etaria === 'menor-18' && val.menor_consentimento !== true) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'O consentimento do responsável legal é obrigatório para participantes menores de idade.',
      path: ['menor_consentimento'],
    })
  }
})

/**
 * Normaliza o telefone para o formato aceite pela constraint
 * `inscricoes_telefone_format` (^\+?\d{4,15}$). O formulário aceita
 * espaços, hífen e parênteses (ex.: "931 564 285"); o validador Edge
 * já limpava o valor, mas o insert guardava o texto original.
 */
function normalizeTelefone(value) {
  return String(value || '').replace(/[\s\-()]/g, '')
}

/**
 * SEC-ATH-05: djb2 hash truncado para rate limiting — não criptográfico,
 * apenas para evitar expor emails raw na tabela auth_attempts.
 */
function hashEmail(email) {
  let hash = 5381
  for (let i = 0; i < email.length; i++) {
    hash = ((hash << 5) + hash + email.charCodeAt(i)) >>> 0
  }
  return hash.toString(16).slice(0, 8)
}

/**
 * SEC-ATH-05: Rate limiting para inscrições — 5 por 5 minutos por email.
 * Usa a RPC check_rate_limit (database-backed, não in-memory).
 */
async function isInscriptionRateLimited(email) {
  try {
    // service-role: a 293 revogou estas RPCs ao anon/authenticated.
    const supabase = createAdminClient()
    const headersList = await headers()
    const ip = headersList.get('x-forwarded-for')?.split(',')[0]?.trim() || null
    const emailHash = hashEmail(email.toLowerCase().trim())

    // Limite próprio de inscrições (migration 312): 5 tentativas por email
    // em 5 min + 20 falhas por IP em 5 min. Sucessos não contam para o IP,
    // por isso IPs partilhados (Wi-Fi, CGNAT) não bloqueiam ninguém.
    const { data, error } = await supabase.rpc('check_inscription_rate_limit', {
      p_ip: ip,
      p_email_hash: emailHash,
      p_email_max: 5,
      p_ip_fail_max: 20,
      p_window_seconds: 300,
    })

    if (error) throw error
    return data === true
  } catch {
    return false // falha aberta — não bloquear por erro de RPC
  }
}

/**
 * SEC-ATH-05: Log tenta de inscrição.
 */
async function logInscriptionAttempt(email, p_success) {
  try {
    // service-role: a 293 revogou estas RPCs ao anon/authenticated.
    const supabase = createAdminClient()
    const headersList = await headers()
    const ip = headersList.get('x-forwarded-for')?.split(',')[0]?.trim() || null
    const emailHash = hashEmail(email.toLowerCase().trim())

    await supabase.rpc('log_auth_attempt', {
      p_ip: ip,
      p_email_hash: emailHash,
      p_attempt_type: 'inscription',
      p_success,
      p_user_id: null,
    })
  } catch {
    // falha silenciosa — não quebrar o fluxo principal
  }
}

// ============================================================
//  Validate critical env vars ONCE at module load (SEC-04)
//  Service Role Key must NEVER be readable from the client; reading it
//  here at module load means a runtime misconfiguration fails fast
//  (on cold start) rather than silently returning 500 per request.
//  Avoids per-request env reads that could leak via stack traces.
// ============================================================
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SERVICE_KEY) {
  throw new Error(
    '[inscription] Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY at module load. Check Vercel env vars.'
  )
}

// ============================================================
//  Rate limit polling (in-memory, per-IP)
//  120 req/min/IP — cobre 1 tab em 30s + 1 tab em 30s sem bloqueios.
//  Lazy GC via `entry.resetAt` no próximo request.
//  NÃO usar para `submitInscription` (já tem rate limit próprio de 5s
//  entre submits em InscricaoPageClient.jsx:11).
// ============================================================
const _rateMap = new Map()
const POLL_LIMIT = { max: 30, windowMs: 60_000 }

function getClientIp(headersList) {
  const xff = headersList.get('x-forwarded-for')
  if (xff) return xff.split(',')[0].trim()
  return headersList.get('x-real-ip') || 'unknown'
}

function checkPollRate(ip) {
  const now = Date.now()
  const entry = _rateMap.get(ip)
  if (!entry || entry.resetAt < now) {
    _rateMap.set(ip, { count: 1, resetAt: now + POLL_LIMIT.windowMs })
    return true
  }
  if (entry.count >= POLL_LIMIT.max) return false
  entry.count += 1
  return true
}

// ============================================================
//  Server Action: apiGetEventInscriptionCount
//  Browser chama isto em vez de `supabase.from('inscricoes')` directo
//  (que seria bloqueado por RLS para `anon`).
//  Corre server-side com Service Role e devolve só `{ count }`.
// ============================================================
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// ============================================================
//  Telemetria estruturada (Commit 1 — 2026-06-17)
//  Cada throw em apiSubmitInscription regista um code + detail
//  no Vercel logs (NÃO expõe PII — só hash do email + slug/IP).
//  Objectivo: confirmar em prod quais das 8 categorias de erro
//  realmente ocorrem antes de ligar i18n mapping (Commit 2).
//  Códigos: invalid_event_id | invalid_event_slug | rate_limited
//  | misconfigured | validation_unreachable | event_not_found
//  | event_full | registration_closed | validation_failed | duplicate
//  | db_insert_error | db_insert_no_id
// ============================================================
function logInscriptionError(code, ctx) {
  console.error('[inscription.submit]', JSON.stringify({
    code,
    ts: new Date().toISOString(),
    ...ctx,
  }))
}

// Strip emails from PostgreSQL error messages before logging — evita PII
// em logs quando um RPC devolve mensagem como
// `duplicate key value violates unique constraint "inscricoes_evento_id_lower_email_key"`.
function sanitizePgMessage(msg) {
  if (!msg) return null
  return String(msg)
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[email]')
    .slice(0, 500)
}

// Server Action contract (2026-06-22 migration throw → return):
// Devolve SEMPRE um objecto. Nunca `throw new Error(...)` para outcomes
// de negócio (duplicate, event_full, rate_limited, etc.).
// - Sucesso: { success: true, inscriptionId, shareCode, emailSent }
// - Erro de negócio: { success: false, code: 'duplicate' | 'event_full' | ..., detail: '...' }
// - Erros verdadeiramente inesperados (RPC abort, fetch network) propagam
//   como throw — esses devem aparecer como 500 / error boundary, não como
//   "mensagem amigável de erro de negócio".
// Porquê: Next.js 16 prod mascara o body de respostas de Server Actions
// que `throw`, deixando `err.message === ''` no client. O contrato return-
// based atravessa a fronteira intacto. Ver memory
// `feedback/nextjs-16-server-action-thrown-error-empty-response.md`.
function fail(code, detail) {
  return { success: false, code, detail: detail || null }
}

export async function apiGetEventInscriptionCount(eventId) {
  if (typeof eventId !== 'string' || !UUID_REGEX.test(eventId)) {
    throw new Error('Invalid eventId')
  }

  const headersList = await headers()
  const ip = getClientIp(headersList)
  if (!checkPollRate(ip)) {
    throw new Error('Rate limit exceeded')
  }

  const supabase = createAdminClient()
  const { count, error } = await supabase
    .from('inscricoes')
    .select('*', { count: 'exact', head: true })
    .eq('evento_id', eventId)
    .eq('status', 'confirmada')

  if (error) {
    console.error('apiGetEventInscriptionCount error:', error)
    throw new Error('Count query failed')
  }
  return { count: count || 0 }
}

// ============================================================
//  Server Action: apiCheckDuplicate (pré-validação client-side)
//  Chamado ANTES de apiSubmitInscription para apanhar emails já
//  inscritos sem depender do body serializado do throw do Server
//  Action (que pode chegar vazio ao client em produção — ver
//  memory `error-masking-hides-rca`). Devolve objecto normal,
//  nunca throw. Falha silenciosa → isDuplicate=false (deixa o
//  submit validar).
// ============================================================
export async function apiCheckDuplicate(eventoId, email) {
  try {
    if (typeof eventoId !== 'string' || !UUID_REGEX.test(eventoId)) {
      return { isDuplicate: false }
    }
    if (!email || typeof email !== 'string') {
      return { isDuplicate: false }
    }

    // SEC-ATH-05: rate-limit no "oráculo de enumeração" (auditoria "O Sentinela"
    // #3). Sem limite, um atacante podia iterar emails contra este endpoint e
    // descobrir quem está inscrito em que evento. Fail-open (devolve vazio) —
    // o check definitivo de duplicados acontece na RPC submit_inscription_v3.
    const headersList = await headers()
    const ip = getClientIp(headersList)
    if (!checkPollRate(ip)) {
      return { isDuplicate: false }
    }

    const supabase = createAdminClient()
    const { data, error } = await supabase
      .from('inscricoes')
      .select('id')
      .eq('evento_id', eventoId)
      .eq('email', email.toLowerCase().trim())
      .neq('status', 'cancelada')
      .limit(1)
    if (error) {
      console.warn('[apiCheckDuplicate] query error (silent):', error.message)
      return { isDuplicate: false }
    }
    return { isDuplicate: !!(data && data.length > 0) }
  } catch (err) {
    console.warn('[apiCheckDuplicate] unexpected error (silent):', err?.message || err)
    return { isDuplicate: false }
  }
}

// ============================================================
//  Server Action: apiSubmitInscription
//  Browser chama isto em vez de `supabase.from('inscricoes').insert()`
//  directo (que estava a falhar com `error: {}` em prod por CORS/RPL).
//  Aqui corre server-side:
//   1. Edge Function `validate-inscription` server-to-server
//      (Authorization: Bearer service_role — bypassa CORS allowlist)
//   2. INSERT em `inscricoes` via Service Role (bypassa RLS anon, errors tipados)
//   3. Email de confirmação fire-and-forget
//  Devolve `{ success, inscriptionId, emailSent }`. PII **nunca** volta
//  ao browser — o `select('id')` só devolve o UUID.
// ============================================================
const SUBMIT_LIMIT = { max: 5, windowMs: 60_000 }  // 5 submits/min por IP+email (defesa em profundidade — InscricaoPageClient já tem 5s client-side)

function checkSubmitRate(ip, emailHash) {
  const now = Date.now()
  // Chave por IP+email: um Wi-Fi/CGNAT partilhado não bloqueia emails diferentes.
  const key = `submit:${ip}:${emailHash}`
  const entry = _rateMap.get(key)
  if (!entry || entry.resetAt < now) {
    _rateMap.set(key, { count: 1, resetAt: now + SUBMIT_LIMIT.windowMs })
    return true
  }
  if (entry.count >= SUBMIT_LIMIT.max) return false
  entry.count += 1
  return true
}

export async function apiSubmitInscription(form, eventoId, eventoSlug, honeypot = '', safeLang = 'pt') {
  // emailHash calculado cedo — usado em TODOS os logs estruturados.
  // Nunca passa PII raw para os logs do Vercel.
  const email = (form?.email || '').toLowerCase().trim()
  const emailHash = hashEmail(email)

  // SEC-ATH-04: Validação de schema Zod
  const parseResult = inscriptionFormSchema.safeParse(form)
  if (!parseResult.success) {
    return fail('validation_failed', 'Dados inválidos: ' + parseResult.error.errors.map(e => e.message).join(', '))
  }
  const logCtx = (extra = {}) => ({
    eventoId, eventoSlug, emailHash, ...extra,
  })

  if (!eventoId || typeof eventoId !== 'string' || !UUID_REGEX.test(eventoId)) {
    logInscriptionError('invalid_event_id', logCtx())
    return fail('invalid_event_id', 'eventoId malformado')
  }
  if (eventoSlug && (typeof eventoSlug !== 'string' || !/^[a-zA-Z0-9\-_]+$/.test(eventoSlug))) {
    logInscriptionError('invalid_event_slug', logCtx())
    return fail('invalid_event_slug', 'eventoSlug malformado')
  }

  // Inscrições fechadas no admin (`registration_enabled = false`): o botão
  // desaparece da página do evento, mas o formulário continua alcançável
  // pelo link directo — sem esta guarda, fechar as inscrições era só UI.
  // Falha antes do rate-limit: um evento fechado não deve gastar tentativas
  // de quem o abriu por engano.
  const { data: eventRegistration } = await createAdminClient()
    .from('events')
    .select('registration_enabled')
    .eq('id', eventoId)
    .maybeSingle()
  if (eventRegistration && eventRegistration.registration_enabled === false) {
    logInscriptionError('registration_closed', logCtx())
    return fail('registration_closed', 'Inscrições fechadas para este evento')
  }

  // SEC-ATH-05: Rate limiting database-backed (5 por 5min por email/IP)
  const rateLimited = await isInscriptionRateLimited(email)
  if (rateLimited) {
    logInscriptionError('rate_limited', logCtx())
    await logInscriptionAttempt(email, false)
    return fail('rate_limited', 'Demasiadas submissões. Tenta novamente em 5 minutos.')
  }

  const headersList = await headers()
  const ip = getClientIp(headersList)
  if (!checkSubmitRate(ip, emailHash)) {
    logInscriptionError('rate_limited', logCtx({ ip }))
    return fail('rate_limited', 'Demasiadas submissões em pouco tempo')
  }

  const supabaseUrl = SUPABASE_URL
  const serviceKey = SERVICE_KEY

  // 1. Validate via Edge Function (server-to-server — bypassa CORS allowlist do browser)
  const fnRes = await fetch(`${supabaseUrl}/functions/v1/validate-inscription`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${serviceKey}`,
      // O validador exige o segredo partilhado (auditoria 2026-10-30):
      // a anon key é pública, portanto o `apikey` não autenticava nada.
      'x-internal-key': process.env.EDGE_INTERNAL_KEY,
    },
    body: JSON.stringify({
      nome: (form.nome || '').trim(),
      email: (form.email || '').toLowerCase().trim(),
      telefone: normalizeTelefone(form.telefone),
      profissao: form.profissao,
      genero: form.genero,
      faixa_etaria: form.faixa_etaria,
      nivel_escolaridade: form.nivel_escolaridade,
      origem_evento: form.origem_evento || null,
      menor_consentimento: form.menor_consentimento || false,
      evento_slug: eventoSlug || null,
      honeypot: honeypot || null,
    }),
  })

  let validation
  try {
    validation = await fnRes.json()
  } catch (e) {
    console.error('apiSubmitInscription: validate-inscription returned non-JSON', e)
    logInscriptionError('validation_unreachable', logCtx({ status: fnRes.status }))
    return fail('validation_unreachable', 'Resposta inválida do validador')
  }

  if (!fnRes.ok) {
    // Mapear status → código semântico com base no JSON.error que a Edge devolve.
    // 400 = validation_failed | 404 = event_not_found | 409 = duplicate | event_full
    // 429 = rate_limited
    let code = 'validation_failed'
    if (fnRes.status === 404) code = 'event_not_found'
    else if (fnRes.status === 409) {
      if (validation?.error === 'duplicate') code = 'duplicate'
      else if (validation?.error === 'event_full') code = 'event_full'
      else code = 'validation_failed' // 409 com error desconhecido → fallback seguro
    } else if (fnRes.status === 429) {
      code = 'rate_limited'
    }
    if (validation?.error) console.error('[inscription] validate-inscription error:', validation.error)
    logInscriptionError(code, logCtx({ status: fnRes.status, detail: validation?.error || null }))
    if (code === 'validation_failed') await logInscriptionAttempt(email, false)
    return fail(code, validation?.message || null)
  }

  if (validation.isDuplicate || validation.error === 'duplicate') {
    logInscriptionError('duplicate', logCtx())
    return fail('duplicate', null)
  }

  // 2. Atomic submit via SECURITY DEFINER RPC — garante capacity + duplicate
  //    + insert numa única transacção (FOR UPDATE em events). A v3 devolve o
  //    id e o share_code no RETURNING e grava user_id/municipio no insert,
  //    pelo que não há SELECT/UPDATE posteriores.
  const supabase = createAdminClient()
  const session = await createClient()
  const {
    data: { user: sessionUser },
  } = await session.auth.getUser()
  const municipio = String(form.municipio || '').trim().slice(0, 80)

  const { data: rpcResult, error: rpcErr } = await supabase.rpc('submit_inscription_v3', {
    p_evento_id: eventoId,
    p_email: form.email.toLowerCase().trim(),
    p_form: {
      nome: form.nome.trim(),
      telefone: normalizeTelefone(form.telefone),
      profissao: form.profissao,
      genero: form.genero || '',
      faixa_etaria: form.faixa_etaria || '',
      nivel_escolaridade: form.nivel_escolaridade || '',
      origem_evento: form.origem_evento || '',
      menor_consentimento: form.menor_consentimento || false,
      evento_slug: eventoSlug || '',
      municipio,
      user_id: sessionUser?.id || '',
    },
  })

  if (rpcErr) {
    console.error('[inscription] submit_inscription_v3 RPC error:', rpcErr)
    logInscriptionError('db_insert_error', logCtx({
      pgCode: rpcErr.code,
      pgMessage: sanitizePgMessage(rpcErr.message),
    }))
    return fail('db_insert_error', 'Erro ao guardar inscrição')
  }

  // A RPC devolve uma linha { code, id, share_code }.
  const rpcRow = Array.isArray(rpcResult) ? rpcResult[0] : rpcResult
  const rpcCode = rpcRow && typeof rpcRow.code === 'string' ? rpcRow.code : null
  if (!rpcCode) {
    logInscriptionError('db_insert_no_id', logCtx())
    return fail('db_insert_no_id', 'Resposta vazia do servidor')
  }

  if (rpcCode === 'duplicate') {
    logInscriptionError('duplicate', logCtx())
    return fail('duplicate', null)
  }
  if (rpcCode === 'event_full') {
    logInscriptionError('event_full', logCtx())
    return fail('event_full', 'Evento completo')
  }
  if (rpcCode === 'event_not_found') {
    logInscriptionError('event_not_found', logCtx())
    return fail('event_not_found', 'Evento não encontrado')
  }
  if (rpcCode === 'invalid_input') {
    logInscriptionError('invalid_input', logCtx())
    await logInscriptionAttempt(email, false)
    return fail('invalid_input', 'Dados inválidos')
  }
  if (rpcCode !== 'ok') {
    logInscriptionError('db_insert_no_id', logCtx({ code: rpcCode }))
    return fail('db_insert_no_id', 'Resposta inválida do servidor')
  }

  // RPC retornou 'ok': id e share_code vêm da própria transacção.
  const inscriptionId = rpcRow?.id ? String(rpcRow.id) : ''
  const shareCode = String(rpcRow?.share_code || '')

  // 3. Email de confirmação — agendado depois da resposta com `after()`.
  // O envio já não bloqueia o utilizador; uma falha fica no log estruturado
  // e o comprovativo continua disponível na página de sucesso.
  let emailSent = true
  after(async () => {
    try {
      const emailRes = await fetch(`${supabaseUrl}/functions/v1/send-inscription-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serviceKey}`,
          // SEC (vistoria 2026-08-11): a Edge exige o segredo partilhado.
          'x-internal-key': process.env.EDGE_INTERNAL_KEY,
        },
        body: JSON.stringify({
          email: form.email.toLowerCase().trim(),
          nome: form.nome.trim(),
          evento_slug: eventoSlug,
          inscription_id: inscriptionId,
          share_code: shareCode,
          lang: safeLang,
        }),
      })
      if (!emailRes.ok) {
        logInscriptionError('email_send_failed', { emailStatus: emailRes.status, slug: eventoSlug })
      }
    } catch (err) {
      logInscriptionError('email_send_network_error', {
        reason: err?.cause?.code || err?.name || 'unknown',
        slug: eventoSlug,
      })
    }
  })

  // Log sucesso da inscrição (antes de tentar enviar email)
  await logInscriptionAttempt(form.email.toLowerCase().trim(), true)

  // `inscriptionId` foi calculado acima via RPC; defensivamente verificar.
  if (!inscriptionId) {
    console.error('[inscription] RPC returned no id')
    logInscriptionError('db_insert_no_id', logCtx({}))
    return fail('db_insert_no_id', 'RPC devolveu sem id')
  }

  return { success: true, inscriptionId, shareCode, emailSent }
}

// ============================================================
//  Lista de espera
//  Só quando o evento está cheio. Não ocupa vaga; a promoção acontece
//  na RPC de cancelamento (300), por ordem de chegada.
// ============================================================
export async function apiJoinWaitlist(form, eventoId, eventoSlug, lang = 'pt') {
  const email = (form?.email || '').toLowerCase().trim()
  const parseResult = inscriptionFormSchema.safeParse(form)
  if (!parseResult.success) {
    return { success: false, code: 'validation_failed' }
  }

  if (!eventoId || typeof eventoId !== 'string' || !UUID_REGEX.test(eventoId)) {
    return { success: false, code: 'invalid_event_id' }
  }

  // Mesma regra da inscrição: evento com as inscrições fechadas não aceita
  // lista de espera (uma vaga libertada não pode promover ninguém).
  const { data: eventRegistration } = await createAdminClient()
    .from('events')
    .select('registration_enabled')
    .eq('id', eventoId)
    .maybeSingle()
  if (eventRegistration && eventRegistration.registration_enabled === false) {
    return { success: false, code: 'registration_closed' }
  }

  if (await isInscriptionRateLimited(email)) {
    return { success: false, code: 'rate_limited' }
  }

  const supabase = createAdminClient()
  const session = await createClient()
  const {
    data: { user: sessionUser },
  } = await session.auth.getUser()

  const { data, error } = await supabase.rpc('join_waitlist', {
    p_evento_id: eventoId,
    p_email: email,
    p_form: {
      nome: form.nome.trim(),
      telefone: normalizeTelefone(form.telefone),
      profissao: form.profissao,
      genero: form.genero || '',
      faixa_etaria: form.faixa_etaria || '',
      nivel_escolaridade: form.nivel_escolaridade || '',
      origem_evento: form.origem_evento || '',
      menor_consentimento: form.menor_consentimento || false,
      evento_slug: eventoSlug || '',
      municipio: String(form.municipio || '').trim().slice(0, 80),
      user_id: sessionUser?.id || '',
    },
  })

  if (error) return { success: false, code: 'db_insert_error' }

  const code = typeof data === 'string' ? data : null
  if (code === 'ok') {
    await logInscriptionAttempt(email, true)

    // Confirmação da entrada na fila. A Edge lê nome/email/evento pelo id
    // (nunca por email) e só envia a linhas em `lista_espera`.
    const { data: inserida } = await supabase
      .from('inscricoes')
      .select('id')
      .eq('evento_id', eventoId)
      .eq('email', email)
      .eq('status', 'lista_espera')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (inserida?.id) {
      const inscriptionId = String(inserida.id)
      after(async () => {
        const { failed } = await enviarEmailEvento('waitlist_joined', [
          { id: inscriptionId },
        ])
        if (failed > 0) {
          console.error('[inscription] waitlist_joined email failed', { eventoId, inscriptionId })
        }
      })
    }

    return { success: true }
  }

  if (code === 'invalid_input') await logInscriptionAttempt(email, false)
  return { success: false, code: code || 'db_insert_error' }
}
