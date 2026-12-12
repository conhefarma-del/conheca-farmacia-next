'use server'

import { getAdminSession } from '@/lib/admin-guard'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Gestão dos administradores do painel — só para superadmin.
 *
 * As contas vivem em dois sítios: o login em `auth.users` (Supabase Auth) e o
 * perfil e o nível em `admin_users`. Criar a conta exige o cliente com a chave
 * de serviço; por isso tudo aqui corre no servidor e é guardado antes de tocar
 * em qualquer coisa.
 */

const ROLES = ['admin', 'superadmin']

const NOME_MIN = 2
const PASS_MIN = 10

/** Sessão + nível superadmin. Devolve `{ ctx }` ou `{ error }`. */
async function exigirSuperadmin() {
  const ctx = await getAdminSession()
  if (!ctx) return { error: 'Sessão expirada. Faça login novamente.' }
  if (ctx.role !== 'superadmin') {
    return { error: 'Só um superadmin pode gerir administradores.' }
  }
  return { ctx }
}

function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim())
}

/** Quantos superadmins existem hoje. Serve para não ficar sem nenhum. */
async function contarSuperadmins(admin, excluirUserId) {
  const { data } = await admin.from('admin_users').select('user_id').eq('role', 'superadmin')
  return (data || []).filter((row) => row.user_id !== excluirUserId).length
}

/**
 * Lista os administradores com o último acesso.
 * O último acesso vive em `auth.users`, por isso vem do cliente de serviço.
 */
export async function listAdminUsers() {
  const guarda = await exigirSuperadmin()
  if (guarda.error) return { success: false, error: guarda.error, users: [] }

  try {
    const admin = createAdminClient()

    const { data: rows, error } = await admin
      .from('admin_users')
      .select('user_id, name, email, role, created_at')
      .order('created_at', { ascending: true })

    if (error) return { success: false, error: 'Não foi possível ler os administradores.', users: [] }

    // Último acesso e email confirmado vêm do Auth (página 1, 200 por página).
    const acessos = new Map()
    const { data: authList } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 })
    ;(authList?.users || []).forEach((u) => {
      acessos.set(u.id, {
        lastSignInAt: u.last_sign_in_at || null,
        confirmed: Boolean(u.email_confirmed_at || u.confirmed_at),
      })
    })

    const users = (rows || []).map((row) => ({
      userId: row.user_id,
      name: row.name || '',
      email: row.email || '',
      role: row.role || 'admin',
      createdAt: row.created_at || null,
      lastSignInAt: acessos.get(row.user_id)?.lastSignInAt || null,
      confirmed: acessos.get(row.user_id)?.confirmed ?? false,
    }))

    return { success: true, users }
  } catch {
    return { success: false, error: 'Erro ao ler os administradores.', users: [] }
  }
}

/**
 * Cria a conta de login e a linha em `admin_users`.
 * A palavra-passe é provisória: a pessoa muda-a nas Definições e inscreve o
 * segundo fator no primeiro login.
 */
export async function createAdminAccount({ name, email, password, role }) {
  const guarda = await exigirSuperadmin()
  if (guarda.error) return { success: false, error: guarda.error }

  const nome = String(name || '').trim()
  const mail = String(email || '').trim().toLowerCase()
  const nivel = ROLES.includes(role) ? role : 'admin'

  if (nome.length < NOME_MIN) return { success: false, error: 'O nome precisa de pelo menos 2 letras.' }
  if (!emailValido(mail)) return { success: false, error: 'Email inválido.' }
  if (String(password || '').length < PASS_MIN) {
    return { success: false, error: `A palavra-passe provisória precisa de pelo menos ${PASS_MIN} caracteres.` }
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return { success: false, error: 'A palavra-passe provisória precisa de letras e números.' }
  }

  try {
    const admin = createAdminClient()

    const { data: criado, error: authError } = await admin.auth.admin.createUser({
      email: mail,
      password,
      email_confirm: true,
    })

    if (authError || !criado?.user) {
      const jaExiste = /already|exists|registered/i.test(authError?.message || '')
      return {
        success: false,
        error: jaExiste ? 'Já existe uma conta com este email.' : 'Não foi possível criar a conta de login.',
      }
    }

    const { error: perfilError } = await admin.from('admin_users').insert({
      user_id: criado.user.id,
      name: nome,
      email: mail,
      role: nivel,
    })

    // Se o perfil falhar, a conta de login não pode ficar órfã.
    if (perfilError) {
      await admin.auth.admin.deleteUser(criado.user.id)
      return { success: false, error: 'Não foi possível guardar o perfil de administrador.' }
    }

    return { success: true, userId: criado.user.id }
  } catch {
    return { success: false, error: 'Erro ao criar o administrador.' }
  }
}

/** Muda o nível. Ninguém muda o próprio nível; o último superadmin fica. */
export async function updateAdminRole({ userId, role }) {
  const guarda = await exigirSuperadmin()
  if (guarda.error) return { success: false, error: guarda.error }

  if (!ROLES.includes(role)) return { success: false, error: 'Nível inválido.' }
  if (userId === guarda.ctx.user.id) {
    return { success: false, error: 'Não pode mudar o seu próprio nível.' }
  }

  try {
    const admin = createAdminClient()

    const { data: atual } = await admin
      .from('admin_users')
      .select('role')
      .eq('user_id', userId)
      .single()

    if (!atual) return { success: false, error: 'Administrador não encontrado.' }

    if (atual.role === 'superadmin' && role !== 'superadmin') {
      const restantes = await contarSuperadmins(admin, userId)
      if (restantes === 0) {
        return { success: false, error: 'Tem de ficar pelo menos um superadmin.' }
      }
    }

    const { error } = await admin.from('admin_users').update({ role }).eq('user_id', userId)
    if (error) return { success: false, error: 'Não foi possível mudar o nível.' }

    return { success: true }
  } catch {
    return { success: false, error: 'Erro ao mudar o nível.' }
  }
}

/** Elimina a conta e o perfil. Ninguém elimina a própria conta. */
export async function deleteAdminAccount(userId) {
  const guarda = await exigirSuperadmin()
  if (guarda.error) return { success: false, error: guarda.error }

  if (userId === guarda.ctx.user.id) {
    return { success: false, error: 'Não pode eliminar a sua própria conta.' }
  }

  try {
    const admin = createAdminClient()

    const { data: atual } = await admin
      .from('admin_users')
      .select('role')
      .eq('user_id', userId)
      .single()

    if (atual?.role === 'superadmin') {
      const restantes = await contarSuperadmins(admin, userId)
      if (restantes === 0) {
        return { success: false, error: 'Tem de ficar pelo menos um superadmin.' }
      }
    }

    const { error: perfilError } = await admin.from('admin_users').delete().eq('user_id', userId)
    if (perfilError) return { success: false, error: 'Não foi possível remover o perfil.' }

    // Se a conta de login não existir, o perfil já foi removido: não é erro.
    await admin.auth.admin.deleteUser(userId)

    return { success: true }
  } catch {
    return { success: false, error: 'Erro ao eliminar o administrador.' }
  }
}
