'use client'

/**
 * BulkTranslateClient — traduzir em massa via autoTranslateEntity.
 *
 * Faz pool de workers com concorrência limitada (default 5) e reporta
 * progresso + log em tempo real. Para automaticamente se detectar rate
 * limit (não desperdiça chamadas com 429).
 *
 * A lista segue o padrão único: uma caixa com separadores por tipo.
 */

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Languages } from 'lucide-react'
import { autoTranslateEntity } from '@/lib/actions/translation'
import {
  Sheet,
  SheetHead,
  SheetTabs,
  SheetBar,
  SheetEmpty,
  SheetFoot,
} from '@/components/admin/AdminTable'

const CONCURRENCY = 5
const TYPE_LABELS = { article: 'Artigos', event: 'Eventos', live: 'Lives' }

export default function BulkTranslateClient({ groups, lang }) {
  const router = useRouter()
  const [running, setRunning] = useState(false)
  const [activeTab, setActiveTab] = useState('article')
  const [progress, setProgress] = useState({ done: 0, total: 0, failed: 0, current: null })
  const [log, setLog] = useState([])

  const all = useMemo(() => [
    ...groups.article.map((e) => ({ ...e, type: 'article' })),
    ...groups.event.map((e) => ({ ...e, type: 'event' })),
    ...groups.live.map((e) => ({ ...e, type: 'live' })),
  ], [groups])

  async function translateAll() {
    if (typeof window !== 'undefined' && !window.confirm(`Traduzir ${all.length} entidades? Esta acção usa a API OpenRouter.`)) {
      return
    }
    setRunning(true)
    setLog([])
    setProgress({ done: 0, total: all.length, failed: 0, current: null })

    const queue = [...all]
    let done = 0
    let failed = 0
    let stop = false

    async function worker() {
      while (queue.length > 0 && !stop) {
        const item = queue.shift()
        if (!item) break
        setProgress((p) => ({ ...p, current: `${item.type}: ${item.title}` }))
        try {
          const result = await autoTranslateEntity(item.type, item.id)
          if (result?.ok) {
            done += 1
            setLog((l) => [`OK · ${item.type}/${item.title}`, ...l])
          } else if (result?.rateLimited) {
            setLog((l) => ['Parado · Rate limit atingido.', ...l])
            stop = true
            queue.length = 0
          } else {
            failed += 1
            setLog((l) => [
              `Erro · ${item.type}/${item.title}: ${result?.error || 'erro desconhecido'}`,
              ...l,
            ])
          }
        } catch (err) {
          failed += 1
          setLog((l) => [`Erro · ${item.type}/${item.title}: ${err?.message || String(err)}`, ...l])
        }
        setProgress((p) => ({ ...p, done, failed }))
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, all.length) }, worker)
    )
    setRunning(false)
    setProgress((p) => ({ ...p, current: null }))
    router.refresh()
  }

  const doTipo = groups[activeTab] || []

  return (
    <div>
      <Sheet>
        <SheetHead
          title="Por traduzir"
          subtitle="Conteúdos que ainda não têm versão em inglês."
        >
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={translateAll}
            disabled={running || all.length === 0}
          >
            <Languages size={16} />
            {running ? 'A traduzir…' : `Traduzir todos (${all.length})`}
          </button>
        </SheetHead>

        <SheetTabs
          label="Escolher o tipo de conteúdo"
          value={activeTab}
          onChange={setActiveTab}
          items={['article', 'event', 'live'].map((type) => ({
            value: type,
            label: TYPE_LABELS[type],
            count: (groups[type] || []).length,
          }))}
        />

        <SheetBar
          count={
            running
              ? `${progress.done}/${progress.total} · ${progress.failed} erros`
              : `${doTipo.length} ${doTipo.length === 1 ? 'pendente' : 'pendentes'}`
          }
        />

        {progress.current && running && (
          <p className="admin-sheet-count" style={{ padding: '0 0 8px' }}>
            A traduzir: <strong>{progress.current}</strong>
          </p>
        )}

        {doTipo.length === 0 ? (
          <SheetEmpty>
            {all.length === 0
              ? 'Tudo traduzido. Não há conteúdos pendentes.'
              : `Sem ${TYPE_LABELS[activeTab].toLowerCase()} por traduzir.`}
          </SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            <table className="admin-dt" style={{ '--dt-cols': '2.6fr 1.4fr 54px' }}>
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Slug</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {doTipo.map((item) => (
                  <tr key={item.id}>
                    <td className="admin-dt-main">
                      <span className="admin-dt-title">{item.title}</span>
                    </td>
                    <td className="admin-dt-cell admin-dt-muted" data-label="Slug">
                      /{item.slug}
                    </td>
                    <td className="admin-dt-actions">
                      <a
                        href={`/${lang}/admin/${item.type === 'event' ? 'eventos' : item.type === 'article' ? 'artigos' : 'lives'}/${item.id}`}
                        className="admin-act admin-act-primary"
                      >
                        Abrir
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <SheetFoot
          count={`${doTipo.length} ${doTipo.length === 1 ? 'conteúdo' : 'conteúdos'} de ${TYPE_LABELS[activeTab]}`}
        />
      </Sheet>

      {log.length > 0 && (
        <details style={{ marginTop: 24 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
            Log de execução ({log.length})
          </summary>
          <pre
            style={{
              background: 'var(--admin-bg-alt)',
              padding: 12,
              borderRadius: 6,
              fontSize: 12,
              maxHeight: 300,
              overflow: 'auto',
            }}
          >
            {log.join('\n')}
          </pre>
        </details>
      )}
    </div>
  )
}
