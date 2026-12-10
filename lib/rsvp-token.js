import crypto from 'node:crypto'

/**
 * Token do link «confirmar presença».
 *
 * O link vai por email e não pode carregar email nem nome: o token é
 * `payload.assinatura`, onde o payload é `inscricao_id.expiracao`. Sem o
 * segredo (`RSVP_TOKEN_SECRET`, mínimo 32 caracteres) não há tokens — quem
 * chama devolve erro em vez de enviar links que ninguém consegue validar.
 *
 * A expiração é o dia do evento + 2 dias (margem para quem abre o email
 * tarde). Sem data de evento, 30 dias.
 */

const ID_REGEX = /^(\d{1,18}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const SEGREDO_MIN = 32

/** Segredo dedicado; nunca reutilizar `EDGE_INTERNAL_KEY`. */
export function segredoRsvp() {
  const segredo = process.env.RSVP_TOKEN_SECRET
  return segredo && segredo.length >= SEGREDO_MIN ? segredo : null
}

function assinar(payload, segredo) {
  return crypto.createHmac('sha256', segredo).update(payload).digest('base64url')
}

function expiracaoDe(dataEvento) {
  const fimDoDia = dataEvento ? Date.parse(`${dataEvento}T23:59:59Z`) : Number.NaN
  const base = Number.isFinite(fimDoDia) ? fimDoDia : Date.now() + 30 * 86400_000
  return Math.floor(base / 1000) + 2 * 86400
}

/**
 * @param {string} inscricaoId
 * @param {string|null} dataEvento `YYYY-MM-DD`
 * @param {string} segredo
 * @returns {string}
 */
export function criarTokenPresenca(inscricaoId, dataEvento, segredo) {
  const payload = Buffer.from(`${inscricaoId}.${expiracaoDe(dataEvento)}`).toString('base64url')
  return `${payload}.${assinar(payload, segredo)}`
}

/**
 * @param {string} token
 * @returns {{ inscricaoId: string, exp: number } | null}
 */
export function verificarTokenPresenca(token) {
  const segredo = segredoRsvp()
  if (!segredo || typeof token !== 'string' || token.length > 512) return null

  const partes = token.split('.')
  if (partes.length !== 2) return null

  const [payload, assinatura] = partes
  const esperada = assinar(payload, segredo)
  const recebida = Buffer.from(assinatura)
  const calculada = Buffer.from(esperada)
  if (recebida.length !== calculada.length) return null
  if (!crypto.timingSafeEqual(recebida, calculada)) return null

  let decoded
  try {
    decoded = Buffer.from(payload, 'base64url').toString('utf8')
  } catch {
    return null
  }

  const separador = decoded.lastIndexOf('.')
  if (separador <= 0) return null

  const inscricaoId = decoded.slice(0, separador)
  const exp = Number.parseInt(decoded.slice(separador + 1), 10)
  if (!ID_REGEX.test(inscricaoId)) return null
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return null

  return { inscricaoId, exp }
}
