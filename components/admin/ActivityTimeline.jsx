/**
 * ActivityTimeline — Server Component
 *
 * Lista editorial das atividades recentes (audit_logs): dias separados por um
 * filete, o verbo diz a ação, a linha de apoio diz o tipo e o autor, e a hora
 * fica à direita.
 *
 * Props: { auditLogs }
 */

const TIME_ZONE = 'Africa/Luanda'

const TABLE_LABELS = {
  articles: 'Artigo',
  events: 'Evento',
  lives: 'Live',
}

const ACTION_LABELS = {
  CREATE: 'Criou',
  UPDATE: 'Atualizou',
  DELETE: 'Eliminou',
  PUBLISH: 'Publicou',
  UNPUBLISH: 'Despublicou',
}

const ACTION_TONES = {
  CREATE: 'is-add',
  PUBLISH: 'is-add',
  UPDATE: 'is-edit',
  DELETE: 'is-remove',
  UNPUBLISH: 'is-remove',
}

function dayKey(value) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value))
}

function shortDate(value) {
  return new Intl.DateTimeFormat('pt-PT', {
    timeZone: TIME_ZONE,
    day: '2-digit',
    month: 'short',
  })
    .format(new Date(value))
    .replace('.', '')
}

function dayLabel(value) {
  const key = dayKey(value)
  const today = dayKey(Date.now())
  const yesterday = dayKey(Date.now() - 86_400_000)

  if (key === today) return `Hoje · ${shortDate(value)}`
  if (key === yesterday) return `Ontem · ${shortDate(value)}`
  return shortDate(value)
}

function timeLabel(value) {
  return new Intl.DateTimeFormat('pt-PT', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

/** Título do registo, quando o log o guarda. JSON inválido não derruba a lista. */
function contentTitle(newValues) {
  if (!newValues) return ''

  try {
    const values = typeof newValues === 'string' ? JSON.parse(newValues) : newValues
    return values?.title || values?.name || ''
  } catch {
    return ''
  }
}

/** Agrupa por dia, mantendo a ordem descendente que vem da consulta. */
function groupByDay(auditLogs) {
  const groups = []

  auditLogs.forEach((item) => {
    const key = dayKey(item.created_at)
    const last = groups[groups.length - 1]

    if (last && last.key === key) {
      last.items.push(item)
    } else {
      groups.push({ key, label: dayLabel(item.created_at), items: [item] })
    }
  })

  return groups
}

function ActivityRow({ item }) {
  const tableLabel = TABLE_LABELS[item.table_name] || item.table_name || 'Registo'
  const verb = ACTION_LABELS[item.action] || item.action || 'Alterou'
  const tone = ACTION_TONES[item.action] || 'is-add'
  const title = contentTitle(item.new_values)

  return (
    <li className={`admin-activity-row ${tone}`}>
      <span className="admin-activity-dot" aria-hidden="true" />
      <span className="admin-activity-body">
        <span className={`admin-activity-title${title ? '' : ' is-muted'}`}>
          {title || 'Sem título guardado'}
        </span>
        <span className="admin-activity-meta">
          <span className="admin-activity-verb">{verb}</span>
          {` · ${tableLabel}`}
          {item.user_email ? ` · ${item.user_email}` : ''}
        </span>
      </span>
      <time className="admin-activity-time" dateTime={item.created_at}>
        {timeLabel(item.created_at)}
      </time>
    </li>
  )
}

export default function ActivityTimeline({ auditLogs = [] }) {
  const logs = Array.isArray(auditLogs) ? auditLogs : []

  return (
    <div className="admin-activity-card">
      <div className="admin-activity-head">
        <h3>Atividade recente</h3>
        {logs.length > 0 ? (
          <span className="admin-activity-count">{logs.length} registos</span>
        ) : null}
      </div>

      {logs.length === 0 ? (
        <div className="admin-activity-empty">
          <strong>Sem atividade registada</strong>
          <span>As alterações aos conteúdos aparecem aqui assim que forem feitas.</span>
        </div>
      ) : (
        <div className="admin-activity-scroll">
          {groupByDay(logs).map((group) => (
            <div key={group.key} className="admin-activity-day">
              <div className="admin-activity-day-label">{group.label}</div>
              <ul className="admin-activity-list">
                {group.items.map((item) => (
                  <ActivityRow key={item.id} item={item} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
