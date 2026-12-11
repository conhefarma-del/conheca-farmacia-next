/**
 * Envio de emails de eventos pela Edge `send-event-email`.
 *
 * Só pode ser importado por código de servidor (Server Actions / Server
 * Components). Recebe ids de inscrição — nunca emails — e a Edge vai buscar
 * nome, email e dados do evento com service role. Assim o PII não atravessa
 * o payload e a listagem do admin pode continuar a mostrar emails mascarados.
 *
 * Uma falha de envio não desfaz nada na base de dados: devolve os ids que
 * falharam para o caller decidir (log, reenvio manual).
 */

const BATCH_SIZE = 25
const EDGE = 'send-event-email'

/**
 * @param {'rsvp_request'|'waitlist_promoted'|'waitlist_joined'} kind
 * @param {{ id: string, token?: string }[]} destinatarios
 * @returns {Promise<{ sent: string[], failed: number }>}
 */
export async function enviarEmailEvento(kind, destinatarios) {
  const lista = (Array.isArray(destinatarios) ? destinatarios : []).filter(
    (d) => d && typeof d.id === 'string' && d.id.length > 0
  )

  if (lista.length === 0) return { sent: [], failed: 0 }

  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.EDGE_INTERNAL_KEY
  if (!base || !chave) {
    console.error('[email-evento] configuração em falta', { kind, total: lista.length })
    return { sent: [], failed: lista.length }
  }

  const sent = []
  let failed = 0

  for (let i = 0; i < lista.length; i += BATCH_SIZE) {
    const lote = lista.slice(i, i + BATCH_SIZE)
    try {
      const res = await fetch(`${base}/functions/v1/${EDGE}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-key': chave,
        },
        body: JSON.stringify({ kind, destinatarios: lote }),
      })

      if (!res.ok) {
        failed += lote.length
        console.error('[email-evento] edge recusou o lote', { kind, status: res.status, size: lote.length })
        continue
      }

      const body = await res.json().catch(() => null)
      if (Array.isArray(body?.sent_ids)) {
        sent.push(...body.sent_ids)
      } else {
        sent.push(...lote.map((d) => d.id))
      }
      if (typeof body?.failed === 'number' && body.failed > 0) {
        failed += body.failed
      }
    } catch (err) {
      failed += lote.length
      console.error('[email-evento] falha de rede', {
        kind,
        size: lote.length,
        reason: err?.name || 'unknown',
      })
    }
  }

  return { sent, failed }
}
