'use server'

import { getAdminSession } from '@/lib/admin-guard'
import { createAdminClient } from '@/lib/supabase/admin'
import { ACCOUNT_ORIGIN } from '@/lib/account-urls'

/**
 * Utilizadores da área de conta (conta.conhecafarmacia.com) — leitura e envio
 * de emails de confirmação/reposição a partir do painel admin.
 *
 * Regras de segurança:
 *   - só `admin` e `superadmin` (`getAdminSession`); nunca chamar do browser
 *     sem passar por uma Server Action;
 *   - a password NUNCA sai daqui — o Auth guarda-a em hash e o admin API nem
 *     a devolve. Só se mostra «tem password» (método `email`) ou «Google»;
 *   - o admin não vê nem copia o link. Os botões só disparam o email do
 *     Supabase para o endereço da conta. Um link copiado dava sessão a quem o
 *     lesse;
 *   - contas de equipa (`admin_users`) e do portal/localizador
 *     (`localizador.admin_users`) ficam de fora: repõem a password onde
 *     entram, não aqui;
 *   - cada envio fica registado em `console.info` com hash do email (sem PII).
 */

const PAGE_SIZE = 25
const MAX_PAGES_USERS = 50 // 50 × 1000 = 50 000 contas, teto de segurança

/** djb2 truncado — só para correlacionar logs, não é criptográfico. */
function hashEmail(email) {
  let hash = 5381
  const s = String(email || '').toLowerCase()
  for (let i = 0; i < s.length; i += 1) {
    hash = ((hash << 5) + hash + s.charCodeAt(i)) >>> 0
  }
  return hash.toString(16).slice(0, 8)
}

function logAcao(acao, email, actorId) {
  console.info(
    `[admin-utilizadores] acao=${acao} emailHash=${hashEmail(email)} actor=${actorId} ts=${new Date().toISOString()}`,
  )
}

/** Ids que não pertencem à área de conta: equipa do site e portal/localizador. */
async function idsDeOutrasAreas(admin) {
  const ids = new Set()
  try {
    const { data } = await admin.from('admin_users').select('user_id')
    for (const row of data || []) if (row.user_id) ids.add(row.user_id)
  } catch {
    // leitura falhou — segue sem esta exclusão
  }
  try {
    const { data } = await admin.schema('localizador').from('admin_users').select('user_id')
    for (const row of data || []) if (row.user_id) ids.add(row.user_id)
  } catch {
    // schema pode não existir neste ambiente
  }
  return ids
}

/** Resumo da conta para a tabela — sem password, sem metadata sensível. */
function mapUser(u) {
  const identities = Array.isArray(u.identities) ? u.identities : []
  const providers = new Set(
    identities.map((i) => i?.provider).filter(Boolean).concat(
      Array.isArray(u.app_metadata?.providers) ? u.app_metadata.providers : [],
      u.app_metadata?.provider ? [u.app_metadata.provider] : [],
    ),
  )
  const temEmail = providers.has('email')
  const temGoogle = providers.has('google')
  return {
    id: u.id,
    email: u.email || '',
    phone: u.phone || '',
    isAnonymous: Boolean(u.is_anonymous),
    createdAt: u.created_at || null,
    confirmedAt: u.email_confirmed_at || u.confirmed_at || null,
    lastSignInAt: u.last_sign_in_at || null,
    confirmed: Boolean(u.email_confirmed_at || u.confirmed_at),
    hasPassword: temEmail,
    google: temGoogle,
    provider: temEmail && temGoogle ? 'email+google' : temEmail ? 'email' : temGoogle ? 'google' : 'outro',
  }
}

/**
 * Lista de contas com pesquisa por email, filtro e paginação.
 *
 * O admin API não pesquisa por email, por isso lê-se em páginas de 1000 e
 * filtra-se aqui. O total é o das contas visíveis (sem equipa/portal).
 */
export async function listarUtilizadores({ page = 1, pageSize = PAGE_SIZE, q = '', estado = '' } = {}) {
  const ctx = await getAdminSession()
  const vazio = {
    rows: [],
    total: 0,
    resumo: { total: 0, confirmados: 0, pendentes: 0, comPassword: 0, google: 0 },
  }
  if (!ctx) return vazio

  const safePage = Math.max(1, Number(page) || 1)
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || PAGE_SIZE))
  const termo = String(q || '').trim().toLowerCase().slice(0, 120)
  const filtro = ['confirmados', 'pendentes', 'comPassword', 'google'].includes(estado) ? estado : ''

  const admin = createAdminClient()
  const excluidos = await idsDeOutrasAreas(admin)

  const todas = []
  try {
    for (let p = 1; p <= MAX_PAGES_USERS; p += 1) {
      const { data, error } = await admin.auth.admin.listUsers({ page: p, perPage: 1000 })
      if (error) return vazio
      const users = data?.users || []
      for (const u of users) {
        if (!excluidos.has(u.id)) todas.push(mapUser(u))
      }
      if (users.length < 1000) break
    }
  } catch {
    return vazio
  }

  todas.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))

  const resumo = {
    total: todas.length,
    confirmados: todas.filter((u) => u.confirmed).length,
    pendentes: todas.filter((u) => !u.confirmed).length,
    comPassword: todas.filter((u) => u.hasPassword).length,
    google: todas.filter((u) => u.google).length,
  }

  let filtradas = todas
  if (termo) filtradas = filtradas.filter((u) => u.email.toLowerCase().includes(termo))
  if (filtro === 'confirmados') filtradas = filtradas.filter((u) => u.confirmed)
  if (filtro === 'pendentes') filtradas = filtradas.filter((u) => !u.confirmed)
  if (filtro === 'comPassword') filtradas = filtradas.filter((u) => u.hasPassword)
  if (filtro === 'google') filtradas = filtradas.filter((u) => u.google)

  const inicio = (safePage - 1) * safeSize
  return {
    rows: filtradas.slice(inicio, inicio + safeSize),
    total: filtradas.length,
    resumo,
  }
}

/**
 * Reenviar o email de confirmação para uma conta ainda por confirmar.
 * O email vai para o endereço da própria conta; o link nunca é devolvido.
 */
export async function reenviarConfirmacaoUtilizador(userId) {
  const ctx = await getAdminSession()
  if (!ctx) return { success: false, error: 'Sem permissão.' }
  if (!ctx.role || !['admin', 'superadmin'].includes(ctx.role)) {
    return { success: false, error: 'Sem permissão.' }
  }
  const id = String(userId || '').trim()
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { success: false, error: 'Conta inválida.' }

  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.getUserById(id)
  if (error || !data?.user?.email) return { success: false, error: 'Conta não encontrada.' }

  const user = data.user
  if (user.email_confirmed_at || user.confirmed_at) {
    return { success: false, error: 'Este email já está confirmado.' }
  }

  const excluidos = await idsDeOutrasAreas(admin)
  if (excluidos.has(user.id)) {
    return { success: false, error: 'Esta conta é da equipa ou do portal e repõe o acesso noutra área.' }
  }

  const { error: resendError } = await admin.auth.resend({
    type: 'signup',
    email: user.email,
    options: { emailRedirectTo: `${ACCOUNT_ORIGIN}/auth/confirm?next=/perfil` },
  })

  if (resendError) {
    const msg = `${resendError.code || ''} ${resendError.message || ''}`.toLowerCase()
    if (msg.includes('rate limit') || msg.includes('too many') || msg.includes('once every')) {
      return { success: false, error: 'Já foi enviado um email há pouco. Espera um minuto.' }
    }
    if (msg.includes('already confirmed') || msg.includes('already been confirmed')) {
      return { success: false, error: 'Este email já está confirmado.' }
    }
    return { success: false, error: 'Não foi possível enviar o email de confirmação.' }
  }

  logAcao('reenviar_confirmacao', user.email, ctx.user?.id)
  return { success: true }
}

/**
 * Enviar o link de reposição de palavra-passe para o email da conta.
 * Só para contas com password (contas só Google não têm password).
 */
export async function enviarReposicaoUtilizador(userId) {
  const ctx = await getAdminSession()
  if (!ctx) return { success: false, error: 'Sem permissão.' }
  if (!ctx.role || !['admin', 'superadmin'].includes(ctx.role)) {
    return { success: false, error: 'Sem permissão.' }
  }
  const id = String(userId || '').trim()
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { success: false, error: 'Conta inválida.' }

  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.getUserById(id)
  if (error || !data?.user?.email) return { success: false, error: 'Conta não encontrada.' }

  const user = data.user
  const temPassword =
    (user.identities || []).some((i) => i?.provider === 'email') ||
    (Array.isArray(user.app_metadata?.providers) && user.app_metadata.providers.includes('email'))
  if (!temPassword) {
    return { success: false, error: 'Esta conta não tem palavra-passe (entra pelo Google).' }
  }

  const excluidos = await idsDeOutrasAreas(admin)
  if (excluidos.has(user.id)) {
    return { success: false, error: 'Esta conta é da equipa ou do portal e repõe o acesso noutra área.' }
  }

  const { error: resetError } = await admin.auth.resetPasswordForEmail(user.email, {
    redirectTo: `${ACCOUNT_ORIGIN}/auth/reset`,
  })

  if (resetError) {
    const msg = `${resetError.code || ''} ${resetError.message || ''}`.toLowerCase()
    if (msg.includes('rate limit') || msg.includes('too many') || msg.includes('once every')) {
      return { success: false, error: 'Já foi enviado um email há pouco. Espera um minuto.' }
    }
    return { success: false, error: 'Não foi possível enviar o link de reposição.' }
  }

  logAcao('enviar_reposicao', user.email, ctx.user?.id)
  return { success: true }
}
