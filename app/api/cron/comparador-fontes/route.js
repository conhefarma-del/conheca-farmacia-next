// GET /api/cron/comparador-fontes
// Cron semanal (segunda, 06:00): verifica mudanças nas fontes externas dos
// fármacos (DailyMed / openFDA / Health Canada) e marca revisões em atraso.
// Regras:
//   - Nunca altera níveis de cobertura.
//   - Só cria itens na fila de revisão (comparison_review_queue) e atualiza
//     last_hash / fetched_at em comparison_drug_external_ids.
//   - Protegido por CRON_SECRET (Authorization: Bearer <secret>).

import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { fetchExternalFingerprint } from '@/lib/comparador/external-ids'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const MAX_EXTERNAL_CHECKS = 80
const MAX_STALE = 400

function checkAuth(request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return { ok: false, status: 500, error: 'CRON_SECRET não configurado no servidor.' }
  const header = request.headers.get('authorization') || ''
  const expected = `Bearer ${secret}`
  if (header.length !== expected.length) return { ok: false, status: 401, error: 'Não autorizado.' }
  // Comparação sem fuga de tempo (comprimentos iguais)
  let diff = 0
  for (let i = 0; i < header.length; i += 1) diff |= header.charCodeAt(i) ^ expected.charCodeAt(i)
  if (diff !== 0) return { ok: false, status: 401, error: 'Não autorizado.' }
  return { ok: true }
}

export async function GET(request) {
  const auth = checkAuth(request)
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status })

  let supabase
  try {
    supabase = createAdminClient()
  } catch (e) {
    return NextResponse.json({ error: e?.message || 'Cliente admin indisponível.' }, { status: 500 })
  }

  const started = Date.now()
  const now = new Date()
  const nowIso = now.toISOString()

  // Fila aberta existente (para não duplicar alertas)
  const { data: openQueue, error: queueError } = await supabase
    .from('comparison_review_queue')
    .select('id, coverage_id, kind')
    .eq('status', 'open')
  if (queueError) {
    return NextResponse.json({ error: `Erro ao ler fila: ${queueError.message}` }, { status: 500 })
  }
  const openKeys = new Set((openQueue || []).map((q) => `${q.coverage_id || ''}|${q.kind}`))
  const queueInserts = []

  // ------------------------------------------------------------
  // 1. Células publicadas com revisão anual em atraso
  // ------------------------------------------------------------
  const { data: staleRows, error: staleError } = await supabase
    .from('comparison_coverage')
    .select('id, next_review_at, drug_id, target_id')
    .eq('status', 'published')
    .eq('is_archived', false)
    .not('next_review_at', 'is', null)
    .lt('next_review_at', nowIso)
    .order('next_review_at', { ascending: true })
    .limit(MAX_STALE)
  if (staleError) {
    return NextResponse.json({ error: `Erro ao ler cobertura: ${staleError.message}` }, { status: 500 })
  }

  let staleMarked = 0
  for (const row of staleRows || []) {
    const key = `${row.id}|stale`
    if (openKeys.has(key)) continue
    openKeys.add(key)
    queueInserts.push({
      coverage_id: row.id,
      kind: 'stale',
      details: `Revisão anual em atraso (prazo ${String(row.next_review_at).slice(0, 10)}).`,
    })
    staleMarked += 1
  }

  // ------------------------------------------------------------
  // 2. Mudanças nas fontes externas (hash)
  // ------------------------------------------------------------
  const { data: extRows, error: extError } = await supabase
    .from('comparison_drug_external_ids')
    .select('id, drug_id, source, external_id, url, last_hash, fetched_at')
    .in('source', ['dailymed', 'openfda', 'health_canada'])
    .order('fetched_at', { ascending: true, nullsFirst: true })
    .limit(MAX_EXTERNAL_CHECKS)
  if (extError) {
    return NextResponse.json({ error: `Erro ao ler IDs externos: ${extError.message}` }, { status: 500 })
  }

  let checked = 0
  let changed = 0
  let externalErrors = 0
  const changedDrugIds = new Map() // drug_id -> detalhe

  for (const row of extRows || []) {
    checked += 1
    const fp = await fetchExternalFingerprint(row)
    if (!fp) continue
    if (fp.error) {
      externalErrors += 1
      continue
    }
    if (!fp.hash) continue

    const isChange = Boolean(row.last_hash) && row.last_hash !== fp.hash
    const { error: updError } = await supabase
      .from('comparison_drug_external_ids')
      .update({ last_hash: fp.hash, fetched_at: new Date().toISOString() })
      .eq('id', row.id)
    if (updError) {
      externalErrors += 1
      continue
    }
    if (isChange) {
      changed += 1
      changedDrugIds.set(row.drug_id, fp.detail || `${row.source} ${row.external_id}`)
    }
  }

  // Células publicadas dos fármacos cuja fonte mudou
  let sourceChangedMarked = 0
  if (changedDrugIds.size > 0) {
    const drugIds = Array.from(changedDrugIds.keys())
    const { data: affected } = await supabase
      .from('comparison_coverage')
      .select('id, drug_id')
      .eq('status', 'published')
      .eq('is_archived', false)
      .in('drug_id', drugIds)
    for (const cell of affected || []) {
      const key = `${cell.id}|source_changed`
      if (openKeys.has(key)) continue
      openKeys.add(key)
      queueInserts.push({
        coverage_id: cell.id,
        kind: 'source_changed',
        details: `Fonte externa mudou (${changedDrugIds.get(cell.drug_id) || 'fonte'}). Confirmar rótulo/monografia.`,
      })
      sourceChangedMarked += 1
    }
  }

  // Grava alertas na fila (sem duplicar)
  let queueInserted = 0
  if (queueInserts.length > 0) {
    const { data: inserted, error: insertError } = await supabase
      .from('comparison_review_queue')
      .insert(queueInserts)
      .select('id')
    if (insertError) {
      return NextResponse.json({ error: `Erro ao gravar fila: ${insertError.message}` }, { status: 500 })
    }
    queueInserted = (inserted || []).length
  }

  return NextResponse.json({
    ok: true,
    now: nowIso,
    durationMs: Date.now() - started,
    stale: { checked: (staleRows || []).length, marked: staleMarked },
    external: {
      checked,
      changed,
      errors: externalErrors,
      skipped: Math.max(0, (extRows || []).length - checked),
      sourceChangedMarked,
    },
    queueInserted,
  })
}
