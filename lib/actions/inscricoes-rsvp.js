'use server'

import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAdminSession } from '@/lib/admin-guard'
import { createAdminClient } from '@/lib/supabase/admin'
import { criarTokenPresenca, segredoRsvp, verificarTokenPresenca } from '@/lib/rsvp-token'
import { enviarEmailEvento } from '@/lib/email-evento'

/**
 * Confirmação de presença e lista de espera.
 *
 * Regras (ver `docs/PLANO_LISTA_ESPERA_CONFIRMACAO.md`):
 *   - o email de confirmação é enviado por evento, no servidor; o browser
 *     nunca vê nem envia emails;
 *   - «Sim, vou» marca o RSVP; «Não posso» cancela a inscrição e liberta a
 *     vaga, promovendo o primeiro da fila;
 *   - quem não responde mantém a vaga;
 *   - a promoção é atómica na RPC `promote_waitlist`; o email é um efeito
 *     posterior e a sua falha não desfaz a vaga.
 */

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const INSCRICAO_REGEX = /^(\d{1,18}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const MAX_DESTINATARIOS = 2000

/** `audit_logs` como em `lib/actions/content.js`. */
async function logAudit(supabase, user, action, recordId, newValues) {
  try {
    await supabase.from('audit_logs').insert({
      action,
      table_name: 'inscricoes',
      record_id: String(recordId),
      user_email: user.email,
      new_values: newValues ? JSON.stringify(newValues) : null,
      created_at: new Date().toISOString(),
    })
  } catch {
    // Auditoria não bloqueia a operação.
  }
}

function promovidosDaRpc(row) {
  if (Array.isArray(row?.promoted_ids)) return row.promoted_ids.filter(Boolean)
  return row?.promoted_id ? [row.promoted_id] : []
}

/**
 * Envia o pedido de confirmação de presença a todos os inscritos
 * confirmados de um evento.
 *
 * @param {string} eventoId
 */
export async function pedirConfirmacaoPresenca(eventoId) {
  try {
    if (!UUID_REGEX.test(String(eventoId || ''))) {
      return { success: false, error: 'Evento inválido.' }
    }

    const ctx = await getAdminSession()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const segredo = segredoRsvp()
    if (!segredo) {
      return { success: false, error: 'RSVP_TOKEN_SECRET não está configurado no servidor.' }
    }

    const admin = createAdminClient()
    const { data: evento, error: eventoError } = await admin
      .from('events')
      .select('id, title, date, status, is_archived')
      .eq('id', eventoId)
      .maybeSingle()

    if (eventoError || !evento) return { success: false, error: 'Evento não encontrado.' }
    if (evento.is_archived) return { success: false, error: 'O evento está arquivado.' }

    const hoje = new Date().toISOString().slice(0, 10)
    if (evento.date && evento.date < hoje) {
      return { success: false, error: 'O evento já aconteceu.' }
    }

    // Só inscrições confirmadas recebem o pedido: a lista de espera não tem
    // vaga para confirmar e as canceladas não devem ser contactadas.
    const { data: inscricoes, error: listaError } = await admin
      .from('inscricoes')
      .select('id, created_at')
      .eq('evento_id', eventoId)
      .eq('status', 'confirmada')
      .order('created_at', { ascending: true })
      .limit(MAX_DESTINATARIOS)

    if (listaError) return { success: false, error: 'Não foi possível ler as inscrições.' }

    const destinatarios = (inscricoes || []).map((i) => ({
      id: String(i.id),
      token: criarTokenPresenca(String(i.id), evento.date, segredo),
    }))

    if (destinatarios.length === 0) {
      return { success: true, sent: 0, failed: 0, total: 0 }
    }

    const { sent, failed } = await enviarEmailEvento('rsvp_request', destinatarios)

    if (sent.length > 0) {
      await admin
        .from('inscricoes')
        .update({ email_rsvp_enviado_em: new Date().toISOString() })
        .in('id', sent)
    }

    await logAudit(ctx.supabase, ctx.user, 'UPDATE', eventoId, {
      action: 'pedir_confirmacao_presenca',
      evento: evento.title,
      enviados: sent.length,
      falhados: failed,
    })

    revalidatePath('/[lang]/admin/inscritos', 'page')

    return { success: true, sent: sent.length, failed, total: destinatarios.length }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Envia o pedido de confirmação só às inscrições escolhidas no painel.
 *
 * O botão por evento (`pedirConfirmacaoPresenca`) continua a ser o caminho
 * para avisar todos os confirmados; este serve para reenviar a uma pessoa ou
 * a um grupo pequeno, como a seleção manual da newsletter.
 *
 * @param {string[]} inscricaoIds
 */
export async function pedirConfirmacaoPresencaSelecionados(inscricaoIds) {
  try {
    const ids = [...new Set(Array.isArray(inscricaoIds) ? inscricaoIds : [])]
      .map((id) => String(id))
      .filter((id) => INSCRICAO_REGEX.test(id))

    if (ids.length === 0) {
      return { success: false, error: 'Selecione pelo menos um inscrito.' }
    }
    if (ids.length > 500) {
      return { success: false, error: 'Selecione no máximo 500 inscritos por envio.' }
    }

    const ctx = await getAdminSession()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const segredo = segredoRsvp()
    if (!segredo) {
      return { success: false, error: 'RSVP_TOKEN_SECRET não está configurado no servidor.' }
    }

    const admin = createAdminClient()
    const { data: inscricoes, error } = await admin
      .from('inscricoes')
      .select('id, status, evento:events ( id, title, date, is_archived )')
      .in('id', ids)

    if (error) return { success: false, error: 'Não foi possível ler as inscrições.' }

    const hoje = new Date().toISOString().slice(0, 10)
    const destinatarios = []
    let ignoradas = 0

    for (const inscricao of inscricoes || []) {
      const evento = inscricao.evento
      // Só quem tem vaga confirmada recebe o pedido: a lista de espera não
      // tem nada para confirmar e as canceladas não devem ser contactadas.
      if (
        inscricao.status !== 'confirmada' ||
        !evento ||
        evento.is_archived ||
        (evento.date && evento.date < hoje)
      ) {
        ignoradas += 1
        continue
      }
      destinatarios.push({
        id: String(inscricao.id),
        token: criarTokenPresenca(String(inscricao.id), evento.date, segredo),
      })
    }

    if (destinatarios.length === 0) {
      return {
        success: false,
        error: 'Nenhuma das inscrições selecionadas pode receber o pedido.',
      }
    }

    const { sent, failed } = await enviarEmailEvento('rsvp_request', destinatarios)

    if (sent.length > 0) {
      await admin
        .from('inscricoes')
        .update({ email_rsvp_enviado_em: new Date().toISOString() })
        .in('id', sent)
    }

    await logAudit(ctx.supabase, ctx.user, 'UPDATE', 'lote', {
      action: 'pedir_confirmacao_presenca',
      selecionados: ids.length,
      enviados: sent.length,
      falhados: failed,
      ignorados: ignoradas,
    })

    revalidatePath('/[lang]/admin/inscritos', 'page')

    return {
      success: true,
      sent: sent.length,
      failed,
      skipped: ignoradas,
      total: destinatarios.length,
    }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Resposta do inscrito pelo link do email. A autorização é o token assinado;
 * não há sessão.
 *
 * @param {string} token
 * @param {'sim'|'nao'} resposta
 */
export async function responderPresenca(token, resposta) {
  try {
    if (resposta !== 'sim' && resposta !== 'nao') {
      return { success: false, code: 'invalid_answer' }
    }

    const dados = verificarTokenPresenca(token)
    if (!dados) return { success: false, code: 'invalid_token' }

    const admin = createAdminClient()
    const { data: inscricao } = await admin
      .from('inscricoes')
      .select('id, status, presenca_estado, evento:events ( date )')
      .eq('id', dados.inscricaoId)
      .maybeSingle()

    if (!inscricao) return { success: false, code: 'invalid_token' }
    if (inscricao.status === 'cancelada') return { success: false, code: 'not_active' }

    // O token vale até 2 dias depois do evento; uma resposta tardia não pode
    // alterar a lista nem o certificado.
    const dataEvento = inscricao.evento?.date || null
    if (dataEvento && dataEvento < new Date().toISOString().slice(0, 10)) {
      return { success: false, code: 'too_late' }
    }

    const { data, error } = await admin.rpc('set_presence', {
      p_id: String(inscricao.id),
      p_estado: resposta === 'sim' ? 'confirmou' : 'nao_vai',
      p_actor: null,
      p_is_admin: false,
    })

    if (error) {
      console.error('[rsvp] set_presence falhou', { code: error.code })
      return { success: false, code: 'server_error' }
    }

    const row = Array.isArray(data) ? data[0] : data
    const code = row?.code
    if (code === 'not_found' || code === 'not_active') return { success: false, code: 'not_active' }
    if (code === 'attended' || code === 'event_started') return { success: false, code: 'too_late' }
    if (code === 'not_confirmed') return { success: false, code: 'not_active' }
    if (code !== 'ok') return { success: false, code: 'server_error' }

    const promovidos = promovidosDaRpc(row)
    if (promovidos.length > 0) {
      after(async () => {
        await enviarEmailEvento('waitlist_promoted', promovidos.map((id) => ({ id })))
      })
    }

    // Sem `revalidatePath`: este caminho é público (autorizado só pelo
    // token) e a listagem do admin é `force-dynamic`, logo não há cache para
    // invalidar. Evita dar a quem tem um link um efeito sobre rotas do painel.

    return {
      success: true,
      estado: resposta === 'sim' ? 'confirmou' : 'nao_vai',
      promovidos: promovidos.length,
    }
  } catch {
    return { success: false, code: 'server_error' }
  }
}

/**
 * Marcação no painel: o admin pode registar a mesma resposta que o link
 * produz. «nao_vai» passa pelo cancelamento e promove a fila.
 *
 * @param {string} inscricaoId
 * @param {'pendente'|'confirmou'|'nao_vai'} estado
 */
export async function definirPresencaAdmin(inscricaoId, estado) {
  try {
    if (!INSCRICAO_REGEX.test(String(inscricaoId || ''))) {
      return { success: false, error: 'Inscrição inválida.' }
    }
    if (!['pendente', 'confirmou', 'nao_vai'].includes(estado)) {
      return { success: false, error: 'Estado inválido.' }
    }

    const ctx = await getAdminSession()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const admin = createAdminClient()
    const { data, error } = await admin.rpc('set_presence', {
      p_id: String(inscricaoId),
      p_estado: estado,
      p_actor: ctx.user.id,
      p_is_admin: true,
    })

    if (error) return { success: false, error: 'Não foi possível actualizar a presença.' }

    const row = Array.isArray(data) ? data[0] : data
    if (row?.code === 'attended' || row?.code === 'event_started') {
      return { success: false, error: 'O evento já aconteceu ou a presença já foi registada.' }
    }
    if (row?.code === 'not_active') {
      return { success: false, error: 'A inscrição já não está activa.' }
    }
    if (row?.code === 'not_found') {
      return { success: false, error: 'Inscrição não encontrada.' }
    }
    if (row?.code === 'not_confirmed') {
      return { success: false, error: 'Esta pessoa está na lista de espera.' }
    }
    if (row?.code !== 'ok') {
      return { success: false, error: 'Não foi possível actualizar a presença.' }
    }

    const promovidos = promovidosDaRpc(row)
    if (promovidos.length > 0) {
      after(async () => {
        await enviarEmailEvento('waitlist_promoted', promovidos.map((id) => ({ id })))
      })
    }

    await logAudit(ctx.supabase, ctx.user, 'UPDATE', inscricaoId, {
      action: 'definir_presenca',
      estado,
      promovidos: promovidos.length,
    })

    revalidatePath('/[lang]/admin/inscritos', 'page')

    return { success: true, promovidos: promovidos.length }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}

/**
 * Reenvia o aviso de vaga a quem foi promovido e cujo email falhou.
 *
 * @param {string} inscricaoId
 */
export async function reenviarAvisoPromocao(inscricaoId) {
  try {
    if (!INSCRICAO_REGEX.test(String(inscricaoId || ''))) {
      return { success: false, error: 'Inscrição inválida.' }
    }

    const ctx = await getAdminSession()
    if (!ctx) return { success: false, error: 'Sessão expirada. Faça login novamente.' }

    const admin = createAdminClient()
    const { data: inscricao } = await admin
      .from('inscricoes')
      .select('id, status, promovida_em')
      .eq('id', inscricaoId)
      .maybeSingle()

    if (!inscricao) return { success: false, error: 'Inscrição não encontrada.' }
    if (inscricao.status !== 'confirmada' || !inscricao.promovida_em) {
      return { success: false, error: 'Esta inscrição não veio da lista de espera.' }
    }

    const { sent, failed } = await enviarEmailEvento('waitlist_promoted', [{ id: String(inscricaoId) }])
    if (failed > 0 || sent.length === 0) {
      return { success: false, error: 'O envio falhou. Tente novamente.' }
    }

    await logAudit(ctx.supabase, ctx.user, 'UPDATE', inscricaoId, {
      action: 'reenviar_aviso_promocao',
    })

    return { success: true }
  } catch {
    return { success: false, error: 'Erro interno. Tente novamente.' }
  }
}
