'use server'

import { revalidatePath } from 'next/cache'
import { cookies, headers } from 'next/headers'
import { after } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { enviarEmailEvento } from '@/lib/email-evento'
import { emailsDaConta, reclamarInscricoes } from '@/lib/account-inscricoes'

/**
 * Apagar a própria conta (área de conta, /perfil/seguranca).
 *
 * O cliente só pode pedir; quem apaga é o servidor, com a chave de serviço —
 * `auth.admin.deleteUser` não existe para o papel `authenticated`. Antes de
 * apagar:
 *
 *   1. exige a palavra escrita («APAGAR») — evita o clique acidental num
 *      botão que não tem desfazer;
 *   2. exige sessão válida (nunca apagar por id vindo do formulário);
 *   3. recusa contas da equipa interna (`admin_users`): apagar a conta de
 *      quem gere conteúdo deixaria o CMS sem autor e não é um pedido que se
 *      resolva sozinho na área de conta.
 *
 * O que acontece aos dados: `localizador.favorites` e `public.saved_items`
 * saem em cascata com o `auth.users`; as reservas do Localizador ficam com
 * `user_id = null` (são registo operacional da farmácia e não se apagam).
 */
export async function deleteMyAccount(confirmacao) {
  if (String(confirmacao || '').trim().toUpperCase() !== 'APAGAR') {
    return { ok: false, error: 'CONFIRMACAO' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'SEM_SESSAO' }

  // A policy de leitura própria de `admin_users` deixa confirmar isto com o
  // token da pessoa — não é preciso service-role para a decisão.
  const { data: interno } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()
  if (interno) return { ok: false, error: 'CONTA_INTERNA' }

  const admin = createAdminClient()
  const { error } = await admin.auth.admin.deleteUser(user.id)
  if (error) return { ok: false, error: 'FALHOU' }

  // A sessão deixa de valer quando o user desaparece, mas as cookies ficam no
  // browser até alguém as limpar. Sair aqui (scope global) faz o resto.
  try {
    await supabase.auth.signOut({ scope: 'global' })
  } catch {
    // Sem sessão para terminar — o delete já aconteceu.
  }

  return { ok: true }
}

/** `inscricoes.id` é bigint (UUID em registos antigos). */
const INSCRICAO_ID = /^(\d{1,18}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

/** Data local do dia, em `YYYY-MM-DD` — as datas dos eventos não têm hora. */
function hojeISO() {
  const now = new Date()
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset())
  return now.toISOString().slice(0, 10)
}

/**
 * Email de cancelamento — efeito posterior à resposta. Uma falha de email
 * nunca desfaz o cancelamento nem a vaga já atribuída.
 */
function agendarEmailCancelamento(id) {
  if (!/^\d+$/.test(id)) return
  after(async () => {
    try {
      const base = process.env.NEXT_PUBLIC_SUPABASE_URL
      if (!base) return
      await fetch(`${base}/functions/v1/send-cancellation-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-key': process.env.EDGE_INTERNAL_KEY || '',
        },
        body: JSON.stringify({ inscription_id: id, lang: 'pt' }),
      })
    } catch {
      // sem e-mail, o cancelamento continua válido
    }
  })
}

/**
 * Cancelar a própria inscrição num evento.
 *
 * `inscricoes` não tem `user_id` — a ligação é o e-mail com que a pessoa se
 * inscreveu. O id vem do formulário, por isso a autorização não pode ser o
 * id: lemos a linha com a chave de serviço e comparamos o e-mail com o da
 * sessão. Só depois apagamos, e só antes de o evento acontecer.
 */
export async function cancelarInscricao(_estado, formData) {
  const id = String(formData?.get('id') || '').trim()
  if (!INSCRICAO_ID.test(id)) return { ok: false, error: 'INVALIDA' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) return { ok: false, error: 'SEM_SESSAO' }
  // Confirmado é diferente de escrito. Sem esta guarda, uma conta criada com o
  // endereço de outra pessoa reclamava as inscrições dela (e podia cancelá-las)
  // antes de o dono alguma vez ter confirmado o e-mail.
  if (!user.email_confirmed_at) return { ok: false, error: 'EMAIL_NAO_CONFIRMADO' }

  // A RPC valida de novo e-mail, presença e data, e faz o UPDATE de estado
  // (não DELETE) dentro da mesma transacção que liberta a vaga.
  const admin = createAdminClient()
  const { data, error } = await admin.rpc('cancel_inscription', {
    p_id: id,
    p_email: user.email,
    p_actor: user.id,
    p_motivo: null,
    p_is_admin: false,
  })

  if (error) return { ok: false, error: 'FALHOU' }

  const row = Array.isArray(data) ? data[0] : data
  const code = row?.code

  if (code === 'not_found') return { ok: false, error: 'NAO_ENCONTRADA' }
  if (code === 'forbidden') return { ok: false, error: 'SEM_PERMISSAO' }
  if (code === 'attended' || code === 'event_started') {
    return { ok: false, error: 'JA_DECORREU' }
  }
  if (code !== 'ok' && code !== 'already_cancelled') {
    return { ok: false, error: 'FALHOU' }
  }

  // Promoção da lista de espera: a RPC já atribuiu a vaga; o aviso é
  // posterior e uma falha de email não a desfaz.
  const promovidos = Array.isArray(row?.promoted_ids)
    ? row.promoted_ids.filter(Boolean)
    : row?.promoted_id
      ? [row.promoted_id]
      : []
  if (promovidos.length > 0) {
    after(async () => {
      await enviarEmailEvento('waitlist_promoted', promovidos.map((promovidoId) => ({ id: promovidoId })))
    })
  }

  agendarEmailCancelamento(id)

  revalidatePath('/perfil/eventos')
  return { ok: true }
}

/**
 * Confirmar presença — ou desistir — a partir da área de conta.
 *
 * Não espera pelo email de RSVP: a pessoa entra na conta e responde. A
 * autorização é a sessão + o vínculo da inscrição (`user_id` ou um dos emails
 * da conta); nunca o id do formulário sozinho.
 *
 * «Não vou» segue exactamente o caminho do email: `set_presence(nao_vai)` →
 * cancelamento + promoção da lista de espera + email de cancelamento. «Vou
 * comparecer» fica registado em `presenca_estado`. Ambos só até ao dia do
 * evento — depois disso a presença é histórico (`compareceu`) e não se mexe.
 *
 * @param {string} id
 * @param {'sim'|'nao'} resposta
 */
export async function responderPresencaConta(id, resposta) {
  const ref = String(id || '').trim()
  if (!INSCRICAO_ID.test(ref)) return { ok: false, error: 'INVALIDA' }
  if (resposta !== 'sim' && resposta !== 'nao') return { ok: false, error: 'INVALIDA' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) return { ok: false, error: 'SEM_SESSAO' }
  if (!user.email_confirmed_at) return { ok: false, error: 'EMAIL_NAO_CONFIRMADO' }

  const admin = createAdminClient()
  const { data: ins, error } = await admin
    .from('inscricoes')
    .select('id, email, user_id, status, compareceu, evento:events ( date )')
    .eq('id', ref)
    .maybeSingle()

  if (error || !ins) return { ok: false, error: 'NAO_ENCONTRADA' }
  if (ins.status === 'cancelada') return { ok: false, error: 'CANCELADA' }

  // A conta pode ter mudado de email: `emailsDaConta` inclui os anteriores.
  const dono =
    ins.user_id === user.id ||
    emailsDaConta(user).includes(String(ins.email || '').trim().toLowerCase())
  if (!dono) return { ok: false, error: 'SEM_PERMISSAO' }

  const dataEvento = ins.evento?.date || null
  if (dataEvento && dataEvento < hojeISO()) return { ok: false, error: 'JA_DECORREU' }

  const { data, error: rpcError } = await admin.rpc('set_presence', {
    p_id: String(ins.id),
    p_estado: resposta === 'sim' ? 'confirmou' : 'nao_vai',
    p_actor: user.id,
    p_is_admin: false,
  })

  if (rpcError) return { ok: false, error: 'FALHOU' }

  const row = Array.isArray(data) ? data[0] : data
  const code = row?.code
  if (code === 'not_found' || code === 'not_active') return { ok: false, error: 'CANCELADA' }
  if (code === 'not_confirmed') return { ok: false, error: 'NAO_CONFIRMADA' }
  if (code === 'attended' || code === 'event_started') {
    return { ok: false, error: 'JA_DECORREU' }
  }
  if (code !== 'ok') return { ok: false, error: 'FALHOU' }

  const promovidos = Array.isArray(row?.promoted_ids)
    ? row.promoted_ids.filter(Boolean)
    : row?.promoted_id
      ? [row.promoted_id]
      : []
  if (promovidos.length > 0) {
    after(async () => {
      await enviarEmailEvento('waitlist_promoted', promovidos.map((promovidoId) => ({ id: promovidoId })))
    })
  }

  if (resposta === 'nao') agendarEmailCancelamento(String(ins.id))

  revalidatePath('/perfil/eventos')
  return {
    ok: true,
    estado: resposta === 'sim' ? 'confirmou' : 'nao_vai',
    promovidos: promovidos.length,
  }
}

/** Opções aceites — as mesmas do formulário público de inscrição. */
const PROFISSOES = new Set([
  '',
  'enfermeiro',
  'medico',
  'farmaceutico',
  'estudante-saude',
  'tecnico-medio-saude',
  'tecnico-radiologia',
  'tecnico-analises-clinicas',
  'medico-dentista',
  'biologo-analista',
  'psicologo',
  'nutricionista',
  'fisioterapeuta',
  'outro',
])
const GENEROS = new Set(['', 'masculino', 'feminino'])
const FAIXAS = new Set(['', 'menor-18', '18-24', '25-34', '35-44', '45-54', '55+'])
const ESCOLARIDADES = new Set([
  '',
  'tecnico-profissional',
  'licenciatura',
  'pos-graduacao-mestrado',
  'doutoramento',
])

/**
 * Dados que o formulário público de inscrição usa para arrancar preenchido.
 *
 * Ficam em `user_metadata.inscricao` (o mesmo sítio do nome e da fotografia) —
 * não inscrevem em evento nenhum e não tocam em `inscricoes`. A inscrição
 * continua a ser validada pelo formulário público; isto é só conveniência.
 */
export async function guardarDadosInscricao(_estado, formData) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'SEM_SESSAO' }

  const texto = (name, max) => String(formData?.get(name) || '').trim().slice(0, max)
  const nome = texto('nome', 200)
  const telefone = texto('telefone', 20)
  const profissao = texto('profissao', 40)
  const genero = texto('genero', 20)
  const faixaEtaria = texto('faixa_etaria', 20)
  const escolaridade = texto('nivel_escolaridade', 40)

  if (telefone && !/^[0-9+()\s-]{6,20}$/.test(telefone)) {
    return { ok: false, error: 'TELEFONE' }
  }
  if (
    !PROFISSOES.has(profissao) ||
    !GENEROS.has(genero) ||
    !FAIXAS.has(faixaEtaria) ||
    !ESCOLARIDADES.has(escolaridade)
  ) {
    return { ok: false, error: 'INVALIDO' }
  }

  const { error } = await supabase.auth.updateUser({
    data: {
      inscricao: {
        nome,
        telefone,
        profissao,
        genero,
        faixa_etaria: faixaEtaria,
        nivel_escolaridade: escolaridade,
      },
    },
  })
  if (error) return { ok: false, error: 'FALHOU' }

  revalidatePath('/perfil/eventos')
  revalidatePath('/perfil')
  return { ok: true }
}

/** Idiomas e aparências que a conta aceita — a UI não é a autoridade. */
const LANGS = new Set(['pt', 'en'])
const THEMES = new Set(['light', 'dark', 'system'])

/**
 * Preferências da conta: idioma, aparência, telefone e município.
 *
 * Ficam em `user_metadata`, como o nome e a fotografia (não há tabela
 * `profiles`). O idioma é o que a página de Eventos já lê; o telefone é o que
 * o formulário de reserva do Localizador passa a usar para pré-preencher.
 *
 * A aparência é escrita também na cookie `cf-theme` do domínio pai — é essa
 * cookie que o script anti-FOUC lê antes do primeiro paint e é ela que faz a
 * escolha atravessar www, conta e Localizador.
 */
export async function guardarPreferencias({ lang, theme, phone, municipality } = {}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'SEM_SESSAO' }

  const idioma = LANGS.has(lang) ? lang : null
  const aparencia = THEMES.has(theme) ? theme : null
  if (!idioma || !aparencia) return { ok: false, error: 'INVALIDO' }

  const telefone = String(phone || '').replace(/\D/g, '').slice(0, 15)
  if (telefone && telefone.length < 9) return { ok: false, error: 'TELEFONE' }

  const municipio = String(municipality || '').trim().slice(0, 80)

  // Com o Localizador oculto o painel não envia contacto nenhum; gravar `null`
  // apagaria o que a conta já tinha. Só se escreve o que veio.
  const { error } = await supabase.auth.updateUser({
    data: {
      lang: idioma,
      preferred_lang: idioma,
      theme: aparencia,
      ...(phone !== undefined ? { phone: telefone || null } : {}),
      ...(municipality !== undefined ? { municipality: municipio || null } : {}),
    },
  })
  if (error) return { ok: false, error: 'FALHOU' }

  const jar = await cookies()
  const h = await headers()
  const host = (h.get('host') || '').split(':')[0]
  const shared = host === 'conhecafarmacia.com' || host.endsWith('.conhecafarmacia.com')
  jar.set('cf-theme', aparencia, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    ...(shared ? { domain: '.conhecafarmacia.com' } : {}),
  })

  revalidatePath('/perfil')
  revalidatePath('/perfil/preferencias')
  revalidatePath('/perfil/eventos')
  return { ok: true }
}

/**
 * Pedir a alteração do e-mail da conta.
 *
 * Antes de disparar a confirmação do Supabase, faz duas coisas para que as
 * inscrições não desapareçam quando o endereço muda:
 *
 *   1. reclama as inscrições que ainda só existiam pelo e-mail atual
 *      (`user_id` a null) — passam a estar ligadas à conta;
 *   2. guarda os endereços atuais em `emails_anteriores`, porque até a
 *      confirmação chegar o e-mail da conta ainda é o antigo e a leitura
 *      cruza as duas fontes.
 *
 * A mudança em si continua a ser confirmada no novo endereço: nada muda para
 * a pessoa antes de ela clicar no link.
 */
export async function pedirAlteracaoEmail(novoEmail) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) return { ok: false, error: 'SEM_SESSAO' }
  // Confirmado é diferente de escrito. Sem esta guarda, uma conta criada com o
  // endereço de outra pessoa reclamava as inscrições dela (e podia cancelá-las)
  // antes de o dono alguma vez ter confirmado o e-mail.
  if (!user.email_confirmed_at) return { ok: false, error: 'EMAIL_NAO_CONFIRMADO' }

  const next = String(novoEmail || '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(next)) return { ok: false, error: 'EMAIL_INVALIDO' }
  if (next === user.email.trim().toLowerCase()) return { ok: false, error: 'MESMO_EMAIL' }

  const admin = createAdminClient()
  await reclamarInscricoes(admin, user)

  const { error: metaError } = await supabase.auth.updateUser({
    data: { emails_anteriores: emailsDaConta(user) },
  })
  if (metaError) return { ok: false, error: 'FALHOU' }

  const { error } = await supabase.auth.updateUser({ email: next })
  if (error) {
    return {
      ok: false,
      error: error.message?.toLowerCase().includes('already') ? 'JA_EXISTE' : 'FALHOU',
    }
  }

  return { ok: true }
}
