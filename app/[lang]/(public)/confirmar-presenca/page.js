import { loadTranslations, t, SUPPORTED_LANGS, DEFAULT_LANG } from '@/lib/i18n'
import { verificarTokenPresenca } from '@/lib/rsvp-token'
import { createAdminClient } from '@/lib/supabase/admin'
import ConfirmarPresencaClient from '@/components/pages/ConfirmarPresencaClient'

/**
 * Resposta do inscrito ao pedido de confirmação de presença.
 *
 * O link do email (`/pt/confirmar-presenca?t=<token>`) não carrega sessão: a
 * autorização é o token HMAC (`lib/rsvp-token.js`). A página só lê o estado;
 * o POST fica na Server Action `responderPresenca`. Clientes de email
 * pré-carregam GET, por isso abrir o link nunca altera nada.
 *
 * Nada aqui revela se uma inscrição existe: token inválido, expirado ou
 * desconhecido dão a mesma mensagem genérica.
 */

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }) {
  const { lang } = await params
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : DEFAULT_LANG
  const translations = loadTranslations(safeLang)
  const tFn = (key) => t(translations, key)

  return {
    title: `${tFn('rsvp.meta_title')} | Conheça Farmácia`,
    description: tFn('rsvp.title'),
    robots: { index: false, follow: false },
    // O token está no URL: não o enviar como referrer a terceiros.
    referrer: 'no-referrer',
  }
}

function hoje() {
  return new Date().toISOString().slice(0, 10)
}

/**
 * Só o primeiro nome: é quanto basta para a pessoa se reconhecer, e o link
 * pode ser reencaminhado ou ficar em histórico/screenshots.
 */
function primeiroNome(nome) {
  return String(nome || '').trim().split(/\s+/)[0].slice(0, 40)
}

/**
 * Lê a inscrição do token. Devolve só o que a página mostra: nome, estado do
 * RSVP e dados públicos do evento — nunca email, telefone ou partilhas.
 *
 * @param {string|undefined} token
 */
async function carregar(token) {
  const dados = verificarTokenPresenca(token)
  if (!dados) return { estado: 'invalid' }

  try {
    const admin = createAdminClient()
    const { data } = await admin
      .from('inscricoes')
      .select('id, nome, status, presenca_estado, compareceu, evento:events ( title, date, time, location )')
      .eq('id', dados.inscricaoId)
      .maybeSingle()

    if (!data) return { estado: 'invalid' }
    if (data.status === 'cancelada') return { estado: 'not_active' }
    if (data.compareceu) return { estado: 'too_late' }

    const dataEvento = data.evento?.date || null
    if (dataEvento && dataEvento < hoje()) return { estado: 'too_late' }

    const evento = {
      title: data.evento?.title || '',
      date: dataEvento,
      time: data.evento?.time || '',
      location: data.evento?.location || '',
    }

    // A fila não tem vaga para confirmar; só pode sair dela.
    if (data.status === 'lista_espera') {
      return { estado: 'waitlist', nome: primeiroNome(data.nome), evento }
    }

    return {
      estado: 'ok',
      nome: primeiroNome(data.nome),
      evento,
      presenca: data.presenca_estado || 'pendente',
    }
  } catch {
    // Falha de configuração ou de rede: mensagem genérica, sem detalhes.
    return { estado: 'invalid' }
  }
}

export default async function ConfirmarPresencaPage({ params, searchParams }) {
  const { lang } = await params
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : DEFAULT_LANG
  const sp = (await searchParams) || {}
  const token = typeof sp.t === 'string' ? sp.t : ''

  const dados = await carregar(token)

  return (
    <ConfirmarPresencaClient
      lang={safeLang}
      token={token}
      estado={dados.estado}
      nome={dados.nome || ''}
      evento={dados.evento || null}
      presenca={dados.presenca || 'pendente'}
    />
  )
}
