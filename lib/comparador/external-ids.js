// Comparador — importadores de IDs externos e impressão digital das fontes.
// Funções puras (sem BD): usadas pelas server actions e pelo cron semanal.
// Nota: nenhuma função aqui altera níveis de cobertura nem escreve na BD.

import { createHash } from 'node:crypto'

export const EXTERNAL_SOURCES = ['dailymed', 'openfda', 'health_canada', 'ema', 'abdm']

export const SOURCE_LABELS = {
  dailymed: 'DailyMed (EUA)',
  openfda: 'openFDA (EUA)',
  health_canada: 'Health Canada DPD',
  ema: 'EMA (UE)',
  abdm: 'ABDM Drug Registry (Índia)',
  infarmed: 'INFARMED (PT)',
  armed: 'ARMED (Angola)',
}

const FETCH_TIMEOUT_MS = 10000

export function hashContent(text) {
  return createHash('sha256').update(String(text || '')).digest('hex')
}

/** Palavra de pesquisa a partir do nome interno (remove sal, dosagem e associações). */
export function searchTerm(name) {
  const raw = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\d+([.,]\d+)?\s*(mg|g|mcg|µg|ml|ui|iu)\b/gi, ' ')
    .split(/\s*[+/]\s*/)[0]
    .replace(/\s+/g, ' ')
    .trim()
  return raw
}

async function fetchJson(url, options = {}, fetchImpl = fetch) {
  const res = await fetchImpl(url, {
    ...options,
    headers: { Accept: 'application/json', 'User-Agent': 'ConhecaFarmacia-Comparador/1.0', ...(options.headers || {}) },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

// ------------------------------------------------------------
//  DailyMed (NLM) — sem chave
// ------------------------------------------------------------
export async function fetchDailymedIds(term, fetchImpl = fetch) {
  const q = searchTerm(term)
  if (!q) return []
  const url = `https://dailymed.nlm.nih.gov/dailymed/services/v2/spls.json?drug_name=${encodeURIComponent(q)}&pagesize=5`
  const json = await fetchJson(url, {}, fetchImpl)
  const rows = Array.isArray(json?.data) ? json.data : []
  return rows.slice(0, 5).map((r) => ({
    external_id: String(r.setid),
    url: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${r.setid}`,
    meta: {
      title: r.title || '',
      published_date: r.published_date || '',
      spl_version: r.spl_version || '',
    },
  }))
}

// ------------------------------------------------------------
//  openFDA — chave opcional (OPENFDA_API_KEY)
// ------------------------------------------------------------
export async function fetchOpenFdaIds(term, fetchImpl = fetch) {
  const q = searchTerm(term)
  if (!q) return []
  const key = process.env.OPENFDA_API_KEY
  const url =
    `https://api.fda.gov/drug/label.json?search=openfda.generic_name:%22${encodeURIComponent(q)}%22&limit=3` +
    (key ? `&api_key=${encodeURIComponent(key)}` : '')
  const json = await fetchJson(url, {}, fetchImpl)
  const rows = Array.isArray(json?.results) ? json.results : []
  return rows.slice(0, 3).map((r) => {
    const id = String(r.set_id || r.id || '')
    return {
      external_id: id,
      url: id ? `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${id}` : '',
      meta: {
        effective_time: r.effective_time || '',
        version: r.version || '',
        generic_name: (r.openfda?.generic_name || []).join(', '),
      },
    }
  }).filter((r) => r.external_id)
}

// ------------------------------------------------------------
//  Health Canada DPD — sem chave (OGL-Canada: citar origem)
// ------------------------------------------------------------
export async function fetchHealthCanadaIds(term, fetchImpl = fetch) {
  const q = searchTerm(term)
  if (!q) return []
  const url = `https://health-products.canada.ca/api/drug/activeingredient/?ingredientname=${encodeURIComponent(q)}&type=json&lang=en`
  const json = await fetchJson(url, {}, fetchImpl)
  const rows = Array.isArray(json) ? json : []
  const byCode = new Map()
  for (const r of rows) {
    const code = String(r.drug_code || '')
    if (!code) continue
    if (!byCode.has(code)) byCode.set(code, { code, ingredients: [] })
    byCode.get(code).ingredients.push({
      name: r.ingredient_name || '',
      strength: r.strength || '',
      unit: r.strength_unit || '',
    })
  }
  return Array.from(byCode.values())
    .slice(0, 5)
    .map((g) => ({
      external_id: g.code,
      url: `https://health-products.canada.ca/dpd-bdpp/info?lang=eng&code=${g.code}`,
      meta: { ingredients: g.ingredients },
    }))
}

// ------------------------------------------------------------
//  EMA — sem endpoint público de pesquisa por DCI
// ------------------------------------------------------------
export async function fetchEmaIds() {
  return []
}

// ------------------------------------------------------------
//  ABDM Drug Registry (Índia) — só com credenciais aprovadas
// ------------------------------------------------------------
export async function fetchAbdmIds(term, fetchImpl = fetch) {
  const clientId = process.env.ABDM_CLIENT_ID
  const clientSecret = process.env.ABDM_CLIENT_SECRET
  const baseUrl = process.env.ABDM_API_URL
  if (!clientId || !clientSecret || !baseUrl) return []
  const q = searchTerm(term)
  if (!q) return []
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
  const url = `${baseUrl.replace(/\/$/, '')}/drugs?genericName=${encodeURIComponent(q)}&limit=5`
  const json = await fetchJson(url, { headers: { Authorization: `Basic ${auth}` } }, fetchImpl)
  const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : []
  return rows.slice(0, 5).map((r) => ({
    external_id: String(r.id || r.drugCode || r.code || ''),
    url: r.url || `https://drugregistry.abdm.gov.in/`,
    meta: { name: r.name || r.brandName || '', substance: r.substance || r.genericName || '', manufacturer: r.manufacturer || '' },
  })).filter((r) => r.external_id)
}

const FETCHERS = {
  dailymed: fetchDailymedIds,
  openfda: fetchOpenFdaIds,
  health_canada: fetchHealthCanadaIds,
  ema: fetchEmaIds,
  abdm: fetchAbdmIds,
}

/** Procura IDs externos de um fármaco na fonte indicada. Nunca lança. */
export async function fetchExternalIdsForSource(source, drugName, fetchImpl = fetch) {
  const fetcher = FETCHERS[source]
  if (!fetcher) return { items: [], error: 'Fonte externa desconhecida.' }
  if (source === 'abdm' && (!process.env.ABDM_CLIENT_ID || !process.env.ABDM_CLIENT_SECRET || !process.env.ABDM_API_URL)) {
    return { items: [], skipped: 'ABDM sem credenciais (ABDM_CLIENT_ID / ABDM_CLIENT_SECRET / ABDM_API_URL).' }
  }
  try {
    const items = await fetcher(drugName, fetchImpl)
    if (source === 'ema') {
      return { items, skipped: 'EMA não tem pesquisa pública por DCI; usar link manual na aba Fontes.' }
    }
    return { items: items || [] }
  } catch (e) {
    return { items: [], error: e?.message || 'Erro de rede.' }
  }
}

// ------------------------------------------------------------
//  Impressão digital para o cron semanal (deteção de mudanças)
// ------------------------------------------------------------
export async function fetchExternalFingerprint(row, fetchImpl = fetch) {
  const source = row?.source
  const id = row?.external_id
  if (!source || !id) return null
  try {
    if (source === 'dailymed') {
      const url = `https://dailymed.nlm.nih.gov/dailymed/services/v2/spls/${encodeURIComponent(id)}.json`
      const json = await fetchJson(url, {}, fetchImpl)
      const d = json?.data || {}
      const payload = JSON.stringify({
        setid: d.setid || id,
        spl_version: d.spl_version || '',
        title: d.title || '',
        published_date: d.published_date || '',
      })
      return { hash: hashContent(payload), detail: `DailyMed ${id} (versão ${d.spl_version || '?'})` }
    }
    if (source === 'openfda') {
      const key = process.env.OPENFDA_API_KEY
      const url =
        `https://api.fda.gov/drug/label.json?search=set_id:%22${encodeURIComponent(id)}%22&limit=1` +
        (key ? `&api_key=${encodeURIComponent(key)}` : '')
      const json = await fetchJson(url, {}, fetchImpl)
      const r = Array.isArray(json?.results) ? json.results[0] : null
      if (!r) return null
      const payload = JSON.stringify({ id, effective_time: r.effective_time || '', version: r.version || '' })
      return { hash: hashContent(payload), detail: `openFDA ${id} (effective_time ${r.effective_time || '?'})` }
    }
    if (source === 'health_canada') {
      const url = `https://health-products.canada.ca/api/drug/drugproduct/?id=${encodeURIComponent(id)}&type=json&lang=en`
      const json = await fetchJson(url, {}, fetchImpl)
      return { hash: hashContent(JSON.stringify(json || [])), detail: `Health Canada DPD ${id}` }
    }
    return null
  } catch (e) {
    return { error: e?.message || 'Erro de rede.' }
  }
}
