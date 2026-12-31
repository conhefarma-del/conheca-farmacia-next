import { resolveMx } from 'node:dns/promises'

/**
 * Validação de email no registo.
 *
 * Três camadas para apanhar erros de escrita antes de criar a conta:
 *   1. sintaxe básica (feita também com Zod na Server Action);
 *   2. domínio parecido com um fornecedor conhecido (ex.: gmail.con →
 *      gmail.com, hotmal.com → hotmail.com);
 *   3. domínio sem registos MX (não recebe email nenhum).
 *
 * A verificação de MX é fail-open em erros temporários de DNS: uma falha de
 * rede não pode impedir uma pessoa legítima de criar conta.
 */

const KNOWN_DOMAINS = [
  'gmail.com',
  'googlemail.com',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'yahoo.com.br',
  'yahoo.co.uk',
  'icloud.com',
  'me.com',
  'mac.com',
  'aol.com',
  'protonmail.com',
  'proton.me',
  'sapo.pt',
  'mail.com',
  'gmx.com',
  'zoho.com',
  'yandex.com',
]

const EXPLICIT_TYPOS = {
  'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'hotmail.con': 'hotmail.com',
  'hotmail.co': 'hotmail.com',
  'hotmail.cm': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'outlook.con': 'outlook.com',
  'outlook.co': 'outlook.com',
  'outlok.com': 'outlook.com',
  'outloo.com': 'outlook.com',
  'yahoo.con': 'yahoo.com',
  'yahoo.co': 'yahoo.com',
  'yaho.com': 'yahoo.com',
  'icloud.con': 'icloud.com',
  'iclod.com': 'icloud.com',
  'icloud.co': 'icloud.com',
  'sapo.con': 'sapo.pt',
  'live.con': 'live.com',
  'msn.con': 'msn.com',
  'protonmail.con': 'protonmail.com',
}

function levenshtein(a, b) {
  if (a === b) return 0
  const rows = a.length + 1
  const cols = b.length + 1
  const prev = new Array(cols)
  const curr = new Array(cols)
  for (let j = 0; j < cols; j += 1) prev[j] = j
  for (let i = 1; i < rows; i += 1) {
    curr[0] = i
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
    }
    for (let j = 0; j < cols; j += 1) prev[j] = curr[j]
  }
  return prev[cols - 1]
}

export function normalizeEmail(raw) {
  return String(raw ?? '').trim().toLowerCase()
}

/**
 * Devolve o email corrigido quando o domínio parece um erro de escrita de um
 * fornecedor conhecido. Devolve `null` quando não há suspeita.
 */
export function suggestEmailCorrection(email) {
  const at = email.lastIndexOf('@')
  if (at <= 0) return null
  const local = email.slice(0, at)
  const domain = email.slice(at + 1)
  if (!local || !domain) return null

  if (EXPLICIT_TYPOS[domain]) {
    return `${local}@${EXPLICIT_TYPOS[domain]}`
  }
  if (KNOWN_DOMAINS.includes(domain)) return null

  // Distância 1 apanha a maioria das trocas de letras (gmail.con, yaho.com…).
  let best = null
  let bestDistance = Infinity
  for (const known of KNOWN_DOMAINS) {
    const distance = levenshtein(domain, known)
    if (distance < bestDistance) {
      bestDistance = distance
      best = known
    }
  }
  if (best && bestDistance === 1) {
    return `${local}@${best}`
  }
  return null
}

/**
 * Confirma se o domínio tem registos MX. Devolve `false` para domínios que não
 * existem; em erros temporários de DNS devolve `true` (fail-open).
 */
export async function domainHasMx(domain) {
  let timer
  try {
    const records = await Promise.race([
      resolveMx(domain),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const timeout = new Error('DNS timeout')
          timeout.code = 'ETIMEOUT'
          reject(timeout)
        }, 3000)
      }),
    ])
    return Array.isArray(records) && records.length > 0
  } catch (error) {
    const code = error?.code
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'NXDOMAIN') {
      return false
    }
    return true
  } finally {
    if (timer) clearTimeout(timer)
  }
}
